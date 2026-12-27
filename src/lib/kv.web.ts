export const kv = { get: (k: string) => localStorage.getItem(k), set: (k: string, v: string) => localStorage.setItem(k, v) };

const DIR = 'copias/';
export const copies = {
  names: () => Object.keys(localStorage).filter((k) => k.startsWith(DIR)).map((k) => k.slice(DIR.length)),
  read: (name: string) => localStorage.getItem(DIR + name) ?? '',
  write: (name: string, text: string) => localStorage.setItem(DIR + name, text),
  remove: (name: string) => localStorage.removeItem(DIR + name),
};

const album = new Map<string, string>(); // the browser preview forgets them on reload
export const photoFiles = {
  names: () => [...album.keys()],
  uri: (name: string) => album.get(name) ?? '',
  add: async (name: string, from: string) => void album.set(name, from),
  remove: (name: string) => void album.delete(name),
};
