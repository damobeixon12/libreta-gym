export const kv = { get: (k: string) => localStorage.getItem(k), set: (k: string, v: string) => localStorage.setItem(k, v) };

const DIR = 'copias/';
export const copies = {
  names: () => Object.keys(localStorage).filter((k) => k.startsWith(DIR)).map((k) => k.slice(DIR.length)),
  read: (name: string) => localStorage.getItem(DIR + name) ?? '',
  write: (name: string, text: string) => localStorage.setItem(DIR + name, text),
  remove: (name: string) => localStorage.removeItem(DIR + name),
};
