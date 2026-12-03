import { z } from 'zod';

// Elimina caracteres de control invisibles y espacios extremos evitando inyección de objetos NoSQL
const limpiarTexto = (valor: string): string =>
  // eslint-disable-next-line no-control-regex
  valor.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();

const textoSaneado = (campo: string, minLen: number, maxLen: number) =>
  z
    .string({ error: `El campo ${campo} debe ser texto válido.` })
    .transform(limpiarTexto)
    .pipe(
      z
        .string()
        .min(
          minLen,
          minLen === 1
            ? `El campo ${campo} es obligatorio.`
            : `El campo ${campo} debe tener al menos ${minLen} caracteres.`
        )
        .max(maxLen, `El campo ${campo} no puede exceder ${maxLen} caracteres.`)
    );

const textoOpcionalSaneado = (campo: string, maxLen: number) =>
  z
    .string({ error: `El campo ${campo} debe ser texto válido.` })
    .transform(limpiarTexto)
    .pipe(z.string().max(maxLen, `El campo ${campo} no puede exceder ${maxLen} caracteres.`));

// Permite cadena vacía, URL HTTP(S) o Data URI de imagen Base64 (bloquea javascript: o payloads XSS)
const imagenSeguraSchema = z
  .string({ error: 'El formato de la imagen no es válido.' })
  .trim()
  .max(2_000_000, 'La imagen supera el tamaño máximo permitido.')
  .refine(
    (val) =>
      val === '' ||
      /^https?:\/\/.+/i.test(val) ||
      /^data:image\/(jpeg|jpg|png|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(val),
    'La imagen debe ser una URL válida o una imagen codificada en Base64.'
  );

// Valida estrictamente un ObjectId hexadecimal de 24 caracteres
export const objectIdSchema = z
  .string({ error: 'El identificador es obligatorio.' })
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'El identificador proporcionado no es válido.');

// Edad en años (0..50) permitiendo 0 cuando la edad se expresa en meses
const edadMascotaSchema = z
  .union([
    z.number({ error: 'Los años deben ser un valor numérico.' }),
    z
      .string({ error: 'Los años deben ser un valor numérico.' })
      .trim()
      .min(1, 'La edad en años de la mascota es obligatoria.'),
  ])
  .transform((val) => (typeof val === 'number' ? val : Number(val)))
  .pipe(
    z
      .number({ error: 'La edad debe ser un número válido.' })
      .finite('La edad debe ser un número válido.')
      .min(0, 'La edad en años no puede ser menor a 0.')
      .max(50, 'La edad de la mascota no puede superar los 50 años.')
  );

// Meses de edad (0..600) para cachorros o combinación de años + meses
const mesesMascotaSchema = z
  .union([
    z.number({ error: 'Los meses deben ser un valor numérico.' }),
    z.string({ error: 'Los meses deben ser un valor numérico.' }).trim(),
  ])
  .transform((val) => {
    if (typeof val === 'number') return Math.floor(val);
    return val === '' ? 0 : Math.floor(Number(val));
  })
  .pipe(
    z
      .number({ error: 'Los meses deben ser un número válido.' })
      .int('Los meses deben ser un número entero.')
      .min(0, 'Los meses no pueden ser negativos.')
      .max(600, 'Los meses no pueden superar 600.')
  );

// ==================== AUTENTICACIÓN ====================

export const registerSchema = z.object({
  fullName: textoSaneado('nombre completo', 2, 100),
  email: z
    .string({ error: 'El correo electrónico es obligatorio.' })
    .trim()
    .toLowerCase()
    .email('Ingresa un correo electrónico válido.')
    .max(160, 'El correo electrónico no puede superar 160 caracteres.'),
  password: z
    .string({ error: 'La contraseña es obligatoria.' })
    .min(6, 'La contraseña debe tener al menos 6 caracteres.')
    .max(128, 'La contraseña no puede superar 128 caracteres.'),
});

export const loginSchema = z.object({
  email: z
    .string({ error: 'El correo electrónico es obligatorio.' })
    .trim()
    .toLowerCase()
    .email('Ingresa un correo electrónico válido.')
    .max(160, 'El correo electrónico no puede superar 160 caracteres.'),
  password: z
    .string({ error: 'Por favor ingresa tu contraseña.' })
    .min(1, 'Por favor ingresa tu correo y contraseña.')
    .max(128, 'Contraseña inválida.'),
});

const emailCampoSchema = z
  .string({ error: 'El correo electrónico es obligatorio.' })
  .trim()
  .toLowerCase()
  .email('Ingresa un correo electrónico válido.')
  .max(160, 'El correo electrónico no puede superar 160 caracteres.');

const codigoOtpSchema = z
  .string({ error: 'El código de verificación es obligatorio.' })
  .trim()
  .regex(/^\d{6}$/, 'El código debe contener exactamente 6 dígitos numéricos.');

export const verifyEmailSchema = z.object({
  email: emailCampoSchema,
  code: codigoOtpSchema,
});

export const resendVerificationSchema = z.object({
  email: emailCampoSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailCampoSchema,
});

export const resetPasswordSchema = z.object({
  email: emailCampoSchema,
  code: codigoOtpSchema,
  newPassword: z
    .string({ error: 'La nueva contraseña es obligatoria.' })
    .min(6, 'La nueva contraseña debe tener al menos 6 caracteres.')
    .max(128, 'La nueva contraseña no puede superar 128 caracteres.'),
});

export const oauthLoginSchema = z.object({
  provider: z.enum(['google'], {
    error: 'El proveedor de autenticación debe ser google.',
  }),
  idToken: z.string().trim().max(8192).optional(),
  accessToken: z.string().trim().max(4096).optional(),
  email: emailCampoSchema.optional(),
  fullName: textoOpcionalSaneado('nombre completo', 100).optional(),
});

// ==================== MASCOTAS ====================

export const ageModeSchema = z.enum(['years_months', 'months_only'], {
  error: 'El modo de edad debe ser years_months o months_only.',
});

export const createPetSchema = z.object({
  name: textoSaneado('nombre', 1, 80),
  species: textoSaneado('especie', 1, 40),
  breed: textoSaneado('raza', 1, 80),
  age: edadMascotaSchema,
  ageMonths: mesesMascotaSchema.optional().default(0),
  ageMode: ageModeSchema.optional().default('years_months'),
  gender: textoSaneado('sexo', 1, 30),
  characteristics: textoOpcionalSaneado('indicaciones', 600).optional().default(''),
  imageUrl: imagenSeguraSchema.optional().default(''),
  customTasks: z
    .array(textoSaneado('tarea personalizada', 1, 140))
    .max(25, 'No se pueden asignar más de 25 tareas iniciales.')
    .optional(),
});

export const updatePetSchema = z
  .object({
    name: textoSaneado('nombre', 1, 80).optional(),
    species: textoSaneado('especie', 1, 40).optional(),
    breed: textoSaneado('raza', 1, 80).optional(),
    age: edadMascotaSchema.optional(),
    ageMonths: mesesMascotaSchema.optional(),
    ageMode: ageModeSchema.optional(),
    gender: textoSaneado('sexo', 1, 30).optional(),
    characteristics: textoOpcionalSaneado('indicaciones', 600).optional(),
    imageUrl: imagenSeguraSchema.optional(),
  })
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Debes proporcionar al menos un dato para actualizar la mascota.',
  });

// ==================== TAREAS Y PROGRAMACIÓN ====================

export const repeatTypeSchema = z.enum(
  ['hours', 'daily', 'weekly', 'monthly', 'custom_days'],
  {
    error: 'El tipo de repetición no es válido.',
  }
);

const horaProgramadaSchema = z
  .string({ error: 'La hora programada debe ser texto.' })
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'La hora debe tener el formato HH:MM (24 horas).');

const fechaIsoOpcionalSchema = z
  .union([
    z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(Date.parse(val)), 'Marca de fecha/hora inválida.'),
    z.null(),
  ])
  .optional();

export const createTaskSchema = z.object({
  title: textoSaneado('título de la tarea', 1, 140),
  petId: objectIdSchema,
  iconType: textoOpcionalSaneado('icono', 40).optional(),
  repeatType: repeatTypeSchema.optional().default('daily'),
  intervalHours: z.coerce.number().int().min(0).max(168).optional().default(8),
  intervalMinutes: z.coerce.number().int().min(0).max(59).optional().default(0),
  repeatEveryDays: z.coerce.number().int().min(1).max(365).optional().default(1),
  scheduledTime: horaProgramadaSchema.optional().default('08:00'),
  nextDueAt: fechaIsoOpcionalSchema,
});

export const updateTaskSchema = z
  .object({
    title: textoSaneado('título de la tarea', 1, 140).optional(),
    iconType: textoOpcionalSaneado('icono', 40).optional(),
    repeatType: repeatTypeSchema.optional(),
    intervalHours: z.coerce.number().int().min(0).max(168).optional(),
    intervalMinutes: z.coerce.number().int().min(0).max(59).optional(),
    repeatEveryDays: z.coerce.number().int().min(1).max(365).optional(),
    scheduledTime: horaProgramadaSchema.optional(),
    nextDueAt: fechaIsoOpcionalSchema,
  })
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Debes proporcionar al menos un campo para actualizar la tarea.',
  });

export const toggleTaskSchema = z.object({
  isCompleted: z.boolean().optional(),
  date: z.string().trim().max(20).optional(),
  lastCompletedAt: fechaIsoOpcionalSchema,
  nextDueAt: fechaIsoOpcionalSchema,
});

// ==================== HISTORIAL MÉDICO ====================

export const createMedicalRecordSchema = z.object({
  type: textoSaneado('tipo de control médico', 1, 100),
  date: z
    .string({ error: 'La fecha del registro médico es obligatoria.' })
    .trim()
    .min(1, 'La fecha del registro médico es obligatoria.')
    .refine((val) => !Number.isNaN(Date.parse(val)), 'La fecha proporcionada no es válida.'),
  notes: textoOpcionalSaneado('notas médicas', 600).optional().default(''),
  petId: objectIdSchema,
});

// ==================== CATÁLOGO (RAZAS Y TIPS) ====================

export const breedCategorySchema = z.enum(['Perros', 'Gatos', 'Otros'], {
  error: 'La categoría debe ser Perros, Gatos u Otros.',
});

export const createBreedSchema = z.object({
  name: textoSaneado('nombre de la raza', 1, 80),
  category: breedCategorySchema,
  species: textoOpcionalSaneado('especie', 50).optional(),
  desc: textoSaneado('descripción', 1, 400),
  img: imagenSeguraSchema.optional().default(''),
  bg: textoOpcionalSaneado('color de fondo', 60).optional().default('bg-green-50'),
  suggestedTasks: z
    .array(textoSaneado('tarea sugerida', 1, 140))
    .max(25, 'Máximo 25 tareas sugeridas por raza.')
    .optional(),
});

export const updateBreedSchema = z
  .object({
    name: textoSaneado('nombre de la raza', 1, 80).optional(),
    category: breedCategorySchema.optional(),
    species: textoOpcionalSaneado('especie', 50).optional(),
    desc: textoSaneado('descripción', 1, 400).optional(),
    img: imagenSeguraSchema.optional(),
    bg: textoOpcionalSaneado('color de fondo', 60).optional(),
    suggestedTasks: z
      .array(textoSaneado('tarea sugerida', 1, 140))
      .max(25, 'Máximo 25 tareas sugeridas por raza.')
      .optional(),
  })
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Debes enviar al menos un campo para actualizar la raza.',
  });

export const createTipSchema = z.object({
  title: textoSaneado('título de la recomendación', 1, 120),
  desc: textoSaneado('descripción breve', 1, 300),
  detail: textoOpcionalSaneado('detalle', 1500).optional(),
  species: textoSaneado('especie', 1, 50).optional().default('Todos'),
  iconType: textoSaneado('icono', 1, 40).optional().default('footprints'),
});

export const updateTipSchema = z
  .object({
    title: textoSaneado('título de la recomendación', 1, 120).optional(),
    desc: textoSaneado('descripción breve', 1, 300).optional(),
    detail: textoOpcionalSaneado('detalle', 1500).optional(),
    species: textoSaneado('especie', 1, 50).optional(),
    iconType: textoSaneado('icono', 1, 40).optional(),
  })
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Debes enviar al menos un campo para actualizar la recomendación.',
  });
