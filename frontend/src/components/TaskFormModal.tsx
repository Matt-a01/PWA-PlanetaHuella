import { useState, type FormEvent } from 'react';
import { Plus, Sparkles, Clock, Timer, Bell, Check } from 'lucide-react';
import ModalVentana from './ModalVentana';
import { usePetStore, type Pet, type Task } from '../store/usePetStore';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';
import {
  obtenerEstadoPermisoNotificacion,
  solicitarPermisoNotificaciones,
} from '../services/notificationService';
import type { RepeatType, TaskScheduleConfig } from '../utils/taskScheduleUtils';

interface TaskFormModalProps {
  abierto: boolean;
  onCerrar: () => void;
  mascota: Pet | null;
  tareaEditar?: Task | null;
}

export default function TaskFormModal({
  abierto,
  onCerrar,
  mascota,
  tareaEditar = null,
}: TaskFormModalProps) {
  if (!abierto || !mascota) return null;

  return (
    <ModalVentana
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={
        tareaEditar
          ? `Configurar horario de tarea`
          : `Nueva tarea para ${mascota.name}`
      }
      subtitulo={`${mascota.species} • ${mascota.breed}`}
      badge={tareaEditar ? 'Reloj y repetición' : 'Cuidados y recordatorios'}
    >
      <FormularioTareaInterno
        key={tareaEditar?._id || 'nueva_tarea'}
        mascota={mascota}
        tareaEditar={tareaEditar}
        onCerrar={onCerrar}
      />
    </ModalVentana>
  );
}

const OPCIONES_FRECUENCIA: Array<{ value: RepeatType; label: string }> = [
  { value: 'hours', label: 'Por horas (Cronómetro)' },
  { value: 'daily', label: 'Diario' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'monthly', label: 'Mensual' },
  { value: 'custom_days', label: 'Cada X días' },
];

const PRESETS_HORAS = [4, 6, 8, 12, 24];

function FormularioTareaInterno({
  mascota,
  tareaEditar,
  onCerrar,
}: {
  mascota: Pet;
  tareaEditar: Task | null;
  onCerrar: () => void;
}) {
  const user = useAuthStore((state) => state.user);
  const { tasks, obtenerTareasSugeridas, agregarTarea, actualizarTarea } = usePetStore();
  const mostrarToast = useToastStore((state) => state.mostrarToast);

  const [titulo, setTitulo] = useState(tareaEditar?.title || '');
  const [repeatType, setRepeatType] = useState<RepeatType>(
    tareaEditar?.repeatType || 'daily'
  );
  const [intervalHours, setIntervalHours] = useState(
    String(tareaEditar?.intervalHours ?? 8)
  );
  const [intervalMinutes, setIntervalMinutes] = useState(
    String(tareaEditar?.intervalMinutes ?? 0)
  );
  const [repeatEveryDays, setRepeatEveryDays] = useState(
    String(tareaEditar?.repeatEveryDays ?? 3)
  );
  const [scheduledTime, setScheduledTime] = useState(
    tareaEditar?.scheduledTime || '08:00'
  );
  const [permisoNotif, setPermisoNotif] = useState(obtenerEstadoPermisoNotificacion);
  const [guardando, setGuardando] = useState(false);

  const tareasActuales = tasks.filter((t) => {
    const pid = typeof t.petId === 'object' ? t.petId._id : t.petId;
    return pid === mascota._id;
  });

  const sugeridasDisponibles = tareaEditar
    ? []
    : obtenerTareasSugeridas(mascota.species, mascota.breed).filter(
        (sug) => !tareasActuales.some((t) => t.title.toLowerCase() === sug.toLowerCase())
      );

  const construirConfigHorario = (): TaskScheduleConfig => {
    let horas = Math.min(168, Math.max(0, Math.floor(Number(intervalHours) || 0)));
    const minutos = Math.min(59, Math.max(0, Math.floor(Number(intervalMinutes) || 0)));
    if (repeatType === 'hours' && horas === 0 && minutos === 0) {
      horas = 1;
    }
    const dias = Math.min(365, Math.max(1, Math.floor(Number(repeatEveryDays) || 2)));

    return {
      repeatType,
      intervalHours: horas,
      intervalMinutes: minutos,
      repeatEveryDays: dias,
      scheduledTime: scheduledTime || '08:00',
    };
  };

  const handleActivarNotificaciones = async () => {
    const concedido = await solicitarPermisoNotificaciones();
    setPermisoNotif(obtenerEstadoPermisoNotificacion());
    if (concedido) {
      mostrarToast('¡Notificaciones activadas para tus recordatorios!', 'success');
    } else {
      mostrarToast(
        'Puedes habilitar las notificaciones en los permisos del navegador cuando gustes.',
        'info'
      );
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    setGuardando(true);

    if (permisoNotif === 'default') {
      void solicitarPermisoNotificaciones().then(() => {
        setPermisoNotif(obtenerEstadoPermisoNotificacion());
      });
    }

    const cfg = construirConfigHorario();
    if (tareaEditar) {
      await actualizarTarea(
        tareaEditar._id,
        {
          title: titulo.trim(),
          ...cfg,
        },
        user?.id
      );
      mostrarToast('Horario de la tarea actualizado.', 'success');
    } else {
      await agregarTarea(mascota._id, mascota.name, titulo.trim(), user?.id, cfg);
      mostrarToast(`Tarea programada para ${mascota.name}.`, 'success');
    }

    setGuardando(false);
    onCerrar();
  };

  const handleAgregarSugerida = async (sug: string) => {
    setGuardando(true);
    if (permisoNotif === 'default') {
      void solicitarPermisoNotificaciones();
    }
    const cfg = construirConfigHorario();
    await agregarTarea(mascota._id, mascota.name, sug, user?.id, cfg);
    mostrarToast(`Tarea «${sug}» programada.`, 'success');
    setGuardando(false);
    onCerrar();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1.5">
          Descripción de la actividad
        </label>
        <input
          type="text"
          required
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Ej. Dar medicamento, renovar agua, paseo..."
          className="w-full p-3 bg-gray-50 rounded-xl border border-gray-200 focus:border-green-600 focus:outline-none text-sm"
        />
      </div>

      {/* Bloque de programación y cronómetro */}
      <div className="bg-gray-50/90 border border-gray-200 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
            {repeatType === 'hours' ? (
              <Timer size={15} className="text-green-700" />
            ) : (
              <Clock size={15} className="text-green-700" />
            )}
            <span>¿Cada cuánto se repite esta tarea?</span>
          </span>
        </div>

        {/* Píldoras de tipo de repetición */}
        <div className="flex flex-wrap gap-1.5">
          {OPCIONES_FRECUENCIA.map((op) => {
            const activa = repeatType === op.value;
            return (
              <button
                key={op.value}
                type="button"
                onClick={() => setRepeatType(op.value)}
                className={`px-2.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer border ${
                  activa
                    ? 'bg-green-700 text-white border-green-700 shadow-2xs'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-green-300'
                }`}
              >
                {op.label}
              </button>
            );
          })}
        </div>

        {/* Controles específicos según frecuencia */}
        {repeatType === 'hours' ? (
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS_HORAS.map((h) => {
                const seleccionado =
                  Number(intervalHours) === h && Number(intervalMinutes) === 0;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      setIntervalHours(String(h));
                      setIntervalMinutes('0');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      seleccionado
                        ? 'bg-emerald-100 text-green-900 border-green-400'
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    Cada {h} h
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex bg-white rounded-xl border border-gray-200 overflow-hidden focus-within:border-green-600">
                <input
                  type="number"
                  min="0"
                  max="168"
                  value={intervalHours}
                  onChange={(e) => setIntervalHours(e.target.value)}
                  aria-label="Intervalo en horas"
                  className="w-full p-2 text-center text-sm font-semibold focus:outline-none"
                />
                <span className="flex items-center px-2.5 text-xs text-gray-500 bg-gray-50 border-l border-gray-200">
                  horas
                </span>
              </div>

              <div className="flex bg-white rounded-xl border border-gray-200 overflow-hidden focus-within:border-green-600">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={intervalMinutes}
                  onChange={(e) => setIntervalMinutes(e.target.value)}
                  aria-label="Intervalo en minutos"
                  className="w-full p-2 text-center text-sm font-semibold focus:outline-none"
                />
                <span className="flex items-center px-2.5 text-xs text-gray-500 bg-gray-50 border-l border-gray-200">
                  min
                </span>
              </div>
            </div>

            <p className="text-[11px] text-gray-500 leading-relaxed">
              ⏱ Al tachar la tarea como completada, iniciará automáticamente el cronómetro y
              recibirás una notificación cuando vuelva a tocar.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2.5">
              {repeatType === 'custom_days' && (
                <div className="flex items-center bg-white rounded-xl border border-gray-200 overflow-hidden focus-within:border-green-600">
                  <span className="px-2.5 text-xs text-gray-500 bg-gray-50 border-r border-gray-200 py-2">
                    Cada
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={repeatEveryDays}
                    onChange={(e) => setRepeatEveryDays(e.target.value)}
                    className="w-14 p-2 text-center text-sm font-semibold focus:outline-none"
                  />
                  <span className="px-2.5 text-xs text-gray-500 bg-gray-50 border-l border-gray-200 py-2">
                    días
                  </span>
                </div>
              )}

              <div className="flex-1 min-w-[160px] flex items-center justify-between bg-white rounded-xl border border-gray-200 px-3 py-2 focus-within:border-green-600">
                <span className="text-xs font-medium text-gray-600">Hora programada:</span>
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="text-sm font-bold text-green-800 focus:outline-none cursor-pointer"
                />
              </div>
            </div>

            <p className="text-[11px] text-gray-500">
              🕒 Se mostrará en el reloj corto de la tarea y reiniciará el próximo ciclo al
              tacharla.
            </p>
          </div>
        )}

        {/* Permiso de notificaciones del dispositivo */}
        {permisoNotif === 'default' && (
          <button
            type="button"
            onClick={handleActivarNotificaciones}
            className="w-full flex items-center justify-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 py-2 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            <Bell size={14} className="text-amber-700" />
            <span>Activar avisos de notificación en este dispositivo</span>
          </button>
        )}
        {permisoNotif === 'granted' && (
          <div className="flex items-center gap-1.5 text-[11px] text-green-700 font-medium">
            <Check size={13} />
            <span>Notificaciones activas cuando llegue la hora de la tarea</span>
          </div>
        )}
      </div>

      {sugeridasDisponibles.length > 0 && (
        <div className="bg-green-50/70 border border-green-100 rounded-2xl p-3.5">
          <p className="text-xs font-bold text-green-900 flex items-center gap-1.5 mb-2">
            <Sparkles size={14} className="text-green-700" />
            <span>Agregar sugerida con este horario ({mascota.breed})</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sugeridasDisponibles.map((sug, idx) => (
              <button
                key={idx}
                type="button"
                disabled={guardando}
                onClick={() => handleAgregarSugerida(sug)}
                className="bg-white hover:bg-green-100 text-green-800 border border-green-200 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer"
              >
                + {sug}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={guardando}
        className="w-full bg-green-700 hover:bg-green-800 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-sm disabled:opacity-60"
      >
        <Plus size={16} />
        <span>
          {guardando
            ? 'Guardando...'
            : tareaEditar
              ? 'Guardar cambios de horario'
              : 'Guardar tarea'}
        </span>
      </button>
    </form>
  );
}
