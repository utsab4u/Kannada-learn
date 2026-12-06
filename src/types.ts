/**
 * Core domain types for Namma Kannada Quest.
 *
 * ─── Answer pattern syntax (used by every `accept` array) ───────────────────
 * Patterns are written in simple ASCII transliteration (see TRANSLITERATION below).
 * Kannada script is also accepted but ASCII is preferred for authoring.
 *
 *   plain words          ondu coffee kodi
 *   (a|b|c)              alternatives; each alternative may contain spaces / nested syntax
 *   [x]                  optional segment
 *   {CATEGORY}           slot: matches any VocabItem whose `category` is CATEGORY
 *                        (the player's learned words are preferred)
 *   {NAME}               the player's own name. Accepts any non-vocabulary word (unvalidated, because
 *                        recognisers mangle names), so always anchor it: "nanna hesaru {NAME}", never "[naanu] {NAME}".
 *                        In all other text fields `{NAME}` is replaced with the player's name.
 *
 *   Spaces are NOT significant during matching (keys are compared space-stripped),
 *   so suffixes may be written attached or detached:  {PLACE}(ge|ige|kke) hogi
 *
 * ─── TRANSLITERATION (ASCII, Bengaluru-style, no diacritics) ────────────────
 *   ಅ a  ಆ aa  ಇ i  ಈ ee  ಉ u  ಊ oo  ಎ e  ಏ e  ಐ ai  ಒ o  ಓ o  ಔ au
 *   aspirates: kh gh ch jh th dh ph bh ; retroflex letters use the plain letter (ಟ t, ಡ d, ಣ n, ಳ l, ಷ sh)
 *   e.g. ಬೇಕು → beku, ಊಟ → oota, ನೀರು → neeru, ಹೋಗಿ → hogi, ಚೆನ್ನಾಗಿದೀನಿ → chennaagideeni
 *
 * The matcher normalises long/short vowels, aspiration and retroflexion, so authors
 * do not need to list spelling variants — only genuinely different wordings.
 */

/** Helper language for instructions/glosses: English or romanised Hindi (Hinglish). */
export type HelperLang = 'en' | 'hinglish';

/**
 * Hinglish pack for one world (`src/content/hi/<world>.ts`).
 * Missing entries fall back to English, so packs can be partial.
 */
export interface HinglishPack {
  /** Exact English content string → Hinglish. Keep `{NAME}` placeholders as-is. */
  readonly text: Readonly<Record<string, string>>;
  /**
   * Word-by-word breakdown of Kannada answers, keyed by the ASCII Kannada (`tr` / `model`) exactly as authored.
   * Each pair is [Kannada word(s), Hinglish meaning], in Kannada word order.
   */
  readonly breakdown: Readonly<Record<string, readonly (readonly [string, string])[]>>;
}

/** Identifier of a world (a Bengaluru location / theme). */
export type WorldId =
  | 'mane'
  | 'darshini'
  | 'auto'
  | 'market'
  | 'metro'
  | 'office'
  | 'park'
  | 'festival'
  | 'health'
  | 'nandi';

/** Speech register; shown to players as contextual feedback. */
export type Register = 'polite' | 'casual' | 'neutral';

/** Semantic categories usable as `{SLOT}`s inside answer patterns. */
export type SlotCategory =
  | 'FOOD'
  | 'DRINK'
  | 'PLACE'
  | 'NUMBER'
  | 'PERSON'
  | 'COLOR'
  | 'PRODUCE'
  | 'THING'
  | 'TIME'
  | 'DAY'
  | 'FEELING'
  | 'BODY'
  | 'ACTIVITY'
  | 'DIRECTION'
  | 'WEATHER'
  | 'ADJ';

/** A line spoken by an NPC. `kn` is used for text-to-speech, `tr`/`en` as optional hints. */
export interface Line {
  /** Kannada script — what the TTS engine speaks. */
  readonly kn: string;
  /** ASCII transliteration (hint only; hidden at higher difficulty). */
  readonly tr: string;
  /** English gloss. */
  readonly en: string;
}

/** A vocabulary item or fixed expression that the player learns to SAY. */
export interface VocabItem {
  /** Globally unique id: `${worldId}.${slug}` e.g. `darshini.masala-dose`. */
  readonly id: string;
  /** Canonical colloquial Kannada in Kannada script. */
  readonly kn: string;
  /** Canonical ASCII transliteration. */
  readonly tr: string;
  /** English meaning shown to the player. */
  readonly en: string;
  /** Other valid ways to say the same thing (patterns, ASCII). Do not repeat `tr`. */
  readonly accept?: readonly string[];
  /** If set, this item can fill `{CATEGORY}` slots in patterns. Must be the bare word (no suffixes). */
  readonly category?: SlotCategory;
  readonly register?: Register;
  /** Usage / pronunciation / register note shown as feedback. */
  readonly note?: string;
  /** Optional path (relative to /public) of a native-speaker recording, e.g. `audio/darshini/masala-dose.mp3`. */
  readonly audio?: string;
  /** True only once a native speaker has reviewed this entry. Authored content ships as `false`. */
  readonly validated: boolean;
}

/** A themed group of 6–8 items, introduced together in one "learn" level. */
export interface VocabGroup {
  readonly id: string;
  readonly title: string;
  readonly items: readonly VocabItem[];
}

/** One player turn in a scripted dialogue. */
export interface DialogueTurn {
  /** What the NPC says before the player responds. */
  readonly npc: Line;
  /** English instruction describing what the player should communicate. */
  readonly goal: string;
  /** Accepted responses (pattern syntax). */
  readonly accept: readonly string[];
  /** Best model answer (ASCII) — played back / shown after the attempt. */
  readonly model: string;
  /** Model answer in Kannada script (for TTS playback). */
  readonly modelKn: string;
  /** Optional NPC reaction after a successful answer. */
  readonly reply?: Line;
  /** Optional contextual tip (register, culture, grammar). */
  readonly note?: string;
}

/** A scripted mission or boss conversation. */
export interface Dialogue {
  readonly id: string;
  readonly kind: 'mission' | 'boss';
  readonly title: string;
  readonly npcName: string;
  readonly npcRole: string;
  /** English scene description shown before the conversation. */
  readonly setting: string;
  readonly turns: readonly DialogueTurn[];
  /** Line the NPC says when the player wins. */
  readonly outro: Line;
}

/** An open sentence-construction task: player composes their own sentence. */
export interface BuildPrompt {
  readonly id: string;
  /** English task, e.g. "Tell the waiter which food you want (any food you know)". */
  readonly en: string;
  /** Accepted patterns — typically contain `{SLOT}`s so many original answers are valid. */
  readonly accept: readonly string[];
  /** Example answer (ASCII). */
  readonly model: string;
  /** Example answer (Kannada script). */
  readonly modelKn: string;
  readonly note?: string;
}

/** An intent the player can express during a free-talk scenario. */
export interface Intent {
  readonly id: string;
  /** Short English label shown as a suggestion, e.g. "Ask the price". */
  readonly label: string;
  /** Accepted ways to express this intent (pattern syntax). */
  readonly accept: readonly string[];
  /** Example (ASCII) — shown as hint when the player is stuck. */
  readonly example: string;
  /** NPC responses; one is chosen at random. */
  readonly responses: readonly Line[];
  /** Goal id that this intent completes (if any). */
  readonly completes?: string;
  /** If true, matching this intent ends the conversation (e.g. saying goodbye). */
  readonly ends?: boolean;
}

/** An unscripted, intent-driven conversation with goals the player must achieve in any order. */
export interface FreeTalkScenario {
  readonly id: string;
  readonly title: string;
  readonly npcName: string;
  readonly npcRole: string;
  readonly setting: string;
  readonly opening: Line;
  readonly goals: readonly { readonly id: string; readonly en: string }[];
  readonly intents: readonly Intent[];
  /** Lines when nothing matched, e.g. "Enu? Innondsala heli" */
  readonly fallback: readonly Line[];
}

/** Everything authored for one world. */
export interface WorldContent {
  readonly id: WorldId;
  /** 1..10 progression order. */
  readonly order: number;
  readonly name: string;
  /** Name in Kannada script. */
  readonly kn: string;
  readonly tagline: string;
  readonly description: string;
  /** CSS colour used for theming. */
  readonly color: string;
  /** Grammar / skill focus of the world, one line each. */
  readonly skills: readonly string[];
  /** Names of "vocab battle" enemies, e.g. "Silk Board Signal Rakshasa". At least 3. */
  readonly enemies: readonly string[];
  /** Exactly 5 groups. */
  readonly groups: readonly VocabGroup[];
  /** Exactly 2 missions (kind 'mission') followed by 1 boss (kind 'boss'). */
  readonly dialogues: readonly Dialogue[];
  /** At least 6 build prompts. */
  readonly builds: readonly BuildPrompt[];
  readonly freetalk: FreeTalkScenario;
}

/** Kinds of level in the generated progression. */
export type LevelKind =
  | 'learn'
  | 'listen'
  | 'battle'
  | 'timed'
  | 'mission'
  | 'review'
  | 'build'
  | 'freetalk'
  | 'boss';

/** A generated, playable level. */
export interface Level {
  /** e.g. `darshini-07` */
  readonly id: string;
  readonly world: WorldId;
  /** 0-based index within the world. */
  readonly index: number;
  /** 1-based index across the whole game. */
  readonly number: number;
  readonly kind: LevelKind;
  readonly title: string;
  /** Vocab items in focus. */
  readonly itemIds: readonly string[];
  readonly dialogueId?: string;
  readonly buildIds?: readonly string[];
  readonly scenarioId?: string;
  /** "Hard remix": hints cost more, glosses hidden. */
  readonly hard: boolean;
}
