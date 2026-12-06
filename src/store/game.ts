/**
 * Persisted game state (localStorage) — progress, XP, streaks, SRS cards, settings.
 * Nothing here is sent anywhere.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { adjustRating } from '../engine/difficulty';
import { review, qualityFor, type SrsCard } from '../engine/srs';
import { dayKey, FREEZE_COST, touchStreak, type Streak } from '../engine/xp';
import type { Verdict } from '../engine/evaluate';
import { LEVELS } from '../engine/levels';
import { WORLDS } from '../content';
import type { HelperLang, WorldId } from '../types';

export interface LlmSettings {
  readonly enabled: boolean;
  /** OpenAI-compatible base URL, e.g. https://api.openai.com/v1 or http://localhost:11434/v1 */
  readonly endpoint: string;
  readonly apiKey: string;
  readonly model: string;
}

export interface Settings {
  /** Multiplier applied on top of the adaptive speech rate. */
  readonly rateMultiplier: number;
  readonly glossMode: 'auto' | 'always' | 'never';
  /** 'auto' uses voice when supported, else typed. */
  readonly inputMode: 'auto' | 'voice' | 'typed';
  readonly unlockAll: boolean;
  /** Language of instructions, glosses and tips. Kannada is always what you hear and speak. */
  readonly helperLang?: HelperLang;
  readonly llm: LlmSettings;
}

export interface LevelProgress {
  readonly stars: number;
  readonly bestAccuracy: number;
  readonly plays: number;
}

interface Data {
  readonly onboarded: boolean;
  readonly name: string;
  readonly xp: number;
  readonly coins: number;
  readonly streak: Streak;
  readonly daily: { readonly day: string; readonly xp: number };
  readonly rating: number;
  readonly recent: readonly number[];
  readonly progress: Readonly<Record<string, LevelProgress>>;
  readonly srs: Readonly<Record<string, SrsCard>>;
  readonly settings: Settings;
  readonly stats: { readonly answers: number; readonly correct: number };
}

interface Actions {
  /** Completes onboarding with the player's display name. */
  finishOnboarding(name: string): void;
  /** Records an answer: updates SRS for the items involved and the adaptive rating. */
  recordAnswer(itemIds: readonly string[], verdict: Verdict, usedHint: boolean): void;
  /** Grants XP/coins and counts the day towards the streak. */
  award(xp: number, coins: number): void;
  /** Stores a level result. Returns whether this was the first clear. */
  completeLevel(levelId: string, accuracy: number, stars: number): boolean;
  /** Spends coins if affordable. */
  spend(coins: number): boolean;
  /** Buys a streak freeze. */
  buyFreeze(): boolean;
  updateSettings(patch: Partial<Settings>): void;
  resetProgress(): void;
}

const initial: Data = {
  onboarded: false,
  name: '',
  xp: 0,
  coins: 30,
  streak: { count: 0, best: 0, lastDay: null, freezes: 0 },
  daily: { day: '', xp: 0 },
  rating: 1.5,
  recent: [],
  progress: {},
  srs: {},
  settings: {
    rateMultiplier: 1,
    glossMode: 'auto',
    inputMode: 'auto',
    unlockAll: false,
    helperLang: 'en',
    llm: { enabled: false, endpoint: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' },
  },
  stats: { answers: 0, correct: 0 },
};

export const useGame = create<Data & Actions>()(
  persist(
    (set, get) => ({
      ...initial,
      finishOnboarding: (name) => set({ onboarded: true, name: name.trim() || 'Friend' }),
      recordAnswer: (itemIds, verdict, usedHint) => {
        const now = Date.now();
        const s = get();
        const srs = { ...s.srs };
        const q = qualityFor(verdict, usedHint);
        for (const id of itemIds) srs[id] = review(srs[id], q, now);
        const outcome = verdict === 'correct' ? 1 : verdict === 'close' ? 0.5 : 0;
        const recent = [...s.recent, outcome].slice(-30);
        set({
          srs,
          recent,
          rating: adjustRating(s.rating, recent),
          stats: { answers: s.stats.answers + 1, correct: s.stats.correct + (verdict === 'wrong' ? 0 : 1) },
        });
      },
      award: (xp, coins) => {
        const s = get();
        const today = dayKey(new Date());
        set({
          xp: s.xp + xp,
          coins: s.coins + coins,
          streak: touchStreak(s.streak, today),
          daily: { day: today, xp: (s.daily.day === today ? s.daily.xp : 0) + xp },
        });
      },
      completeLevel: (levelId, accuracy, stars) => {
        const prev = get().progress[levelId];
        const firstClear = stars > 0 && (!prev || prev.stars === 0);
        set({
          progress: {
            ...get().progress,
            [levelId]: {
              stars: Math.max(prev?.stars ?? 0, stars),
              bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
              plays: (prev?.plays ?? 0) + 1,
            },
          },
        });
        return firstClear;
      },
      spend: (coins) => {
        if (get().coins < coins) return false;
        set({ coins: get().coins - coins });
        return true;
      },
      buyFreeze: () => {
        const s = get();
        if (s.coins < FREEZE_COST || s.streak.freezes >= 3) return false;
        set({ coins: s.coins - FREEZE_COST, streak: { ...s.streak, freezes: s.streak.freezes + 1 } });
        return true;
      },
      updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
      resetProgress: () => set({ ...initial, onboarded: true, name: get().name, settings: get().settings }),
    }),
    { name: 'namma-kannada-quest', version: 1 },
  ),
);

/** True once the level has at least one star. */
export function isCleared(progress: Readonly<Record<string, LevelProgress>>, levelId: string): boolean {
  return (progress[levelId]?.stars ?? 0) > 0;
}

/** A world unlocks when the previous world's boss is beaten. */
export function isWorldUnlocked(world: WorldId, progress: Readonly<Record<string, LevelProgress>>, unlockAll: boolean): boolean {
  if (unlockAll) return true;
  const idx = WORLDS.findIndex((w) => w.id === world);
  if (idx <= 0) return true;
  const prevWorld = WORLDS[idx - 1].id;
  const prevBoss = LEVELS.filter((l) => l.world === prevWorld).at(-1);
  return !!prevBoss && isCleared(progress, prevBoss.id);
}

/** A level unlocks when the previous level in its world is cleared (and its world is unlocked). */
export function isLevelUnlocked(levelId: string, progress: Readonly<Record<string, LevelProgress>>, unlockAll: boolean): boolean {
  if (unlockAll) return true;
  const i = LEVELS.findIndex((l) => l.id === levelId);
  if (i < 0) return false;
  const level = LEVELS[i];
  if (!isWorldUnlocked(level.world, progress, false)) return false;
  return level.index === 0 || isCleared(progress, LEVELS[i - 1].id);
}
