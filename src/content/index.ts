import type { BuildPrompt, Dialogue, FreeTalkScenario, HelperLang, HinglishPack, SlotCategory, VocabItem, WorldContent, WorldId } from '../types';
import { toKannadaScript } from '../engine/phonetics';
import { maneHi } from './hi/mane';
import { darshiniHi } from './hi/darshini';
import { autoHi } from './hi/auto';
import { marketHi } from './hi/market';
import { metroHi } from './hi/metro';
import { officeHi } from './hi/office';
import { parkHi } from './hi/park';
import { festivalHi } from './hi/festival';
import { healthHi } from './hi/health';
import { nandiHi } from './hi/nandi';
import { maneWorld } from './worlds/mane';
import { darshiniWorld } from './worlds/darshini';
import { autoWorld } from './worlds/auto';
import { marketWorld } from './worlds/market';
import { metroWorld } from './worlds/metro';
import { officeWorld } from './worlds/office';
import { parkWorld } from './worlds/park';
import { festivalWorld } from './worlds/festival';
import { healthWorld } from './worlds/health';
import { nandiWorld } from './worlds/nandi';

/** Authored worlds in progression order; text may contain the `{NAME}` placeholder. */
const AUTHORED: readonly WorldContent[] = [
  maneWorld,
  darshiniWorld,
  autoWorld,
  marketWorld,
  metroWorld,
  officeWorld,
  parkWorld,
  festivalWorld,
  healthWorld,
  nandiWorld,
].sort((a, b) => a.order - b.order);

/** Hinglish helper-language packs, per world. */
const HINGLISH: Readonly<Record<WorldId, HinglishPack>> = {
  mane: maneHi,
  darshini: darshiniHi,
  auto: autoHi,
  market: marketHi,
  metro: metroHi,
  office: officeHi,
  park: parkHi,
  festival: festivalHi,
  health: healthHi,
  nandi: nandiHi,
};

/** Hinglish coverage per world: English strings / spoken phrases with no Hinglish yet (for `check:content`). */
export function hinglishCoverage(): Record<string, { missingText: string[]; missingBreakdown: string[] }> {
  const out: Record<string, { missingText: string[]; missingBreakdown: string[] }> = {};
  for (const w of AUTHORED) {
    const pack = HINGLISH[w.id];
    const strings = new Set<string>();
    const walk = (value: unknown, key: string): void => {
      if (typeof value === 'string') {
        if (TRANSLATABLE.has(key)) strings.add(value);
      } else if (Array.isArray(value)) value.forEach((v) => walk(v, key));
      else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => walk(v, k));
    };
    walk(w, '');
    // Breakdowns are needed for what the player says: vocab items and model answers.
    const phrases = [...w.groups.flatMap((g) => g.items.map((i) => i.tr)), ...w.dialogues.flatMap((d) => d.turns.map((t) => t.model)), ...w.builds.map((b) => b.model)];
    const bd = new Set(Object.keys(pack.breakdown).map(trKey));
    out[w.id] = {
      missingText: [...strings].filter((s) => !(s in pack.text)),
      missingBreakdown: [...new Set(phrases)].filter((p) => !bd.has(trKey(p))),
    };
  }
  return out;
}

/** All worlds in progression order, personalised with the player's name and helper language (see `localizeContent`). */
export let WORLDS: readonly WorldContent[] = AUTHORED;
let currentName = 'Friend';

/** The name NPCs currently use for the player. */
export function playerName(): string {
  return currentName;
}

const worldMap = new Map<WorldId, WorldContent>();
const itemMap = new Map<string, VocabItem>();
const dialogueMap = new Map<string, Dialogue>();
const buildMap = new Map<string, BuildPrompt>();
const scenarioMap = new Map<string, FreeTalkScenario>();
const categoryMap = new Map<SlotCategory, VocabItem[]>();

function reindex(): void {
  [worldMap, itemMap, dialogueMap, buildMap, scenarioMap, categoryMap].forEach((m) => m.clear());
  for (const world of WORLDS) {
    worldMap.set(world.id, world);
    for (const group of world.groups) {
      for (const item of group.items) {
        itemMap.set(item.id, item);
        if (item.category) {
          const list = categoryMap.get(item.category) ?? [];
          list.push(item);
          categoryMap.set(item.category, list);
        }
      }
    }
    world.dialogues.forEach((d) => dialogueMap.set(d.id, d));
    world.builds.forEach((b) => buildMap.set(b.id, b));
    scenarioMap.set(world.freetalk.id, world.freetalk);
  }
}
reindex();

/** Content fields shown to the player in the helper language (translated when a Hinglish entry exists). */
const TRANSLATABLE = new Set(['en', 'goal', 'note', 'setting', 'label', 'description', 'tagline', 'skills', 'npcRole', 'title']);
let currentLang: HelperLang = 'en';
let breakdowns = new Map<string, readonly (readonly [string, string])[]>();

/** Normalises ASCII Kannada for breakdown lookup (case, punctuation, spacing). */
const trKey = (tr: string) => tr.toLowerCase().replace(/[^a-z{}]+/g, ' ').trim();

/**
 * Personalises all content for the player:
 * - helper language: English fields are swapped for Hinglish where the world's pack has them;
 * - `{NAME}`: Kannada script in `kn`/`modelKn` (so TTS says the name), the name as typed elsewhere.
 *   `accept` patterns keep `{NAME}`: it is an unvalidated answer slot.
 */
export function localizeContent(name: string, lang: HelperLang = 'en'): void {
  const display = name.trim() || 'Friend';
  currentName = display;
  currentLang = lang;
  const kn = toKannadaScript(display);
  const text: Record<string, string> = lang === 'hinglish' ? Object.assign({}, ...Object.values(HINGLISH).map((p) => p.text)) : {};
  const sub = (value: unknown, key: string): unknown => {
    if (typeof value === 'string') {
      if (key === 'accept') return value;
      const translated = TRANSLATABLE.has(key) ? (text[value] ?? value) : value;
      return translated.replaceAll('{NAME}', key === 'kn' || key === 'modelKn' ? kn : display);
    }
    if (Array.isArray(value)) return value.map((v) => sub(v, key));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sub(v, k)]));
    return value;
  };
  WORLDS = sub(AUTHORED, '') as WorldContent[];
  breakdowns = new Map();
  if (lang === 'hinglish') {
    for (const pack of Object.values(HINGLISH)) {
      for (const [tr, pairs] of Object.entries(pack.breakdown)) {
        breakdowns.set(trKey(tr.replaceAll('{NAME}', display)), pairs.map(([k, h]) => [k.replaceAll('{NAME}', display), h.replaceAll('{NAME}', display)] as const));
      }
    }
  }
  reindex();
}

/** Current helper language. */
export function helperLang(): HelperLang {
  return currentLang;
}

/** Word-by-word Hinglish breakdown of an ASCII Kannada phrase, when Hinglish is on and one exists. */
export function breakdownOf(tr: string): readonly (readonly [string, string])[] | undefined {
  return breakdowns.get(trKey(tr));
}

/** Returns the world with the given id (throws for unknown ids — content is static). */
export function getWorld(id: WorldId): WorldContent {
  const world = worldMap.get(id);
  if (!world) throw new Error(`Unknown world ${id}`);
  return world;
}

/** Looks up a vocabulary item by id. */
export function getItem(id: string): VocabItem | undefined {
  return itemMap.get(id);
}

/** Looks up a dialogue by id. */
export function getDialogue(id: string): Dialogue | undefined {
  return dialogueMap.get(id);
}

/** Looks up a build prompt by id. */
export function getBuild(id: string): BuildPrompt | undefined {
  return buildMap.get(id);
}

/** Looks up a free-talk scenario by id. */
export function getScenario(id: string): FreeTalkScenario | undefined {
  return scenarioMap.get(id);
}

/** All vocab items that can fill a `{CATEGORY}` slot. */
export function itemsInCategory(category: string): readonly VocabItem[] {
  return categoryMap.get(category as SlotCategory) ?? [];
}

/** Every vocab item in the game. */
export function allItems(): readonly VocabItem[] {
  return [...itemMap.values()];
}
