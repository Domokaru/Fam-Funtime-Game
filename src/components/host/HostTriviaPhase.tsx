import React from 'react';
import { CheckCircle2, Sparkles, Zap } from 'lucide-react';
import {
  formatCountdown,
  formatGuestDisplayName,
  TRIVIA_OPTION_META,
  type PlayerRecord,
  type RoomState,
  type TriviaOptionKey,
  type TriviaQuestion,
} from '../../shared/gameTypes';
import { TriviaOptionIcon } from '../TriviaOptionIcon';

const OPTION_KEYS: TriviaOptionKey[] = ['A', 'B', 'C', 'D'];

interface HostTriviaPhaseProps {
  room: RoomState;
  question: TriviaQuestion;
  players: PlayerRecord[];
  remainingSeconds: number;
}

export const HostTriviaPhase: React.FC<HostTriviaPhaseProps> = ({
  room,
  question,
  players,
  remainingSeconds,
}) => {
  const isReveal = room.phase === 'TRIVIA_REVEAL';
  const totalTrivia = Math.max(
    1,
    room.gamePlan.filter((r) => r.type === 'TRIVIA').length || room.triviaRoundCount
  );
  const questionNum = Math.max(1, room.currentQuestionIndex + 1);

  const connectedPlayers = players.filter((p) => p.connected);
  const expectedCount = connectedPlayers.length > 0 ? connectedPlayers.length : players.length;
  const answeredCount = players.filter((p) => p.currentTriviaAnswer !== '').length;
  const remainingCount = Math.max(0, expectedCount - answeredCount);

  const duration = Math.max(1, room.triviaDurationSec);
  const progressPct = isReveal ? 0 : Math.max(0, Math.min(100, (remainingSeconds / duration) * 100));
  const isUrgent = !isReveal && remainingSeconds <= 10 && remainingSeconds > 0;

  const correctPlayers = players.filter((p) => p.currentTriviaAnswer === question.correctOption);
  const fastestPlayer = players.find((p) => p.uid === room.fastestTriviaPlayerId) ?? null;

  return (
    <div className="animate-phase-enter mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Top Banner */}
      <section className="frost-panel gold-accent-glow rounded-3xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#E8D5CE]">
            <span className="text-[#FFE082] font-semibold">Holiday Trivia</span>
            <span aria-hidden="true" className="text-[#C9A9A0]/60">
              ·
            </span>
            <span className="font-mono-tabular">
              Question {questionNum} of {totalTrivia}
            </span>
            <span aria-hidden="true" className="text-[#C9A9A0]/60">
              ·
            </span>
            <span className="text-[#F4C430]">{question.category}</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-[#FFF8F0]">
              <span className="font-mono-tabular font-bold text-[#FFE082]">
                {answeredCount} / {expectedCount}
              </span>
              <span className="text-[#C9A9A0]">locked in</span>
              {!isReveal && remainingCount === 1 && expectedCount > 1 && (
                <span className="rounded-lg bg-[#F4C430]/20 px-2.5 py-0.5 text-xs font-semibold text-[#F4C430] animate-pulse">
                  Waiting on 1 more...
                </span>
              )}
            </div>

            {!isReveal && (
              <div
                data-testid="presenter-countdown"
                className={`font-mono-tabular min-w-[78px] rounded-xl px-3.5 py-1.5 text-center text-2xl font-bold ${
                  isUrgent
                    ? 'bg-[#E63946]/30 text-[#FFE082] border border-[#E63946]/70'
                    : 'bg-[#1F050B]/75 text-[#F4C430] border border-[#F4C430]/25'
                }`}
              >
                {formatCountdown(remainingSeconds)}
              </div>
            )}
          </div>
        </div>

        {/* Countdown Progress Bar */}
        {!isReveal && (
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#1F050B]/85">
            <div
              className={`h-full transition-[width] duration-300 ease-linear ${
                isUrgent ? 'bg-[#E63946]' : 'bg-gradient-to-r from-[#B91C1C] via-[#F4C430] to-[#FFE082]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        <h1 className="font-display mt-5 text-2xl font-bold leading-snug text-[#FFF8F0] sm:text-4xl">
          {question.question}
        </h1>
      </section>

      {/* 2x2 Option Grid */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {OPTION_KEYS.map((key) => {
          const meta = TRIVIA_OPTION_META[key];
          const isCorrect = key === question.correctOption;
          const pickers = players.filter((p) => p.currentTriviaAnswer === key);

          return (
            <div
              key={key}
              className={`relative flex flex-col justify-between rounded-2xl border p-5 transition-all duration-300 ${
                isReveal
                  ? isCorrect
                    ? 'border-[#F4C430] bg-[#4D0F1D]/95 animate-gold-pulse ring-2 ring-[#F4C430]/75'
                    : 'border-white/10 bg-[#360914]/45 opacity-50'
                  : 'frost-panel-subtle border-[#F4C430]/20'
              }`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-md ${
                    key === 'C' ? 'text-[#1F050B]' : 'text-white'
                  } ${meta.bg}`}
                >
                  <TriviaOptionIcon option={key} className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#C9A9A0]">
                      Option {key}
                    </span>
                    {isReveal && isCorrect && (
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F4C430]">
                        <CheckCircle2 className="h-5 w-5" />
                        Correct Answer
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-lg font-semibold leading-snug text-[#FFF8F0] sm:text-xl">
                    {question.options[key]}
                  </p>
                </div>
              </div>

              {isReveal && pickers.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F4C430]/15 pt-3">
                  {pickers.map((p) => (
                    <span
                      key={p.uid}
                      className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                        isCorrect
                          ? 'bg-[#F4C430]/25 text-[#FFE082]'
                          : 'bg-white/10 text-[#E8D5CE]'
                      }`}
                    >
                      {formatGuestDisplayName(p, players)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Reveal Footer: Holiday Fun Fact + Correct Players Summary */}
      {isReveal && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-3xl border border-[#F4C430]/40 bg-gradient-to-br from-[#F4C430]/16 to-[#360914]/90 p-6 backdrop-blur-md lg:col-span-8">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F4C430]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Holiday Fun Fact</span>
            </div>
            <p className="mt-2 text-base leading-relaxed text-[#FFF8F0] sm:text-lg">
              {question.funFact}
            </p>
          </div>

          <div className="frost-panel rounded-3xl p-6 lg:col-span-4 flex flex-col justify-between">
            <div>
              <p className="font-mono-tabular text-lg font-bold text-[#FFF8F0]">
                {correctPlayers.length}{' '}
                {correctPlayers.length === 1 ? 'player' : 'players'} earned +100 pts
              </p>

              {fastestPlayer && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#F4C430]/55 bg-[#F4C430]/18 px-3 py-1.5 text-sm font-bold text-[#F4C430]">
                  <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Fastest: {formatGuestDisplayName(fastestPlayer, players)} (+10)</span>
                </div>
              )}
            </div>

            {correctPlayers.length > 0 ? (
              <p className="mt-4 text-sm text-[#E8D5CE] leading-relaxed">
                {correctPlayers.map((p) => formatGuestDisplayName(p, players)).join(', ')}
              </p>
            ) : (
              <p className="mt-4 text-sm text-[#C9A9A0]">Tough question! Nobody locked this one in.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
