import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { isoDate } from '@/lib/dates';
import { backupJson, getExerciseMap, parseBackup, useStore, type Data } from '@/lib/store';

const cell = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const dec = (n?: number) => (n === undefined ? '' : String(n).replace('.', ','));

/** One row per set. ';' separator + decimal comma so Excel in Spanish opens it directly. */
export function historyCsv(): string {
  const map = getExerciseMap();
  const rows = [['fecha', 'hora', 'entrenamiento', 'ejercicio', 'ejercicio_en', 'serie', 'tipo', 'kg', 'reps', 'segundos', 'metros', 'completada', 'nota', 'rir', 'kg_izq', 'reps_izq']];
  const workouts = useStore.getState().workouts.filter((w) => !w.demo).sort((a, b) => a.startedAt - b.startedAt);
  for (const w of workouts) {
    const d = new Date(w.startedAt);
    for (const e of w.exercises) {
      let n = 0;
      for (const s of e.sets) {
        rows.push([
          isoDate(w.startedAt), `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, w.name,
          map[e.exerciseId]?.name ?? e.exerciseId, map[e.exerciseId]?.en ?? '',
          s.warmup ? 'C' : String(++n), s.warmup ? 'calentamiento' : 'trabajo',
          dec(s.kg), dec(s.reps), dec(s.seconds), dec(s.meters), s.done ? 'sí' : 'no', s.note ?? '',
          dec(s.rir), s.repsL === undefined ? '' : dec(s.kgL ?? s.kg), dec(s.repsL),
        ]);
      }
    }
  }
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
}

async function share(name: string, content: string, mimeType: string) {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  f.writeSync(content);
  await Sharing.shareAsync(f.uri, { mimeType, dialogTitle: name });
}

export const exportCsv = () => share(`entrenamientos-${isoDate(Date.now())}.csv`, historyCsv(), 'text/csv');
export const exportBackup = () => share(`copia-gym-${isoDate(Date.now())}.json`, backupJson(), 'application/json');

/** Picks a backup file and validates it. Returns undefined if cancelled; throws with a readable message if invalid. */
export async function pickBackup(): Promise<Data | undefined> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (r.canceled) return undefined;
  return parseBackup(await new File(r.assets[0].uri).text());
}
