import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { setPlayerName } from './content';
import { useGame } from './store/game';
import './styles.css';

// NPCs address the player by name: personalise content now and whenever the name changes.
setPlayerName(useGame.getState().name);
useGame.subscribe((s, prev) => s.name !== prev.name && setPlayerName(s.name));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Register the offline cache only in production builds (avoids stale assets during `vite dev`).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}
