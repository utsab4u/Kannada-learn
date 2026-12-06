import { useEffect, useRef } from 'react';
import { getWorld } from '../content';
import { levelsOf } from '../engine/levels';
import { isCleared, isLevelUnlocked, useGame } from '../store/game';
import type { WorldId } from '../types';
import { Icon, KIND_ICON, Stars } from '../components/ui';
import { TopBar } from '../components/TopBar';
import { t } from '../i18n';
import type { Route } from './routes';

/** A world's 26-level path. */
export function WorldScreen({ worldId, go }: { worldId: WorldId; go: (r: Route) => void }) {
  const world = getWorld(worldId);
  const progress = useGame((s) => s.progress);
  const unlockAll = useGame((s) => s.settings.unlockAll);
  const levels = levelsOf(worldId);
  const current = levels.find((l) => !isCleared(progress, l.id) && isLevelUnlocked(l.id, progress, unlockAll));
  const currentRef = useRef<HTMLButtonElement>(null);

  // Braces matter: Chrome's scrollIntoView may return a Promise, which React would treat as a cleanup fn.
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, []);

  return (
    <div className="screen world" style={{ ['--world' as string]: world.color }}>
      <TopBar onBack={() => go({ name: 'map' })} onSettings={() => go({ name: 'settings', from: { name: 'world', world: worldId } })} />
      <section className="world-head">
        <div className="world-kn big">{world.kn}</div>
        <h1>{world.name}</h1>
        <p className="muted">{world.description}</p>
        <div className="chips">
          {world.skills.map((sk) => (
            <span key={sk} className="chip">
              {sk}
            </span>
          ))}
        </div>
      </section>
      <div className="path">
        {levels.map((l) => {
          const unlocked = isLevelUnlocked(l.id, progress, unlockAll);
          const stars = progress[l.id]?.stars ?? 0;
          const isCurrent = current?.id === l.id;
          const offset = Math.round(Math.sin(l.index * 0.9) * 70);
          return (
            <div key={l.id} className="node-row" style={{ transform: `translateX(${offset}px)` }}>
              <button
                ref={isCurrent ? currentRef : undefined}
                className={`node node-${l.kind} ${unlocked ? '' : 'node-locked'} ${isCurrent ? 'node-current' : ''} ${stars ? 'node-done' : ''}`}
                onClick={() => unlocked && go({ name: 'level', levelId: l.id })}
                disabled={!unlocked}
                aria-label={`${t('Level {n}', { n: l.number })}: ${l.title}${unlocked ? '' : ` (${t('locked')})`}`}
              >
                <Icon name={unlocked ? KIND_ICON[l.kind] : 'lock'} size={l.kind === 'boss' ? 34 : 24} />
              </button>
              <div className="node-label">
                <span className="node-num">{l.number}</span> {l.title}
                {l.hard && <span className="tag tag-hard">{t('hard')}</span>}
                {stars > 0 && <Stars n={stars} size={12} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
