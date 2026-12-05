import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { paramsFor, type DifficultyParams } from '../engine/difficulty';
import type { SlotFilter } from '../engine/patterns';
import { isSpeaking, speak, subscribeSpeaking } from '../speech/tts';
import { useGame } from '../store/game';
import type { Line, VocabItem } from '../types';

/** Difficulty parameters merged with the player's display settings. */
export interface PlayParams extends DifficultyParams {
  /** Whether NPC English glosses are visible without asking. */
  readonly glossVisible: boolean;
  /** Effective TTS rate. */
  readonly rate: number;
}

/** Current adaptive parameters for a level (`hard` = remix / boss). */
export function usePlayParams(hard = false): PlayParams {
  const rating = useGame((s) => s.rating);
  const settings = useGame((s) => s.settings);
  return useMemo(() => {
    const p = paramsFor(rating, hard);
    const glossVisible = settings.glossMode === 'always' ? true : settings.glossMode === 'never' ? false : p.showGloss;
    return { ...p, glossVisible, rate: Math.max(0.5, Math.min(1.3, p.ttsRate * settings.rateMultiplier)) };
  }, [rating, hard, settings.glossMode, settings.rateMultiplier]);
}

/** Slot filter preferring words the player has already met (has an SRS card for). */
export function useSlotFilter(): { slotFilter: SlotFilter; slotFilterKey: string } {
  const srs = useGame((s) => s.srs);
  return useMemo(() => {
    const known = new Set(Object.keys(srs));
    return { slotFilter: (id: string) => known.has(id), slotFilterKey: String(known.size) };
  }, [srs]);
}

/** Accepted patterns for saying a vocab item. */
export function itemPatterns(item: VocabItem): string[] {
  return [item.tr, ...(item.accept ?? [])];
}

/** Fisher–Yates shuffle (returns a copy). */
export function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Speaks a Kannada line/item at the player's rate. Returns a stable callback. */
export function useSpeaker(rate: number): (what: Pick<Line, 'kn'> & { audio?: string }, slow?: boolean) => Promise<void> {
  return useCallback((what, slow = false) => speak(what.kn, { rate: slow ? rate * 0.7 : rate, audio: what.audio }), [rate]);
}

/** True while the game is speaking (TTS or a recording). */
export function useSpeaking(): boolean {
  return useSyncExternalStore(subscribeSpeaking, isSpeaking);
}

/**
 * Countdown timer. Returns seconds left; calls `onExpire` once when it reaches zero.
 * Resets whenever `resetKey` changes.
 */
export function useCountdown(seconds: number, running: boolean, onExpire: () => void, resetKey: unknown = 0): number {
  const [left, setLeft] = useState(seconds);
  const leftRef = useRef(seconds);
  const keyRef = useRef(resetKey);
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;

  useEffect(() => {
    if (keyRef.current !== resetKey) {
      keyRef.current = resetKey;
      leftRef.current = seconds;
      setLeft(seconds);
    }
    if (!running || leftRef.current <= 0) return;
    const started = Date.now();
    const startLeft = leftRef.current;
    const id = window.setInterval(() => {
      const next = Math.max(0, startLeft - (Date.now() - started) / 1000);
      leftRef.current = next;
      setLeft(next);
      if (next <= 0) {
        window.clearInterval(id);
        expireRef.current();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [running, resetKey, seconds]);

  return left;
}
