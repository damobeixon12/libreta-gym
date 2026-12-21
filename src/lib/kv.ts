import Storage from 'expo-sqlite/kv-store';

/** Synchronous key-value store: SQLite on iOS/Android (kv.web.ts uses localStorage for the browser preview). */
export const kv = { get: (k: string) => Storage.getItemSync(k), set: (k: string, v: string) => Storage.setItemSync(k, v) };
