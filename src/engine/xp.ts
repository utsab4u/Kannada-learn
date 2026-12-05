/**
 * XP, player levels, stars, coins and streak rules.
 */

export const DAILY_GOAL_XP = 60;
export const HINT_COST = 5;
export const FREEZE_COST = 120;

/** XP for one answer, with a combo multiplier (max ×2). */
export function answerXp(verdict: 'correct' | 'close' | 'wrong', combo: number, usedHint: boolean): number {
  if (verdict === 'wrong') return 0;
  const base = verdict === 'correct' ? 10 : 5;
  const mult = 1 + Math.min(combo, 10) * 0.1;
  return Math.round(base * mult * (usedHint ? 0.5 : 1));
}

/** Stars from accuracy (0..1). 0 = failed. */
export function starsFor(accuracy: number): 0 | 1 | 2 | 3 {
  if (accuracy >= 0.9) return 3;
  if (accuracy >= 0.75) return 2;
  if (accuracy >= 0.55) return 1;
  return 0;
}

/** Bonus XP/coins for finishing a level; first clears pay more. */
export function completionReward(stars: number, firstClear: boolean, isBoss: boolean): { xp: number; coins: number } {
  const xp = stars * 15 + (firstClear ? 20 : 0) + (isBoss ? 100 : 0);
  const coins = stars * 5 + (firstClear ? 10 : 0) + (isBoss ? 50 : 0);
  return { xp, coins };
}

/** Total XP needed to reach player level `lvl` (level 1 = 0 XP). */
export function xpForLevel(lvl: number): number {
  return Math.round(80 * Math.pow(lvl - 1, 1.6));
}

/** Player level and progress within it. */
export function levelFromXp(xp: number): { level: number; into: number; span: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const base = xpForLevel(level);
  return { level, into: xp - base, span: xpForLevel(level + 1) - base };
}

const TITLES: ReadonlyArray<readonly [number, string]> = [
  [1, 'Hosa Huduga/Hudugi'],
  [5, 'Darshini Regular'],
  [10, 'Auto Negotiator'],
  [15, 'Santhe Sharp'],
  [20, 'Metro Navigator'],
  [26, 'Tech Park Talker'],
  [32, 'Cubbon Park Charmer'],
  [38, 'Habba Hero'],
  [44, 'Namma Bengaluru Local'],
  [50, 'Kannada Kampu Champion'],
];

/** Fun rank title for a player level. */
export function titleFor(level: number): string {
  let title = TITLES[0][1];
  for (const [min, t] of TITLES) if (level >= min) title = t;
  return title;
}

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00`) - Date.parse(`${a}T00:00:00`)) / 86_400_000);
}

export interface Streak {
  readonly count: number;
  readonly best: number;
  readonly lastDay: string | null;
  readonly freezes: number;
}

/**
 * Applies activity on `today` to the streak. Missed days consume freezes; otherwise reset.
 * A free freeze is granted every 7-day milestone (max 3 held).
 */
export function touchStreak(s: Streak, today: string): Streak {
  if (s.lastDay === today) return s;
  const gap = s.lastDay ? daysBetween(s.lastDay, today) : Infinity;
  let count: number;
  let freezes = s.freezes;
  if (gap === 1) count = s.count + 1;
  else if (gap !== Infinity && gap - 1 <= freezes) {
    freezes -= gap - 1;
    count = s.count + 1;
  } else count = 1;
  if (count % 7 === 0) freezes = Math.min(3, freezes + 1);
  return { count, best: Math.max(s.best, count), lastDay: today, freezes };
}

/** Streak as currently displayed (0 if it has lapsed beyond available freezes). */
export function liveStreak(s: Streak, today: string): number {
  if (!s.lastDay) return 0;
  const gap = daysBetween(s.lastDay, today);
  return gap <= 1 + s.freezes ? s.count : 0;
}
