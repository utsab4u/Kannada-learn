/**
 * Curriculum coverage: which words a player has been taught (via "learn" levels) before a level.
 * Drives the "new phrases" preview before missions / sentence builds, and `npm run check:content`.
 */
import { getBuild, getDialogue, getItem, playerName } from '../content';
import type { Level } from '../types';
import { LEVELS } from './levels';
import { compact, phoneticKey } from './phonetics';

/** English loanwords and forms of address used freely in Bengaluru Kannada; never need teaching. */
const LOANWORDS = new Set(
  'aunty uncle sir madam anna ok okay hi hello bye super please sorry thanks thank you room key phone coffee tea bus auto metro office ticket meter plate number pillow card cash upi gpay paytm scan parcel menu bill time free busy late meeting lunch'.split(' '),
);

const key = (w: string) => compact(phoneticKey(w));
const words = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter(Boolean);

const taughtCache = new Map<number, Set<string>>();

/** Phonetic keys of every word taught by learn levels numbered below `levelNumber`. */
function taughtBefore(levelNumber: number): Set<string> {
  let set = taughtCache.get(levelNumber);
  if (set) return set;
  set = new Set();
  for (const l of LEVELS) {
    if (l.number >= levelNumber) break;
    if (l.kind !== 'learn') continue;
    for (const id of l.itemIds) {
      const item = getItem(id);
      if (item) [item.tr, ...(item.accept ?? [])].flatMap(words).forEach((w) => set!.add(key(w)));
    }
  }
  taughtCache.set(levelNumber, set);
  return set;
}

/** Words in an ASCII answer that the player hasn't been taught before `level` (names and loanwords excluded). */
export function untaughtWords(level: Level, text: string): string[] {
  const taught = taughtBefore(level.number);
  const name = new Set(words(playerName()).map(key));
  return [...new Set(words(text))].filter((w) => !LOANWORDS.has(w) && !taught.has(key(w)) && !name.has(key(w)));
}

/** A phrase the level expects the player to say that uses not-yet-taught words. */
export interface NewPhrase {
  /** English: the goal / task. */
  readonly en: string;
  /** Model answer (ASCII). */
  readonly tr: string;
  /** Model answer (Kannada script) for TTS. */
  readonly kn: string;
  readonly newWords: readonly string[];
}

/** Model answers in a mission / boss / build level that rely on words not yet taught. */
export function newPhrases(level: Level): NewPhrase[] {
  const out: NewPhrase[] = [];
  const add = (en: string, tr: string, kn: string) => {
    const newWords = untaughtWords(level, tr);
    if (newWords.length) out.push({ en, tr, kn, newWords });
  };
  if (level.dialogueId) getDialogue(level.dialogueId)?.turns.forEach((t) => add(t.goal, t.model, t.modelKn));
  level.buildIds?.forEach((id) => {
    const b = getBuild(id);
    if (b) add(b.en, b.model, b.modelKn);
  });
  return out;
}
