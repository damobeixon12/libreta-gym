// Lets Node's test runner resolve imports like Metro does: extensionless relative ones ("./progress") to .ts,
// and "@/…" to src/. The key-value store is the web one, over the localStorage each test provides.
import { register } from 'node:module';

const src = new URL('../src/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === '@/lib/kv') return next('${src}lib/kv.web.ts', ctx);
  if (spec.startsWith('@/')) return next('${src}' + spec.slice(2) + '.ts', ctx);
  try { return await next(spec, ctx); }
  catch (e) { if (spec.startsWith('.') && !/\\.[cm]?[jt]s$/.test(spec)) return next(spec + '.ts', ctx); throw e; }
}`));
