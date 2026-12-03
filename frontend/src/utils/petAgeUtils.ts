export type AgeMode = 'years_months' | 'months_only';

export interface EspecieOpcion {
  value: string;
  label: string;
  category: 'Perros' | 'Gatos' | 'Otros';
}

export const ESPECIES_CATALOGO: EspecieOpcion[] = [
  { value: 'Perro', label: 'Perro', category: 'Perros' },
  { value: 'Gato', label: 'Gato', category: 'Gatos' },
  { value: 'Conejo', label: 'Conejo', category: 'Otros' },
  { value: 'Ave', label: 'Ave doméstica / Ornamental', category: 'Otros' },
  { value: 'Hámster', label: 'Hámster', category: 'Otros' },
  { value: 'Cuyo', label: 'Cuyo / Cobaya', category: 'Otros' },
  { value: 'Roedor', label: 'Chinchilla / Otro roedor', category: 'Otros' },
  { value: 'Hurón', label: 'Hurón', category: 'Otros' },
  { value: 'Tortuga', label: 'Tortuga', category: 'Otros' },
  { value: 'Reptil', label: 'Reptil / Anfibio (Legal)', category: 'Otros' },
  { value: 'Pez', label: 'Pez / Acuario', category: 'Otros' },
  { value: 'Caballo', label: 'Caballo / Equino', category: 'Otros' },
  { value: 'Granja', label: 'Animal de Granja / Traspatio', category: 'Otros' },
  { value: 'Exótico', label: 'Exótico Legal (UMA / PIMVS)', category: 'Otros' },
];

// Infiere con precisión la especie de una raza del catálogo (incluso en caché offline previa)
export const inferirEspecieRazaFrontend = (
  category: 'Perros' | 'Gatos' | 'Otros',
  speciesExplicita?: string | null,
  name = '',
  desc = ''
): string => {
  const spLimpia = String(speciesExplicita || '').trim();
  if (spLimpia && ESPECIES_CATALOGO.some((e) => e.value === spLimpia)) {
    return spLimpia;
  }

  if (category === 'Perros') return 'Perro';
  if (category === 'Gatos') return 'Gato';

  const n = name.toLowerCase();
  const d = desc.toLowerCase();

  if (n.includes('conejo')) return 'Conejo';
  if (n.includes('cuyo') || n.includes('cobaya')) return 'Cuyo';
  if (n.includes('hámster') || n.includes('hamster')) return 'Hámster';
  if (
    n.includes('chinchilla') ||
    n.includes('jerbo') ||
    n.includes('rata') ||
    n.includes('degú') ||
    n.includes('degu')
  ) {
    return 'Roedor';
  }
  if (n.includes('hurón') || n.includes('huron')) return 'Hurón';
  if (n.includes('tortuga')) return 'Tortuga';
  if (n.includes('caballo') || n.includes('pony') || n.includes('burro') || n.includes('yegua')) {
    return 'Caballo';
  }
  if (
    n.includes('vaca') ||
    n.includes('ganado') ||
    n.includes('cabra') ||
    n.includes('oveja') ||
    n.includes('mini pig') ||
    n.includes('cerdo') ||
    n.includes('alpaca') ||
    n.includes('llama') ||
    n.includes('gallina') ||
    n.includes('codorniz') ||
    n.includes('pato') ||
    n.includes('ganso') ||
    n.includes('pavo') ||
    n.includes('abeja')
  ) {
    return 'Granja';
  }
  if (
    n.includes('canario') ||
    n.includes('periquito') ||
    n.includes('cacatúa') ||
    n.includes('cacatua') ||
    n.includes('ninfa') ||
    n.includes('agapornis') ||
    n.includes('diamante') ||
    n.includes('conuro') ||
    n.includes('loro') ||
    n.includes('paloma') ||
    n.startsWith('ave')
  ) {
    return 'Ave';
  }
  if (
    n.includes('pez') ||
    n.includes('peces') ||
    n.includes('betta') ||
    n.includes('goldfish') ||
    n.includes('koi') ||
    n.includes('guppy') ||
    n.includes('camarón') ||
    n.includes('camaron')
  ) {
    return 'Pez';
  }
  if (
    n.includes('gecko') ||
    n.includes('dragón') ||
    n.includes('dragon') ||
    n.includes('camaleón') ||
    n.includes('camaleon') ||
    n.includes('pitón') ||
    n.includes('piton') ||
    n.includes('serpiente') ||
    n.includes('rana') ||
    n.includes('ajolote') ||
    n.includes('reptil')
  ) {
    return 'Reptil';
  }
  if (
    n.includes('erizo') ||
    n.includes('petauro') ||
    n.includes('tarántula') ||
    n.includes('tarantula')
  ) {
    return 'Exótico';
  }

  if (d.includes('ave cantora') || d.includes('psitácido')) return 'Ave';
  if (d.includes('granja') || d.includes('traspatio')) return 'Granja';
  if (d.includes('reptil') || d.includes('anfibio')) return 'Reptil';
  if (d.includes('acuario')) return 'Pez';

  return 'Exótico';
};

// Formatea de manera clara la edad de la mascota ("2 años y 4 meses", "5 meses", "1 año", etc.)
export const formatearEdadMascota = (pet: {
  age?: number | null;
  ageMonths?: number | null;
  ageMode?: AgeMode | null;
}): string => {
  const anios = Math.max(0, Math.floor(Number(pet.age ?? 0) || 0));
  const meses = Math.max(0, Math.floor(Number(pet.ageMonths ?? 0) || 0));

  if (pet.ageMode === 'months_only' || (anios === 0 && meses > 0)) {
    const mesesTotales = pet.ageMode === 'months_only' && anios > 0 ? anios * 12 + meses : meses;
    if (mesesTotales <= 0) return 'Menos de 1 mes';
    return `${mesesTotales} ${mesesTotales === 1 ? 'mes' : 'meses'}`;
  }

  if (anios === 0 && meses === 0) {
    return 'Menos de 1 mes';
  }

  const textoAnios = `${anios} ${anios === 1 ? 'año' : 'años'}`;
  if (meses === 0) {
    return textoAnios;
  }

  const textoMeses = `${meses} ${meses === 1 ? 'mes' : 'meses'}`;
  return `${textoAnios} y ${textoMeses}`;
};
