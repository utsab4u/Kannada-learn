import { WORLDS } from '../content';
import { levelsOf } from '../engine/levels';
import { dueIds } from '../engine/srs';
import { DAILY_GOAL_XP, dayKey, levelFromXp, liveStreak, titleFor } from '../engine/xp';
import { isCleared, isWorldUnlocked, useGame } from '../store/game';
import { t } from '../i18n';
import { CheatSheet, Icon, Meter, Stars } from '../components/ui';
import { TopBar } from '../components/TopBar';
import type { Route } from './routes';

/** Bengaluru map: daily goal, review shortcut, and the list of worlds. */
export function MapScreen({ go }: { go: (r: Route) => void }) {
  const s = useGame();
  const today = dayKey(new Date());
  const dailyXp = s.daily.day === today ? s.daily.xp : 0;
  const due = dueIds(s.srs, Date.now(), 99).length;
  const { level } = levelFromXp(s.xp);
  const streak = liveStreak(s.streak, today);

  return (
    <div className="screen map">
      <TopBar onSettings={() => go({ name: 'settings' })} />
      <section className="hello">
        <div>
          <div className="muted">Namaskaara, {s.name}!</div>
          <div className="rank">{titleFor(level)}</div>
        </div>
        <div className="daily">
          <div className="daily-row">
            <span>{t('Daily goal')}</span>
            <span>
              {Math.min(dailyXp, DAILY_GOAL_XP)}/{DAILY_GOAL_XP} XP
            </span>
          </div>
          <Meter value={dailyXp} max={DAILY_GOAL_XP} color="var(--green)" label={t('daily goal')} />
          <div className="muted small">{dailyXp >= DAILY_GOAL_XP ? t('Done for today — sakkath!') : streak > 0 ? t('Keep your {n}-day streak alive', { n: streak }) : t('Start a streak today')}</div>
        </div>
      </section>
      <CheatSheet />

      <button className="review-cta" onClick={() => go({ name: 'practice' })} disabled={Object.keys(s.srs).length === 0}>
        <Icon name="repeat" size={22} />
        <span>
          <b>{t('Daily review')}</b>
          <span className="muted small">{due > 0 ? t('{n} words are due — refresh them before you forget', { n: due }) : t('Practise your weakest words')}</span>
        </span>
        {due > 0 && <span className="badge">{due}</span>}
      </button>

      <div className="worlds">
        {WORLDS.map((w, idx) => {
          const unlocked = isWorldUnlocked(w.id, s.progress, s.settings.unlockAll);
          const levels = levelsOf(w.id);
          const cleared = levels.filter((l) => isCleared(s.progress, l.id)).length;
          const stars = levels.reduce((a, l) => a + (s.progress[l.id]?.stars ?? 0), 0);
          const prev = WORLDS[idx - 1];
          return (
            <button
              key={w.id}
              className={`world-card ${unlocked ? '' : 'locked'} ${idx % 2 ? 'right' : 'left'}`}
              style={{ ['--world' as string]: w.color }}
              onClick={() => unlocked && go({ name: 'world', world: w.id })}
              disabled={!unlocked}
            >
              <div className="world-num">{w.order}</div>
              <div className="world-info">
                <div className="world-kn">{w.kn}</div>
                <div className="world-name">{w.name}</div>
                <div className="world-tag">{w.tagline}</div>
                {unlocked ? (
                  <div className="world-progress">
                    <Meter value={cleared} max={levels.length} color={w.color} height={6} label={t('{name} progress', { name: w.name })} />
                    <span className="small">
                      {cleared}/{levels.length} · <Stars n={1} size={12} /> {stars}/{levels.length * 3}
                    </span>
                  </div>
                ) : (
                  <div className="world-lock">
                    <Icon name="lock" size={14} /> {t('Defeat the {name} boss to unlock', { name: prev?.name ?? '' })}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
      <footer className="foot muted small">
        {t('{n} answers · {p}% understood · skill {r}/5', { n: s.stats.answers, p: s.stats.answers ? Math.round((s.stats.correct / s.stats.answers) * 100) : 0, r: s.rating.toFixed(1) })}
      </footer>
    </div>
  );
}
