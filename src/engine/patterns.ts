/**
 * Parser + expander for answer patterns (syntax documented in `types.ts`).
 *
 *   (a|b)   alternatives      [x]   optional      {CAT}   slot (any word of a category)
 *   {NAME}  the player's own name: deliberately unvalidated (recognisers mangle names),
 *           filled with whatever was heard there.
 */
import { allItems, itemsInCategory } from '../content';
import { compact, infixDistance, phoneticKey, transliterate } from './phonetics';

type Node =
  | { readonly t: 'text'; readonly v: string }
  | { readonly t: 'alt'; readonly options: readonly Node[][] }
  | { readonly t: 'opt'; readonly seq: readonly Node[] }
  | { readonly t: 'slot'; readonly cat: string };

/** A slot that was filled in a concrete expansion. */
export interface SlotFill {
  readonly category: string;
  readonly itemId: string;
  readonly word: string;
}

/** One fully expanded, concrete accepted answer. */
export interface Candidate {
  /** Readable text (ASCII). */
  readonly text: string;
  /** Phonetic key with word boundaries. */
  readonly key: string;
  /** Phonetic key without spaces. */
  readonly compactKey: string;
  readonly slots: readonly SlotFill[];
}

/** Decides which items may fill a slot (e.g. only words the player has learned). */
export type SlotFilter = (itemId: string) => boolean;

const MAX_EXPANSIONS = 6000;

/** Parses `a|b|c` up to (not including) `closer`; returns the option sequences. */
function parseAlts(src: string, pos: { i: number }, closer: string): Node[][] {
  const options: Node[][] = [parseSeq(src, pos, `|${closer}`)];
  while (src[pos.i] === '|') {
    pos.i++;
    options.push(parseSeq(src, pos, `|${closer}`));
  }
  return options;
}

function parseSeq(src: string, pos: { i: number }, stops: string): Node[] {
  const nodes: Node[] = [];
  let text = '';
  const flush = () => {
    if (text) nodes.push({ t: 'text', v: text });
    text = '';
  };
  while (pos.i < src.length) {
    const ch = src[pos.i];
    if (stops.includes(ch)) break;
    if (ch === '(') {
      flush();
      pos.i++;
      const options = parseAlts(src, pos, ')');
      pos.i++; // ')'
      nodes.push({ t: 'alt', options });
    } else if (ch === '[') {
      flush();
      pos.i++;
      const options = parseAlts(src, pos, ']');
      pos.i++; // ']'
      nodes.push({ t: 'opt', seq: [{ t: 'alt', options }] });
    } else if (ch === '{') {
      flush();
      const end = src.indexOf('}', pos.i);
      nodes.push({ t: 'slot', cat: src.slice(pos.i + 1, end).trim() });
      pos.i = end + 1;
    } else {
      text += ch;
      pos.i++;
    }
  }
  flush();
  return nodes;
}

interface Partial {
  readonly text: string;
  readonly slots: readonly SlotFill[];
}

interface ExpandCtx {
  readonly filter?: SlotFilter;
  /** Compact phonetic keys of what was heard; when present, slot words are pruned to plausible ones. */
  readonly heard?: readonly string[];
  /** Individual heard words (ASCII), used to fill `{NAME}`. */
  readonly heardWords?: readonly string[];
}

let vocabWordKeys: Set<string> | undefined;
/** Compact keys of every single word the curriculum teaches (a name is never one of them). */
function isVocabWord(word: string): boolean {
  vocabWordKeys ??= new Set(
    allItems().flatMap((it) => [it.tr, ...(it.accept ?? [])].flatMap((s) => s.split(/[^a-z]+/i)).filter(Boolean).map(wordKey)),
  );
  return vocabWordKeys.has(wordKey(word));
}

/** `{NAME}` options: heard words that aren't known vocabulary (+ a following word, for two-word names). Never credited as vocab. */
function nameWords(ctx: ExpandCtx): Partial[] {
  const heard = ctx.heardWords ?? [];
  const opts = new Set<string>();
  heard.forEach((w, i) => {
    if (isVocabWord(w)) return;
    opts.add(w);
    if (i + 1 < heard.length) opts.add(`${w} ${heard[i + 1]}`);
  });
  if (!opts.size) opts.add('name');
  return [...opts].map((text) => ({ text, slots: [] }));
}

const wordKeyCache = new Map<string, string>();
function wordKey(w: string): string {
  let k = wordKeyCache.get(w);
  if (k === undefined) {
    k = compact(phoneticKey(w));
    wordKeyCache.set(w, k);
  }
  return k;
}

/** True if `word` (roughly) occurs somewhere in one of the heard keys. */
function plausible(word: string, heard: readonly string[]): boolean {
  const wk = wordKey(word);
  const budget = Math.max(1, Math.floor(wk.length * 0.34));
  return heard.some((h) => infixDistance(wk, h) <= budget);
}

function slotWords(cat: string, ctx: ExpandCtx): Partial[] {
  const all = itemsInCategory(cat);
  const learned = ctx.filter ? all.filter((it) => ctx.filter?.(it.id)) : all;
  // Prefer the player's own vocabulary, but never leave a slot unfillable.
  const pool = learned.length >= 3 ? learned : all;
  const out: Partial[] = [];
  for (const item of pool) {
    const words = [item.tr, ...(item.accept ?? []).filter((a) => !/[([{|]/.test(a))];
    for (const w of words) {
      if (ctx.heard && !plausible(w, ctx.heard)) continue;
      out.push({ text: w, slots: [{ category: cat, itemId: item.id, word: item.tr }] });
    }
  }
  if (!out.length) {
    // Nothing plausible was said for this slot: keep a couple of examples for diagnostics.
    for (const item of pool.slice(0, 2)) out.push({ text: item.tr, slots: [{ category: cat, itemId: item.id, word: item.tr }] });
  }
  return out;
}

function expandSeq(seq: readonly Node[], ctx: ExpandCtx): Partial[] {
  let acc: Partial[] = [{ text: '', slots: [] }];
  for (const node of seq) {
    let options: Partial[];
    switch (node.t) {
      case 'text':
        options = [{ text: node.v, slots: [] }];
        break;
      case 'alt':
        options = node.options.flatMap((o) => expandSeq(o, ctx));
        break;
      case 'opt':
        options = [{ text: '', slots: [] }, ...expandSeq(node.seq, ctx)];
        break;
      case 'slot':
        options = node.cat === 'NAME' ? nameWords(ctx) : slotWords(node.cat, ctx);
        break;
    }
    const next: Partial[] = [];
    outer: for (const a of acc) {
      for (const o of options) {
        next.push({ text: a.text + o.text, slots: o.slots.length ? [...a.slots, ...o.slots] : a.slots });
        if (next.length >= MAX_EXPANSIONS) break outer;
      }
    }
    acc = next;
  }
  return acc;
}

const cache = new Map<string, Candidate[]>();

/**
 * Expands patterns into concrete candidates (deduplicated by phonetic key).
 * @param filterKey must change whenever `filter`'s behaviour changes (cache key).
 * @param heard raw recogniser output; prunes slot words so multi-slot patterns stay exact and fast, and fills `{NAME}`.
 */
export function expandPatterns(patterns: readonly string[], filter?: SlotFilter, filterKey = '', heard?: readonly string[]): Candidate[] {
  const slotted = hasSlots(patterns);
  const cacheKey = `${filterKey}\u0000${slotted && heard ? heard.join('\u0002') : ''}\u0000${patterns.join('\u0001')}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const ctx: ExpandCtx = slotted && heard
    ? {
        filter,
        heard: heard.map((h) => compact(phoneticKey(h))).filter(Boolean),
        heardWords: heard.flatMap((h) => transliterate(h).toLowerCase().split(/[^a-z]+/).filter(Boolean)),
      }
    : { filter };
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const p of patterns) {
    const root: Node[] = [{ t: 'alt', options: parseAlts(p, { i: 0 }, '') }];
    for (const partial of expandSeq(root, ctx)) {
      const text = partial.text.replace(/\s+/g, ' ').trim();
      const key = phoneticKey(text);
      const ck = compact(key);
      if (!ck || seen.has(ck)) continue;
      seen.add(ck);
      out.push({ text, key, compactKey: ck, slots: partial.slots });
    }
  }
  if (cache.size > 300) cache.clear();
  cache.set(cacheKey, out);
  return out;
}

/** Returns true if a pattern contains open slots (i.e. it accepts original sentences). */
export function hasSlots(patterns: readonly string[]): boolean {
  return patterns.some((p) => p.includes('{'));
}
