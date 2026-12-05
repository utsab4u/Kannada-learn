/**
 * OPTIONAL LLM assist for free-talk only (disabled by default).
 *
 * Used solely when the deterministic intent matcher cannot understand the player.
 * Calls an OpenAI-compatible /chat/completions endpoint directly from the browser
 * with the user's own key (stored in localStorage on this device).
 * Only the recognised utterance text and scenario context are sent — never progress data.
 */
import type { FreeTalkScenario, Line } from '../types';
import type { LlmSettings } from '../store/game';

export interface LlmTurn {
  /** Intent id the utterance corresponds to, or null if none. */
  readonly intentId: string | null;
  /** In-character reply. */
  readonly reply: Line;
  /** Short English coaching feedback on the player's Kannada. */
  readonly feedback: string;
}

function systemPrompt(s: FreeTalkScenario): string {
  const intents = s.intents.map((i) => `- ${i.id}: ${i.label} (e.g. "${i.example}")`).join('\n');
  return [
    `You are ${s.npcName}, ${s.npcRole}, in Bengaluru. Scene: ${s.setting}`,
    'You speak natural, colloquial Bengaluru Kannada (spoken, not literary). Keep replies to one short sentence suitable for a learner.',
    'The learner speaks Kannada via speech recognition, so their text may be in Kannada script or romanised and may contain recognition errors.',
    `Possible learner intents:\n${intents}`,
    'Respond ONLY with JSON: {"intentId": string|null, "kn": "<reply in Kannada script>", "tr": "<ASCII transliteration>", "en": "<English>", "feedback": "<one short English tip about their Kannada, or empty>"}',
    'Set intentId to the matching intent id only if the learner clearly expressed it in Kannada; otherwise null.',
  ].join('\n');
}

/** Asks the LLM to interpret an utterance. Returns undefined on any failure (caller falls back). */
export async function llmInterpret(settings: LlmSettings, scenario: FreeTalkScenario, utterance: string): Promise<LlmTurn | undefined> {
  if (!settings.enabled || !settings.endpoint || !settings.model) return undefined;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(`${settings.endpoint.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: settings.model,
        temperature: 0.4,
        messages: [
          { role: 'system', content: systemPrompt(scenario) },
          { role: 'user', content: utterance },
        ],
      }),
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content ?? '';
    const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
    const parsed = JSON.parse(json) as { intentId?: string | null; kn?: string; tr?: string; en?: string; feedback?: string };
    if (!parsed.kn) return undefined;
    const known = scenario.intents.some((i) => i.id === parsed.intentId);
    return {
      intentId: known ? (parsed.intentId as string) : null,
      reply: { kn: parsed.kn, tr: parsed.tr ?? '', en: parsed.en ?? '' },
      feedback: parsed.feedback ?? '',
    };
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
