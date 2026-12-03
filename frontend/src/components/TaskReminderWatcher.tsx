import { useEffect } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { usePetStore } from '../store/usePetStore';
import { useToastStore } from '../store/useToastStore';
import { dispararNotificacionTarea } from '../services/notificationService';

const CLAVE_HISTORIAL_NOTIF = 'ph_notified_due_tasks';

const leerNotificadas = (): Record<string, number> => {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(CLAVE_HISTORIAL_NOTIF);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
};

const guardarNotificada = (claveEvento: string): void => {
  try {
    if (typeof localStorage === 'undefined') return;
    const actual = leerNotificadas();
    const ahora = Date.now();
    // Conserva únicamente eventos recientes (últimas 48 horas) para evitar crecimiento indefinido
    const depurado: Record<string, number> = {};
    for (const [k, ts] of Object.entries(actual)) {
      if (ahora - ts < 48 * 3600 * 1000) {
        depurado[k] = ts;
      }
    }
    depurado[claveEvento] = ahora;
    localStorage.setItem(CLAVE_HISTORIAL_NOTIF, JSON.stringify(depurado));
  } catch {
    // Ignorar errores de cuota
  }
};

// Vigila en segundo plano los cronómetros de tareas y dispara notificaciones cuando es hora
export default function TaskReminderWatcher() {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const mostrarToast = useToastStore((state) => state.mostrarToast);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;

    const revisarVencimientos = () => {
      const { tasks, pets, reactivarTareaPorHorario } = usePetStore.getState();
      if (tasks.length === 0) return;

      const ahora = Date.now();
      const yaNotificadas = leerNotificadas();

      for (const tarea of tasks) {
        if (!tarea.nextDueAt) continue;
        const dueMs = Date.parse(tarea.nextDueAt);
        if (Number.isNaN(dueMs) || dueMs > ahora) continue;

        const claveEvento = `${tarea._id}:${tarea.nextDueAt}`;
        const pid = typeof tarea.petId === 'object' ? tarea.petId._id : tarea.petId;
        const nombreEnObj = typeof tarea.petId === 'object' ? tarea.petId.name : '';
        const mascota = pets.find((p) => p._id === pid);
        const nombreMascota = mascota?.name || nombreEnObj || 'tu mascota';

        if (tarea.isCompleted) {
          // El cronómetro posterior a tachar la tarea llegó a cero: reactiva la tarea y notifica
          void reactivarTareaPorHorario(tarea._id, user.id);

          if (!yaNotificadas[claveEvento]) {
            guardarNotificada(claveEvento);
            mostrarToast(
              `⏰ ¡Es hora! Toca «${tarea.title}» para ${nombreMascota}.`,
              'info'
            );
            void dispararNotificacionTarea({
              tituloTarea: tarea.title,
              nombreMascota,
              tag: claveEvento,
            });
          }
        } else if (!yaNotificadas[claveEvento] && ahora - dueMs < 15 * 60_000) {
          // Tarea pendiente cuya hora programada del día acaba de llegar
          guardarNotificada(claveEvento);
          mostrarToast(
            `🔔 Recordatorio (${tarea.scheduledTime || 'Ahora'}): «${tarea.title}» para ${nombreMascota}.`,
            'info'
          );
          void dispararNotificacionTarea({
            tituloTarea: tarea.title,
            nombreMascota,
            tag: claveEvento,
          });
        }
      }
    };

    revisarVencimientos();
    const timer = window.setInterval(revisarVencimientos, 2000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, user?.id, mostrarToast]);

  return null;
}
