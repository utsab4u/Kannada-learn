import { dayKey, levelFromXp, liveStreak, titleFor } from '../engine/xp';
import { t } from '../i18n';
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
        <button className="icon-btn" onClick={onBack} aria-label={t('Back')}>
          <Icon name="back" />
        </button>
      ) : (
        <span className="logo" aria-hidden="true">
          ಕ
        </span>
      )}
      <div className="tb-level" title={titleFor(level)}>
        <span className="tb-lvl">{t('Lv {n}', { n: level })}</span>
        <Meter value={into} max={span} height={6} color="var(--yellow)" label={t('XP to next level')} />
      </div>
      <span className={`tb-pill ${live > 0 ? 'tb-streak-on' : ''}`} title={t('{n}-day streak · {f} freezes', { n: live, f: streak.freezes })}>
        <Icon name="flame" size={16} /> {live}
      </span>
      <span className="tb-pill tb-coins" title={t('Coins')}>
        <Icon name="coin" size={16} /> {coins}
      </span>
      <button className="icon-btn" onClick={onSettings} aria-label={t('Settings')}>
        <Icon name="gear" />
      </button>
    </header>
  );
}
