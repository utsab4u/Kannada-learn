import { useCallback, useEffect, useMemo, useState } from 'react';
import { evaluate, type EvalResult, type Verdict } from '../engine/evaluate';
import { answerXp, HINT_COST } from '../engine/xp';
import { t } from '../i18n';
import { useGame } from '../store/game';
import type { BuildPrompt, VocabItem } from '../types';
import { itemPatterns, useCountdown, useSlotFilter, useSpeaker, useSpeaking, type PlayParams } from '../ui/hooks';
import { Feedback } from './NpcCard';
import { SpeakInput } from './SpeakInput';
import { Breakdown, Icon, TimerBar } from './ui';

/** One drill exercise. */
export type ExerciseSpec =
  | { readonly type: 'repeat'; readonly item: VocabItem }
  | { readonly type: 'translate'; readonly item: VocabItem }
  | { readonly type: 'listen'; readonly item: VocabItem; readonly options: readonly VocabItem[] }
  | { readonly type: 'build'; readonly prompt: BuildPrompt };

/** What the parent mode learns when an exercise finishes. */
export interface ExerciseOutcome {
  readonly verdict: Verdict;
  readonly usedHint: boolean;
  readonly xp: number;
}

interface Judged {
  readonly verdict: Verdict;
  readonly result?: EvalResult;
  readonly timeUp?: boolean;
}

/**
 * Renders a single exercise, evaluates the player's spoken answer, records it for
 * spaced repetition / adaptive difficulty, and reports the outcome.
 */
export function Exercise({
  spec,
  params,
  combo,
  timeLimit,
  fast = false,
  onDone,
}: {
  spec: ExerciseSpec;
  params: PlayParams;
  combo: number;
  /** Seconds to answer (battle / boss pressure). */
  timeLimit?: number;
  /** Timed rounds: skip the feedback card after correct answers. */
  fast?: boolean;
  onDone: (o: ExerciseOutcome) => void;
}) {
  const recordAnswer = useGame((s) => s.recordAnswer);
  const spend = useGame((s) => s.spend);
  const coins = useGame((s) => s.coins);
  const say = useSpeaker(params.rate);
  const { slotFilter, slotFilterKey } = useSlotFilter();
  const [judged, setJudged] = useState<Judged>();
  const [hint, setHint] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const item = spec.type === 'build' ? undefined : spec.item;
  const hintFree = params.showTranslit;
  const model = spec.type === 'build' ? { tr: spec.prompt.model, kn: spec.prompt.modelKn } : { tr: spec.item.tr, kn: spec.item.kn };

  useEffect(() => {
    if (spec.type === 'repeat' || spec.type === 'listen') void say({ kn: spec.item.kn, audio: spec.item.audio });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play on new exercise
  }, [spec]);

  const finish = useCallback(
    (j: Judged) => {
      const usedHint = hint && !hintFree;
      const itemIds = spec.type === 'build' ? (j.result?.best?.slots.map((s) => s.itemId) ?? []) : [spec.item.id];
      recordAnswer(itemIds, j.verdict, usedHint);
      onDone({ verdict: j.verdict, usedHint, xp: answerXp(j.verdict, combo, usedHint) });
    },
    [hint, hintFree, spec, recordAnswer, onDone, combo],
  );

  const judge = useCallback(
    (j: Judged) => {
      if (fast && j.verdict === 'correct') {
        finish(j);
        return;
      }
      setJudged(j);
    },
    [fast, finish],
  );

  const onAnswer = useCallback(
    (alts: string[]) => {
      if (judged || spec.type === 'listen') return;
      const patterns = spec.type === 'build' ? spec.prompt.accept : itemPatterns(spec.item);
      const threshold = spec.type === 'repeat' ? params.threshold - 0.05 : params.threshold;
      const result = evaluate(alts, patterns, { threshold, slotFilter, slotFilterKey });
      judge({ verdict: result.verdict, result });
    },
    [judged, spec, params.threshold, slotFilter, slotFilterKey, judge],
  );

  const left = useCountdown(timeLimit ?? 0, !!timeLimit && !judged, () => setJudged({ verdict: 'wrong', timeUp: true }), `${attempt}`);

  const takeHint = () => {
    if (hint) return;
    if (!hintFree && !spend(HINT_COST)) return;
    setHint(true);
  };

  const options = useMemo(() => (spec.type === 'listen' ? spec.options : []), [spec]);

  return (
    <div className="exercise">
      {timeLimit ? <TimerBar left={left} total={timeLimit} /> : null}

      {spec.type === 'repeat' && (
        <div className="prompt">
          <div className="prompt-kicker">{t('New · listen and repeat')}</div>
          <div className="prompt-en">{spec.item.en}</div>
          <PlayRow onPlay={(slow) => void say({ kn: spec.item.kn, audio: spec.item.audio }, slow)} />
          <div className="prompt-tr">{spec.item.tr}</div>
          <Breakdown tr={spec.item.tr} />
          {spec.item.note && <div className="prompt-note">{spec.item.note}</div>}
        </div>
      )}

      {spec.type === 'translate' && (
        <div className="prompt">
          <div className="prompt-kicker">{t('Say it in Kannada')}</div>
          <div className="prompt-en">{spec.item.en}</div>
          {hint ? (
            <>
              <div className="prompt-tr">{spec.item.tr}</div>
              <Breakdown tr={spec.item.tr} />
            </>
          ) : (
            <HintButton free={hintFree} coins={coins} onClick={takeHint} />
          )}
        </div>
      )}

      {spec.type === 'build' && (
        <div className="prompt">
          <div className="prompt-kicker">{t('Build your own sentence')}</div>
          <div className="prompt-en">{spec.prompt.en}</div>
          {hint ? <div className="prompt-tr">{t('e.g. {model}', { model: spec.prompt.model })}</div> : <HintButton free={hintFree} coins={coins} onClick={takeHint} />}
        </div>
      )}

      {spec.type === 'listen' && (
        <div className="prompt">
          <div className="prompt-kicker">{t('What does this mean?')}</div>
          <PlayRow big onPlay={(slow) => void say({ kn: spec.item.kn, audio: spec.item.audio }, slow)} />
          <div className="choices">
            {options.map((o) => {
              const state = judged ? (o.id === spec.item.id ? 'choice-right' : 'choice-dim') : '';
              return (
                <button
                  key={o.id}
                  className={`choice ${state}`}
                  disabled={!!judged}
                  onClick={() => judge({ verdict: o.id === spec.item.id ? 'correct' : 'wrong' })}
                >
                  {o.en}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!judged && spec.type !== 'listen' && <SpeakInput key={attempt} onAnswer={onAnswer} />}

      {judged && (
        <Feedback
          key={attempt}
          verdict={judged.verdict}
          result={judged.result}
          modelTr={model.tr}
          modelKn={model.kn}
          audio={item?.audio}
          note={judged.timeUp ? t("Time's up! Speed comes with practice.") : spec.type === 'build' ? spec.prompt.note : item?.note}
          rate={params.rate}
          xp={judged.verdict === 'wrong' ? undefined : answerXp(judged.verdict, combo, hint && !hintFree)}
          onRetry={
            spec.type === 'repeat' && judged.verdict !== 'correct'
              ? () => {
                  setJudged(undefined);
                  setAttempt((a) => a + 1);
                }
              : undefined
          }
          onContinue={() => finish(judged)}
        />
      )}
    </div>
  );
}

function PlayRow({ onPlay, big = false }: { onPlay: (slow: boolean) => void; big?: boolean }) {
  const speaking = useSpeaking();
  return (
    <div className={`play-row ${big ? 'play-big' : ''} ${speaking ? 'is-speaking' : ''}`}>
      <button className="btn-round" onClick={() => onPlay(false)} aria-label={t('Play')} title={t('Play')}>
        <Icon name="speaker" size={big ? 34 : 24} />
      </button>
      <button className="btn-round btn-round-sm" onClick={() => onPlay(true)} aria-label={t('Play slowly')} title={t('Play slowly')}>
        <Icon name="slow" size={18} />
      </button>
      <span className="play-hint">{t('slow')}</span>
    </div>
  );
}

function HintButton({ free, coins, onClick }: { free: boolean; coins: number; onClick: () => void }) {
  return (
    <button className="link hint-btn" onClick={onClick} disabled={!free && coins < HINT_COST}>
      <Icon name="bulb" size={14} /> {free ? t('Show hint') : t('Hint ({n} coins)', { n: HINT_COST })}
    </button>
  );
}
