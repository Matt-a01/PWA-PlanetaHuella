import express, { type Request, type Response, type NextFunction } from 'express';
import Task from '../models/Task.js';
import Pet from '../models/Pet.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import {
  createTaskSchema,
  updateTaskSchema,
  toggleTaskSchema,
  objectIdSchema,
} from '../schemas/validation.schemas.js';

const router = express.Router();

const PATRON_FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

export const obtenerFechaLocalISO = (fecha = new Date()): string => {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
};

export const obtenerFechaReferencia = (queryDate?: unknown, bodyDate?: unknown): string => {
  if (typeof queryDate === 'string' && PATRON_FECHA_ISO.test(queryDate.trim())) {
    return queryDate.trim();
  }
  if (typeof bodyDate === 'string' && PATRON_FECHA_ISO.test(bodyDate.trim())) {
    return bodyDate.trim();
  }
  return obtenerFechaLocalISO();
};

const calcularSiguienteVencimientoRespaldo = (
  tarea: {
    repeatType?: string | null;
    intervalHours?: number | null;
    intervalMinutes?: number | null;
    repeatEveryDays?: number | null;
    scheduledTime?: string | null;
  },
  base = new Date()
): Date => {
  const tipo = tarea.repeatType || 'daily';
  if (tipo === 'hours') {
    const totalMin = Math.max(
      1,
      (Number(tarea.intervalHours ?? 8) || 0) * 60 + (Number(tarea.intervalMinutes ?? 0) || 0)
    );
    return new Date(base.getTime() + totalMin * 60_000);
  }

  const partes = String(tarea.scheduledTime || '08:00').split(':');
  const hh = Number(partes[0] ?? 8) || 0;
  const mm = Number(partes[1] ?? 0) || 0;

  const siguiente = new Date(base.getTime());
  siguiente.setSeconds(0, 0);
  siguiente.setHours(hh, mm, 0, 0);

  if (tipo === 'weekly') {
    siguiente.setDate(siguiente.getDate() + 7);
  } else if (tipo === 'monthly') {
    siguiente.setMonth(siguiente.getMonth() + 1);
  } else if (tipo === 'custom_days') {
    siguiente.setDate(siguiente.getDate() + Math.max(1, Number(tarea.repeatEveryDays ?? 2)));
  } else {
    siguiente.setDate(siguiente.getDate() + 1);
  }

  return siguiente;
};

export const formatearTareaParaFecha = (tareaDoc: unknown, todayStr: string) => {
  const raw =
    tareaDoc &&
    typeof tareaDoc === 'object' &&
    'toObject' in tareaDoc &&
    typeof (tareaDoc as { toObject: () => Record<string, unknown> }).toObject === 'function'
      ? (tareaDoc as { toObject: () => Record<string, unknown> }).toObject()
      : { ...(tareaDoc as Record<string, unknown>) };

  const lastCompletedDate =
    typeof raw.lastCompletedDate === 'string' ? raw.lastCompletedDate : null;

  const nextDueAtIso =
    raw.nextDueAt instanceof Date
      ? raw.nextDueAt.toISOString()
      : typeof raw.nextDueAt === 'string' && !Number.isNaN(Date.parse(raw.nextDueAt))
        ? new Date(raw.nextDueAt).toISOString()
        : null;

  const lastCompletedAtIso =
    raw.lastCompletedAt instanceof Date
      ? raw.lastCompletedAt.toISOString()
      : typeof raw.lastCompletedAt === 'string' && !Number.isNaN(Date.parse(raw.lastCompletedAt))
        ? new Date(raw.lastCompletedAt).toISOString()
        : null;

  let estaCompletada = false;
  if (Boolean(raw.isCompleted)) {
    if (nextDueAtIso) {
      // Sigue completada mientras el cronómetro o próxima fecha aún no haya vencido
      estaCompletada = Date.parse(nextDueAtIso) > Date.now();
    } else {
      // Compatibilidad con tareas históricas basadas únicamente en fecha diaria
      estaCompletada = lastCompletedDate === todayStr;
    }
  }

  return {
    ...raw,
    repeatType: raw.repeatType || 'daily',
    intervalHours: typeof raw.intervalHours === 'number' ? raw.intervalHours : 8,
    intervalMinutes: typeof raw.intervalMinutes === 'number' ? raw.intervalMinutes : 0,
    repeatEveryDays: typeof raw.repeatEveryDays === 'number' ? raw.repeatEveryDays : 1,
    scheduledTime: typeof raw.scheduledTime === 'string' ? raw.scheduledTime : '08:00',
    lastCompletedDate,
    lastCompletedAt: lastCompletedAtIso,
    nextDueAt: nextDueAtIso,
    isCompleted: estaCompletada,
  };
};

// Todas las rutas de tareas requieren sesión JWT válida
router.use(requireAuth);

const detectarIcono = (titulo: string, iconoManual?: string): string => {
  if (iconoManual && iconoManual.length > 0) return iconoManual;
  const t = titulo.toLowerCase();
  if (
    t.includes('agua') ||
    t.includes('bebedero') ||
    t.includes('humedad') ||
    t.includes('filtro')
  ) {
    return 'droplet';
  }
  if (
    t.includes('paseo') ||
    t.includes('caminata') ||
    t.includes('ejercicio') ||
    t.includes('juego') ||
    t.includes('jugar')
  ) {
    return 'footprints';
  }
  if (
    t.includes('cepillar') ||
    t.includes('pelaje') ||
    t.includes('limpiar') ||
    t.includes('arenero') ||
    t.includes('jaula') ||
    t.includes('dientes')
  ) {
    return 'scissors';
  }
  return 'bone';
};

// GET /api/tasks - Obtiene las tareas del usuario verificando el estado activo de su cronómetro/programación
router.get('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const todayStr = obtenerFechaReferencia(req.query.date);
    const petIdQuery = typeof req.query.petId === 'string' ? req.query.petId.trim() : '';

    if (petIdQuery) {
      const petIdValido = objectIdSchema.parse(petIdQuery);
      const mascota = await Pet.findById(petIdValido).select('_id ownerId');
      if (!mascota) {
        res.status(404).json({ ok: false, error: 'Mascota asociada no encontrada.' });
        return;
      }
      if (String(mascota.ownerId) !== req.user!.id) {
        res.status(403).json({
          ok: false,
          error: 'No tienes permiso para consultar las tareas de esta mascota.',
        });
        return;
      }

      const tasksDocs = await Task.find({ petId: mascota._id }).populate('petId', 'name species');
      const tasks = tasksDocs.map((t) => formatearTareaParaFecha(t, todayStr));
      res.json({ ok: true, tasks });
      return;
    }

    const mascotasUsuario = await Pet.find({ ownerId: req.user!.id }).select('_id');
    const idsMascotas = mascotasUsuario.map((m) => m._id);

    const tasksDocs = await Task.find({ petId: { $in: idsMascotas } }).populate(
      'petId',
      'name species'
    );
    const tasks = tasksDocs.map((t) => formatearTareaParaFecha(t, todayStr));
    res.json({ ok: true, tasks });
  } catch (error) {
    next(error);
  }
});

// POST /api/tasks - Registra una tarea con programación horaria o cronómetro
router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const todayStr = obtenerFechaReferencia(req.query.date);
    const {
      title,
      iconType,
      petId,
      repeatType,
      intervalHours,
      intervalMinutes,
      repeatEveryDays,
      scheduledTime,
      nextDueAt,
    } = createTaskSchema.parse(req.body);

    const mascota = await Pet.findById(petId).select('_id ownerId');
    if (!mascota) {
      res.status(404).json({ ok: false, error: 'Mascota asociada no encontrada.' });
      return;
    }

    if (String(mascota.ownerId) !== req.user!.id) {
      res.status(403).json({
        ok: false,
        error: 'No tienes permiso para agregar tareas a esta mascota.',
      });
      return;
    }

    const horasNorm = repeatType === 'hours' && intervalHours === 0 && intervalMinutes === 0 ? 1 : intervalHours;

    const nuevaTarea = await Task.create({
      title,
      iconType: detectarIcono(title, iconType),
      isCompleted: false,
      lastCompletedDate: null,
      lastCompletedAt: null,
      nextDueAt: nextDueAt ? new Date(nextDueAt) : null,
      repeatType,
      intervalHours: horasNorm,
      intervalMinutes,
      repeatEveryDays,
      scheduledTime,
      petId: mascota._id,
    });

    const tareaConMascota = await nuevaTarea.populate('petId', 'name species');
    res.status(201).json({ ok: true, task: formatearTareaParaFecha(tareaConMascota, todayStr) });
  } catch (error) {
    next(error);
  }
});

// PUT /api/tasks/:id - Actualiza el título o configuración del reloj/repetición de una tarea
router.put('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const todayStr = obtenerFechaReferencia(req.query.date);
    const taskId = objectIdSchema.parse(req.params.id);
    const datos = updateTaskSchema.parse(req.body);

    const tarea = await Task.findById(taskId);
    if (!tarea) {
      res.status(404).json({ ok: false, error: 'Tarea no encontrada.' });
      return;
    }

    const mascota = await Pet.findById(tarea.petId).select('_id ownerId');
    if (!mascota) {
      res.status(404).json({ ok: false, error: 'Mascota asociada no encontrada.' });
      return;
    }

    if (String(mascota.ownerId) !== req.user!.id) {
      res.status(403).json({
        ok: false,
        error: 'No tienes permiso para modificar esta tarea.',
      });
      return;
    }

    if (datos.title !== undefined) {
      tarea.title = datos.title;
      tarea.iconType = detectarIcono(datos.title, datos.iconType);
    } else if (datos.iconType !== undefined) {
      tarea.iconType = datos.iconType;
    }

    if (datos.repeatType !== undefined) tarea.repeatType = datos.repeatType;
    if (datos.intervalHours !== undefined) tarea.intervalHours = datos.intervalHours;
    if (datos.intervalMinutes !== undefined) tarea.intervalMinutes = datos.intervalMinutes;
    if (datos.repeatEveryDays !== undefined) tarea.repeatEveryDays = datos.repeatEveryDays;
    if (datos.scheduledTime !== undefined) tarea.scheduledTime = datos.scheduledTime;
    if (datos.nextDueAt !== undefined) {
      tarea.nextDueAt = datos.nextDueAt ? new Date(datos.nextDueAt) : null;
    }

    await tarea.save();
    const tareaActualizada = await tarea.populate('petId', 'name species');
    res.json({ ok: true, task: formatearTareaParaFecha(tareaActualizada, todayStr) });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/tasks/:id - Tacha/desmarca la tarea e inicia o reinicia su cronómetro (nextDueAt)
router.patch('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const bodyValidado = toggleTaskSchema.parse(req.body ?? {});
    const todayStr = obtenerFechaReferencia(req.query.date, bodyValidado.date);
    const taskId = objectIdSchema.parse(req.params.id);
    const tarea = await Task.findById(taskId);

    if (!tarea) {
      res.status(404).json({ ok: false, error: 'Tarea no encontrada.' });
      return;
    }

    const mascota = await Pet.findById(tarea.petId).select('_id ownerId');
    if (!mascota) {
      res.status(404).json({ ok: false, error: 'Mascota asociada no encontrada.' });
      return;
    }

    if (String(mascota.ownerId) !== req.user!.id) {
      res.status(403).json({
        ok: false,
        error: 'No tienes permiso para modificar esta tarea.',
      });
      return;
    }

    const estadoPrevio = formatearTareaParaFecha(tarea, todayStr).isCompleted;
    const nuevoEstado =
      bodyValidado.isCompleted !== undefined ? bodyValidado.isCompleted : !estadoPrevio;

    if (nuevoEstado) {
      const instanteCompletado = bodyValidado.lastCompletedAt
        ? new Date(bodyValidado.lastCompletedAt)
        : new Date();
      tarea.isCompleted = true;
      tarea.lastCompletedDate = todayStr;
      tarea.lastCompletedAt = instanteCompletado;
      tarea.nextDueAt = bodyValidado.nextDueAt
        ? new Date(bodyValidado.nextDueAt)
        : calcularSiguienteVencimientoRespaldo(tarea, instanteCompletado);
    } else {
      tarea.isCompleted = false;
      tarea.lastCompletedDate = null;
      tarea.nextDueAt =
        bodyValidado.nextDueAt !== undefined
          ? bodyValidado.nextDueAt
            ? new Date(bodyValidado.nextDueAt)
            : null
          : null;
    }

    await tarea.save();

    const tareaActualizada = await tarea.populate('petId', 'name species');
    res.json({ ok: true, task: formatearTareaParaFecha(tareaActualizada, todayStr) });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/tasks/:id - Elimina una tarea verificando propiedad de la mascota asociada
router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const taskId = objectIdSchema.parse(req.params.id);
    const tarea = await Task.findById(taskId);

    if (!tarea) {
      res.status(404).json({ ok: false, error: 'Tarea no encontrada.' });
      return;
    }

    const mascota = await Pet.findById(tarea.petId).select('_id ownerId');
    if (!mascota) {
      res.status(404).json({ ok: false, error: 'Mascota asociada no encontrada.' });
      return;
    }

    if (String(mascota.ownerId) !== req.user!.id) {
      res.status(403).json({
        ok: false,
        error: 'No tienes permiso para eliminar esta tarea.',
      });
      return;
    }

    await tarea.deleteOne();
    res.json({ ok: true, message: 'Tarea eliminada.' });
  } catch (error) {
    next(error);
  }
});

export default router;
