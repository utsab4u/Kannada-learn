import { useMemo, useState, type ReactNode } from 'react';
import { getDialogue, getItem, getScenario, getWorld } from '../content';
import { describeKind, LEVELS } from '../engine/levels';
import { newPhrases } from '../engine/coverage';
import { t } from '../i18n';
import { usePlayParams, useSpeaker } from '../ui/hooks';
import { completionReward, dayKey, levelFromXp, liveStreak, starsFor } from '../engine/xp';
import { sttSupported } from '../speech/recognizer';
import { isLevelUnlocked, useGame } from '../store/game';
import type { Level } from '../types';
import { Breakdown, Icon, KIND_ICON, Stars } from '../components/ui';
import type { Route } from './routes';
import { DrillMode } from './modes/DrillMode';
import { FreeTalkMode } from './modes/FreeTalkMode';
import { MissionMode } from './modes/MissionMode';
import type { ModeOutcome } from './modes/types';

interface Summary {
  readonly outcome: ModeOutcome;
  readonly stars: number;
  readonly firstClear: boolean;
  readonly xp: number;
  readonly coins: number;
  readonly levelUp?: number;
  readonly streak: number;
  readonly streakUp: boolean;
}

/** Runs one level: intro card → game mode → results with rewards. */
export function LevelScreen({ level, go, practice = false }: { level: Level; go: (r: Route) => void; practice?: boolean }) {
  const world = getWorld(level.world);
  const [phase, setPhase] = useState<'intro' | 'play' | 'result'>('intro');
  const [summary, setSummary] = useState<Summary>();
  const [run, setRun] = useState(0);

  const onFinish = (outcome: ModeOutcome) => {
    const s = useGame.getState();
    const today = dayKey(new Date());
    const beforeLevel = levelFromXp(s.xp).level;
    const beforeStreak = liveStreak(s.streak, today);
    const stars = outcome.passed ? Math.max(1, starsFor(outcome.accuracy)) : 0;
    const firstClear = practice ? false : s.completeLevel(level.id, outcome.accuracy, stars);
    const reward = stars > 0 ? completionReward(stars, firstClear, level.kind === 'boss') : { xp: 0, coins: 0 };
    const xp = outcome.xp + (practice ? 0 : reward.xp);
    const coins = practice ? Math.round(outcome.correct) : reward.coins;
    s.award(xp, coins);
    const after = useGame.getState();
    const afterLevel = levelFromXp(after.xp).level;
    const streak = liveStreak(after.streak, today);
    setSummary({ outcome, stars, firstClear, xp, coins, levelUp: afterLevel > beforeLevel ? afterLevel : undefined, streak, streakUp: streak > beforeStreak });
    setPhase('result');
  };

  // Every page inside a level offers the same labelled way back to the world's level path.
  const exit = () => go(practice ? { name: 'map' } : { name: 'world', world: level.world });
  const backLink = <BackLink label={practice ? t('Map') : t('Levels')} onClick={exit} />;

  if (phase === 'intro') return <Intro level={level} practice={practice} onStart={() => setPhase('play')} backLink={backLink} />;

  if (phase === 'play') {
    const props = { level, world, onFinish };
    return (
      <div className="screen play" style={{ ['--world' as string]: world.color }}>
        <div className="play-top">
          {backLink}
          <span className="play-title">
            <Icon name={KIND_ICON[level.kind]} size={16} /> {level.title}
          </span>
        </div>
        {level.kind === 'mission' || level.kind === 'boss' ? <MissionMode key={run} {...props} /> : level.kind === 'freetalk' ? <FreeTalkMode key={run} {...props} /> : <DrillMode key={run} {...props} />}
      </div>
    );
  }

  return (
    <Result
      level={level}
      summary={summary!}
      practice={practice}
      go={go}
      backLink={backLink}
      onRetry={() => {
        setRun(run + 1);
        setPhase('play');
      }}
    />
  );
}

function Intro({ level, practice, onStart, backLink }: { level: Level; practice: boolean; onStart: () => void; backLink: ReactNode }) {
  const world = getWorld(level.world);
  const dialogue = level.dialogueId ? getDialogue(level.dialogueId) : undefined;
  const scenario = level.scenarioId ? getScenario(level.scenarioId) : undefined;
  const preview = useMemo(
    () =>
      level.itemIds
        .slice(0, 8)
        .map((id) => getItem(id)?.en)
        .filter(Boolean),
    [level],
  );
  // Missions / builds may need words no learn level has taught yet: preview them before starting.
  const phrases = useMemo(() => (practice ? [] : newPhrases(level)), [level, practice]);
  const say = useSpeaker(usePlayParams(level.hard).rate);

  return (
    <div className="screen intro" style={{ ['--world' as string]: world.color }}>
      <div className="back">{backLink}</div>
      <div className={`intro-badge kind-${level.kind}`}>
        <Icon name={KIND_ICON[level.kind]} size={40} />
      </div>
      <div className="intro-kicker">{practice ? t('Daily practice') : `${world.name} · ${t('Level {n}', { n: level.number })}`}</div>
      <h1>{level.title}</h1>
      {level.hard && <div className="tag tag-hard">{t('Hard remix')}</div>}
      <p className="intro-desc">{describeKind(level.kind)}</p>
      {(dialogue || scenario) && (
        <div className="scene">
          <b>
            {(dialogue ?? scenario)!.npcName} · {(dialogue ?? scenario)!.npcRole}
          </b>
          <p>{(dialogue ?? scenario)!.setting}</p>
        </div>
      )}
      {preview.length > 0 && level.kind === 'learn' && (
        <div className="preview">
          <div className="fb-label">{t('You will learn to say')}</div>
          <div className="chips">
            {preview.map((p) => (
              <span key={p} className="chip">
                {p}
              </span>
            ))}
          </div>
        </div>
      )}
      {phrases.length > 0 && (
        <div className="preview new-phrases">
          <div className="fb-label">{t("New phrases you'll need: listen first")}</div>
          {phrases.map((p) => (
            <div key={p.tr} className="new-phrase">
              <button className="icon-btn" onClick={() => void say({ kn: p.kn })} aria-label={t('Play: {tr}', { tr: p.tr })} title={t('Play')}>
                <Icon name="speaker" />
              </button>
              <div>
                <div className="tr">{p.tr}</div>
                <Breakdown tr={p.tr} />
                <div className="gloss">{p.en}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      {!sttSupported() && (
        <div className="warn">{t('This browser can\'t recognise Kannada speech. Use Chrome or Edge for voice, or type romanised Kannada (e.g. "namaskaara").')}</div>
      )}
      <button className="btn btn-primary btn-wide btn-big" onClick={onStart} autoFocus>
        <Icon name="play" size={18} /> {t('Start')}
      </button>
      <div className="intro-hint">{t('Tip: use headphones, and press Space to talk.')}</div>
    </div>
  );
}

function Result({ level, summary, practice, go, backLink, onRetry }: { level: Level; summary: Summary; practice: boolean; go: (r: Route) => void; backLink: ReactNode; onRetry: () => void }) {
  const world = getWorld(level.world);
  const progress = useGame((s) => s.progress);
  const unlockAll = useGame((s) => s.settings.unlockAll);
  const next = LEVELS.find((l) => l.number === level.number + 1);
  const canNext = !practice && next && isLevelUnlocked(next.id, progress, unlockAll);
  const { outcome, stars } = summary;
  const won = stars > 0;

  return (
    <div className="screen result" style={{ ['--world' as string]: world.color }}>
      <div className="back">{backLink}</div>
      <div className={`result-head ${won ? 'won' : 'lost'}`}>
        <h1>{won ? (level.kind === 'boss' ? t('Boss defeated!') : t('Level cleared!')) : t('Not this time')}</h1>
        <Stars n={stars} size={40} />
        <p>{outcome.summary}</p>
      </div>
      <div className="result-grid">
        <div className="stat">
          <span className="stat-num">{Math.round(outcome.accuracy * 100)}%</span>
          <span className="stat-label">{level.kind === 'timed' ? t('of target') : t('accuracy')}</span>
        </div>
        <div className="stat">
          <span className="stat-num">+{summary.xp}</span>
          <span className="stat-label">XP</span>
        </div>
        <div className="stat">
          <span className="stat-num">+{summary.coins}</span>
          <span className="stat-label">{t('coins')}</span>
        </div>
        <div className="stat">
          <span className="stat-num">
            <Icon name="flame" size={20} className="flame" /> {summary.streak}
          </span>
          <span className="stat-label">{summary.streakUp ? t('streak extended!') : t('day streak')}</span>
        </div>
      </div>
      {summary.levelUp && <div className="banner">{t('Level up! You are now level {n}.', { n: summary.levelUp })}</div>}
      {summary.firstClear && level.kind === 'boss' && next && next.world !== level.world && (
        <div className="banner">{t('New world unlocked: {name}!', { name: getWorld(next.world).name })}</div>
      )}
      {!won && <p className="muted">{t('Clear with at least 55% to earn a star. Words you missed will come back in reviews.')}</p>}
      <div className="result-actions">
        <button className="btn" onClick={onRetry}>
          <Icon name="repeat" size={16} /> {t('Retry')}
        </button>
        {canNext ? (
          <button className="btn btn-primary" onClick={() => go({ name: 'level', levelId: next!.id })} autoFocus>
            {t('Next level')}
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => go(practice ? { name: 'map' } : { name: 'world', world: level.world })} autoFocus>
            {t('Continue')}
          </button>
        )}
      </div>
    </div>
  );
}

/** Labelled "← Levels" link shown on every page inside a level. */
function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="back-link" onClick={onClick}>
      <Icon name="back" size={18} /> {label}
    </button>
  );
}
