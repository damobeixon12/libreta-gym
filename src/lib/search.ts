import { MATRIX } from '../data/matrix';
import type { Exercise } from './types';

const STOP_WORDS = new Set(['con', 'en', 'de', 'a', 'al', 'la', 'el', 'del', 'las', 'los']);

export const norm = (s: string): string =>
  s.toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/(?:[^\p{L}\p{N}]|[ºª])+/gu, ' ')
    .trim();

export interface SearchHit {
  ex: Exercise;
  via?: string;
}

function tokenize(text: string): string[] {
  return norm(text).split(' ').filter((word) => word && !STOP_WORDS.has(word));
}

function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
  return shorter.length >= 3 && (
    longer === shorter + 's' ||
    (longer === shorter + 'es' && /[bcdfghjklmnñpqrstvwxyz]$/.test(shorter))
  );
}

function matchField(text: string, terms: string[], last?: string) {
  const words = tokenize(text);
  // The word still being typed matches as a prefix ("press mil" → militar).
  const eq = (term: string, word: string) => sameWord(term, word) || (term === last && term.length >= 2 && word.startsWith(term));
  const matches = new Set(terms.filter((term) => words.some((word) => eq(term, word))));
  const start = words.findIndex((_, index) =>
    index + terms.length <= words.length &&
    terms.every((term, offset) => eq(term, words[index + offset]))
  );
  const phrase = start === 0 ? (words.length === terms.length ? 3 : 2) : start > 0 ? 1 : 0;
  return { text, matches, phrase };
}

export function searchExercises(list: Exercise[], query: string): SearchHit[] {
  const terms = tokenize(query);
  if (terms.length === 0) return list.map((ex) => ({ ex }));

  const uniqueTerms = [...new Set(terms)];
  const last = /\s$/.test(query) ? undefined : terms[terms.length - 1];
  const results: { hit: SearchHit; name: string; score: number; phrase: number }[] = [];

  for (const ex of list) {
    const name = matchField(ex.name, terms, last);
    const aliases = (ex.aliases ?? []).map((alias) => matchField(alias, terms, last));
    const english = [...(ex.en ?? '').split('/'), ...(MATRIX[ex.id] ?? [])].map((label) => matchField(label.trim(), terms, last));
    const fields = [name, ...aliases, ...english];
    const unmatchedByName = uniqueTerms.filter((term) => !name.matches.has(term));
    if (unmatchedByName.some((term) => !fields.some((field) => field.matches.has(term)))) continue;

    const aliasMatches = unmatchedByName.filter((term) =>
      aliases.some((alias) => alias.matches.has(term))
    ).length;
    // Un acierto más en el nombre pesa más que todos los aciertos posibles en alias.
    const score = name.matches.size * (uniqueTerms.length + 1) + aliasMatches;
    const phrase = Math.max(...fields.map((field) => field.phrase));
    const hit: SearchHit = { ex };

    if (unmatchedByName.length > 0) {
      // Elige la etiqueta que aporta más palabras entre las de mayor prioridad.
      const candidates = aliasMatches > 0 ? aliases : english;
      let bestScore = 0;
      for (const field of candidates) {
        const coverage = unmatchedByName.filter((term) => field.matches.has(term)).length;
        const labelScore = coverage * 4 + field.phrase;
        if (coverage > 0 && labelScore > bestScore) {
          bestScore = labelScore;
          hit.via = field.text;
        }
      }
    }

    results.push({ hit, name: norm(ex.name), score, phrase });
  }

  results.sort((a, b) =>
    b.score - a.score ||
    b.phrase - a.phrase ||
    (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
  );
  return results.map(({ hit }) => hit);
}
