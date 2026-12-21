import type { Equipment, Muscle, TrackMode } from '@/lib/types';

export const MUSCLES: Record<Muscle, string> = {
  pecho: 'Pecho',
  espalda: 'Espalda',
  dorsales: 'Dorsales',
  trapecio: 'Trapecio',
  hombros: 'Hombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  antebrazos: 'Antebrazos',
  abdominales: 'Abdominales',
  oblicuos: 'Oblicuos',
  lumbares: 'Lumbares',
  gluteos: 'Glúteos',
  cuadriceps: 'Cuádriceps',
  isquiotibiales: 'Isquiotibiales',
  aductores: 'Aductores',
  abductores: 'Abductores',
  gemelos: 'Gemelos',
  cardio: 'Cardio',
};

export const EQUIPMENT: Record<Equipment, string> = {
  maquina: 'Máquina',
  polea: 'Polea',
  barra: 'Barra',
  mancuernas: 'Mancuernas',
  bandas: 'Bandas',
  peso_corporal: 'Peso corporal',
  kettlebell: 'Kettlebell',
  otro: 'Otro',
};

export const MODES: Record<TrackMode, string> = {
  weight_reps: 'Peso y repeticiones',
  reps: 'Solo repeticiones',
  bodyweight: 'Peso corporal (+ lastre opcional)',
  assisted: 'Asistido (kg de asistencia)',
  duration: 'Duración',
  distance: 'Distancia',
};

/** Lowercase, accents stripped: "Jalón" matches "jalon". */
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Training groups shown when planning a day; each maps to catalogue muscles. */
export const GROUPS: { key: string; label: string; muscles: Muscle[] }[] = [
  { key: 'pecho', label: 'Pecho', muscles: ['pecho'] },
  { key: 'espalda', label: 'Espalda', muscles: ['espalda', 'dorsales', 'trapecio', 'lumbares'] },
  { key: 'hombros', label: 'Hombros', muscles: ['hombros'] },
  { key: 'biceps', label: 'Bíceps', muscles: ['biceps'] },
  { key: 'triceps', label: 'Tríceps', muscles: ['triceps'] },
  { key: 'pierna', label: 'Pierna', muscles: ['cuadriceps', 'isquiotibiales', 'aductores', 'abductores', 'gemelos'] },
  { key: 'gluteos', label: 'Glúteos', muscles: ['gluteos'] },
  { key: 'core', label: 'Core', muscles: ['abdominales', 'oblicuos'] },
  { key: 'antebrazos', label: 'Antebrazos', muscles: ['antebrazos'] },
  { key: 'cardio', label: 'Cardio', muscles: ['cardio'] },
];

/** Group labels covered by a muscle list, e.g. ["Pecho", "Tríceps"]. */
export const groupLabels = (muscles: Muscle[] = []) => GROUPS.filter((g) => g.muscles.every((m) => muscles.includes(m))).map((g) => g.label);
