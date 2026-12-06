import { useCallback, useEffect, useRef, useState } from 'react';
import { describeSttError, listen, sttSupported, type ListenHandle } from '../speech/recognizer';
import { stopSpeaking } from '../speech/tts';
import { t } from '../i18n';
import { useGame } from '../store/game';
import { Icon } from './ui';

type MicState = 'idle' | 'listening' | 'processing';

/**
 * Voice-first answer input. Tap the mic (or press Space) to speak Kannada;
 * falls back to romanised typing when speech recognition is unavailable.
 */
export function SpeakInput({ onAnswer, disabled = false, placeholder = 'Type what you would say (e.g. ondu coffee kodi)' }: {
  onAnswer: (alternatives: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const inputMode = useGame((s) => s.settings.inputMode);
  const voiceAvailable = sttSupported() && inputMode !== 'typed';
  const [typed, setTyped] = useState(!voiceAvailable);
  const [state, setState] = useState<MicState>('idle');
  const [error, setError] = useState<string>();
  const [text, setText] = useState('');
  const handle = useRef<ListenHandle>();

  useEffect(() => () => handle.current?.abort(), []);
  useEffect(() => {
    if (disabled) {
      handle.current?.abort();
      handle.current = undefined;
      setState('idle');
    }
  }, [disabled]);

  const toggle = useCallback(() => {
    if (disabled) return;
    if (state === 'listening') {
      setState('processing');
      handle.current?.stop();
      return;
    }
    if (state !== 'idle') return;
    stopSpeaking();
    setError(undefined);
    setState('listening');
    const h = listen('kn-IN');
    handle.current = h;
    h.result
      .then((alts) => {
        if (handle.current !== h) return;
        handle.current = undefined;
        setState('idle');
        onAnswer(alts);
      })
      .catch((e: Error) => {
        if (handle.current !== h) return;
        handle.current = undefined;
        setState('idle');
        if (e.message !== 'aborted') setError(describeSttError(e.message));
      });
  }, [disabled, state, onAnswer]);

  useEffect(() => {
    if (typed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [typed, toggle]);

  if (typed) {
    return (
      <form
        className="typed-input"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim() || disabled) return;
          onAnswer([text.trim()]);
          setText('');
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t(placeholder)} disabled={disabled} autoFocus aria-label={t('Your answer')} />
        <button className="btn btn-primary" disabled={disabled || !text.trim()}>
          {t('Say it')}
        </button>
        {voiceAvailable && (
          <button type="button" className="link" onClick={() => setTyped(false)}>
            <Icon name="mic" size={14} /> {t('use voice')}
          </button>
        )}
      </form>
    );
  }

  return (
    <div className="speak-input">
      <button
        className={`mic mic-${state}`}
        onClick={toggle}
        disabled={disabled || state === 'processing'}
        aria-label={state === 'listening' ? t('Stop and submit') : t('Start speaking')}
      >
        <Icon name={state === 'listening' ? 'stop' : 'mic'} size={36} />
        {state === 'listening' && <span className="mic-ring" />}
      </button>
      <div className="mic-label">
        {state === 'listening' ? t('Listening… tap to finish') : state === 'processing' ? t('Understanding…') : t('Tap or press Space and speak')}
      </div>
      {error && <div className="mic-error">{error}</div>}
      <button type="button" className="link" onClick={() => setTyped(true)}>
        <Icon name="keyboard" size={14} /> {t('type instead')}
      </button>
    </div>
  );
}
