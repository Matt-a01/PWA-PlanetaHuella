export const soportaNotificacionesWeb = (): boolean =>
  typeof window !== 'undefined' && 'Notification' in window;

export const obtenerEstadoPermisoNotificacion = (): NotificationPermission | 'unsupported' => {
  if (!soportaNotificacionesWeb()) return 'unsupported';
  return Notification.permission;
};

export const solicitarPermisoNotificaciones = async (): Promise<boolean> => {
  if (!soportaNotificacionesWeb()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;

  try {
    const permiso = await Notification.requestPermission();
    return permiso === 'granted';
  } catch {
    return false;
  }
};

// Emite un tono suave de dos notas con Web Audio API cuando llega la hora de una tarea
const reproducirCampanillaSuave = (): void => {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const ahora = ctx.currentTime;

    const tocarNota = (frecuencia: number, inicio: number, duracion: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frecuencia, inicio);

      gain.gain.setValueAtTime(0.001, inicio);
      gain.gain.exponentialRampToValueAtTime(0.14, inicio + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(inicio);
      osc.stop(inicio + duracion);
    };

    tocarNota(587.33, ahora, 0.18); // Re5
    tocarNota(880, ahora + 0.16, 0.28); // La5
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignorar si el navegador restringe el audio automático sin interacción previa
  }
};

export const dispararNotificacionTarea = async (opciones: {
  tituloTarea: string;
  nombreMascota: string;
  tag: string;
}): Promise<void> => {
  reproducirCampanillaSuave();

  if (!soportaNotificacionesWeb() || Notification.permission !== 'granted') {
    return;
  }

  const titulo = `🐾 Es hora del cuidado de ${opciones.nombreMascota}`;
  const cuerpo = `Toca realizar: ${opciones.tituloTarea}`;
  const icono = '/icons/icon-192.png';

  try {
    if ('serviceWorker' in navigator) {
      const registro = await navigator.serviceWorker.getRegistration();
      if (registro && typeof registro.showNotification === 'function') {
        await registro.showNotification(titulo, {
          body: cuerpo,
          icon: icono,
          badge: icono,
          tag: opciones.tag,
        });
        return;
      }
    }

    new Notification(titulo, {
      body: cuerpo,
      icon: icono,
      tag: opciones.tag,
    });
  } catch {
    // En caso de restricción del navegador, el Toast dentro de la app garantiza el aviso visual
  }
};
