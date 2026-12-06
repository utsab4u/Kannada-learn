import { useCallback, useState } from 'react';
import { getScenario } from '../../content';
import { matchIntent, pick, type IntentMatch } from '../../engine/conversation';
import { llmInterpret } from '../../engine/llm';
import { hasKannada, transliterate } from '../../engine/phonetics';
import { answerXp, HINT_COST } from '../../engine/xp';
import { t } from '../../i18n';
import { useGame } from '../../store/game';
import type { Level, Line, WorldContent } from '../../types';
import { NpcCard } from '../../components/NpcCard';
import { SpeakInput } from '../../components/SpeakInput';
import { Icon } from '../../components/ui';
import { usePlayParams, useSlotFilter } from '../../ui/hooks';
import type { ModeOutcome } from './types';

interface ChatEntry {
  readonly who: 'npc' | 'you';
  readonly text: string;
  readonly en?: string;
}

/**
 * Unscripted conversation: the player can say anything in any order; each utterance is
 * matched to the closest intent. Goals are ticked off as they are achieved.
 */
export function FreeTalkMode({ level, onFinish }: { level: Level; world: WorldContent; onFinish: (o: ModeOutcome) => void }) {
  const scenario = getScenario(level.scenarioId ?? '')!;
  const params = usePlayParams(level.hard);
  const { slotFilter, slotFilterKey } = useSlotFilter();
  const recordAnswer = useGame((s) => s.recordAnswer);
  const llm = useGame((s) => s.settings.llm);
  const spend = useGame((s) => s.spend);

  const [line, setLine] = useState<Line>(scenario.opening);
  const [lineKey, setLineKey] = useState(0);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [turns, setTurns] = useState(0);
  const [understood, setUnderstood] = useState(0);
  const [xp, setXp] = useState(0);
  const [combo, setCombo] = useState(0);
  const [tip, setTip] = useState<string>();
  const [thinking, setThinking] = useState(false);
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const [finished, setFinished] = useState(false);

  const maxTurns = scenario.goals.length * 3 + 4;

  const finish = useCallback(
    (goalsDone: number, turnCount: number, understoodCount: number, totalXp: number) => {
      const goalRatio = goalsDone / scenario.goals.length;
      const accuracy = 0.8 * goalRatio + 0.2 * (turnCount ? understoodCount / turnCount : 0);
      onFinish({
        accuracy,
        passed: goalRatio >= 0.75,
        xp: totalXp,
        correct: goalsDone,
        total: scenario.goals.length,
        summary: t('{g}/{total} goals · understood {u} of {n} things you said', { g: goalsDone, total: scenario.goals.length, u: understoodCount, n: turnCount }),
      });
    },
    [scenario, onFinish],
  );

  const respond = (reply: Line) => {
    setLine(reply);
    setLineKey((k) => k + 1);
    setChat((c) => [...c, { who: 'npc', text: reply.tr, en: reply.en }]);
  };

  const onAnswer = async (alts: string[]) => {
    if (thinking || finished) return;
    const heard = alts[0] ?? '';
    setChat((c) => [...c, { who: 'you', text: hasKannada(heard) ? transliterate(heard) : heard }]);
    const match: IntentMatch = matchIntent(alts, scenario, { threshold: params.threshold - 0.05, slotFilter, slotFilterKey });
    let intent = match.intent;
    let reply: Line | undefined;
    let coaching: string | undefined;

    if (!intent && llm.enabled) {
      setThinking(true);
      const ai = await llmInterpret(llm, scenario, heard);
      setThinking(false);
      if (ai) {
        intent = scenario.intents.find((i) => i.id === ai.intentId);
        reply = ai.reply;
        coaching = ai.feedback || undefined;
      }
    }

    const nextTurns = turns + 1;
    setTurns(nextTurns);
    if (intent) {
      const verdict = match.intent ? match.result.verdict : 'close';
      recordAnswer(match.result.best?.slots.map((s) => s.itemId) ?? [], verdict, false);
      const gained = answerXp(verdict, combo, false);
      const nextDone = intent.completes ? new Set([...done, intent.completes]) : done;
      const nextXp = xp + gained;
      setDone(nextDone);
      setUnderstood(understood + 1);
      setXp(nextXp);
      setCombo(combo + 1);
      setTip(coaching ?? (verdict === 'close' ? t('Understood! Smoother: "{ex}"', { ex: intent.example }) : undefined));
      respond(reply ?? pick(intent.responses));
      if (intent.ends || nextTurns >= maxTurns) {
        setFinished(true);
        window.setTimeout(() => finish(nextDone.size, nextTurns, understood + 1, nextXp), 2500);
      }
    } else {
      recordAnswer([], 'wrong', false);
      setCombo(0);
      setTip(coaching ?? t('Not understood. Closest idea: "{label}". Try something like: {ex}', { label: match.nearest.label, ex: match.nearest.example }));
      respond(reply ?? pick(scenario.fallback));
      if (nextTurns >= maxTurns) {
        setFinished(true);
        window.setTimeout(() => finish(done.size, nextTurns, understood, xp), 2500);
      }
    }
  };

  const reveal = (id: string) => {
    if (revealed.has(id) || (!params.showTranslit && !spend(HINT_COST))) return;
    setRevealed(new Set([...revealed, id]));
  };

  const allDone = done.size === scenario.goals.length;

  return (
    <div className="freetalk">
      <div className="goals">
        {scenario.goals.map((g) => (
          <div key={g.id} className={`goal-item ${done.has(g.id) ? 'goal-done' : ''}`}>
            <Icon name={done.has(g.id) ? 'check' : 'star'} size={14} /> {g.en}
          </div>
        ))}
        <div className="turns-left">{t('{n} turns left', { n: maxTurns - turns })}</div>
      </div>

      {chat.length > 0 && (
        <div className="chatlog">
          {chat.slice(-6, -1).map((c, k) => (
            <div key={k} className={`chat chat-${c.who}`} title={c.en}>
              {c.text}
            </div>
          ))}
        </div>
      )}

      <NpcCard key={lineKey} name={scenario.npcName} role={scenario.npcRole} line={line} params={params} />

      {tip && (
        <div className="fb-note">
          <Icon name="bulb" size={16} /> {tip}
        </div>
      )}

      {!finished && (
        <>
          {thinking ? <div className="mic-label">{t('Thinking…')}</div> : <SpeakInput key={turns} onAnswer={(a) => void onAnswer(a)} />}
          <details className="ideas">
            <summary>{t('Stuck? Things you could say')}</summary>
            <div className="idea-list">
              {scenario.intents.map((i) => (
                <button key={i.id} className="idea" onClick={() => reveal(i.id)}>
                  {i.label}
                  {revealed.has(i.id) ? <em> — {i.example}</em> : <span className="idea-cost">{params.showTranslit ? t('show') : `${HINT_COST}c`}</span>}
                </button>
              ))}
            </div>
          </details>
          {allDone && (
            <button className="btn btn-primary btn-wide" onClick={() => finish(done.size, turns, understood, xp)}>
              {t('All goals done — wrap up')}
            </button>
          )}
        </>
      )}
    </div>
  );
}
