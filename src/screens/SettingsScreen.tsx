import { useState } from 'react';
import { allItems } from '../content';
import { FREEZE_COST } from '../engine/xp';
import { useGame, type Settings } from '../store/game';
import { AudioCheck } from '../components/AudioCheck';
import { TopBar } from '../components/TopBar';
import { CheatSheet, HelperLangPicker } from '../components/ui';
import { t } from '../i18n';
import type { Route } from './routes';

/** Preferences, audio checks, optional LLM, and progress management. */
/** Settings; Back returns to the screen it was opened from. */
export function SettingsScreen({ go, back }: { go: (r: Route) => void; back: Route }) {
  const s = useGame();
  const set = (patch: Partial<Settings>) => s.updateSettings(patch);
  const [confirmReset, setConfirmReset] = useState(false);
  const items = allItems();
  const validated = items.filter((i) => i.validated).length;

  return (
    <div className="screen settings">
      <TopBar onBack={() => go(back)} onSettings={() => undefined} />
      <h1>{t('Settings')}</h1>

      <section className="card">
        <h2>{t('Language')}</h2>
        <HelperLangPicker value={s.settings.helperLang} onChange={(v) => set({ helperLang: v })} />
        <CheatSheet />
      </section>

      <section className="card">
        <h2>{t('Audio')}</h2>
        <AudioCheck />
        <label className="field">
          <span>{t('NPC speech speed ({x}×)', { x: s.settings.rateMultiplier.toFixed(2) })}</span>
          <input type="range" min={0.6} max={1.3} step={0.05} value={s.settings.rateMultiplier} onChange={(e) => set({ rateMultiplier: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>{t('Answer input')}</span>
          <select value={s.settings.inputMode} onChange={(e) => set({ inputMode: e.target.value as Settings['inputMode'] })}>
            <option value="auto">{t('Voice, with typing fallback')}</option>
            <option value="voice">{t('Voice only')}</option>
            <option value="typed">{t('Typing (romanised Kannada)')}</option>
          </select>
        </label>
        <label className="field">
          <span>{t('English translation of NPC lines')}</span>
          <select value={s.settings.glossMode} onChange={(e) => set({ glossMode: e.target.value as Settings['glossMode'] })}>
            <option value="auto">{t('Adaptive (hidden as you improve)')}</option>
            <option value="always">{t('Always show')}</option>
            <option value="never">{t('Never show (immersion)')}</option>
          </select>
        </label>
      </section>

      <section className="card">
        <h2>{t('Streak')}</h2>
        <p className="small">
          {t('Current {c} · best {b} · freezes {f}/3. A freeze covers one missed day automatically.', { c: s.streak.count, b: s.streak.best, f: s.streak.freezes })}
        </p>
        <button className="btn" disabled={s.coins < FREEZE_COST || s.streak.freezes >= 3} onClick={() => s.buyFreeze()}>
          {t('Buy streak freeze ({n} coins)', { n: FREEZE_COST })}
        </button>
      </section>

      <section className="card">
        <h2>{t('AI conversation partner (optional)')}</h2>
        <p className="small">
          {t("The game is fully playable offline: answers are checked by a built-in phonetic matcher. If you enable this, free-talk NPCs ask an OpenAI-compatible model to interpret sentences the matcher didn't understand.")}
        </p>
        <p className="small warn-text">
          {t('Your API key is stored only in this browser (localStorage), and requests go directly from your browser to the endpoint. Only the scenario description and what you said are sent. Use a key you are comfortable storing on this device.')}
        </p>
        <label className="field row">
          <input type="checkbox" checked={s.settings.llm.enabled} onChange={(e) => set({ llm: { ...s.settings.llm, enabled: e.target.checked } })} />
          <span>{t('Enable AI fallback in free talk')}</span>
        </label>
        <label className="field">
          <span>{t('Endpoint (…/v1)')}</span>
          <input value={s.settings.llm.endpoint} onChange={(e) => set({ llm: { ...s.settings.llm, endpoint: e.target.value } })} placeholder="https://api.openai.com/v1 or http://localhost:11434/v1" />
        </label>
        <label className="field">
          <span>{t('Model')}</span>
          <input value={s.settings.llm.model} onChange={(e) => set({ llm: { ...s.settings.llm, model: e.target.value } })} />
        </label>
        <label className="field">
          <span>{t('API key')}</span>
          <input type="password" autoComplete="off" value={s.settings.llm.apiKey} onChange={(e) => set({ llm: { ...s.settings.llm, apiKey: e.target.value } })} />
        </label>
      </section>

      <section className="card">
        <h2>{t('Curriculum')}</h2>
        <p className="small">
          {t('{n} words and phrases across 10 worlds and 260 levels. Native-speaker review: {v}/{n} validated. Unreviewed entries are marked', { n: items.length, v: validated })}{' '}
          <code>validated: false</code> {t('in')} <code>src/content/worlds/*.ts</code>.
        </p>
        <label className="field row">
          <input type="checkbox" checked={s.settings.unlockAll} onChange={(e) => set({ unlockAll: e.target.checked })} />
          <span>{t('Unlock all levels (for reviewers / testing)')}</span>
        </label>
      </section>

      <section className="card">
        <h2>{t('Progress')}</h2>
        {confirmReset ? (
          <div className="row gap">
            <span className="small">{t('Erase all XP, stars and review history?')}</span>
            <button
              className="btn btn-danger"
              onClick={() => {
                s.resetProgress();
                setConfirmReset(false);
              }}
            >
              {t('Yes, reset')}
            </button>
            <button className="btn" onClick={() => setConfirmReset(false)}>
              {t('Cancel')}
            </button>
          </div>
        ) : (
          <button className="btn btn-danger" onClick={() => setConfirmReset(true)}>
            {t('Reset progress')}
          </button>
        )}
      </section>
    </div>
  );
}
