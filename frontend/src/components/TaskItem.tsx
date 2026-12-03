import React from 'react';
import { Trash2, Clock } from 'lucide-react';
import TaskClockBadge from './TaskClockBadge';
import type { Task } from '../store/usePetStore';

interface TaskItemProps {
  task?: Task;
  taskName: string;
  petName: string;
  icon: React.ReactNode;
  iconBgColor: string;
  isCompleted?: boolean;
  onToggle?: () => void;
  onEditSchedule?: () => void;
  onDelete?: () => void;
}

export default function TaskItem({
  task,
  taskName,
  petName,
  icon,
  iconBgColor,
  isCompleted = false,
  onToggle,
  onEditSchedule,
  onDelete,
}: TaskItemProps) {
  return (
    <div className="flex items-center justify-between bg-white p-3.5 rounded-2xl mb-3 shadow-xs border border-gray-100 gap-2">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <input
          type="checkbox"
          checked={isCompleted}
          onChange={onToggle}
          title={
            isCompleted
              ? 'Desmarcar tarea'
              : 'Marcar como concluida e iniciar cronómetro del próximo ciclo'
          }
          className="w-5 h-5 rounded border-gray-300 accent-green-700 cursor-pointer shrink-0"
        />
        <div
          className={`w-10 h-10 flex items-center justify-center rounded-xl shrink-0 ${iconBgColor}`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p
            className={`font-semibold text-sm truncate ${
              isCompleted ? 'line-through text-gray-400' : 'text-gray-800'
            }`}
          >
            {taskName}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span className="text-xs text-gray-500">{petName}</span>
            {task && (
              <TaskClockBadge tarea={task} onConfigurar={onEditSchedule} />
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        {onEditSchedule && (
          <button
            type="button"
            onClick={onEditSchedule}
            title="Configurar hora o repetición"
            className="p-2 text-gray-400 hover:text-green-700 hover:bg-green-50 rounded-xl transition-colors cursor-pointer"
          >
            <Clock size={16} />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            title="Quitar esta actividad"
            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
