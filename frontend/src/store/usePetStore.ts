import { create } from 'zustand';
import {
  apiGet,
  apiPost,
  apiPut,
  apiPatch,
  apiDelete,
  ApiError,
} from '../services/apiClient';
import {
  obtenerPetsOffline,
  guardarPetsOffline,
  obtenerTasksOffline,
  guardarTasksOffline,
  obtenerMedicalOffline,
  guardarMedicalOffline,
  obtenerCatalogoRazasOffline,
  guardarCatalogoRazasOffline,
  obtenerCatalogoTipsOffline,
  guardarCatalogoTipsOffline,
  encolarOperacionOutbox,
} from '../services/offlineStorage';
import {
  sincronizarColaPendiente,
  actualizarContadorPendientes,
  registrarManejadorReconexion,
} from '../services/syncManager';
import { inferirEspecieRazaFrontend, type AgeMode } from '../utils/petAgeUtils';
import {
  calcularPrimerVencimiento,
  calcularProximoVencimientoAlCompletar,
  CONFIG_HORARIO_POR_DEFECTO,
  type RepeatType,
  type TaskScheduleConfig,
} from '../utils/taskScheduleUtils';

export interface Pet {
  _id: string;
  name: string;
  species: string;
  breed: string;
  age: number;
  ageMonths?: number;
  ageMode?: AgeMode;
  gender: string;
  characteristics?: string;
  imageUrl: string;
  ownerId?: string;
}

export interface Task {
  _id: string;
  title: string;
  isCompleted: boolean;
  lastCompletedDate?: string | null;
  lastCompletedAt?: string | null;
  nextDueAt?: string | null;
  repeatType?: RepeatType;
  intervalHours?: number;
  intervalMinutes?: number;
  repeatEveryDays?: number;
  scheduledTime?: string;
  iconType: string;
  petId: { _id: string; name: string } | string;
}

export interface MedicalRecordItem {
  _id: string;
  type: string;
  date: string;
  notes?: string;
  petId: string;
}

export interface BreedItem {
  _id: string;
  name: string;
  category: 'Perros' | 'Gatos' | 'Otros';
  species?: string;
  desc: string;
  img: string;
  bg?: string;
  suggestedTasks: string[];
}

export interface TipItem {
  _id: string;
  title: string;
  desc: string;
  detail?: string;
  species?: string;
  iconType: string;
}

const razasPorDefecto: BreedItem[] = [
  {
    _id: 'r1',
    name: 'Labrador',
    category: 'Perros',
    desc: 'Amigable y activo',
    img: 'https://images.unsplash.com/photo-1596492784531-6e6eb5ea9993?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Dar alimento balanceado', 'Agua fresca', 'Paseo activo de 45 min', 'Juego de cobro con pelota'],
  },
  {
    _id: 'r2',
    name: 'Golden Retriever',
    category: 'Perros',
    desc: 'Cariñoso y leal',
    img: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Dar alimento balanceado', 'Agua fresca', 'Paseo diario de 40 min', 'Cepillar pelaje largo'],
  },
  {
    _id: 'r3',
    name: 'Bulldog',
    category: 'Perros',
    desc: 'Tranquilo y noble',
    img: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Porción medida de comida', 'Agua fresca', 'Caminata suave de 20 min', 'Limpiar pliegues faciales'],
  },
  {
    _id: 'r4',
    name: 'Beagle',
    category: 'Perros',
    desc: 'Curioso y enérgico',
    img: 'https://images.unsplash.com/photo-1537151608804-ea6f23b207eb?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Dar alimento balanceado', 'Agua fresca', 'Paseo de exploración y olfato', 'Revisar orejas caídas'],
  },
  {
    _id: 'r5',
    name: 'Poodle',
    category: 'Perros',
    desc: 'Inteligente y dócil',
    img: 'https://images.unsplash.com/photo-1616149562385-1d84e79478bb?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Dar alimento balanceado', 'Agua fresca', 'Desenredar pelaje rizado', 'Juego de estimulación mental'],
  },
  {
    _id: 'r6',
    name: 'Pastor Alemán',
    category: 'Perros',
    desc: 'Valiente y protector',
    img: 'https://images.unsplash.com/photo-1589941013453-ec89f33b5e95?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Ración alta en proteína', 'Agua fresca', 'Ejercicio físico intenso', 'Cepillado de subpelo'],
  },
  {
    _id: 'r7_chihuahua',
    name: 'Chihuahua',
    category: 'Perros',
    desc: 'Pequeño, alerta y leal',
    img: 'https://images.unsplash.com/photo-1560807707-8cc77767d783?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Porción pequeña de alimento', 'Agua fresca', 'Paseo corto de 15 min', 'Cuidar del frío'],
  },
  {
    _id: 'r8_husky',
    name: 'Husky Siberiano',
    category: 'Perros',
    desc: 'Atlético, expresivo y sociable',
    img: 'https://images.unsplash.com/photo-1605568427561-40dd23c2acea?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Alimento rico en energía', 'Agua abundante y fresca', 'Carrera o caminata larga', 'Cepillado profundo de doble capa'],
  },
  {
    _id: 'r9_pug',
    name: 'Pug',
    category: 'Perros',
    desc: 'Simpático, afectuoso y juguetón',
    img: 'https://images.unsplash.com/photo-1517423440428-a5a00ad493e8?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Controlar porción de comida', 'Agua fresca', 'Paseo en horario fresco', 'Limpiar arrugas faciales'],
  },
  {
    _id: 'r10_schnauzer',
    name: 'Schnauzer',
    category: 'Perros',
    desc: 'Obediente, activo y guardián',
    img: 'https://images.unsplash.com/photo-1535930891776-0c2dfb7fda1a?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Dar alimento balanceado', 'Agua fresca', 'Limpiar barba después de comer', 'Paseo diario de 30 min'],
  },
  {
    _id: 'g1',
    name: 'Europeo',
    category: 'Gatos',
    desc: 'Cariñoso y adaptable',
    img: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Servir alimento para gato', 'Renovar agua fresca', 'Limpiar caja de arena', 'Jugar con caña o rascador'],
  },
  {
    _id: 'g2',
    name: 'Siamés',
    category: 'Gatos',
    desc: 'Sociable y curioso',
    img: 'https://images.unsplash.com/photo-1513245543132-31f507417b26?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Servir alimento húmedo/seco', 'Renovar agua fresca', 'Limpiar arenero', 'Sesión de juego interactivo'],
  },
  {
    _id: 'g3_persa',
    name: 'Persa',
    category: 'Gatos',
    desc: 'Tranquilo y elegante',
    img: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Servir alimento para pelo largo', 'Renovar agua fresca', 'Cepillado diario de pelaje largo', 'Limpiar contorno de ojos'],
  },
  {
    _id: 'g4_mainecoon',
    name: 'Maine Coon',
    category: 'Gatos',
    desc: 'Grande, gentil y juguetón',
    img: 'https://images.unsplash.com/photo-1533738363-b7f9aef128ce?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Ración adecuada a su tamaño', 'Fuente de agua fresca', 'Cepillar melena y cola', 'Juego de trepar en rascador'],
  },
  {
    _id: 'g5_bengali',
    name: 'Bengalí',
    category: 'Gatos',
    desc: 'Ágil, curioso y muy activo',
    img: 'https://images.unsplash.com/photo-1592194996308-7b43878e84a6?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Alimento rico en proteína', 'Agua en movimiento o fresca', 'Juegos de caza y agilidad', 'Limpiar arenero'],
  },
  {
    _id: 'g6_azulruso',
    name: 'Azul Ruso',
    category: 'Gatos',
    desc: 'Sereno, limpio y afectuoso',
    img: 'https://images.unsplash.com/photo-1511044568932-338cba0ad803?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Servir alimento balanceado', 'Renovar agua fresca', 'Limpiar caja de arena', 'Cepillado suave semanal'],
  },
  {
    _id: 'o1',
    name: 'Aves',
    category: 'Otros',
    desc: 'Canarios, loros, periquitos...',
    bg: 'bg-green-50',
    img: 'https://images.unsplash.com/photo-1552728089-57bdde30beb3?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Cambiar semillas y fruta', 'Lavar bebedero de agua', 'Limpiar bandeja de la jaula'],
  },
  {
    _id: 'o2',
    name: 'Conejos',
    category: 'Otros',
    desc: 'Tiernos y juguetones',
    bg: 'bg-pink-50',
    img: 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Rellenar heno fresco', 'Dar hojas verdes lavadas', 'Agua limpia en bebedero', 'Cepillar y revisar dientes'],
  },
  {
    _id: 'o3',
    name: 'Hámsters',
    category: 'Otros',
    desc: 'Pequeños grandes amigos',
    bg: 'bg-orange-50',
    img: 'https://images.unsplash.com/photo-1425082661705-1834bfd09dca?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Servir mezcla de semillas', 'Revisar bebedero de gota', 'Limpiar rincón húmedo del sustrato'],
  },
  {
    _id: 'o4',
    name: 'Peces',
    category: 'Otros',
    desc: 'Acuáticos y cuidados',
    bg: 'bg-sky-50',
    img: 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Alimentar en pequeñas dosis', 'Verificar filtro y temperatura', 'Retirar restos de comida'],
  },
  {
    _id: 'o5',
    name: 'Reptiles',
    category: 'Otros',
    desc: 'Iguanas, geckos, serpientes...',
    bg: 'bg-emerald-50',
    img: 'https://images.unsplash.com/photo-1504450874802-0ba2bcd9b5ae?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Revisar lámpara térmica UVB', 'Rociar humedad en terrario', 'Ofrecer alimento según especie'],
  },
  {
    _id: 'o6',
    name: 'Hurones',
    category: 'Otros',
    desc: 'Curiosos y activos',
    bg: 'bg-rose-50',
    img: 'https://images.unsplash.com/photo-1615087240969-eeff2fa558f2?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Dar comida alta en proteína', 'Agua fresca', 'Tiempo de juego fuera de jaula', 'Limpiar esquinero'],
  },
  {
    _id: 'o7_tortugas',
    name: 'Tortugas',
    category: 'Otros',
    desc: 'Tranquilas, longevas y dóciles',
    bg: 'bg-lime-50',
    img: 'https://images.unsplash.com/photo-1437622368342-7a3d73a34c8f?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Ofrecer vegetales y calcio', 'Lavar zona de agua', 'Exposición a luz solar o UVB'],
  },
  {
    _id: 'o8_cuyos',
    name: 'Cuyos / Cobayas',
    category: 'Otros',
    desc: 'Sociables, tiernos y comunicativos',
    bg: 'bg-amber-50',
    img: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?auto=format&fit=crop&w=300&q=80',
    suggestedTasks: ['Heno disponible todo el día', 'Verdura rica en vitamina C', 'Agua fresca en bebedero'],
  },
];

const tipsPorDefecto: TipItem[] = [
  {
    _id: 'tip1',
    title: 'Rutina de ejercicio',
    desc: 'Ideal para su raza y nivel de energía',
    detail: 'Dedica entre 30 y 45 minutos diarios a paseos o juegos activos según la edad y raza de tu mascota.',
    species: 'Todos',
    iconType: 'footprints',
  },
  {
    _id: 'tip2',
    title: 'Cuidado del pelaje',
    desc: 'Mantén su pelaje sano y libre de nudos',
    detail: 'Cepilla de 2 a 3 veces por semana en razas de pelo corto y diariamente en razas de pelo largo.',
    species: 'Todos',
    iconType: 'sparkles',
  },
  {
    _id: 'tip3',
    title: 'Salud dental e higiene',
    desc: 'Previene acumulación de sarro e infecciones',
    detail: 'Revisa encías, dientes y orejas cada semana para detectar molestias a tiempo.',
    species: 'Todos',
    iconType: 'heart',
  },
  {
    _id: 'tip4',
    title: 'Hidratación constante',
    desc: 'Agua limpia y fresca disponible todo el día',
    detail: 'Lava el plato o bebedero diariamente y cambia el agua al menos dos veces al día.',
    species: 'Todos',
    iconType: 'heart',
  },
  {
    _id: 'tip5',
    title: 'Calendario de vacunación y desparasitación',
    desc: 'Protección preventiva anual y semestral',
    detail: 'Registra en el perfil médico cada vacuna y desparasitación interna o externa.',
    species: 'Todos',
    iconType: 'heart',
  },
  {
    _id: 'tip6',
    title: 'Paseos seguros y socialización',
    desc: 'Estimulación olfativa y convivencia sana',
    detail: 'Permite que tu perro olfatee durante el paseo; evita el pavimento muy caliente al mediodía.',
    species: 'Perro',
    iconType: 'footprints',
  },
  {
    _id: 'tip7',
    title: 'Enriquecimiento ambiental felino',
    desc: 'Rascadores, alturas y juego de caza',
    detail: 'Los gatos necesitan rascadores verticales y sesiones cortas de juego interactivo.',
    species: 'Gato',
    iconType: 'sparkles',
  },
  {
    _id: 'tip8',
    title: 'Higiene del arenero',
    desc: 'Bienestar y prevención de estrés en gatos',
    detail: 'Retira los desechos diariamente y ubica la caja de arena lejos de su plato de comida.',
    species: 'Gato',
    iconType: 'sparkles',
  },
  {
    _id: 'tip9',
    title: 'Desgaste dental natural con heno',
    desc: 'Indispensable para conejos y roedores',
    detail: 'El heno fresco debe representar el 80% de la dieta de los conejos para su digestión y dientes.',
    species: 'Conejo',
    iconType: 'heart',
  },
  {
    _id: 'tip10',
    title: 'Cuidado de jaula e iluminación',
    desc: 'Ambiente limpio y ventilado para aves',
    detail: 'Ubica la jaula en un lugar iluminado sin corrientes directas de aire y limpia las perchas.',
    species: 'Ave',
    iconType: 'sparkles',
  },
];

// Garantiza que todos los documentos de razas tengan categoría, imagen y descripción válidas
const normalizarListaRazas = (lista: any[]): BreedItem[] => {
  if (!Array.isArray(lista) || lista.length === 0) return razasPorDefecto;

  const normalizadas: BreedItem[] = lista.map((item, idx) => {
    const especieTexto = String(item.category || item.species || '').toLowerCase();
    let category: 'Perros' | 'Gatos' | 'Otros' = 'Perros';
    if (item.category === 'Perros' || item.category === 'Gatos' || item.category === 'Otros') {
      category = item.category;
    } else if (especieTexto.includes('gato')) {
      category = 'Gatos';
    } else if (!especieTexto.includes('perro')) {
      category = 'Otros';
    }

    const nombreRaza = String(item.name || 'Mascota');
    const descRaza = String(item.desc || item.description || 'Compañero leal y cariñoso');

    return {
      _id: String(item._id || `raza_${idx}`),
      name: nombreRaza,
      category,
      species: inferirEspecieRazaFrontend(category, item.species, nombreRaza, descRaza),
      desc: descRaza,
      img: String(item.img ?? item.imageUrl ?? ''),
      bg: String(item.bg || 'bg-green-50'),
      suggestedTasks:
        Array.isArray(item.suggestedTasks) && item.suggestedTasks.length > 0
          ? item.suggestedTasks
          : ['Dar alimento adecuado', 'Agua fresca', 'Cuidado diario'],
    };
  });

  // Si un caché antiguo no tenía la categoría 'Otros', incorpora las especies faltantes por defecto
  const tieneOtros = normalizadas.some((r) => r.category === 'Otros');
  if (!tieneOtros) {
    const otrosFaltantes = razasPorDefecto.filter(
      (def) =>
        def.category === 'Otros' &&
        !normalizadas.some((n) => n.name.toLowerCase() === def.name.toLowerCase())
    );
    return [...normalizadas, ...otrosFaltantes];
  }

  return normalizadas;
};

// Garantiza que todas las recomendaciones tengan estructura completa para usuarios y administradores
const normalizarListaTips = (lista: any[]): TipItem[] => {
  if (!Array.isArray(lista) || lista.length === 0) return tipsPorDefecto;

  return lista.map((item, idx) => ({
    _id: String(item._id || `tip_${idx}`),
    title: String(item.title || 'Consejo de bienestar'),
    desc: String(item.desc || item.summary || 'Recomendación para el cuidado diario'),
    detail: String(item.detail || item.content || item.desc || ''),
    species: String(item.species || 'Todos'),
    iconType: String(item.iconType || 'footprints'),
  }));
};

const detectarIcono = (titulo: string): string => {
  const t = titulo.toLowerCase();
  if (t.includes('agua') || t.includes('bebedero') || t.includes('humedad') || t.includes('filtro')) return 'droplet';
  if (t.includes('paseo') || t.includes('caminata') || t.includes('ejercicio') || t.includes('juego') || t.includes('jugar')) return 'footprints';
  if (t.includes('cepillar') || t.includes('pelaje') || t.includes('limpiar') || t.includes('arenero') || t.includes('jaula') || t.includes('dientes')) return 'scissors';
  return 'bone';
};

// Persistencia local aislada por cuenta autenticada
const leerJSON = <T,>(clave: string, respaldo: T): T => {
  try {
    if (typeof localStorage === 'undefined') return respaldo;
    const raw = localStorage.getItem(clave);
    return raw ? (JSON.parse(raw) as T) : respaldo;
  } catch {
    return respaldo;
  }
};

const guardarJSON = (clave: string, valor: unknown) => {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Evita bloquear la interfaz si el almacenamiento local alcanza su límite
  }
};

const obtenerUserIdActivo = (ownerId?: string): string | null => {
  if (ownerId && ownerId.trim().length > 0) return ownerId.trim();
  try {
    if (typeof localStorage === 'undefined') return null;
    const rawUser = localStorage.getItem('ph_user');
    if (!rawUser) return null;
    const parsed = JSON.parse(rawUser) as { id?: string } | null;
    return parsed?.id ? String(parsed.id) : null;
  } catch {
    return null;
  }
};

interface PetState {
  pets: Pet[];
  tasks: Task[];
  medicalRecords: Record<string, MedicalRecordItem[]>;
  catalogRazas: BreedItem[];
  catalogTips: TipItem[];
  resetStore: () => void;
  cargarDatos: (ownerId?: string) => Promise<void>;
  cargarCatalogo: () => Promise<void>;
  obtenerTareasSugeridas: (species: string, breed: string) => string[];
  agregarMascota: (nueva: Omit<Pet, '_id'>, ownerId?: string, customTasks?: string[]) => Promise<void>;
  actualizarMascota: (id: string, datos: Omit<Pet, '_id'>, ownerId?: string) => Promise<void>;
  eliminarMascota: (id: string, ownerId?: string) => Promise<void>;
  agregarTarea: (
    petId: string,
    petName: string,
    title: string,
    ownerId?: string,
    schedule?: Partial<TaskScheduleConfig>
  ) => Promise<void>;
  actualizarTarea: (
    id: string,
    datos: { title?: string } & Partial<TaskScheduleConfig>,
    ownerId?: string
  ) => Promise<void>;
  toggleTarea: (id: string, ownerId?: string) => Promise<void>;
  reactivarTareaPorHorario: (id: string, ownerId?: string) => Promise<void>;
  eliminarTarea: (id: string, ownerId?: string) => Promise<void>;
  cargarRegistrosMedicos: (petId: string) => Promise<void>;
  agregarRegistroMedico: (petId: string, type: string, date: string, notes?: string) => Promise<void>;
  eliminarRegistroMedico: (petId: string, recordId: string) => Promise<void>;
  agregarRazaCatalogo: (nueva: Omit<BreedItem, '_id'>) => Promise<void>;
  actualizarRazaCatalogo: (id: string, datos: Omit<BreedItem, '_id'>) => Promise<void>;
  eliminarRazaCatalogo: (id: string) => Promise<void>;
  agregarTipCatalogo: (nuevo: Omit<TipItem, '_id'>) => Promise<void>;
  actualizarTipCatalogo: (id: string, datos: Omit<TipItem, '_id'>) => Promise<void>;
  eliminarTipCatalogo: (id: string) => Promise<void>;
}

const obtenerFechaHoyISO = (): string => {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
};

const normalizarTareasPorDia = (lista: Task[], fechaHoy = obtenerFechaHoyISO()): Task[] =>
  lista.map((tarea) => {
    const repeatType: RepeatType = tarea.repeatType || 'daily';
    const intervalHours = typeof tarea.intervalHours === 'number' ? tarea.intervalHours : 8;
    const intervalMinutes = typeof tarea.intervalMinutes === 'number' ? tarea.intervalMinutes : 0;
    const repeatEveryDays = typeof tarea.repeatEveryDays === 'number' ? tarea.repeatEveryDays : 1;
    const scheduledTime = tarea.scheduledTime || '08:00';

    let completada = Boolean(tarea.isCompleted);
    if (completada) {
      if (tarea.nextDueAt && !Number.isNaN(Date.parse(tarea.nextDueAt))) {
        completada = Date.parse(tarea.nextDueAt) > Date.now();
      } else if (tarea.lastCompletedDate !== undefined) {
        completada = tarea.lastCompletedDate === fechaHoy;
      }
    }

    return {
      ...tarea,
      repeatType,
      intervalHours,
      intervalMinutes,
      repeatEveryDays,
      scheduledTime,
      isCompleted: completada,
    };
  });

const estaSinConexion = (): boolean =>
  typeof navigator !== 'undefined' && navigator.onLine === false;

const uidInicial = obtenerUserIdActivo();

export const usePetStore = create<PetState>((set, get) => ({
  pets: uidInicial ? leerJSON<Pet[]>(`ph_pets_${uidInicial}`, []) : [],
  tasks: uidInicial ? normalizarTareasPorDia(leerJSON<Task[]>(`ph_tasks_${uidInicial}`, [])) : [],
  medicalRecords: uidInicial
    ? leerJSON<Record<string, MedicalRecordItem[]>>(`ph_medical_${uidInicial}`, {})
    : {},
  catalogRazas: normalizarListaRazas(leerJSON('ph_catalog_razas', razasPorDefecto)),
  catalogTips: normalizarListaTips(leerJSON('ph_catalog_tips', tipsPorDefecto)),

  // Limpia por completo las mascotas, tareas y registros médicos en memoria al cerrar sesión
  resetStore: () => {
    set({
      pets: [],
      tasks: [],
      medicalRecords: {},
    });
    void actualizarContadorPendientes(null);
  },

  cargarCatalogo: async () => {
    try {
      const [razasIDB, tipsIDB] = await Promise.all([
        obtenerCatalogoRazasOffline(get().catalogRazas),
        obtenerCatalogoTipsOffline(get().catalogTips),
      ]);
      if (razasIDB.length > 0) {
        set({ catalogRazas: normalizarListaRazas(razasIDB) });
      }
      if (tipsIDB.length > 0) {
        set({ catalogTips: normalizarListaTips(tipsIDB) });
      }

      if (estaSinConexion()) return;

      const [dataRazas, dataTips] = await Promise.all([
        apiGet<{ ok: boolean; items: BreedItem[] }>('/catalog/razas'),
        apiGet<{ ok: boolean; recomendaciones: TipItem[] }>('/catalog/recomendaciones'),
      ]);

      if (dataRazas.ok && Array.isArray(dataRazas.items)) {
        const razasLimpias = normalizarListaRazas(dataRazas.items);
        set({ catalogRazas: razasLimpias });
        guardarJSON('ph_catalog_razas', razasLimpias);
        await guardarCatalogoRazasOffline(razasLimpias);
      }
      if (dataTips.ok && Array.isArray(dataTips.recomendaciones)) {
        const tipsLimpios = normalizarListaTips(dataTips.recomendaciones);
        set({ catalogTips: tipsLimpios });
        guardarJSON('ph_catalog_tips', tipsLimpios);
        await guardarCatalogoTipsOffline(tipsLimpios);
      }
    } catch {
      // Mantiene el catálogo en caché local (IndexedDB) si no hay conectividad
    }
  },

  obtenerTareasSugeridas: (species: string, breed: string) => {
    const { catalogRazas } = get();
    const porRaza = catalogRazas.find(
      (r) => r.name.toLowerCase() === breed.toLowerCase()
    );
    if (porRaza && porRaza.suggestedTasks.length > 0) {
      return porRaza.suggestedTasks;
    }

    const porEspecieExacta = catalogRazas.find(
      (r) => (r.species || '').toLowerCase() === species.toLowerCase()
    );
    if (porEspecieExacta && porEspecieExacta.suggestedTasks.length > 0) {
      return porEspecieExacta.suggestedTasks;
    }

    if (species === 'Gato') {
      return ['Servir alimento para gato', 'Renovar agua fresca', 'Limpiar caja de arena', 'Cepillar pelaje'];
    }
    if (species === 'Conejo') {
      return ['Rellenar heno fresco', 'Renovar agua del bebedero', 'Limpiar espacio y revisar dientes'];
    }
    if (species === 'Ave') {
      return ['Cambiar semillas y fruta', 'Lavar bebedero de agua', 'Limpiar bandeja de la jaula'];
    }
    if (species === 'Hámster' || species === 'Roedor') {
      return ['Servir mezcla de semillas', 'Revisar bebedero de agua', 'Limpiar rincón húmedo del sustrato'];
    }
    if (species === 'Cuyo') {
      return ['Heno fresco ilimitado', 'Verdura con Vitamina C', 'Renovar agua en bebedero'];
    }
    return ['Dar alimento balanceado', 'Renovar agua fresca', 'Paseo diario de 30 min', 'Cepillar pelaje'];
  },

  cargarDatos: async (ownerId?: string) => {
    const uid = obtenerUserIdActivo(ownerId);
    if (!uid) {
      set({ pets: [], tasks: [], medicalRecords: {} });
      await get().cargarCatalogo();
      return;
    }

    const clavePets = `ph_pets_${uid}`;
    const claveTasks = `ph_tasks_${uid}`;
    const claveMedical = `ph_medical_${uid}`;
    const fechaHoy = obtenerFechaHoyISO();

    // 1. Carga inmediata desde IndexedDB (con respaldo de localStorage si hubiera datos previos)
    const [petsCache, tasksCache, medicalCache] = await Promise.all([
      obtenerPetsOffline(uid),
      obtenerTasksOffline(uid),
      obtenerMedicalOffline(uid),
    ]);

    const petsIniciales = petsCache.length > 0 ? petsCache : leerJSON<Pet[]>(clavePets, []);
    const tasksIniciales =
      tasksCache.length > 0 ? tasksCache : leerJSON<Task[]>(claveTasks, []);
    const medicalInicial =
      Object.keys(medicalCache).length > 0
        ? medicalCache
        : leerJSON<Record<string, MedicalRecordItem[]>>(claveMedical, {});

    set({
      pets: petsIniciales,
      tasks: normalizarTareasPorDia(tasksIniciales, fechaHoy),
      medicalRecords: medicalInicial,
    });

    await actualizarContadorPendientes(uid);
    await get().cargarCatalogo();

    if (estaSinConexion()) {
      return;
    }

    try {
      // 2. Primero vacía y sincroniza en orden FIFO la cola Outbox hacia el backend
      await sincronizarColaPendiente(uid);

      // 3. Después descarga el estado fresco de MongoDB
      const [dataPets, dataTasks] = await Promise.all([
        apiGet<{ ok: boolean; pets: Pet[] }>('/pets'),
        apiGet<{ ok: boolean; tasks: Task[] }>(`/tasks?date=${fechaHoy}`),
      ]);

      // Acepta arreglos vacíos [] cuando la cuenta es nueva o se eliminó la última mascota
      if (dataPets.ok && Array.isArray(dataPets.pets)) {
        set({ pets: dataPets.pets });
        guardarJSON(clavePets, dataPets.pets);
        await guardarPetsOffline(uid, dataPets.pets);
      }
      if (dataTasks.ok && Array.isArray(dataTasks.tasks)) {
        set({ tasks: dataTasks.tasks });
        guardarJSON(claveTasks, dataTasks.tasks);
        await guardarTasksOffline(uid, dataTasks.tasks);
      }
    } catch {
      // Mantiene la caché de IndexedDB del usuario activo si falla la conexión
    }
  },

  agregarMascota: async (nueva, ownerId, customTasks) => {
    const uid = obtenerUserIdActivo(ownerId);
    const clavePets = uid ? `ph_pets_${uid}` : null;
    const claveTasks = uid ? `ph_tasks_${uid}` : null;

    const tareasElegidas =
      customTasks && customTasks.length > 0
        ? customTasks
        : get().obtenerTareasSugeridas(nueva.species, nueva.breed);

    const payload = {
      name: nueva.name,
      species: nueva.species,
      breed: nueva.breed,
      age: nueva.age,
      ageMonths: nueva.ageMonths ?? 0,
      ageMode: nueva.ageMode ?? 'years_months',
      gender: nueva.gender,
      characteristics: nueva.characteristics ?? '',
      imageUrl: nueva.imageUrl ?? '',
      customTasks: tareasElegidas,
    };

    const registrarMascotaOffline = async () => {
      if (!uid) return;
      const nuevoId = `temp_${Date.now()}`;
      const mascotaLocal: Pet = { ...nueva, _id: nuevoId };
      const nuevasTareasLocal: Task[] = tareasElegidas.map((titulo, idx) => ({
        _id: `${nuevoId}_t_${idx}`,
        title: titulo,
        isCompleted: false,
        lastCompletedDate: null,
        lastCompletedAt: null,
        nextDueAt: null,
        repeatType: titulo.toLowerCase().includes('agua') ? 'hours' : 'daily',
        intervalHours: 8,
        intervalMinutes: 0,
        repeatEveryDays: 1,
        scheduledTime: '08:00',
        iconType: detectarIcono(titulo),
        petId: { _id: nuevoId, name: nueva.name },
      }));

      const listaPets = [...get().pets, mascotaLocal];
      const listaTasks = [...get().tasks, ...nuevasTareasLocal];
      set({ pets: listaPets, tasks: listaTasks });
      if (clavePets) guardarJSON(clavePets, listaPets);
      if (claveTasks) guardarJSON(claveTasks, listaTasks);
      await Promise.all([
        guardarPetsOffline(uid, listaPets),
        guardarTasksOffline(uid, listaTasks),
        encolarOperacionOutbox({
          userId: uid,
          type: 'CREATE_PET',
          endpoint: '/pets',
          method: 'POST',
          payload,
          tempId: nuevoId,
          petId: nuevoId,
        }),
      ]);
      await actualizarContadorPendientes(uid);
    };

    if (estaSinConexion() && uid) {
      await registrarMascotaOffline();
      return;
    }

    try {
      const data = await apiPost<{ ok: boolean; pet: Pet }>('/pets', payload);
      if (data.ok && data.pet) {
        const nuevaLista = [...get().pets, data.pet];
        set({ pets: nuevaLista });
        if (clavePets) guardarJSON(clavePets, nuevaLista);
        if (uid) await guardarPetsOffline(uid, nuevaLista);
        await get().cargarDatos(uid ?? undefined);
      }
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError && uid) {
        await registrarMascotaOffline();
      }
    }
  },

  actualizarMascota: async (id, datos, ownerId) => {
    const uid = obtenerUserIdActivo(ownerId);
    const clavePets = uid ? `ph_pets_${uid}` : null;

    const payload = {
      name: datos.name,
      species: datos.species,
      breed: datos.breed,
      age: datos.age,
      ageMonths: datos.ageMonths ?? 0,
      ageMode: datos.ageMode ?? 'years_months',
      gender: datos.gender,
      characteristics: datos.characteristics ?? '',
      imageUrl: datos.imageUrl ?? '',
    };

    const actualizarMascotaOffline = async () => {
      if (!uid) return;
      const listaActualizada = get().pets.map((p) =>
        p._id === id ? { ...p, ...datos, _id: id } : p
      );
      set({ pets: listaActualizada });
      if (clavePets) guardarJSON(clavePets, listaActualizada);
      await Promise.all([
        guardarPetsOffline(uid, listaActualizada),
        encolarOperacionOutbox({
          userId: uid,
          type: 'UPDATE_PET',
          endpoint: `/pets/${id}`,
          method: 'PUT',
          payload,
          petId: id,
        }),
      ]);
      await actualizarContadorPendientes(uid);
    };

    if (estaSinConexion() && uid) {
      await actualizarMascotaOffline();
      return;
    }

    try {
      const data = await apiPut<{ ok: boolean; pet: Pet }>(`/pets/${id}`, payload);
      if (data.ok && data.pet) {
        const listaActualizada = get().pets.map((p) => (p._id === id ? data.pet : p));
        set({ pets: listaActualizada });
        if (clavePets) guardarJSON(clavePets, listaActualizada);
        if (uid) await guardarPetsOffline(uid, listaActualizada);
      }
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError && uid) {
        await actualizarMascotaOffline();
      }
    }
  },

  eliminarMascota: async (id, ownerId) => {
    const uid = obtenerUserIdActivo(ownerId);
    const clavePets = uid ? `ph_pets_${uid}` : null;
    const claveTasks = uid ? `ph_tasks_${uid}` : null;
    const claveMedical = uid ? `ph_medical_${uid}` : null;

    let encolarBorrado = estaSinConexion();

    if (!encolarBorrado) {
      try {
        await apiDelete<{ ok: boolean }>(`/pets/${id}`);
      } catch (error) {
        if (error instanceof ApiError && error.isNetworkError) {
          encolarBorrado = true;
        } else {
          return;
        }
      }
    }

    const listaPets = get().pets.filter((p) => p._id !== id);
    const listaTasks = get().tasks.filter((t) => {
      const pid = typeof t.petId === 'object' ? t.petId._id : t.petId;
      return pid !== id;
    });
    const registrosRestantes = { ...get().medicalRecords };
    delete registrosRestantes[id];

    set({ pets: listaPets, tasks: listaTasks, medicalRecords: registrosRestantes });
    if (clavePets) guardarJSON(clavePets, listaPets);
    if (claveTasks) guardarJSON(claveTasks, listaTasks);
    if (claveMedical) guardarJSON(claveMedical, registrosRestantes);

    if (uid) {
      await Promise.all([
        guardarPetsOffline(uid, listaPets),
        guardarTasksOffline(uid, listaTasks),
        guardarMedicalOffline(uid, registrosRestantes),
      ]);

      if (encolarBorrado) {
        await encolarOperacionOutbox({
          userId: uid,
          type: 'DELETE_PET',
          endpoint: `/pets/${id}`,
          method: 'DELETE',
          petId: id,
        });
        await actualizarContadorPendientes(uid);
      }
    }
  },

  agregarTarea: async (petId, petName, title, ownerId, schedule) => {
    const uid = obtenerUserIdActivo(ownerId);
    const claveTasks = uid ? `ph_tasks_${uid}` : null;
    const iconType = detectarIcono(title);
    const cfg: TaskScheduleConfig = {
      ...CONFIG_HORARIO_POR_DEFECTO,
      ...schedule,
    };
    const nextDueAt = calcularPrimerVencimiento(cfg);

    const payload = {
      petId,
      title: title.trim(),
      iconType,
      repeatType: cfg.repeatType,
      intervalHours: cfg.intervalHours,
      intervalMinutes: cfg.intervalMinutes,
      repeatEveryDays: cfg.repeatEveryDays,
      scheduledTime: cfg.scheduledTime,
      nextDueAt,
    };

    const registrarTareaOffline = async () => {
      if (!uid) return;
      const tempTaskId = `t_${Date.now()}`;
      const nuevaTarea: Task = {
        _id: tempTaskId,
        title: title.trim(),
        isCompleted: false,
        lastCompletedDate: null,
        lastCompletedAt: null,
        nextDueAt,
        repeatType: cfg.repeatType,
        intervalHours: cfg.intervalHours,
        intervalMinutes: cfg.intervalMinutes,
        repeatEveryDays: cfg.repeatEveryDays,
        scheduledTime: cfg.scheduledTime,
        iconType,
        petId: { _id: petId, name: petName },
      };
      const nuevaLista = [...get().tasks, nuevaTarea];
      set({ tasks: nuevaLista });
      if (claveTasks) guardarJSON(claveTasks, nuevaLista);
      await Promise.all([
        guardarTasksOffline(uid, nuevaLista),
        encolarOperacionOutbox({
          userId: uid,
          type: 'CREATE_TASK',
          endpoint: '/tasks',
          method: 'POST',
          payload,
          tempId: tempTaskId,
          petId,
        }),
      ]);
      await actualizarContadorPendientes(uid);
    };

    if (estaSinConexion() && uid) {
      await registrarTareaOffline();
      return;
    }

    try {
      const data = await apiPost<{ ok: boolean; task: Task }>('/tasks', payload);
      if (data.ok && data.task) {
        const nuevaLista = [...get().tasks, data.task];
        set({ tasks: nuevaLista });
        if (claveTasks) guardarJSON(claveTasks, nuevaLista);
        if (uid) await guardarTasksOffline(uid, nuevaLista);
      }
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError && uid) {
        await registrarTareaOffline();
      }
    }
  },

  actualizarTarea: async (id, datos, ownerId) => {
    const uid = obtenerUserIdActivo(ownerId);
    const claveTasks = uid ? `ph_tasks_${uid}` : null;
    const tareaActual = get().tasks.find((t) => t._id === id);
    if (!tareaActual) return;

    const cfg: TaskScheduleConfig = {
      repeatType: datos.repeatType ?? tareaActual.repeatType ?? 'daily',
      intervalHours: datos.intervalHours ?? tareaActual.intervalHours ?? 8,
      intervalMinutes: datos.intervalMinutes ?? tareaActual.intervalMinutes ?? 0,
      repeatEveryDays: datos.repeatEveryDays ?? tareaActual.repeatEveryDays ?? 1,
      scheduledTime: datos.scheduledTime ?? tareaActual.scheduledTime ?? '08:00',
    };

    const baseFecha = tareaActual.lastCompletedAt
      ? new Date(tareaActual.lastCompletedAt)
      : new Date();
    const nuevoNextDueAt = tareaActual.isCompleted
      ? calcularProximoVencimientoAlCompletar(cfg, baseFecha)
      : calcularPrimerVencimiento(cfg);

    const nuevoTitulo = datos.title !== undefined ? datos.title.trim() : tareaActual.title;
    const nuevoIcono = datos.title !== undefined ? detectarIcono(nuevoTitulo) : tareaActual.iconType;

    const payload = {
      title: nuevoTitulo,
      iconType: nuevoIcono,
      repeatType: cfg.repeatType,
      intervalHours: cfg.intervalHours,
      intervalMinutes: cfg.intervalMinutes,
      repeatEveryDays: cfg.repeatEveryDays,
      scheduledTime: cfg.scheduledTime,
      nextDueAt: nuevoNextDueAt,
    };

    const listaOpt = get().tasks.map((t) =>
      t._id === id
        ? {
            ...t,
            ...payload,
          }
        : t
    );
    set({ tasks: listaOpt });
    if (claveTasks) guardarJSON(claveTasks, listaOpt);
    if (uid) await guardarTasksOffline(uid, listaOpt);

    const encolarUpdateOffline = async () => {
      if (!uid || id.startsWith('temp_') || id.startsWith('t_')) return;
      await encolarOperacionOutbox({
        userId: uid,
        type: 'UPDATE_TASK',
        endpoint: `/tasks/${id}`,
        method: 'PUT',
        payload,
      });
      await actualizarContadorPendientes(uid);
    };

    if (estaSinConexion() && uid) {
      await encolarUpdateOffline();
      return;
    }

    try {
      const data = await apiPut<{ ok: boolean; task: Task }>(`/tasks/${id}`, payload);
      if (data.ok && data.task) {
        const sincronizada = get().tasks.map((t) => (t._id === id ? data.task : t));
        set({ tasks: sincronizada });
        if (claveTasks) guardarJSON(claveTasks, sincronizada);
        if (uid) await guardarTasksOffline(uid, sincronizada);
      }
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError && uid) {
        await encolarUpdateOffline();
      }
    }
  },

  toggleTarea: async (id, ownerId) => {
    const uid = obtenerUserIdActivo(ownerId);
    const claveTasks = uid ? `ph_tasks_${uid}` : null;
    const estadoPrevio = get().tasks;
    const tareaObjetivo = estadoPrevio.find((t) => t._id === id);
    if (!tareaObjetivo) return;

    const fechaHoy = obtenerFechaHoyISO();
    const ahora = new Date();
    const completadaAhora = !tareaObjetivo.isCompleted;

    const cfgActual: TaskScheduleConfig = {
      repeatType: tareaObjetivo.repeatType || 'daily',
      intervalHours: tareaObjetivo.intervalHours ?? 8,
      intervalMinutes: tareaObjetivo.intervalMinutes ?? 0,
      repeatEveryDays: tareaObjetivo.repeatEveryDays ?? 1,
      scheduledTime: tareaObjetivo.scheduledTime || '08:00',
    };

    const nuevoLastCompletedAt = completadaAhora ? ahora.toISOString() : null;
    const nuevoNextDueAt = completadaAhora
      ? calcularProximoVencimientoAlCompletar(cfgActual, ahora)
      : calcularPrimerVencimiento(cfgActual, ahora);

    const payloadPatch = {
      isCompleted: completadaAhora,
      date: fechaHoy,
      lastCompletedAt: nuevoLastCompletedAt,
      nextDueAt: nuevoNextDueAt,
    };

    const nuevaLista = estadoPrevio.map((t) =>
      t._id === id
        ? {
            ...t,
            isCompleted: completadaAhora,
            lastCompletedDate: completadaAhora ? fechaHoy : null,
            lastCompletedAt: nuevoLastCompletedAt,
            nextDueAt: nuevoNextDueAt,
          }
        : t
    );
    set({ tasks: nuevaLista });
    if (claveTasks) guardarJSON(claveTasks, nuevaLista);
    if (uid) await guardarTasksOffline(uid, nuevaLista);

    const encolarToggleOffline = async () => {
      if (!uid || id.startsWith('temp_') || id.startsWith('t_')) return;
      await encolarOperacionOutbox({
        userId: uid,
        type: 'TOGGLE_TASK',
        endpoint: `/tasks/${id}?date=${fechaHoy}`,
        method: 'PATCH',
        payload: payloadPatch,
      });
      await actualizarContadorPendientes(uid);
    };

    if (estaSinConexion() && uid) {
      await encolarToggleOffline();
      return;
    }

    try {
      const data = await apiPatch<{ ok: boolean; task: Task }>(
        `/tasks/${id}?date=${fechaHoy}`,
        payloadPatch
      );
      if (data.ok && data.task) {
        const sincronizada = get().tasks.map((t) => (t._id === id ? data.task : t));
        set({ tasks: sincronizada });
        if (claveTasks) guardarJSON(claveTasks, sincronizada);
        if (uid) await guardarTasksOffline(uid, sincronizada);
      }
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError && uid) {
        await encolarToggleOffline();
      } else {
        set({ tasks: estadoPrevio });
        if (claveTasks) guardarJSON(claveTasks, estadoPrevio);
        if (uid) await guardarTasksOffline(uid, estadoPrevio);
      }
    }
  },

  reactivarTareaPorHorario: async (id, ownerId) => {
    const uid = obtenerUserIdActivo(ownerId);
    const claveTasks = uid ? `ph_tasks_${uid}` : null;
    const fechaHoy = obtenerFechaHoyISO();

    const nuevaLista = get().tasks.map((t) =>
      t._id === id
        ? {
            ...t,
            isCompleted: false,
            lastCompletedDate: null,
            nextDueAt: null,
          }
        : t
    );
    set({ tasks: nuevaLista });
    if (claveTasks) guardarJSON(claveTasks, nuevaLista);
    if (uid) await guardarTasksOffline(uid, nuevaLista);

    if (estaSinConexion() || id.startsWith('temp_') || id.startsWith('t_')) return;

    try {
      await apiPatch<{ ok: boolean; task: Task }>(`/tasks/${id}?date=${fechaHoy}`, {
        isCompleted: false,
        date: fechaHoy,
        nextDueAt: null,
      });
    } catch {
      // Mantiene el estado reactivado localmente
    }
  },

  eliminarTarea: async (id, ownerId) => {
    const uid = obtenerUserIdActivo(ownerId);
    const claveTasks = uid ? `ph_tasks_${uid}` : null;
    const estadoPrevio = get().tasks;

    const nuevaLista = estadoPrevio.filter((t) => t._id !== id);
    set({ tasks: nuevaLista });
    if (claveTasks) guardarJSON(claveTasks, nuevaLista);
    if (uid) await guardarTasksOffline(uid, nuevaLista);

    const encolarEliminacionTareaOffline = async () => {
      if (!uid || id.startsWith('temp_') || id.startsWith('t_')) return;
      await encolarOperacionOutbox({
        userId: uid,
        type: 'DELETE_TASK',
        endpoint: `/tasks/${id}`,
        method: 'DELETE',
      });
      await actualizarContadorPendientes(uid);
    };

    if (estaSinConexion() && uid) {
      await encolarEliminacionTareaOffline();
      return;
    }

    try {
      await apiDelete<{ ok: boolean }>(`/tasks/${id}`);
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError && uid) {
        await encolarEliminacionTareaOffline();
      } else {
        set({ tasks: estadoPrevio });
        if (claveTasks) guardarJSON(claveTasks, estadoPrevio);
        if (uid) await guardarTasksOffline(uid, estadoPrevio);
      }
    }
  },

  cargarRegistrosMedicos: async (petId) => {
    const uid = obtenerUserIdActivo();
    const claveMedical = uid ? `ph_medical_${uid}` : null;

    if (uid) {
      const cacheIDB = await obtenerMedicalOffline(uid);
      if (cacheIDB[petId]) {
        set({ medicalRecords: { ...get().medicalRecords, [petId]: cacheIDB[petId] } });
      }
    }

    if (estaSinConexion()) return;

    try {
      if (uid) {
        await sincronizarColaPendiente(uid);
      }
      const data = await apiGet<{ ok: boolean; records: MedicalRecordItem[] }>(
        `/medical/${petId}`
      );
      // Acepta arreglos vacíos [] sin inyectar registros ficticios
      if (data.ok && Array.isArray(data.records)) {
        const actualizado = { ...get().medicalRecords, [petId]: data.records };
        set({ medicalRecords: actualizado });
        if (claveMedical) guardarJSON(claveMedical, actualizado);
        if (uid) await guardarMedicalOffline(uid, actualizado);
      }
    } catch {
      // Mantiene registros en caché local (IndexedDB) si no hay conexión
    }
  },

  agregarRegistroMedico: async (petId, type, date, notes) => {
    const uid = obtenerUserIdActivo();
    const claveMedical = uid ? `ph_medical_${uid}` : null;
    const payload = {
      petId,
      type,
      date,
      notes: notes ?? '',
    };

    const registrarMedicoOffline = async () => {
      if (!uid) return;
      const tempMedId = `med_${Date.now()}`;
      const nuevo: MedicalRecordItem = {
        _id: tempMedId,
        type,
        date,
        notes,
        petId,
      };
      const previos = get().medicalRecords[petId] || [];
      const actualizado = { ...get().medicalRecords, [petId]: [nuevo, ...previos] };
      set({ medicalRecords: actualizado });
      if (claveMedical) guardarJSON(claveMedical, actualizado);
      await Promise.all([
        guardarMedicalOffline(uid, actualizado),
        encolarOperacionOutbox({
          userId: uid,
          type: 'CREATE_MEDICAL',
          endpoint: '/medical',
          method: 'POST',
          payload,
          tempId: tempMedId,
          petId,
        }),
      ]);
      await actualizarContadorPendientes(uid);
    };

    if (estaSinConexion() && uid) {
      await registrarMedicoOffline();
      return;
    }

    try {
      const data = await apiPost<{ ok: boolean; record: MedicalRecordItem }>('/medical', payload);
      if (data.ok && data.record) {
        const previos = get().medicalRecords[petId] || [];
        const actualizado = { ...get().medicalRecords, [petId]: [data.record, ...previos] };
        set({ medicalRecords: actualizado });
        if (claveMedical) guardarJSON(claveMedical, actualizado);
        if (uid) await guardarMedicalOffline(uid, actualizado);
      }
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError && uid) {
        await registrarMedicoOffline();
      }
    }
  },

  eliminarRegistroMedico: async (petId, recordId) => {
    const uid = obtenerUserIdActivo();
    const claveMedical = uid ? `ph_medical_${uid}` : null;

    let encolarBorrado = estaSinConexion();
    if (!encolarBorrado) {
      try {
        await apiDelete<{ ok: boolean }>(`/medical/${recordId}`);
      } catch (error) {
        if (error instanceof ApiError && error.isNetworkError) {
          encolarBorrado = true;
        } else {
          return;
        }
      }
    }

    const previos = get().medicalRecords[petId] || [];
    const actualizado = {
      ...get().medicalRecords,
      [petId]: previos.filter((r) => r._id !== recordId),
    };
    set({ medicalRecords: actualizado });
    if (claveMedical) guardarJSON(claveMedical, actualizado);
    if (uid) {
      await guardarMedicalOffline(uid, actualizado);
      if (encolarBorrado && !recordId.startsWith('med_')) {
        await encolarOperacionOutbox({
          userId: uid,
          type: 'DELETE_MEDICAL',
          endpoint: `/medical/${recordId}`,
          method: 'DELETE',
          petId,
        });
        await actualizarContadorPendientes(uid);
      }
    }
  },

  agregarRazaCatalogo: async (nueva) => {
    const data = await apiPost<{ ok: boolean; item: BreedItem }>('/catalog/razas', nueva);
    if (data.ok && data.item) {
      const nuevaLista = [...get().catalogRazas, data.item];
      set({ catalogRazas: nuevaLista });
      guardarJSON('ph_catalog_razas', nuevaLista);
      await guardarCatalogoRazasOffline(nuevaLista);
    }
  },

  actualizarRazaCatalogo: async (id, datos) => {
    const data = await apiPut<{ ok: boolean; item: BreedItem }>(
      `/catalog/razas/${id}`,
      datos
    );
    if (data.ok && data.item) {
      const nuevaLista = get().catalogRazas.map((r) => (r._id === id ? data.item : r));
      set({ catalogRazas: nuevaLista });
      guardarJSON('ph_catalog_razas', nuevaLista);
      await guardarCatalogoRazasOffline(nuevaLista);
    }
  },

  eliminarRazaCatalogo: async (id) => {
    const data = await apiDelete<{ ok: boolean }>(`/catalog/razas/${id}`);
    if (data.ok) {
      const nuevaLista = get().catalogRazas.filter((r) => r._id !== id);
      set({ catalogRazas: nuevaLista });
      guardarJSON('ph_catalog_razas', nuevaLista);
      await guardarCatalogoRazasOffline(nuevaLista);
    }
  },

  agregarTipCatalogo: async (nuevo) => {
    const data = await apiPost<{ ok: boolean; tip: TipItem }>(
      '/catalog/recomendaciones',
      nuevo
    );
    if (data.ok && data.tip) {
      const nuevaLista = [...get().catalogTips, data.tip];
      set({ catalogTips: nuevaLista });
      guardarJSON('ph_catalog_tips', nuevaLista);
      await guardarCatalogoTipsOffline(nuevaLista);
    }
  },

  actualizarTipCatalogo: async (id, datos) => {
    const data = await apiPut<{ ok: boolean; tip: TipItem }>(
      `/catalog/recomendaciones/${id}`,
      datos
    );
    if (data.ok && data.tip) {
      const nuevaLista = get().catalogTips.map((t) => (t._id === id ? data.tip : t));
      set({ catalogTips: nuevaLista });
      guardarJSON('ph_catalog_tips', nuevaLista);
      await guardarCatalogoTipsOffline(nuevaLista);
    }
  },

  eliminarTipCatalogo: async (id) => {
    const data = await apiDelete<{ ok: boolean }>(`/catalog/recomendaciones/${id}`);
    if (data.ok) {
      const nuevaLista = get().catalogTips.filter((t) => t._id !== id);
      set({ catalogTips: nuevaLista });
      guardarJSON('ph_catalog_tips', nuevaLista);
      await guardarCatalogoTipsOffline(nuevaLista);
    }
  },
}));

// Reconexión automática: vacía la cola Outbox en orden FIFO y recarga desde MongoDB al volver la red
registrarManejadorReconexion(() => {
  const uid = obtenerUserIdActivo();
  if (uid) {
    void usePetStore.getState().cargarDatos(uid);
  }
});
