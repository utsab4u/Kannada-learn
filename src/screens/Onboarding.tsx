import { useState } from 'react';
import { useGame } from '../store/game';
import { AudioCheck } from '../components/AudioCheck';
import { HelperLangPicker } from '../components/ui';
import { t } from '../i18n';

/** First-run welcome: name, how the game works, and an audio check. */
export function Onboarding() {
  const finish = useGame((s) => s.finishOnboarding);
  const [name, setName] = useState('');
  const lang = useGame((s) => s.settings.helperLang);

  return (
    <div className="screen onboarding">
      <div className="ob-logo">ಕ</div>
      <h1>Namma Kannada Quest</h1>
      <p className="lead">{t('Learn to speak Bengaluru Kannada by talking your way through the city.')}</p>
      <ul className="ob-list">
        <li>
          <b>{t('Listen and speak')}</b>: {t('no reading or writing needed.')}
        </li>
        <li>
          <b>{t('10 worlds and 260 levels')}</b>{t(', from your PG room to darshinis, auto stands, Namma Metro and a trip to Nandi Hills.')}
        </li>
        <li>
          <b>{t('Battles, timed rounds, missions and bosses')}</b>{t(". Words come back for review just before you'd forget them.")}
        </li>
        <li>
          <b>{t('Many right answers')}</b>{t('. Say it your way: polite or casual, in different words, or with your own sentences.')}
        </li>
      </ul>
      <HelperLangPicker value={lang} onChange={(v) => useGame.getState().updateSettings({ helperLang: v })} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          finish(name);
        }}
      >
        <label className="field">
          <span>{t('What should NPCs call you?')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Your name')} maxLength={24} autoFocus />
        </label>
        <div className="card">
          <AudioCheck />
        </div>
        <button className="btn btn-primary btn-wide btn-big">Hogona! ({t("Let's go")})</button>
      </form>
    </div>
  );
}
