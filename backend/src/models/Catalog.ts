import mongoose from 'mongoose';

// Esquema para almacenar razas y variedades asociadas a su especie exacta en MongoDB
const breedSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: { type: String, enum: ['Perros', 'Gatos', 'Otros'], default: 'Perros' },
    // Especie específica ('Perro', 'Gato', 'Conejo', 'Ave', 'Hámster', 'Cuyo', 'Roedor', 'Hurón', 'Tortuga', 'Reptil', 'Pez', 'Caballo', 'Granja', 'Exótico')
    species: { type: String, default: '' },
    desc: { type: String, default: '' },
    img: { type: String, default: '' },
    bg: { type: String, default: 'bg-green-50' },
    // Tareas predeterminadas sugeridas según las características de esta raza o especie
    suggestedTasks: { type: [String], default: [] },
    // Campos opcionales de compatibilidad con documentos previos en la colección
    description: { type: String },
    imageUrl: { type: String },
  },
  { timestamps: true }
);

// Índices por categoría y especie para acelerar el filtrado exacto del catálogo
breedSchema.index({ category: 1, species: 1 });

// Esquema para almacenar tips y recomendaciones en MongoDB
const tipSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    desc: { type: String, default: '' },
    detail: { type: String, default: '' },
    species: { type: String, default: 'Todos' },
    iconType: { type: String, default: 'footprints' },
    // Campos opcionales de compatibilidad
    summary: { type: String },
    content: { type: String },
  },
  { timestamps: true }
);

export const Breed = mongoose.model('Breed', breedSchema);
export const Tip = mongoose.model('Tip', tipSchema);
