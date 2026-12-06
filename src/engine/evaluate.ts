/**
 * Spoken-answer evaluation: fuzzy phonetic matching of recogniser alternatives
 * against every accepted expansion, plus word-level diagnostics for feedback.
 */
import { t } from '../i18n';
import { expandPatterns, type Candidate, type SlotFilter } from './patterns';
import { compact, infixDistance, phoneticKey, similarity, editDistance } from './phonetics';

export type Verdict = 'correct' | 'close' | 'wrong';

/** Per-word diagnosis of the best candidate against what was heard. */
export interface WordDiff {
  readonly word: string;
  readonly status: 'ok' | 'near' | 'missing';
  readonly heardAs?: string;
}

export interface EvalResult {
  readonly verdict: Verdict;
  /** 0..1 */
  readonly score: number;
  /** Recogniser alternative that matched best (raw). */
  readonly heard: string;
  /** Best matching accepted answer. */
  readonly best?: Candidate;
  readonly diff: readonly WordDiff[];
  /** Heard characters not attributed to the answer (fillers / extra words). */
  readonly extraChars: number;
  readonly tips: readonly string[];
}

export interface EvalOptions {
  /** Score needed for "correct". "close" is accepted down to threshold − closeBand. */
  readonly threshold: number;
  readonly closeBand?: number;
  readonly slotFilter?: SlotFilter;
  readonly slotFilterKey?: string;
}

function scorePair(heardCompact: string, cand: Candidate): number {
  const full = similarity(heardCompact, cand.compactKey);
  // Tolerate filler words around the answer ("anna", "please", "sir") but only modestly.
  if (heardCompact.length > cand.compactKey.length && heardCompact.length <= cand.compactKey.length * 2.2 + 4) {
    const infix = 1 - infixDistance(cand.compactKey, heardCompact) / cand.compactKey.length;
    return Math.max(full, infix * 0.96);
  }
  return full;
}

interface Alignment {
  readonly diff: WordDiff[];
  /** Per expected word error rate (0 = perfect). */
  readonly errors: number[];
  /** Number of heard characters not attributed to any expected word (fillers / extra words). */
  readonly extraChars: number;
}

/**
 * Character-level semi-global alignment of the candidate against what was heard, then
 * attribution of edit operations to each candidate word. Independent of how the recogniser
 * splits words, and positional (a heard word can only "satisfy" one expected word).
 */
function alignWords(candKey: string, candText: string, heardCompact: string): Alignment {
  const words = candKey.split(' ').filter(Boolean);
  const display = candText.split(/\s+/).filter(Boolean);
  const cand = words.join('');
  const owner: number[] = [];
  words.forEach((w, wi) => {
    for (let k = 0; k < w.length; k++) owner.push(wi);
  });
  const n = cand.length;
  const m = heardCompact.length;
  const dp: number[][] = Array.from({ length: n + 1 }, (_, i) => {
    const row = new Array<number>(m + 1).fill(0);
    row[0] = i;
    return row;
  });
  // Extra heard chars *between* expected words (names, "anna", "please") are cheap; inside a word they are not.
  const insCost = (i: number) => (i > 0 && i < n && owner[i - 1] !== owner[i] ? 0.3 : 1);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = cand[i - 1] === heardCompact[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j - 1] + cost, dp[i - 1][j] + 1, dp[i][j - 1] + insCost(i));
    }
  }
  let j = 0;
  for (let k = 1; k <= m; k++) if (dp[n][k] < dp[n][j]) j = k;
  const errs = new Array<number>(words.length).fill(0);
  const heardBy: string[] = new Array<string>(words.length).fill('');
  const trailing = m - j;
  let extraChars = trailing;
  // A short unmatched tail is part of the last word (e.g. "beda" vs "beku"), not a filler word.
  if (trailing > 0 && trailing < 3 && words.length) errs[words.length - 1] += trailing;
  let i = n;
  while (i > 0) {
    const wi = owner[i - 1];
    if (j > 0 && dp[i][j] === dp[i - 1][j - 1] + (cand[i - 1] === heardCompact[j - 1] ? 0 : 1)) {
      if (cand[i - 1] !== heardCompact[j - 1]) errs[wi]++;
      heardBy[wi] = heardCompact[j - 1] + heardBy[wi];
      i--;
      j--;
    } else if (j > 0 && Math.abs(dp[i][j] - (dp[i][j - 1] + insCost(i))) < 1e-9 && insCost(i) < 1) {
      extraChars++;
      j--;
    } else if (dp[i][j] === dp[i - 1][j] + 1) {
      errs[wi]++;
      i--;
    } else {
      // Inserted heard char: an error only if it falls inside a word, not between words.
      if (i < n && owner[i] === wi) {
        errs[wi]++;
        heardBy[wi] = heardCompact[j - 1] + heardBy[wi];
      } else extraChars++;
      j--;
    }
  }
  extraChars += j; // free leading characters
  if (j > 0 && j < 3 && words.length) errs[0] += j;
  const errors = words.map((w, wi) => errs[wi] / Math.max(1, w.length));
  const diff = words.map((w, wi): WordDiff => {
    const e = errors[wi];
    const word = display[wi] ?? w;
    if (e <= 0.25) return { word, status: 'ok' };
    if (e <= 0.5 && heardBy[wi]) return { word, status: 'near', heardAs: heardBy[wi] };
    return { word, status: 'missing', heardAs: heardBy[wi] || undefined };
  });
  return { diff, errors, extraChars };
}

function buildTips(verdict: Verdict, diff: readonly WordDiff[], extraChars: number, best?: Candidate): string[] {
  const tips: string[] = [];
  const near = diff.filter((d) => d.status === 'near');
  const wrongWords = diff.filter((d) => d.status === 'missing' && d.heardAs);
  const absent = diff.filter((d) => d.status === 'missing' && !d.heardAs).map((d) => d.word);
  if (absent.length) tips.push(t('Missing: {words}', { words: absent.map((w) => `"${w}"`).join(', ') }));
  for (const d of wrongWords.slice(0, 2)) tips.push(t('Expected "{w}" — that part sounded different. It changes the meaning!', { w: d.word }));
  for (const d of near.slice(0, 2)) {
    tips.push(t('"{w}" sounded like "{h}" — listen again and match the sounds.', { w: d.word, h: d.heardAs ?? '' }));
  }
  if (verdict !== 'wrong' && extraChars > 3 && !absent.length && !wrongWords.length) {
    tips.push(t('Extra words are fine in real conversation, but the core is: "{core}".', { core: best?.text ?? '' }));
  }
  if (verdict === 'wrong' && !tips.length) tips.push(t('That didn’t match what fits here. Listen to the model answer and try again.'));
  return tips;
}

/**
 * Evaluates recogniser alternatives (or typed text) against accepted patterns.
 * Every accepted expansion is considered, so many valid expressions pass.
 */
export function evaluate(alternatives: readonly string[], patterns: readonly string[], opts: EvalOptions): EvalResult {
  const heardList = alternatives.map((a) => a.trim()).filter(Boolean);
  const heardCompacts = heardList.map((h) => compact(phoneticKey(h))).filter(Boolean);
  const candidates = expandPatterns(patterns, opts.slotFilter, opts.slotFilterKey, heardList);
  if (!heardList.length || !candidates.length) {
    return { verdict: 'wrong', score: 0, heard: heardList[0] ?? '', diff: [], extraChars: 0, tips: [t('I didn’t catch anything — tap the mic and speak clearly.')] };
  }
  // 1) Rank all (heard, candidate) pairs by whole-utterance similarity.
  const scored: { heard: string; ck: string; cand: Candidate; score: number }[] = [];
  for (const heard of heardList) {
    const ck = compact(phoneticKey(heard));
    if (!ck) continue;
    for (const cand of candidates) {
      // Cheap length pre-filter before the O(n·m) distance.
      if (Math.abs(cand.compactKey.length - ck.length) > Math.max(cand.compactKey.length, ck.length) * 0.7 + 6) continue;
      scored.push({ heard, ck, cand, score: scorePair(ck, cand) });
    }
  }
  if (!scored.length) {
    const cand = candidates.reduce((a, b) => (a.compactKey.length <= b.compactKey.length ? a : b));
    const ck = heardCompacts[0] ?? '';
    scored.push({ heard: heardList[0], ck, cand, score: similarity(ck, cand.compactKey) });
  }
  scored.sort((a, b) => b.score - a.score);

  // 2) Re-check the top few with word-level alignment: a wrong/missing word changes meaning.
  const closeBand = opts.closeBand ?? 0.14;
  const rank: Record<Verdict, number> = { correct: 2, close: 1, wrong: 0 };
  let best: { verdict: Verdict; score: number; heard: string; cand: Candidate; align: Alignment } | undefined;
  for (const s of scored.slice(0, 8)) {
    const align = alignWords(s.cand.key, s.cand.text, s.ck);
    const worst = Math.max(0, ...align.errors);
    let verdict: Verdict = s.score >= opts.threshold ? 'correct' : s.score >= opts.threshold - closeBand ? 'close' : 'wrong';
    if (worst > 0.5) verdict = 'wrong';
    else if (worst > 0.25 && verdict === 'correct') verdict = 'close';
    if (!best || rank[verdict] > rank[best.verdict] || (rank[verdict] === rank[best.verdict] && s.score > best.score)) {
      best = { verdict, score: s.score, heard: s.heard, cand: s.cand, align };
    }
  }
  const b = best as NonNullable<typeof best>;
  return {
    verdict: b.verdict,
    score: Math.max(0, b.score),
    heard: b.heard,
    best: b.cand,
    diff: b.align.diff,
    extraChars: b.align.extraChars,
    tips: buildTips(b.verdict, b.align.diff, b.align.extraChars, b.cand),
  };
}

/** Similarity of two free strings (used for listening-choice distractor selection, etc.). */
export function textDistance(a: string, b: string): number {
  return editDistance(compact(phoneticKey(a)), compact(phoneticKey(b)));
}
