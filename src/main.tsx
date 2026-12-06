import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { localizeContent } from './content';
import { useGame } from './store/game';
import './styles.css';

// NPCs address the player by name, in the chosen helper language: re-localise content when either changes.
// Registered before React renders, so content is updated before components re-render.
const localize = () => {
  const s = useGame.getState();
  localizeContent(s.name, s.settings.helperLang ?? 'en');
};
localize();
useGame.subscribe((s, prev) => {
  if (s.name !== prev.name || s.settings.helperLang !== prev.settings.helperLang) localize();
});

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
