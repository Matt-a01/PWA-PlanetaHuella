import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    isCompleted: { type: Boolean, default: false },
    // Fecha ISO (YYYY-MM-DD) de compatibilidad para tareas diarias clásicas
    lastCompletedDate: { type: String, default: null },
    // Marca temporal exacta (UTC) de cuándo se concluyó por última vez
    lastCompletedAt: { type: Date, default: null },
    // Marca temporal exacta (UTC) de cuándo vuelve a tocar la tarea (fin del cronómetro)
    nextDueAt: { type: Date, default: null },
    // Tipo de repetición programada
    repeatType: {
      type: String,
      enum: ['hours', 'daily', 'weekly', 'monthly', 'custom_days'],
      default: 'daily',
    },
    // Intervalo para modo cronómetro por horas ('hours')
    intervalHours: { type: Number, min: 0, max: 168, default: 8 },
    intervalMinutes: { type: Number, min: 0, max: 59, default: 0 },
    // Cada cuántos días repetir cuando repeatType === 'custom_days'
    repeatEveryDays: { type: Number, min: 1, max: 365, default: 1 },
    // Hora programada del día en formato HH:MM (24h)
    scheduledTime: { type: String, default: '08:00' },
    iconType: { type: String, required: true },
    petId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pet', required: true },
  },
  { timestamps: true }
);

// Índice por mascota para acelerar consultas y borrados en cascada de rutinas diarias
taskSchema.index({ petId: 1 });

export default mongoose.model('Task', taskSchema);
