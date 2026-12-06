import { useCallback, useState } from 'react';
import { getDialogue } from '../../content';
import { evaluate, type EvalResult } from '../../engine/evaluate';
import { hasKannada, transliterate } from '../../engine/phonetics';
import { answerXp, HINT_COST } from '../../engine/xp';
import { t } from '../../i18n';
import { useGame } from '../../store/game';
import type { Level, Line, WorldContent } from '../../types';
import { Feedback, NpcCard } from '../../components/NpcCard';
import { SpeakInput } from '../../components/SpeakInput';
import { Hearts, Icon, Meter, TimerBar } from '../../components/ui';
import { useCountdown, usePlayParams, useSlotFilter } from '../../ui/hooks';
import type { ModeOutcome } from './types';

const BOSS_PATIENCE = 3;
const MAX_ATTEMPTS = 2;

type Phase = { kind: 'ask' } | { kind: 'feedback'; result?: EvalResult; timeUp?: boolean } | { kind: 'reply'; line: Line } | { kind: 'outro' };

interface ChatEntry {
  readonly who: 'npc' | 'you';
  readonly text: string;
}

/** Scripted missions and world bosses. */
export function MissionMode({ level, world, onFinish }: { level: Level; world: WorldContent; onFinish: (o: ModeOutcome) => void }) {
  const dialogue = getDialogue(level.dialogueId ?? '')!;
  const isBoss = dialogue.kind === 'boss';
  const params = usePlayParams(level.hard || isBoss);
  const { slotFilter, slotFilterKey } = useSlotFilter();
  const recordAnswer = useGame((s) => s.recordAnswer);
  const spend = useGame((s) => s.spend);
  const coins = useGame((s) => s.coins);

  const [turnIdx, setTurnIdx] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: 'ask' });
  const [hint, setHint] = useState(false);
  const [patience, setPatience] = useState(BOSS_PATIENCE);
  const [score, setScore] = useState(0);
  const [xp, setXp] = useState(0);
  const [combo, setCombo] = useState(0);
  const [chat, setChat] = useState<ChatEntry[]>([]);

  const turn = dialogue.turns[turnIdx];
  const hintFree = params.showTranslit && !isBoss;
  const answerSeconds = params.answerSeconds + 8;

  const end = useCallback(
    (finalScore: number, finalXp: number, lost: boolean) => {
      const accuracy = finalScore / dialogue.turns.length;
      onFinish({
        accuracy,
        passed: !lost && accuracy >= (isBoss ? 0.6 : 0.55),
        xp: finalXp,
        correct: finalScore,
        total: dialogue.turns.length,
        summary: lost ? t('{name} ran out of patience!', { name: dialogue.npcName }) : t('{title} complete', { title: dialogue.title }),
      });
    },
    [dialogue, isBoss, onFinish],
  );

  const judge = useCallback(
    (result: EvalResult | undefined, timeUp = false) => {
      const verdict = result?.verdict ?? 'wrong';
      if (verdict === 'wrong' && isBoss) setPatience((p) => p - 1);
      if (result?.heard) setChat((c) => [...c, { who: 'you', text: hasKannada(result.heard) ? transliterate(result.heard) : result.heard }]);
      setPhase({ kind: 'feedback', result, timeUp });
    },
    [isBoss],
  );

  const onAnswer = useCallback(
    (alts: string[]) => {
      if (phase.kind !== 'ask') return;
      judge(evaluate(alts, turn.accept, { threshold: params.threshold, slotFilter, slotFilterKey }));
    },
    [phase.kind, turn, params.threshold, slotFilter, slotFilterKey, judge],
  );

  const left = useCountdown(answerSeconds, isBoss && phase.kind === 'ask', () => judge(undefined, true), `${turnIdx}-${attempt}`);

  /** Moves past the current turn after feedback. */
  const advance = (result: EvalResult | undefined) => {
    const verdict = result?.verdict ?? 'wrong';
    const usedHint = hint && !hintFree;
    const canRetry = verdict === 'wrong' && attempt + 1 < MAX_ATTEMPTS && !(isBoss && patience <= 0);
    if (canRetry) {
      setAttempt(attempt + 1);
      setPhase({ kind: 'ask' });
      return;
    }
    if (isBoss && patience <= 0) {
      recordAnswer([], 'wrong', usedHint);
      end(score, xp, true);
      return;
    }
    // First-try correct = 1, close or correct after a retry = 0.5.
    const gain = verdict === 'wrong' ? 0 : verdict === 'correct' && attempt === 0 ? 1 : 0.5;
    const effective = gain === 1 ? 'correct' : gain === 0.5 ? 'close' : 'wrong';
    recordAnswer(result?.best?.slots.map((s) => s.itemId) ?? [], effective, usedHint);
    const gained = answerXp(effective, combo, usedHint) * (isBoss ? 2 : 1);
    const nextScore = score + gain;
    const nextXp = xp + gained;
    setScore(nextScore);
    setXp(nextXp);
    setCombo(effective === 'correct' ? combo + 1 : 0);
    setChat((c) => [...c, { who: 'npc', text: turn.npc.tr }]);
    setAttempt(0);
    setHint(false);
    if (turn.reply && verdict !== 'wrong') {
      setPhase({ kind: 'reply', line: turn.reply });
      return;
    }
    nextTurn(nextScore, nextXp);
  };

  const nextTurn = (s = score, x = xp) => {
    if (turnIdx + 1 >= dialogue.turns.length) {
      setPhase({ kind: 'outro' });
      setScore(s);
      setXp(x);
      return;
    }
    setTurnIdx(turnIdx + 1);
    setPhase({ kind: 'ask' });
  };

  const takeHint = () => {
    if (hint || (!hintFree && !spend(isBoss ? HINT_COST * 2 : HINT_COST))) return;
    setHint(true);
  };

  return (
    <div className="mission">
      <div className="hud">
        <Meter value={turnIdx} max={dialogue.turns.length} color={world.color} label={t('conversation progress')} />
        {isBoss && (
          <div className="boss-hud">
            <span>{t('Patience')}</span> <Hearts n={patience} max={BOSS_PATIENCE} />
          </div>
        )}
      </div>

      {chat.length > 0 && (
        <div className="chatlog" aria-label={t('conversation so far')}>
          {chat.slice(-4).map((c, k) => (
            <div key={k} className={`chat chat-${c.who}`}>
              {c.text}
            </div>
          ))}
        </div>
      )}

      {phase.kind === 'outro' ? (
        <>
          <NpcCard name={dialogue.npcName} role={dialogue.npcRole} line={dialogue.outro} params={params} />
          <button className="btn btn-primary btn-wide" onClick={() => end(score, xp, false)}>
            {t('Finish')}
          </button>
        </>
      ) : phase.kind === 'reply' ? (
        <>
          <NpcCard name={dialogue.npcName} role={dialogue.npcRole} line={phase.line} params={params} />
          <button className="btn btn-primary btn-wide" onClick={() => nextTurn()} autoFocus>
            {t('Continue')}
          </button>
        </>
      ) : (
        <>
          <NpcCard name={dialogue.npcName} role={dialogue.npcRole} line={turn.npc} params={params} autoPlay={attempt === 0} />
          <div className="goal">
            <Icon name="chat" size={16} />
            <span>
              <b>{t('Your move:')}</b> {turn.goal}
            </span>
          </div>
          {phase.kind === 'ask' && (
            <>
              {isBoss && <TimerBar left={left} total={answerSeconds} />}
              {hint ? (
                <div className="prompt-tr">{t('Try: {model}', { model: turn.model })}</div>
              ) : (
                <button className="link hint-btn" onClick={takeHint} disabled={!hintFree && coins < HINT_COST}>
                  <Icon name="bulb" size={14} /> {hintFree ? t('Show hint') : t('Hint ({n} coins)', { n: isBoss ? HINT_COST * 2 : HINT_COST })}
                </button>
              )}
              {attempt > 0 && <div className="retry-note">{t('One more try — listen again if you need to.')}</div>}
              <SpeakInput key={`${turnIdx}-${attempt}`} onAnswer={onAnswer} />
            </>
          )}
          {phase.kind === 'feedback' && (
            <Feedback
              key={`${turnIdx}-${attempt}`}
              verdict={phase.result?.verdict ?? 'wrong'}
              result={phase.result}
              modelTr={turn.model}
              modelKn={turn.modelKn}
              note={phase.timeUp ? t("Time's up! {name} is waiting…", { name: dialogue.npcName }) : turn.note}
              rate={params.rate}
              continueLabel={(phase.result?.verdict ?? 'wrong') === 'wrong' && attempt + 1 < MAX_ATTEMPTS && !(isBoss && patience <= 0) ? 'Try again' : 'Continue'}
              onContinue={() => advance(phase.result)}
            />
          )}
        </>
      )}
    </div>
  );
}
