/**
 * Adaptive difficulty. A continuous skill rating (1–5) moves with recent accuracy and
 * drives matching strictness, timers, hint visibility, and speech rate.
 */

export interface DifficultyParams {
  /** Skill rating used to derive the rest, 1 (gentle) … 5 (native-like). */
  readonly rating: number;
  /** Similarity required for "correct". */
  readonly threshold: number;
  /** Seconds allowed per answer in timed contexts (boss turns, timed rounds per item). */
  readonly answerSeconds: number;
  /** Total seconds for a timed-challenge round. */
  readonly roundSeconds: number;
  /** Show the English gloss of NPC lines automatically. */
  readonly showGloss: boolean;
  /** Show transliteration of NPC lines automatically. */
  readonly showTranslit: boolean;
  /** TTS speaking rate. */
  readonly ttsRate: number;
  /** Fraction of exercises drawn from spaced-repetition reviews. */
  readonly reviewMix: number;
  /** Number of options in listening multiple-choice. */
  readonly choices: number;
  readonly label: string;
}

const LABELS = ['Hosabaru (new)', 'Kalitiruva (learning)', 'Paravagilla (decent)', 'Chennagide (good)', 'Sakkath (fluent)'];

/** Computes parameters from a skill rating; `hard` levels behave ~1 step harder. */
export function paramsFor(rating: number, hard = false): DifficultyParams {
  const r = Math.max(1, Math.min(5, rating + (hard ? 1 : 0)));
  const t = (r - 1) / 4; // 0..1
  return {
    rating: r,
    threshold: 0.6 + t * 0.2,
    answerSeconds: Math.round(16 - t * 8),
    roundSeconds: Math.round(90 - t * 30),
    showGloss: r < 3,
    showTranslit: r < 2,
    ttsRate: 0.75 + t * 0.25,
    reviewMix: 0.2 + t * 0.15,
    choices: r < 2.5 ? 3 : 4,
    label: LABELS[Math.min(4, Math.floor(r - 1))],
  };
}

/**
 * Updates the rating from a window of recent outcomes (1 = correct, 0.5 = close, 0 = wrong).
 * Targets ~80% success: above it gets harder, below it gets easier.
 */
export function adjustRating(rating: number, recent: readonly number[]): number {
  if (recent.length < 5) return rating;
  const window = recent.slice(-20);
  const acc = window.reduce((a, b) => a + b, 0) / window.length;
  const delta = acc > 0.88 ? 0.12 : acc > 0.8 ? 0.05 : acc < 0.55 ? -0.2 : acc < 0.7 ? -0.08 : 0;
  return Math.max(1, Math.min(5, Math.round((rating + delta) * 100) / 100));
}
