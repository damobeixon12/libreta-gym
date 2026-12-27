import { Directory, File, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

/** Synchronous key-value store: SQLite on iOS/Android (kv.web.ts uses localStorage for the browser preview). */
export const kv = { get: (k: string) => Storage.getItemSync(k), set: (k: string, v: string) => Storage.setItemSync(k, v) };

const dir = new Directory(Paths.document, 'copias');

/** Backup files, kept apart from the database so that damage to one does not reach the other. */
export const copies = {
  names: () => (dir.exists ? dir.list().map((f) => f.name) : []),
  read: (name: string) => new File(dir, name).textSync(),
  write: (name: string, text: string) => {
    if (!dir.exists) dir.create();
    new File(dir, name).writeSync(text);
  },
  remove: (name: string) => new File(dir, name).delete(),
};

const album = new Directory(Paths.document, 'fotos');

export const photoFiles = {
  names: () => (album.exists ? album.list().map((f) => f.name) : []),
  // Asked every time: iOS moves the app's folder on each update.
  uri: (name: string) => new File(album, name).uri,
  add: async (name: string, from: string) => {
    if (!album.exists) album.create();
    await new File(from).copy(new File(album, name));
  },
  remove: (name: string) => new File(album, name).delete(),
};
