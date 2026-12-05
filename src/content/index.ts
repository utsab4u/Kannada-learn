import type { BuildPrompt, Dialogue, FreeTalkScenario, SlotCategory, VocabItem, WorldContent, WorldId } from '../types';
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

/** All worlds in progression order. */
export const WORLDS: readonly WorldContent[] = [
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

const worldMap = new Map<WorldId, WorldContent>(WORLDS.map((w) => [w.id, w]));
const itemMap = new Map<string, VocabItem>();
const dialogueMap = new Map<string, Dialogue>();
const buildMap = new Map<string, BuildPrompt>();
const scenarioMap = new Map<string, FreeTalkScenario>();
const categoryMap = new Map<SlotCategory, VocabItem[]>();

for (const world of WORLDS) {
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
