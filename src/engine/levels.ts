/**
 * Generates the 260-level progression (10 worlds × 26 levels) from authored content.
 */
import { WORLDS } from '../content';
import { t } from '../i18n';
import type { Level, LevelKind, WorldContent, WorldId } from '../types';

type Step =
  | { kind: Exclude<LevelKind, 'mission' | 'build' | 'freetalk' | 'boss' | 'review'>; groups: number[]; hard?: boolean }
  | { kind: 'mission'; dialogue: 0 | 1; hard?: boolean }
  | { kind: 'build'; builds: number[] }
  | { kind: 'review' }
  | { kind: 'freetalk' }
  | { kind: 'boss' };

/** Per-world template: introduce → practise → apply → review → master. */
const TEMPLATE: readonly Step[] = [
  { kind: 'learn', groups: [0] },
  { kind: 'listen', groups: [0] },
  { kind: 'learn', groups: [1] },
  { kind: 'battle', groups: [0, 1] },
  // Each word group is taught before the mission / builds that use it.
  { kind: 'learn', groups: [2] },
  { kind: 'mission', dialogue: 0 },
  { kind: 'timed', groups: [0, 1, 2] },
  { kind: 'review' },
  { kind: 'learn', groups: [3] },
  { kind: 'build', builds: [0, 1] },
  { kind: 'battle', groups: [2, 3] },
  { kind: 'listen', groups: [2, 3] },
  { kind: 'learn', groups: [4] },
  { kind: 'mission', dialogue: 1 },
  { kind: 'timed', groups: [3, 4] },
  { kind: 'build', builds: [2, 3, 4] },
  { kind: 'review' },
  { kind: 'battle', groups: [0, 1, 2, 3, 4], hard: true },
  { kind: 'mission', dialogue: 0, hard: true },
  { kind: 'listen', groups: [0, 1, 2, 3, 4], hard: true },
  { kind: 'freetalk' },
  { kind: 'timed', groups: [0, 1, 2, 3, 4], hard: true },
  { kind: 'build', builds: [5, 6, 7] },
  { kind: 'mission', dialogue: 1, hard: true },
  { kind: 'review' },
  { kind: 'boss' },
];

const KIND_TITLES: Record<LevelKind, string> = {
  learn: 'Kali — Learn',
  listen: 'Kelu — Listen',
  battle: 'Vocab Battle',
  timed: 'Rush Hour',
  mission: 'Mission',
  review: 'Revision',
  build: 'Sentence Forge',
  freetalk: 'Free Talk',
  boss: 'Boss',
};

function buildWorldLevels(world: WorldContent, startNumber: number): Level[] {
  const missions = world.dialogues.filter((d) => d.kind === 'mission');
  const boss = world.dialogues.find((d) => d.kind === 'boss');
  return TEMPLATE.map((step, index): Level => {
    const id = `${world.id}-${String(index + 1).padStart(2, '0')}`;
    const base = { id, world: world.id, index, number: startNumber + index, kind: step.kind, hard: false };
    const allItems = world.groups.flatMap((g) => g.items.map((i) => i.id));
    switch (step.kind) {
      case 'mission': {
        const d = missions[step.dialogue] ?? missions[0];
        return { ...base, hard: !!step.hard, title: `${step.hard ? 'Remix: ' : ''}${d.title}`, itemIds: allItems, dialogueId: d.id };
      }
      case 'boss':
        return { ...base, title: boss?.title ?? 'Boss', itemIds: allItems, dialogueId: boss?.id };
      case 'build': {
        const ids = step.builds.map((i) => world.builds[i % world.builds.length].id);
        return { ...base, title: KIND_TITLES.build, itemIds: allItems, buildIds: [...new Set(ids)] };
      }
      case 'freetalk':
        return { ...base, title: world.freetalk.title, itemIds: allItems, scenarioId: world.freetalk.id };
      case 'review':
        return { ...base, title: KIND_TITLES.review, itemIds: [] }; // filled from the SRS queue at play time
      default: {
        const groups = step.groups.map((g) => world.groups[g]).filter(Boolean);
        const title = step.kind === 'learn' ? groups[0].title : groups.length === 1 ? groups[0].title : step.groups.length === 5 ? 'All of it!' : groups.map((g) => g.title).join(' + ');
        return {
          ...base,
          hard: !!step.hard,
          title: `${KIND_TITLES[step.kind]}: ${title}`,
          itemIds: groups.flatMap((g) => g.items.map((i) => i.id)),
        };
      }
    }
  });
}

/** Every level in the game, in order. */
export const LEVELS: readonly Level[] = (() => {
  const out: Level[] = [];
  for (const world of WORLDS) out.push(...buildWorldLevels(world, out.length + 1));
  return out;
})();

const levelMap = new Map(LEVELS.map((l) => [l.id, l]));

/** Look up a level by id. */
export function getLevel(id: string): Level | undefined {
  return levelMap.get(id);
}

/** Levels belonging to one world. */
export function levelsOf(world: WorldId): readonly Level[] {
  return LEVELS.filter((l) => l.world === world);
}

/** Short description of a level kind for intro cards. */
export function describeKind(kind: LevelKind): string {
  switch (kind) {
    case 'learn':
      return t('Hear new words and phrases, then say them back. Your ear learns first.');
    case 'listen':
      return t('Listen to Kannada and pick what it means. Pure ear training.');
    case 'battle':
      return t('Defeat the enemy by saying the right Kannada. Wrong answers cost hearts.');
    case 'timed':
      return t('Say as many as you can before the clock runs out. Combos multiply XP.');
    case 'mission':
      return t('A real Bengaluru situation. Talk your way through it.');
    case 'review':
      return t('Spaced repetition: words you are about to forget come back to you.');
    case 'build':
      return t('Make your own sentences. Any correct sentence built from words you know counts.');
    case 'freetalk':
      return t('Unscripted chat. Achieve the goals in any order, in your own words.');
    case 'boss':
      return t('The world boss. No gloss, a ticking clock, and limited patience. Win to unlock the next world.');
  }
}
