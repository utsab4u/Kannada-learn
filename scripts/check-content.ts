/**
 * Content sanity check: `npm run check:content`.
 * Fails on structural errors and name-handling regressions; reports words used before they're taught.
 */
import { hinglishCoverage, localizeContent, WORLDS } from '../src/content';
import { newPhrases } from '../src/engine/coverage';
import { evaluate } from '../src/engine/evaluate';
import { LEVELS } from '../src/engine/levels';
import { toKannadaScript } from '../src/engine/phonetics';

const SLOTS = new Set(['FOOD', 'DRINK', 'PLACE', 'NUMBER', 'PERSON', 'COLOR', 'PRODUCE', 'THING', 'TIME', 'DAY', 'FEELING', 'BODY', 'ACTIVITY', 'DIRECTION', 'WEATHER', 'ADJ', 'NAME']);
const errors: string[] = [];
const fail = (msg: string) => errors.push(msg);

// Self-checks for the name logic (romanised name → Kannada TTS spelling, unvalidated {NAME} slot).
const kn: Record<string, string> = { Utsab: 'ಉತ್ಸಬ್', Alex: 'ಅಲೆಕ್ಸ್', Priya: 'ಪ್ರಿಯ', 'Ravi Kumar': 'ರವಿ ಕುಮರ್', 'ಸುಮಾ': 'ಸುಮಾ' };
for (const [ascii, want] of Object.entries(kn)) if (toKannadaScript(ascii) !== want) fail(`toKannadaScript(${ascii}) = ${toKannadaScript(ascii)}, want ${want}`);
const judge = (heard: string, patterns: string[]) => evaluate([heard], patterns, { threshold: 0.8 }).verdict;
if (judge('ನನ್ನ ಹೆಸರು ಉತ್ಸವ್', ['nanna hesaru {NAME}']) !== 'correct') fail('{NAME}: a mangled name should still be accepted');
if (judge('nanna hesaru mary ann', ['nanna hesaru {NAME}']) !== 'correct') fail('{NAME}: two-word names should be accepted');
if (judge('naanu chennaagideeni', ['naanu {NAME}']) === 'correct') fail('{NAME}: known vocabulary must not count as a name');
if (judge('nanage neeru beku', ['nanna hesaru {NAME}']) === 'correct') fail('{NAME}: the anchor words must still be required');

// Structure + pattern syntax.
const ids = new Set<string>();
const balanced = (p: string) => {
  let d = 0;
  for (const c of p) {
    if ('([{'.includes(c)) d++;
    if (')]}'.includes(c)) d--;
    if (d < 0) return false;
  }
  return d === 0;
};
for (const w of WORLDS) {
  if (w.groups.length !== 5) fail(`${w.id}: ${w.groups.length} groups, want 5`);
  if (w.dialogues.map((d) => d.kind).join() !== 'mission,mission,boss') fail(`${w.id}: dialogues must be mission, mission, boss`);
  if (w.builds.length < 6) fail(`${w.id}: ${w.builds.length} builds, want ≥ 6`);
  if (!w.freetalk.intents.some((i) => i.ends)) fail(`${w.id}: free talk needs an intent with ends: true`);
  const patterns = [
    ...w.groups.flatMap((g) => g.items.flatMap((i) => i.accept ?? [])),
    ...w.dialogues.flatMap((d) => d.turns.flatMap((t) => t.accept)),
    ...w.builds.flatMap((b) => b.accept),
    ...w.freetalk.intents.flatMap((i) => i.accept),
  ];
  for (const p of patterns) {
    if (!balanced(p)) fail(`${w.id}: unbalanced brackets in "${p}"`);
    for (const [, cat] of p.matchAll(/\{([^}]*)\}/g)) if (!SLOTS.has(cat)) fail(`${w.id}: unknown slot {${cat}} in "${p}"`);
    if (/\{NAME\}/.test(p) && !p.replace(/\[[^\]]*\]|\{NAME\}|\s/g, '')) fail(`${w.id}: "${p}" accepts any word, anchor {NAME} with required words`);
  }
  for (const item of w.groups.flatMap((g) => g.items)) {
    if (ids.has(item.id)) fail(`duplicate item id ${item.id}`);
    ids.add(item.id);
  }
}
if (LEVELS.length < 250) fail(`only ${LEVELS.length} levels`);

// Coverage report (informational: the level intro previews these phrases).
localizeContent("Friend");
let previewed = 0;
const perWorld: Record<string, number> = {};
for (const l of LEVELS) {
  for (const p of newPhrases(l)) {
    previewed++;
    perWorld[l.world] = (perWorld[l.world] ?? 0) + 1;
    if (process.argv.includes('--verbose')) console.log(`  L${l.number} ${l.id}: "${p.tr}" (new: ${p.newWords.join(', ')})`);
  }
}
console.log(`${LEVELS.length} levels, ${ids.size} items. ${previewed} answers use words not taught yet (previewed on the level intro):`, perWorld);

// Hinglish coverage (informational: untranslated strings fall back to English).
const hi = hinglishCoverage();
const hiSummary = Object.fromEntries(Object.entries(hi).map(([w, c]) => [w, `${c.missingText.length} text, ${c.missingBreakdown.length} breakdowns missing`]));
console.log('Hinglish:', hiSummary);
if (process.argv.includes('--verbose')) {
  for (const [w, c] of Object.entries(hi)) {
    c.missingText.forEach((s) => console.log(`  ${w} text: ${s}`));
    c.missingBreakdown.forEach((s) => console.log(`  ${w} breakdown: ${s}`));
  }
}

if (errors.length) {
  console.error(`\n✘ ${errors.length} problem(s):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log('✓ content OK');
