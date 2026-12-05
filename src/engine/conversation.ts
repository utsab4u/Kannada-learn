/**
 * Intent-driven conversation engine for unscripted "free talk" scenarios.
 * The player can say anything; we pick the closest intent across all accepted
 * expressions, so goals can be reached in any order and in many wordings.
 */
import type { FreeTalkScenario, Intent, Line } from '../types';
import { evaluate, type EvalResult } from './evaluate';
import type { SlotFilter } from './patterns';

export interface IntentMatch {
  /** Matched intent, if the utterance was understood. */
  readonly intent?: Intent;
  /** Closest intent even when nothing matched (for hints). */
  readonly nearest: Intent;
  readonly result: EvalResult;
}

/** Finds which intent (if any) an utterance expresses. */
export function matchIntent(
  alternatives: readonly string[],
  scenario: FreeTalkScenario,
  opts: { threshold: number; slotFilter?: SlotFilter; slotFilterKey?: string },
): IntentMatch {
  let best: { intent: Intent; result: EvalResult } | undefined;
  for (const intent of scenario.intents) {
    const result = evaluate(alternatives, intent.accept, { ...opts, closeBand: 0.1 });
    if (!best || result.score > best.result.score) best = { intent, result };
  }
  const chosen = best ?? { intent: scenario.intents[0], result: evaluate(alternatives, [], opts) };
  return {
    intent: chosen.result.verdict === 'wrong' ? undefined : chosen.intent,
    nearest: chosen.intent,
    result: chosen.result,
  };
}

/** Picks a random element. */
export function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** NPC reply for a matched intent, or a "didn't understand" fallback. */
export function replyFor(scenario: FreeTalkScenario, match: IntentMatch): Line {
  return match.intent ? pick(match.intent.responses) : pick(scenario.fallback);
}
