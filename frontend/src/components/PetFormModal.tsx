import { useState, useRef, useEffect, type FormEvent, type ChangeEvent } from 'react';
import { Camera, Upload, Trash2, Plus, X } from 'lucide-react';
import ModalVentana from './ModalVentana';
import PetAvatar from './PetAvatar';
import { comprimirImagenMultimedia } from '../utils/imageUtils';
import {
  ESPECIES_CATALOGO,
  inferirEspecieRazaFrontend,
  formatearEdadMascota,
  type AgeMode,
} from '../utils/petAgeUtils';
import { usePetStore, type Pet, type BreedItem } from '../store/usePetStore';
import { useAuthStore } from '../store/useAuthStore';

interface PetFormModalProps {
  abierto: boolean;
  onCerrar: () => void;
  mascotaEditar?: Pet | null;
}

export default function PetFormModal({ abierto, onCerrar, mascotaEditar }: PetFormModalProps) {
  if (!abierto) return null;

  return (
    <ModalVentana
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={mascotaEditar ? `Editar a ${mascotaEditar.name}` : 'Agregar mascota'}
      subtitulo="Personaliza su especie exacta, edad, foto e indicaciones"
    >
      <FormularioMascotaInterno
        key={mascotaEditar?._id || 'nueva_mascota'}
        onCerrar={onCerrar}
        mascotaEditar={mascotaEditar}
      />
    </ModalVentana>
  );
}

const obtenerRazasPorEspecie = (catalogo: BreedItem[], especieSeleccionada: string): BreedItem[] =>
  catalogo.filter((r) => {
    const espRaza =
      r.species || inferirEspecieRazaFrontend(r.category, r.species, r.name, r.desc);
    if (especieSeleccionada === 'Otro') {
      return r.category === 'Otros';
    }
    return espRaza.toLowerCase() === especieSeleccionada.toLowerCase();
  });

function FormularioMascotaInterno({
  onCerrar,
  mascotaEditar,
}: {
  onCerrar: () => void;
  mascotaEditar?: Pet | null;
}) {
  const user = useAuthStore((state) => state.user);
  const {
    catalogRazas,
    cargarCatalogo,
    obtenerTareasSugeridas,
    agregarMascota,
    actualizarMascota,
  } = usePetStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const modoEdadInicial: AgeMode =
    mascotaEditar?.ageMode === 'months_only' ||
    (mascotaEditar !== null &&
      mascotaEditar !== undefined &&
      mascotaEditar.age === 0 &&
      (mascotaEditar.ageMonths ?? 0) > 0)
      ? 'months_only'
      : 'years_months';

  const [name, setName] = useState(mascotaEditar?.name || '');
  const [species, setSpecies] = useState(mascotaEditar?.species || 'Perro');
  const [breed, setBreed] = useState(mascotaEditar?.breed || 'Golden Retriever');

  // Estados de edad flexible: "Años y meses" o "Solo meses"
  const [ageMode, setAgeMode] = useState<AgeMode>(modoEdadInicial);
  const [ageYears, setAgeYears] = useState(
    mascotaEditar ? String(mascotaEditar.age ?? 0) : '1'
  );
  const [ageMonths, setAgeMonths] = useState(() => {
    if (!mascotaEditar) return '0';
    if (modoEdadInicial === 'months_only' && mascotaEditar.age > 0) {
      return String(mascotaEditar.age * 12 + (mascotaEditar.ageMonths ?? 0));
    }
    return String(mascotaEditar.ageMonths ?? 0);
  });

  const [gender, setGender] = useState(mascotaEditar?.gender || 'Hembra');
  const [characteristics, setCharacteristics] = useState(mascotaEditar?.characteristics || '');
  const [imageUrl, setImageUrl] = useState(mascotaEditar?.imageUrl || '');
  const [nombreArchivo, setNombreArchivo] = useState('');
  const [errorImagen, setErrorImagen] = useState('');
  const [tareasPersonalizadas, setTareasPersonalizadas] = useState<string[]>(() =>
    mascotaEditar ? [] : obtenerTareasSugeridas('Perro', 'Golden Retriever')
  );
  const [nuevaTareaTexto, setNuevaTareaTexto] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    cargarCatalogo();
  }, [cargarCatalogo]);

  // Filtra estrictamente las razas/variedades que pertenecen a la especie elegida
  const razasDisponibles = obtenerRazasPorEspecie(catalogRazas, species);

  const handleSpeciesChange = (nuevaEspecie: string) => {
    setSpecies(nuevaEspecie);
    const candidatos = obtenerRazasPorEspecie(catalogRazas, nuevaEspecie);
    const primeraRaza = candidatos[0];
    const nuevaRaza = primeraRaza ? primeraRaza.name : `Otra variedad (${nuevaEspecie})`;
    setBreed(nuevaRaza);
    if (!mascotaEditar) {
      setTareasPersonalizadas(obtenerTareasSugeridas(nuevaEspecie, nuevaRaza));
    }
  };

  const handleBreedChange = (nuevaRaza: string) => {
    setBreed(nuevaRaza);
    if (!mascotaEditar) {
      setTareasPersonalizadas(obtenerTareasSugeridas(species, nuevaRaza));
    }
  };

  const cambiarModoEdad = (nuevoModo: AgeMode) => {
    if (nuevoModo === ageMode) return;
    if (nuevoModo === 'months_only') {
      const totalMeses =
        Math.max(0, Number(ageYears) || 0) * 12 + Math.max(0, Number(ageMonths) || 0);
      setAgeYears('0');
      setAgeMonths(String(totalMeses > 0 ? totalMeses : 3));
    } else {
      const mesesActuales = Math.max(0, Number(ageMonths) || 0);
      setAgeYears(String(Math.floor(mesesActuales / 12)));
      setAgeMonths(String(mesesActuales % 12));
    }
    setAgeMode(nuevoModo);
  };

  const manejarSeleccionImagen = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setErrorImagen('');
    try {
      const base64 = await comprimirImagenMultimedia(archivo);
      setNombreArchivo(archivo.name);
      setImageUrl(base64);
    } catch (err) {
      setNombreArchivo('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setErrorImagen(
        err instanceof Error ? err.message : 'No se pudo procesar la imagen seleccionada.'
      );
    }
  };

  const quitarImagenSeleccionada = () => {
    setImageUrl('');
    setNombreArchivo('');
    setErrorImagen('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const agregarTareaALista = () => {
    if (!nuevaTareaTexto.trim()) return;
    setTareasPersonalizadas([...tareasPersonalizadas, nuevaTareaTexto.trim()]);
    setNuevaTareaTexto('');
  };

  const quitarTareaDeLista = (idx: number) => {
    setTareasPersonalizadas(tareasPersonalizadas.filter((_, i) => i !== idx));
  };

  const aniosCalc =
    ageMode === 'months_only' ? 0 : Math.min(50, Math.max(0, Math.floor(Number(ageYears) || 0)));
  const mesesCalc =
    ageMode === 'months_only'
      ? Math.min(600, Math.max(0, Math.floor(Number(ageMonths) || 0)))
      : Math.min(11, Math.max(0, Math.floor(Number(ageMonths) || 0)));

  const textoVistaPreviaEdad = formatearEdadMascota({
    age: aniosCalc,
    ageMonths: mesesCalc,
    ageMode,
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setGuardando(true);
    const datosMascota = {
      name: name.trim(),
      species,
      breed,
      age: aniosCalc,
      ageMonths: mesesCalc,
      ageMode,
      gender,
      characteristics: characteristics.trim(),
      imageUrl: imageUrl.trim(),
    };

    if (mascotaEditar) {
      await actualizarMascota(mascotaEditar._id, datosMascota, user?.id);
    } else {
      await agregarMascota(datosMascota, user?.id, tareasPersonalizadas);
    }

    setGuardando(false);
    onCerrar();
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={manejarSeleccionImagen}
        className="hidden"
      />

      <div className="flex flex-col items-center mb-5">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="relative w-24 h-24 rounded-full shadow-xs border-4 border-white cursor-pointer group"
          title="Seleccionar foto desde tu dispositivo"
        >
          <PetAvatar
            imageUrl={imageUrl}
            name={name || species}
            species={species}
            className="w-full h-full rounded-full"
            iconSize={52}
            showLabel={!imageUrl}
          />
          <div className="absolute bottom-1 right-1 bg-white p-1.5 rounded-full shadow-md border border-gray-100">
            <Camera size={15} className="text-green-700" />
          </div>
        </button>

        <div className="flex items-center gap-2 mt-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 text-xs font-semibold text-green-700 bg-green-50 hover:bg-green-100 px-3.5 py-2 rounded-full border border-green-200 transition-colors cursor-pointer"
          >
            <Upload size={14} />
            <span>{imageUrl ? 'Cambiar foto' : 'Seleccionar de multimedia'}</span>
          </button>

          {imageUrl && (
            <button
              type="button"
              onClick={quitarImagenSeleccionada}
              className="flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 px-3 py-2 rounded-full border border-red-100 transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Quitar foto</span>
            </button>
          )}
        </div>

        <p className="text-[11px] text-gray-400 mt-1.5 text-center">
          {nombreArchivo
            ? `Archivo optimizado: ${nombreArchivo}`
            : imageUrl
              ? 'Al quitar la foto se mostrará una silueta limpia sin imágenes genéricas'
              : 'Formatos JPG, PNG o WebP (máx. 10 MB • compresión automática WebP)'}
        </p>

        {errorImagen && (
          <p
            role="alert"
            className="mt-2 w-full bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-3 py-2 rounded-xl text-center"
          >
            {errorImagen}
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Nombre</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Luna"
            className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 focus:border-green-600 focus:outline-none text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Especie</label>
            <select
              value={species}
              onChange={(e) => handleSpeciesChange(e.target.value)}
              className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 focus:border-green-600 focus:outline-none text-sm"
            >
              {ESPECIES_CATALOGO.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
              {!ESPECIES_CATALOGO.some((op) => op.value === species) && (
                <option value={species}>{species}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Raza o Variedad ({razasDisponibles.length})
            </label>
            <select
              value={breed}
              onChange={(e) => handleBreedChange(e.target.value)}
              className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 focus:border-green-600 focus:outline-none text-sm"
            >
              {razasDisponibles.map((r) => (
                <option key={r._id} value={r.name}>
                  {r.name}
                </option>
              ))}
              {!razasDisponibles.some((r) => r.name === breed) && breed && (
                <option value={breed}>{breed}</option>
              )}
              <option value={`Otra variedad (${species})`}>
                Mestizo / Otra variedad de {species}
              </option>
            </select>
          </div>
        </div>

        {/* Bloque de Edad flexible: Años y meses | Solo meses */}
        <div className="bg-gray-50/80 border border-gray-200/80 rounded-2xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-gray-700">
              Edad • <span className="text-green-700 font-bold">{textoVistaPreviaEdad}</span>
            </label>
            <div className="inline-flex bg-white p-0.5 rounded-full border border-gray-200">
              <button
                type="button"
                onClick={() => cambiarModoEdad('years_months')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  ageMode === 'years_months'
                    ? 'bg-green-700 text-white'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Años y meses
              </button>
              <button
                type="button"
                onClick={() => cambiarModoEdad('months_only')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  ageMode === 'months_only'
                    ? 'bg-green-700 text-white'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Solo meses
              </button>
            </div>
          </div>

          {ageMode === 'years_months' ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex bg-white rounded-xl border border-gray-200 overflow-hidden focus-within:border-green-600">
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={ageYears}
                  onChange={(e) => setAgeYears(e.target.value)}
                  aria-label="Edad en años"
                  className="w-full p-2 bg-transparent text-center focus:outline-none text-sm font-semibold"
                />
                <span className="flex items-center px-3 text-xs text-gray-500 bg-gray-50 border-l border-gray-200">
                  años
                </span>
              </div>

              <div className="flex bg-white rounded-xl border border-gray-200 overflow-hidden focus-within:border-green-600">
                <input
                  type="number"
                  min="0"
                  max="11"
                  value={ageMonths}
                  onChange={(e) => setAgeMonths(e.target.value)}
                  aria-label="Meses adicionales"
                  className="w-full p-2 bg-transparent text-center focus:outline-none text-sm font-semibold"
                />
                <span className="flex items-center px-3 text-xs text-gray-500 bg-gray-50 border-l border-gray-200">
                  meses
                </span>
              </div>
            </div>
          ) : (
            <div className="flex bg-white rounded-xl border border-gray-200 overflow-hidden focus-within:border-green-600">
              <input
                type="number"
                min="0"
                max="120"
                value={ageMonths}
                onChange={(e) => setAgeMonths(e.target.value)}
                aria-label="Edad total en meses"
                className="w-full p-2 bg-transparent text-center focus:outline-none text-sm font-semibold"
              />
              <span className="flex items-center px-4 text-xs text-gray-500 bg-gray-50 border-l border-gray-200">
                meses de edad
              </span>
            </div>
          )}
        </div>

        {/* Selector de Sexo */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Sexo</label>
          <div className="flex gap-2">
            {(['Macho', 'Hembra'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className={`flex-1 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  gender === g
                    ? 'bg-green-50 border-green-600 text-green-800'
                    : 'border-gray-200 text-gray-500 bg-gray-50'
                }`}
              >
                {g === 'Macho' ? '♂ Macho' : '♀ Hembra'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Indicaciones o características propias (pelaje, dieta, alergias, conducta)
          </label>
          <textarea
            rows={2}
            value={characteristics}
            onChange={(e) => setCharacteristics(e.target.value)}
            placeholder="Ej. Pelaje largo, sensible al calor, dieta sin pollo..."
            className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 focus:border-green-600 focus:outline-none text-xs resize-none"
          />
        </div>

        {!mascotaEditar && (
          <div className="pt-2 border-t border-gray-100">
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Tareas iniciales para {species} ({breed})
            </label>
            <div className="space-y-1.5 mb-2.5 max-h-36 overflow-y-auto pr-1">
              {tareasPersonalizadas.map((tarea, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between bg-green-50/70 border border-green-100 px-3 py-1.5 rounded-xl text-xs text-green-900"
                >
                  <span>• {tarea}</span>
                  <button
                    type="button"
                    onClick={() => quitarTareaDeLista(idx)}
                    className="text-gray-400 hover:text-red-500 p-0.5 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={nuevaTareaTexto}
                onChange={(e) => setNuevaTareaTexto(e.target.value)}
                placeholder="Añadir otra tarea personalizada..."
                className="flex-1 p-2 bg-gray-50 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-green-600"
              />
              <button
                type="button"
                onClick={agregarTareaALista}
                className="bg-green-100 text-green-800 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-green-200 flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} />
                <span>Añadir</span>
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={guardando}
          className="w-full bg-green-700 hover:bg-green-800 text-white font-semibold py-3 rounded-xl transition-colors cursor-pointer disabled:opacity-60 text-sm"
        >
          {guardando
            ? 'Guardando...'
            : mascotaEditar
              ? 'Guardar cambios'
              : 'Registrar mascota'}
        </button>
      </form>
    </>
  );
}
