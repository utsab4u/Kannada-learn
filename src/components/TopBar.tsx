import { dayKey, levelFromXp, liveStreak, titleFor } from '../engine/xp';
import { useGame } from '../store/game';
import { Icon, Meter } from './ui';

/** Player status bar: level, XP, streak, coins, settings. */
export function TopBar({ onBack, onSettings }: { onBack?: () => void; onSettings: () => void }) {
  const xp = useGame((s) => s.xp);
  const coins = useGame((s) => s.coins);
  const streak = useGame((s) => s.streak);
  const { level, into, span } = levelFromXp(xp);
  const live = liveStreak(streak, dayKey(new Date()));

  return (
    <header className="topbar">
      {onBack ? (
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <Icon name="back" />
        </button>
      ) : (
        <span className="logo" aria-hidden="true">
          ಕ
        </span>
      )}
      <div className="tb-level" title={titleFor(level)}>
        <span className="tb-lvl">Lv {level}</span>
        <Meter value={into} max={span} height={6} color="var(--yellow)" label="XP to next level" />
      </div>
      <span className={`tb-pill ${live > 0 ? 'tb-streak-on' : ''}`} title={`${live}-day streak · ${streak.freezes} freezes`}>
        <Icon name="flame" size={16} /> {live}
      </span>
      <span className="tb-pill tb-coins" title="Coins">
        <Icon name="coin" size={16} /> {coins}
      </span>
      <button className="icon-btn" onClick={onSettings} aria-label="Settings">
        <Icon name="gear" />
      </button>
    </header>
  );
}
