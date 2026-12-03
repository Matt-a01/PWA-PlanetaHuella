import mongoose from 'mongoose';

const petSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    species: { type: String, required: true },
    breed: { type: String, required: true },
    // Edad en años (0 si la mascota tiene menos de un año o se expresa solo en meses)
    age: { type: Number, required: true, min: 0, default: 0 },
    // Meses adicionales (0..11 en modo años+meses, o meses totales en modo solo meses)
    ageMonths: { type: Number, min: 0, max: 600, default: 0 },
    // Modo preferido de visualización ('years_months' | 'months_only')
    ageMode: {
      type: String,
      enum: ['years_months', 'months_only'],
      default: 'years_months',
    },
    gender: { type: String, required: true },
    characteristics: { type: String, default: '' },
    imageUrl: { type: String },
    // Relación con el usuario propietario para aislar las mascotas, tareas e imágenes por cuenta
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

// Índice compuesto para listar rápidamente las mascotas de un propietario ordenadas por fecha de creación
petSchema.index({ ownerId: 1, createdAt: -1 });

export default mongoose.model('Pet', petSchema);
