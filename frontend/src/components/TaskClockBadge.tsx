import { useEffect, useState } from 'react';
import { Clock, Timer, BellRing } from 'lucide-react';
import type { Task } from '../store/usePetStore';
import {
  describirFrecuenciaCorta,
  formatearCuentaRegresiva,
  formatearHoraObjetivoCorta,
} from '../utils/taskScheduleUtils';

interface TaskClockBadgeProps {
  tarea: Task;
  onConfigurar?: () => void;
}

export default function TaskClockBadge({ tarea, onConfigurar }: TaskClockBadgeProps) {
  const [ahoraMs, setAhoraMs] = useState(() => Date.now());

  const tieneVencimientoActivo = Boolean(
    tarea.nextDueAt && !Number.isNaN(Date.parse(tarea.nextDueAt))
  );

  useEffect(() => {
    if (!tieneVencimientoActivo) return;
    const id = window.setInterval(() => {
      setAhoraMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [tieneVencimientoActivo]);

  const dueMs = tieneVencimientoActivo ? Date.parse(tarea.nextDueAt!) : null;
  const restanteMs = dueMs !== null ? dueMs - ahoraMs : null;

  let contenido: string;
  let estilo: string;
  let icono = <Clock size={11} className="shrink-0" />;

  if (tarea.isCompleted && restanteMs !== null && restanteMs > 0) {
    // Tarea tachada: muestra cronómetro activo + hora exacta en que vuelve a tocar
    const cuenta = formatearCuentaRegresiva(restanteMs);
    const horaProx = formatearHoraObjetivoCorta(
      tarea.nextDueAt,
      tarea.scheduledTime,
      new Date(ahoraMs)
    );
    contenido = `En ${cuenta} • Toca ${horaProx}`;
    estilo = 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100';
    icono = <Timer size={11} className="shrink-0 text-emerald-700 animate-pulse" />;
  } else if (!tarea.isCompleted && restanteMs !== null && restanteMs > 0) {
    // Tarea pendiente programada para más tarde hoy
    const cuenta = formatearCuentaRegresiva(restanteMs);
    const horaProx = formatearHoraObjetivoCorta(
      tarea.nextDueAt,
      tarea.scheduledTime,
      new Date(ahoraMs)
    );
    contenido = `Toca ${horaProx} (${cuenta})`;
    estilo = 'bg-green-50 text-green-800 border-green-200 hover:bg-green-100';
    icono = <Clock size={11} className="shrink-0 text-green-700" />;
  } else if (!tarea.isCompleted && tarea.repeatType === 'hours') {
    contenido = `¡Toca ahora! • ${describirFrecuenciaCorta(tarea)}`;
    estilo = 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100';
    icono = <BellRing size={11} className="shrink-0 text-amber-700" />;
  } else {
    contenido = describirFrecuenciaCorta(tarea);
    estilo = 'bg-slate-50 text-slate-600 border-slate-200 hover:border-green-300 hover:text-green-800';
  }

  if (onConfigurar) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onConfigurar();
        }}
        title="Toca para cambiar la hora o repetición de esta tarea"
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${estilo}`}
      >
        {icono}
        <span>{contenido}</span>
      </button>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${estilo}`}
    >
      {icono}
      <span>{contenido}</span>
    </span>
  );
}
