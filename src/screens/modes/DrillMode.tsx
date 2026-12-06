import { useCallback, useMemo, useRef, useState } from 'react';
import { allItems, getBuild, getItem } from '../../content';
import { dueIds, weakestIds } from '../../engine/srs';
import { t } from '../../i18n';
import { useGame } from '../../store/game';
import type { Level, VocabItem, WorldContent } from '../../types';
import { Exercise, type ExerciseOutcome, type ExerciseSpec } from '../../components/Exercise';
import { Hearts, Icon, Meter, TimerBar } from '../../components/ui';
import { shuffle, useCountdown, usePlayParams, type PlayParams } from '../../ui/hooks';
import type { ModeOutcome } from './types';

const BATTLE_HEARTS = 3;

/** Picks listening-choice distractors, preferring items from the same world. */
function distractors(item: VocabItem, world: WorldContent, n: number): VocabItem[] {
  const same = world.groups.flatMap((g) => g.items).filter((i) => i.id !== item.id && i.en !== item.en);
  const pool = same.length >= n ? same : [...same, ...allItems().filter((i) => i.id !== item.id && i.en !== item.en)];
  return shuffle(pool).slice(0, n);
}

function listenSpec(item: VocabItem, world: WorldContent, choices: number): ExerciseSpec {
  return { type: 'listen', item, options: shuffle([item, ...distractors(item, world, choices - 1)]) };
}

function resolve(ids: readonly string[]): VocabItem[] {
  return ids.map(getItem).filter((i): i is VocabItem => !!i);
}

/** Items for a review: due cards first, then the weakest, then the world's first group. */
function reviewPool(srs: ReturnType<typeof useGame.getState>['srs'], world: WorldContent, n: number): VocabItem[] {
  const due = dueIds(srs, Date.now(), n);
  const weak = weakestIds(srs, n - due.length, new Set(due));
  const items = resolve([...due, ...weak]);
  return items.length >= 4 ? items : [...items, ...world.groups[0].items].slice(0, n);
}

/** Builds the linear exercise list for non-endless kinds, or the pool for endless ones. */
function plan(level: Level, world: WorldContent, params: PlayParams, srs: ReturnType<typeof useGame.getState>['srs']) {
  const focus = resolve(level.itemIds);
  switch (level.kind) {
    case 'learn':
      return { linear: [...focus.map((item): ExerciseSpec => ({ type: 'repeat', item })), ...shuffle(focus).map((item): ExerciseSpec => ({ type: 'translate', item }))] };
    case 'listen':
      return { linear: shuffle(focus).slice(0, 10).map((item) => listenSpec(item, world, params.choices)) };
    case 'build': {
      const builds = (level.buildIds ?? []).map(getBuild).filter((b) => !!b);
      return { linear: builds.map((prompt): ExerciseSpec => ({ type: 'build', prompt: prompt! })) };
    }
    case 'review':
      return { linear: shuffle(reviewPool(srs, world, 10)).map((item): ExerciseSpec => ({ type: 'translate', item })) };
    default: {
      // battle / timed: focus items + a spaced-repetition mix.
      const reviewCount = Math.round(focus.length * params.reviewMix);
      const focusIds = new Set(focus.map((f) => f.id));
      const extra = resolve(dueIds(srs, Date.now(), 20).filter((id) => !focusIds.has(id))).slice(0, reviewCount);
      return { pool: shuffle([...shuffle(focus).slice(0, 14), ...extra]) };
    }
  }
}

/** Drill-style levels: learn, listen, battle, timed, review, build. */
export function DrillMode({ level, world, onFinish }: { level: Level; world: WorldContent; onFinish: (o: ModeOutcome) => void }) {
  const params = usePlayParams(level.hard);
  const [setup] = useState(() => plan(level, world, params, useGame.getState().srs));
  const [i, setI] = useState(0);
  const [stats, setStats] = useState({ score: 0, answered: 0, xp: 0, combo: 0, bestCombo: 0, hits: 0, hearts: BATTLE_HEARTS });
  const done = useRef(false);

  const isBattle = level.kind === 'battle';
  const isTimed = level.kind === 'timed';
  const pool = setup.pool ?? [];
  const linear = setup.linear ?? [];
  const hitsNeeded = Math.min(8, Math.max(5, pool.length));
  const timedTarget = Math.max(5, Math.round(params.roundSeconds / 9));
  const enemy = world.enemies[level.index % world.enemies.length];

  const spec = useMemo<ExerciseSpec | undefined>(() => {
    if (setup.linear) return linear[i];
    if (pool.length === 0) return undefined;
    const item = pool[i % pool.length];
    // Battles mix speaking with listening; timed rounds are pure speaking.
    return isBattle && i % 3 === 2 ? listenSpec(item, world, params.choices) : { type: 'translate', item };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one spec per index
  }, [i]);

  const finish = useCallback(
    (s: typeof stats, reason?: string) => {
      if (done.current) return;
      done.current = true;
      if (isTimed) {
        const ratio = Math.min(1, s.score / timedTarget);
        onFinish({ accuracy: ratio, passed: ratio >= 0.55, xp: s.xp, correct: s.score, total: s.answered, summary: t('{n} answers in {s}s · best combo {c}', { n: Math.floor(s.score), s: params.roundSeconds, c: s.bestCombo }) });
        return;
      }
      const accuracy = s.answered ? s.score / s.answered : 0;
      const passed = isBattle ? s.hits >= hitsNeeded : accuracy >= 0.55;
      onFinish({
        accuracy,
        passed,
        xp: s.xp,
        correct: s.score,
        total: s.answered,
        summary: reason ?? (isBattle ? (passed ? t('{enemy} defeated!', { enemy }) : t('{enemy} got away…', { enemy })) : t('Best combo {c}', { c: s.bestCombo })),
      });
    },
    [isTimed, isBattle, timedTarget, hitsNeeded, enemy, onFinish, params.roundSeconds],
  );

  const statsRef = useRef(stats);
  statsRef.current = stats;
  const roundLeft = useCountdown(params.roundSeconds, isTimed && !done.current, () => finish(statsRef.current));

  const onDone = useCallback(
    (o: ExerciseOutcome) => {
      const s = statsRef.current;
      const gain = o.verdict === 'correct' ? 1 : o.verdict === 'close' ? 0.5 : 0;
      const combo = o.verdict === 'correct' ? s.combo + 1 : o.verdict === 'close' ? s.combo : 0;
      const next = {
        score: s.score + gain,
        answered: s.answered + 1,
        xp: s.xp + o.xp,
        combo,
        bestCombo: Math.max(s.bestCombo, combo),
        hits: s.hits + (o.verdict === 'wrong' ? 0 : 1),
        hearts: s.hearts - (isBattle && o.verdict === 'wrong' ? 1 : 0),
      };
      setStats(next);
      if (isBattle && (next.hits >= hitsNeeded || next.hearts <= 0)) return finish(next);
      if (setup.linear && i + 1 >= linear.length) return finish(next);
      setI(i + 1);
    },
    [i, isBattle, hitsNeeded, setup.linear, linear.length, finish],
  );

  if (!spec) {
    return (
      <div className="empty">
        <p>{t('Nothing to practise yet. Clear a few learn levels first!')}</p>
        <button className="btn btn-primary" onClick={() => finish(stats, t('Nothing to review'))}>
          {t('Back')}
        </button>
      </div>
    );
  }

  return (
    <div className="drill">
      <div className="hud">
        {isBattle ? (
          <div className="battle-hud">
            <div className="enemy">
              <Icon name="sword" size={18} />
              <span className="enemy-name">{enemy}</span>
            </div>
            <Meter value={hitsNeeded - stats.hits} max={hitsNeeded} color="var(--red)" height={10} label={t('enemy health')} />
            <Hearts n={stats.hearts} max={BATTLE_HEARTS} />
          </div>
        ) : isTimed ? (
          <div className="timed-hud">
            <TimerBar left={roundLeft} total={params.roundSeconds} />
            <span className="score-pill">
              {Math.floor(stats.score)} / {timedTarget}
            </span>
          </div>
        ) : (
          <Meter value={i} max={linear.length} label={t('level progress')} />
        )}
        {stats.combo >= 2 && <span className="combo">{t('Combo x{n}', { n: stats.combo })}</span>}
      </div>
      <Exercise
        key={i}
        spec={spec}
        params={params}
        combo={stats.combo}
        fast={isTimed}
        timeLimit={isBattle && spec.type !== 'listen' ? params.answerSeconds + 4 : undefined}
        onDone={onDone}
      />
    </div>
  );
}
