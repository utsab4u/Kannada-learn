import { useEffect, useRef, useState } from 'react';
import type { EvalResult, Verdict } from '../engine/evaluate';
import { hasKannada, transliterate } from '../engine/phonetics';
import type { PlayParams } from '../ui/hooks';
import { useSpeaker, useSpeaking } from '../ui/hooks';
import type { Line } from '../types';
import { t } from '../i18n';
import { Avatar, Breakdown, Icon } from './ui';

/** NPC speech bubble: speaks the line aloud; text hints are hidden unless allowed or revealed. */
export function NpcCard({ name, role, line, params, autoPlay = true }: { name: string; role?: string; line: Line; params: PlayParams; autoPlay?: boolean }) {
  const say = useSpeaker(params.rate);
  const speaking = useSpeaking();
  const [showGloss, setShowGloss] = useState(params.glossVisible);
  const [showTr, setShowTr] = useState(params.showTranslit);

  useEffect(() => {
    setShowGloss(params.glossVisible);
    setShowTr(params.showTranslit);
    if (autoPlay) void say(line);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- replay only when the line changes
  }, [line]);

  return (
    <div className="npc">
      <Avatar name={name} />
      <div className="npc-body">
        <div className="npc-name">
          {name}
          {role && <span className="npc-role"> · {role}</span>}
        </div>
        <div className="bubble">
          <div className="bubble-actions">
            <button className="icon-btn" onClick={() => void say(line)} aria-label={t('Play again')}>
              <Icon name="speaker" />
            </button>
            <button className="icon-btn" onClick={() => void say(line, true)} aria-label={t('Play slowly')}>
              <Icon name="slow" />
            </button>
            <span className={`wave ${speaking ? 'is-speaking' : ''}`}>
              <i />
              <i />
              <i />
              <i />
            </span>
          </div>
          {showTr ? <div className="tr">{line.tr}</div> : null}
          {showGloss ? <div className="gloss">{line.en}</div> : null}
          {(!showTr || !showGloss) && (
            <div className="reveal">
              {!showTr && (
                <button className="link" onClick={() => setShowTr(true)}>
                  {t('show words')}
                </button>
              )}
              {!showGloss && (
                <button className="link" onClick={() => setShowGloss(true)}>
                  {t('what does it mean?')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const HEADINGS: Record<Verdict, readonly string[]> = {
  correct: ['Sakkath!', 'Super!', 'Bombaat!', 'Chennagide!', 'Wah!'],
  close: ['Almost!', 'Paravagilla — nearly there', 'Close!'],
  wrong: ['Not quite', 'Swalpa practice beku', 'Try that again'],
};

/** Shows how an answer was judged, the model answer (playable), word-level diff and tips. */
export function Feedback({
  verdict,
  result,
  modelTr,
  modelKn,
  audio,
  note,
  rate,
  xp,
  onContinue,
  onRetry,
  continueLabel = 'Continue',
}: {
  verdict: Verdict;
  result?: EvalResult;
  modelTr: string;
  modelKn: string;
  audio?: string;
  note?: string;
  rate: number;
  xp?: number;
  onContinue: () => void;
  onRetry?: () => void;
  continueLabel?: string;
}) {
  const say = useSpeaker(rate);
  const btn = useRef<HTMLButtonElement>(null);
  const [heading] = useState(() => {
    const list = HEADINGS[verdict];
    return list[Math.floor(Math.random() * list.length)];
  });

  useEffect(() => {
    btn.current?.focus();
    if (verdict !== 'correct') void say({ kn: modelKn, audio });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per feedback
  }, []);

  const heard = result?.heard ?? '';
  const slotWords = result?.best?.slots.map((s) => s.word) ?? [];
  const showModel = result?.best && verdict !== 'wrong' ? result.best.text : modelTr;

  return (
    <div className={`feedback fb-${verdict}`} role="status">
      <div className="fb-head">
        <Icon name={verdict === 'wrong' ? 'cross' : 'check'} size={22} />
        <span>{t(heading)}</span>
        {xp ? <span className="fb-xp">+{xp} XP</span> : null}
      </div>
      {heard && (
        <div className="fb-row">
          <span className="fb-label">{t('You said')}</span>
          <span className="fb-heard">
            {heard}
            {hasKannada(heard) && <em> ({transliterate(heard)})</em>}
          </span>
        </div>
      )}
      {result && result.diff.length > 0 && verdict !== 'correct' && (
        <div className="fb-row">
          <span className="fb-label">{t('Word check')}</span>
          <span className="diff">
            {result.diff.map((d, i) => (
              <span key={i} className={`dw dw-${d.status}`} title={d.heardAs ? t('heard: {w}', { w: d.heardAs }) : undefined}>
                {d.word}
              </span>
            ))}
          </span>
        </div>
      )}
      <div className="fb-row">
        <span className="fb-label">{verdict === 'wrong' ? t('Say it like') : t('Natural way')}</span>
        <span className="fb-model">
          <button className="icon-btn" onClick={() => void say({ kn: modelKn, audio })} aria-label={t('Hear model answer')}>
            <Icon name="speaker" size={18} />
          </button>
          <b>{showModel}</b>
        </span>
      </div>
      <Breakdown tr={showModel} />
      {slotWords.length > 0 && verdict !== 'wrong' && <div className="fb-tip">{t('Your own sentence — you used: {words}', { words: slotWords.join(', ') })}</div>}
      {result?.tips.map((tip, i) => (
        <div key={i} className="fb-tip">
          {tip}
        </div>
      ))}
      {note && (
        <div className="fb-note">
          <Icon name="bulb" size={16} /> {note}
        </div>
      )}
      <div className="fb-actions">
        {onRetry && (
          <button className="btn" onClick={onRetry}>
            {t('Try again')}
          </button>
        )}
        <button ref={btn} className="btn btn-primary" onClick={onContinue}>
          {t(continueLabel)}
        </button>
      </div>
    </div>
  );
}
