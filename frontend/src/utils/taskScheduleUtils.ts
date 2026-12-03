export type RepeatType = 'hours' | 'daily' | 'weekly' | 'monthly' | 'custom_days';

export interface TaskScheduleConfig {
  repeatType: RepeatType;
  intervalHours: number;
  intervalMinutes: number;
  repeatEveryDays: number;
  scheduledTime: string; // "HH:MM"
}

export const CONFIG_HORARIO_POR_DEFECTO: TaskScheduleConfig = {
  repeatType: 'daily',
  intervalHours: 8,
  intervalMinutes: 0,
  repeatEveryDays: 2,
  scheduledTime: '08:00',
};

const extraerHoraMinuto = (hhmm?: string | null): { hh: number; mm: number } => {
  const partes = String(hhmm || '08:00').split(':');
  const hh = Math.min(23, Math.max(0, Number(partes[0] ?? 8) || 0));
  const mm = Math.min(59, Math.max(0, Number(partes[1] ?? 0) || 0));
  return { hh, mm };
};

// Al crear o editar una tarea pendiente, si tiene una hora hoy en el futuro la agenda para notificar a esa hora
export const calcularPrimerVencimiento = (
  cfg: TaskScheduleConfig,
  ahora = new Date()
): string | null => {
  if (cfg.repeatType === 'hours') {
    return null;
  }

  const { hh, mm } = extraerHoraMinuto(cfg.scheduledTime);
  const candidatoHoy = new Date(ahora.getTime());
  candidatoHoy.setHours(hh, mm, 0, 0);

  if (candidatoHoy.getTime() > ahora.getTime()) {
    return candidatoHoy.toISOString();
  }

  return null;
};

// Al tachar/concluir una tarea, inicia el cronómetro exacto de cuándo volverá a tocar
export const calcularProximoVencimientoAlCompletar = (
  cfg: Partial<TaskScheduleConfig>,
  ahora = new Date()
): string => {
  const tipo: RepeatType = cfg.repeatType || 'daily';

  if (tipo === 'hours') {
    const horas = Math.max(0, Math.floor(Number(cfg.intervalHours ?? 8) || 0));
    const minutos = Math.max(0, Math.floor(Number(cfg.intervalMinutes ?? 0) || 0));
    const totalMin = Math.max(1, horas * 60 + minutos);
    return new Date(ahora.getTime() + totalMin * 60_000).toISOString();
  }

  const { hh, mm } = extraerHoraMinuto(cfg.scheduledTime);
  const siguiente = new Date(ahora.getTime());
  siguiente.setSeconds(0, 0);
  siguiente.setHours(hh, mm, 0, 0);

  if (tipo === 'weekly') {
    siguiente.setDate(siguiente.getDate() + 7);
  } else if (tipo === 'monthly') {
    siguiente.setMonth(siguiente.getMonth() + 1);
  } else if (tipo === 'custom_days') {
    const dias = Math.max(1, Math.floor(Number(cfg.repeatEveryDays ?? 2) || 2));
    siguiente.setDate(siguiente.getDate() + dias);
  } else {
    // 'daily' -> siguiente día a la hora programada
    siguiente.setDate(siguiente.getDate() + 1);
  }

  return siguiente.toISOString();
};

// Formatea milisegundos restantes como cronómetro vivo ("07:59:42", "14:20" o "6d 12h")
export const formatearCuentaRegresiva = (msRestantes: number): string => {
  if (msRestantes <= 0) return '00:00';

  const totalSeg = Math.ceil(msRestantes / 1000);
  const dias = Math.floor(totalSeg / 86400);
  const horas = Math.floor((totalSeg % 86400) / 3600);
  const minutos = Math.floor((totalSeg % 3600) / 60);
  const segundos = totalSeg % 60;

  const pad = (n: number) => String(n).padStart(2, '0');

  if (dias > 0) {
    return `${dias}d ${horas}h ${pad(minutos)}m`;
  }
  if (horas > 0) {
    return `${pad(horas)}:${pad(minutos)}:${pad(segundos)}`;
  }
  return `${pad(minutos)}:${pad(segundos)}`;
};

// Formatea la hora corta en la que toca la actividad ("14:30", "Mañana 08:00" o "09 dic 09:00")
export const formatearHoraObjetivoCorta = (
  nextDueAt?: string | null,
  scheduledTime?: string | null,
  ahora = new Date()
): string => {
  if (!nextDueAt || Number.isNaN(Date.parse(nextDueAt))) {
    return scheduledTime || '08:00';
  }

  const fecha = new Date(nextDueAt);
  const hh = String(fecha.getHours()).padStart(2, '0');
  const mm = String(fecha.getMinutes()).padStart(2, '0');
  const horaStr = `${hh}:${mm}`;

  const mismoDia =
    fecha.getFullYear() === ahora.getFullYear() &&
    fecha.getMonth() === ahora.getMonth() &&
    fecha.getDate() === ahora.getDate();

  if (mismoDia) {
    return horaStr;
  }

  const manana = new Date(ahora.getTime());
  manana.setDate(manana.getDate() + 1);
  const esManana =
    fecha.getFullYear() === manana.getFullYear() &&
    fecha.getMonth() === manana.getMonth() &&
    fecha.getDate() === manana.getDate();

  if (esManana) {
    return `Mañana ${horaStr}`;
  }

  const mesesCortos = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  return `${fecha.getDate()} ${mesesCortos[fecha.getMonth()]} ${horaStr}`;
};

// Etiqueta legible de la frecuencia configurada
export const describirFrecuenciaCorta = (tarea: {
  repeatType?: RepeatType | string | null;
  intervalHours?: number | null;
  intervalMinutes?: number | null;
  repeatEveryDays?: number | null;
  scheduledTime?: string | null;
}): string => {
  const tipo = tarea.repeatType || 'daily';
  if (tipo === 'hours') {
    const h = Number(tarea.intervalHours ?? 8) || 0;
    const m = Number(tarea.intervalMinutes ?? 0) || 0;
    if (h > 0 && m > 0) return `Cada ${h}h ${m}m`;
    if (h > 0) return `Cada ${h} ${h === 1 ? 'hora' : 'horas'}`;
    return `Cada ${Math.max(1, m)} min`;
  }
  const hora = tarea.scheduledTime || '08:00';
  if (tipo === 'weekly') return `Semanal • ${hora}`;
  if (tipo === 'monthly') return `Mensual • ${hora}`;
  if (tipo === 'custom_days') {
    const d = Math.max(1, Number(tarea.repeatEveryDays ?? 2) || 2);
    return `Cada ${d} días • ${hora}`;
  }
  return `Diario • ${hora}`;
};
