import * as ImagePicker from 'expo-image-picker';
import { create } from 'zustand';

import { photoName, readPhotoName, takenAt } from '@/lib/body';
import { photoFiles } from '@/lib/kv';
import type { Pose } from '@/lib/types';

export interface Photo { name: string; t: number; pose: Pose; uri: string }

const read = (): Photo[] =>
  photoFiles.names().flatMap((name) => { const p = readPhotoName(name); return p ? [{ name, ...p, uri: photoFiles.uri(name) }] : []; }).sort((a, b) => a.t - b.t);

/** Progress photos: files in the app's own folder, never in the gallery nor in the backups. Oldest first. */
export const usePhotos = create<{ photos: Photo[] }>(() => ({ photos: read() }));

/** Takes or picks a photo and keeps a copy. False if cancelled; throws with a readable message. */
export async function addPhoto(from: 'camera' | 'library', pose: Pose): Promise<boolean> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, exif: from === 'library' };
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted)
    throw new Error('Sin permiso para usar la cámara. Dáselo a Libreta Gym en los ajustes de tu móvil.');
  const r = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  if (r.canceled) return false;
  const [a] = r.assets;
  let t = takenAt(a.exif, Date.now());
  while (photoFiles.names().some((n) => readPhotoName(n)?.t === t)) t++; // the same picture twice must not overwrite itself
  await photoFiles.add(photoName(t, pose, a.uri), a.uri);
  usePhotos.setState({ photos: read() });
  return true;
}

export function removePhoto(name: string) {
  photoFiles.remove(name);
  usePhotos.setState({ photos: read() });
}
