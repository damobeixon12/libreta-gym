/** Page of the app where each full version is published. */
export const RELEASES = 'https://github.com/damobeixon12/libreta-gym/releases/latest';

/** Whether a release tag («v1.6.0») is above the installed version. A tag that is not a version never is. */
export function newer(tag: unknown, installed: string): boolean {
  const read = (s: string) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(s)?.slice(1).map(Number);
  const [a, b] = [typeof tag === 'string' ? read(tag) : undefined, read(installed)];
  if (!a || !b) return false;
  const i = a.findIndex((n, j) => n !== b[j]);
  return i >= 0 && a[i] > b[i];
}

export async function latestTag(): Promise<string> {
  const r = await fetch('https://api.github.com/repos/damobeixon12/libreta-gym/releases/latest');
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return (await r.json()).tag_name;
}
