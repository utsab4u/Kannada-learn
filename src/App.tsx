import { useEffect, useMemo, useState } from 'react';
import { WORLDS } from './content';
import { getLevel } from './engine/levels';
import { t } from './i18n';
import { stopSpeaking } from './speech/tts';
import { isWorldUnlocked, useGame } from './store/game';
import type { Level } from './types';
import { LevelScreen } from './screens/LevelScreen';
import { MapScreen } from './screens/MapScreen';
import { Onboarding } from './screens/Onboarding';
import type { Route } from './screens/routes';
import { SettingsScreen } from './screens/SettingsScreen';
import { WorldScreen } from './screens/WorldScreen';

/** Root component with a tiny state-based router. */
export function App() {
  const onboarded = useGame((s) => s.onboarded);
  // Re-render everything when the helper language changes (content is re-localised in main.tsx).
  const lang = useGame((s) => s.settings.helperLang);
  const progress = useGame((s) => s.progress);
  const [route, setRoute] = useState<Route>({ name: 'map' });

  useEffect(() => {
    stopSpeaking();
    window.scrollTo(0, 0);
  }, [route]);

  // Daily practice reviews spaced-repetition items, themed on the furthest unlocked world.
  const practiceLevel = useMemo<Level>(() => {
    const world = [...WORLDS].reverse().find((w) => isWorldUnlocked(w.id, progress, false)) ?? WORLDS[0];
    return { id: 'daily-review', world: world.id, index: 0, number: 0, kind: 'review', title: t('Daily Review'), itemIds: [], hard: false };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lang re-localises the title
  }, [progress, lang]);

  if (!onboarded) return <Onboarding />;

  switch (route.name) {
    case 'world':
      return <WorldScreen key={route.world} worldId={route.world} go={setRoute} />;
    case 'level': {
      const level = getLevel(route.levelId);
      return level ? <LevelScreen key={level.id} level={level} go={setRoute} /> : <MapScreen go={setRoute} />;
    }
    case 'practice':
      return <LevelScreen key="practice" level={practiceLevel} practice go={setRoute} />;
    case 'settings':
      return <SettingsScreen go={setRoute} back={route.from ?? { name: 'map' }} />;
    default:
      return <MapScreen go={setRoute} />;
  }
}
