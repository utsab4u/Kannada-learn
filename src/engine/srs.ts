/**
 * Spaced repetition (SM-2 variant) for vocabulary items.
 */

export interface SrsCard {
  readonly ease: number;
  /** Interval in days. */
  readonly interval: number;
  readonly reps: number;
  readonly lapses: number;
  /** Epoch ms when the card is next due. */
  readonly due: number;
  readonly lastSeen: number;
}

const DAY = 24 * 60 * 60 * 1000;

/** A brand-new card, due immediately. */
export function newCard(now: number): SrsCard {
  return { ease: 2.5, interval: 0, reps: 0, lapses: 0, due: now, lastSeen: now };
}

/**
 * Schedules a card after a review.
 * @param quality 0–5 (5 perfect, 3 correct with effort/hint, <3 failed)
 */
export function review(card: SrsCard | undefined, quality: number, now: number): SrsCard {
  const c = card ?? newCard(now);
  const q = Math.max(0, Math.min(5, quality));
  if (q < 3) {
    // Relearn soon: 10 minutes.
    return { ...c, reps: 0, lapses: c.lapses + 1, interval: 0, ease: Math.max(1.3, c.ease - 0.2), due: now + 10 * 60 * 1000, lastSeen: now };
  }
  const ease = Math.max(1.3, c.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  const reps = c.reps + 1;
  const interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(c.interval * ease);
  return { ease, interval, reps, lapses: c.lapses, due: now + interval * DAY, lastSeen: now };
}

/** Ids of cards that are due, most overdue first. */
export function dueIds(cards: Readonly<Record<string, SrsCard>>, now: number, limit: number): string[] {
  return Object.entries(cards)
    .filter(([, c]) => c.due <= now)
    .sort((a, b) => a[1].due - b[1].due)
    .slice(0, limit)
    .map(([id]) => id);
}

/** Ids of the weakest learned cards (low ease / many lapses), used when nothing is due. */
export function weakestIds(cards: Readonly<Record<string, SrsCard>>, limit: number, exclude: ReadonlySet<string> = new Set()): string[] {
  return Object.entries(cards)
    .filter(([id]) => !exclude.has(id))
    .sort((a, b) => a[1].ease - a[1].lapses * 0.3 - (b[1].ease - b[1].lapses * 0.3) || a[1].lastSeen - b[1].lastSeen)
    .slice(0, limit)
    .map(([id]) => id);
}

/** Maps an exercise outcome to an SM-2 quality score. */
export function qualityFor(verdict: 'correct' | 'close' | 'wrong', usedHint: boolean): number {
  if (verdict === 'wrong') return 1;
  if (verdict === 'close') return usedHint ? 2 : 3;
  return usedHint ? 3 : 5;
}
