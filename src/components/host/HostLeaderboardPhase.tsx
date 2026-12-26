import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, FastForward, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import {
  APP_TITLE,
  computeRankedStandings,
  formatScore,
  type PlayerRecord,
  type RankedStanding,
  type RoomState,
} from '../../shared/gameTypes';
import {
  buildFinaleRevealSchedule,
  getActiveFinaleStep,
} from '../../shared/finaleAndAudio';
import { holidayAudio } from '../../utils/holidayAudio';

interface HostLeaderboardPhaseProps {
  room: RoomState;
  players: PlayerRecord[];
  readOnly?: boolean;
}

/**
 * Smoothly animates a player's score from 0 up to `target` for dramatic reveal cards.
 */
const AnimatedScoreCounter: React.FC<{ target: number; durationMs?: number }> = ({
  target,
  durationMs = 520,
}) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const safeTarget = Math.max(0, Math.round(target));
    if (safeTarget === 0) {
      setDisplay(0);
      return;
    }
    let rafId = 0;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(safeTarget * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return <>{formatScore(display)}</>;
};

const DrumbeatVisualizer: React.FC<{ intense?: boolean }> = ({ intense = false }) => (
  <div className="mt-6 flex items-end justify-center gap-2 h-10" aria-hidden="true">
    {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
      const baseHeight = intense ? 18 + ((idx * 11) % 20) : 12 + ((idx * 9) % 16);
      return (
        <span
          key={idx}
          className={`w-2 rounded-full bg-gradient-to-t from-[#E63946] via-[#F4C430] to-[#FFF3B0] ${
            intense ? 'animate-bounce' : 'animate-pulse'
          }`}
          style={{
            height: `${baseHeight}px`,
            animationDelay: `${idx * 95}ms`,
            animationDuration: intense ? '0.45s' : '0.68s',
          }}
        />
      );
    })}
  </div>
);

export const HostLeaderboardPhase: React.FC<HostLeaderboardPhaseProps> = ({ room, players }) => {
  const isFinal = room.phase === 'FINAL_LEADERBOARD';
  const standings = useMemo(
    () => computeRankedStandings(players, room.roundBaseScores),
    [players, room.roundBaseScores]
  );
  const schedule = useMemo(() => buildFinaleRevealSchedule(standings), [standings]);

  const roundNum = Math.max(1, room.currentRoundIndex + 1);
  const totalRounds = Math.max(1, room.gamePlan.length);

  // Finale reveal playback state (anchored to room.phaseChangedAt or manual replay)
  const [revealOriginMs, setRevealOriginMs] = useState<number>(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [skipped, setSkipped] = useState<boolean>(false);
  const lastSoundStepIdRef = useRef<string | null>(null);
  const lastPhaseTokenRef = useRef<string>('');

  // Reset reveal sequence whenever entering a fresh FINAL_LEADERBOARD phase
  useEffect(() => {
    if (!isFinal) {
      holidayAudio.stopDrumroll();
      lastSoundStepIdRef.current = null;
      lastPhaseTokenRef.current = '';
      return;
    }
    const token = `${room.phaseChangedAt}_${standings.length}`;
    if (lastPhaseTokenRef.current === token) return;
    lastPhaseTokenRef.current = token;

    if (schedule.totalDurationMs === 0) {
      setSkipped(true);
      setElapsedMs(0);
      return;
    }

    const sincePhaseChange = Date.now() - room.phaseChangedAt;
    // If Presenter joined long after finale already finished, jump straight to full podium
    if (room.phaseChangedAt > 0 && sincePhaseChange > schedule.totalDurationMs + 6000) {
      setSkipped(true);
      setElapsedMs(schedule.totalDurationMs);
      return;
    }

    // Start smoothly from the beginning (or sync if just a couple seconds in)
    const startOrigin =
      room.phaseChangedAt > 0 && sincePhaseChange >= 0 && sincePhaseChange < 4000
        ? room.phaseChangedAt
        : Date.now();
    lastSoundStepIdRef.current = null;
    setSkipped(false);
    setRevealOriginMs(startOrigin);
    setElapsedMs(Math.max(0, Date.now() - startOrigin));
  }, [isFinal, room.phaseChangedAt, standings.length, schedule.totalDurationMs]);

  // Tick elapsedMs smoothly while the finale reveal is playing
  useEffect(() => {
    if (!isFinal || skipped || schedule.totalDurationMs === 0) return;

    const tick = () => {
      const nextElapsed = Math.max(0, Date.now() - revealOriginMs);
      setElapsedMs(nextElapsed);
      if (nextElapsed >= schedule.totalDurationMs) {
        return true;
      }
      return false;
    };

    if (tick()) return;
    const intervalId = window.setInterval(() => {
      if (tick()) {
        window.clearInterval(intervalId);
      }
    }, 60);

    return () => window.clearInterval(intervalId);
  }, [isFinal, skipped, revealOriginMs, schedule.totalDurationMs]);

  const activeFinaleStep =
    isFinal && !skipped ? getActiveFinaleStep(schedule, elapsedMs) : null;

  // Trigger synchronized Web Audio drumroll, ascending rank chimes, and Champion fanfare
  useEffect(() => {
    if (!isFinal || !activeFinaleStep) {
      return;
    }
    if (lastSoundStepIdRef.current === activeFinaleStep.id) return;
    lastSoundStepIdRef.current = activeFinaleStep.id;

    if (activeFinaleStep.kind === 'INTRO_DRUMROLL') {
      holidayAudio.playDrumroll(Math.max(1.0, (activeFinaleStep.durationMs - 100) / 1000));
    } else if (activeFinaleStep.kind === 'CHAMPION_DRUMROLL') {
      holidayAudio.playDrumroll(Math.max(1.0, (activeFinaleStep.durationMs - 80) / 1000));
    } else if (
      (activeFinaleStep.kind === 'RANK_CARD' || activeFinaleStep.kind === 'CHAMPION_CARD') &&
      activeFinaleStep.standing
    ) {
      holidayAudio.stopDrumroll();
      holidayAudio.playRankRevealChime(
        activeFinaleStep.stepIndex ?? 0,
        activeFinaleStep.totalReveals ?? standings.length,
        activeFinaleStep.tier ?? 'other'
      );
    }
  }, [isFinal, activeFinaleStep, standings.length]);

  // Ensure drumroll stops cleanly on unmount
  useEffect(() => {
    return () => {
      holidayAudio.stopDrumroll();
    };
  }, []);

  const handleSkipReveal = () => {
    holidayAudio.stopDrumroll();
    setSkipped(true);
    setElapsedMs(schedule.totalDurationMs);
  };

  const handleReplayReveal = () => {
    holidayAudio.unlock();
    holidayAudio.stopDrumroll();
    lastSoundStepIdRef.current = null;
    const now = Date.now();
    setRevealOriginMs(now);
    setElapsedMs(0);
    setSkipped(false);
  };

  if (!isFinal) {
    const useTwoColumns = standings.length > 8;
    return (
      <div className={`animate-phase-enter mx-auto w-full ${useTwoColumns ? 'max-w-5xl' : 'max-w-4xl'}`}>
        <section className="frost-panel gold-accent-glow rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F4C430]/20 pb-5">
            <div>
              <p className="text-sm font-semibold text-[#FFE082]">
                Standings after Round {roundNum} of {totalRounds}
              </p>
              <h1 className="font-display mt-1 text-3xl font-bold text-[#FFF8F0] sm:text-4xl">
                Holiday Leaderboard
              </h1>
            </div>
            <Trophy className="h-9 w-9 text-[#F4C430]" aria-hidden="true" />
          </div>

          <div
            className={
              useTwoColumns
                ? 'mt-5 grid grid-cols-1 gap-2.5 md:grid-cols-2'
                : 'mt-5 space-y-2.5'
            }
          >
            {standings.map((entry) => {
              const isLeader = entry.rank === 1;
              return (
                <div
                  key={entry.player.uid}
                  className={`flex items-center justify-between gap-3 rounded-2xl border ${
                    useTwoColumns ? 'px-3.5 py-2.5' : 'px-4 py-3'
                  } ${
                    isLeader
                      ? 'border-[#F4C430]/60 bg-[#F4C430]/16'
                      : 'border-[#F4C430]/15 bg-[#1F050B]/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono-tabular flex h-9 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                        isLeader
                          ? 'bg-[#F4C430] text-[#1F050B]'
                          : 'bg-[#360914] text-[#FFF8F0] border border-[#F4C430]/20'
                      }`}
                    >
                      {entry.rankLabel}
                    </span>
                    <span
                      className={`truncate font-semibold text-[#FFF8F0] ${
                        useTwoColumns ? 'text-base' : 'text-lg'
                      }`}
                    >
                      {entry.player.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {entry.roundDelta > 0 && (
                      <span className="font-mono-tabular rounded-lg bg-[#1B7F5C]/30 px-2 py-0.5 text-xs font-bold text-[#FFE082]">
                        +{formatScore(entry.roundDelta)}
                      </span>
                    )}
                    <span
                      className={`font-mono-tabular min-w-[58px] text-right font-bold text-[#F4C430] ${
                        useTwoColumns ? 'text-lg' : 'text-xl'
                      }`}
                    >
                      {formatScore(entry.player.score)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // FINAL_LEADERBOARD: Drumroll & Last-to-First Count-Up Reveal Sequence
  // =========================================================================
  if (activeFinaleStep) {
    // Previously revealed players (building ladder from last place upward)
    const revealedSoFar: RankedStanding[] = schedule.steps
      .filter(
        (s) =>
          (s.kind === 'RANK_CARD' || s.kind === 'CHAMPION_CARD') &&
          s.standing &&
          s.startMs < activeFinaleStep.startMs
      )
      .map((s) => s.standing as RankedStanding);

    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-6">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#F4C430]">
            {APP_TITLE} Finale
          </p>
        </div>

        {/* Opening Drumroll or Pre-Champion Suspense Drumroll */}
        {(activeFinaleStep.kind === 'INTRO_DRUMROLL' ||
          activeFinaleStep.kind === 'CHAMPION_DRUMROLL') && (
          <section
            key={activeFinaleStep.id}
            className="frost-panel gold-accent-glow animate-phase-enter animate-gold-pulse flex w-full max-w-2xl flex-col items-center justify-center rounded-3xl border-2 border-[#F4C430]/75 bg-gradient-to-b from-[#F4C430]/18 to-[#360914]/94 px-8 py-14 text-center"
          >
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[#F4C430]/20 text-[#F4C430] shadow-[0_0_32px_rgba(244,196,48,0.35)]">
              {activeFinaleStep.kind === 'CHAMPION_DRUMROLL' ? (
                <Crown className="h-10 w-10" />
              ) : (
                <Sparkles className="h-10 w-10" />
              )}
            </div>
            <p className="mt-5 text-sm font-bold uppercase tracking-[0.24em] text-[#FFE082]">
              Drumroll Please...
            </p>
            <h1 className="font-display mt-2 text-3xl font-bold text-[#FFF8F0] sm:text-5xl">
              {activeFinaleStep.kind === 'CHAMPION_DRUMROLL'
                ? 'And Your Holiday Champion Is...'
                : 'Counting Up From Last Place!'}
            </h1>
            <DrumbeatVisualizer intense={activeFinaleStep.kind === 'CHAMPION_DRUMROLL'} />
          </section>
        )}

        {/* Last-to-First Rank Count-Up Card & Champion Spotlight */}
        {(activeFinaleStep.kind === 'RANK_CARD' || activeFinaleStep.kind === 'CHAMPION_CARD') &&
          activeFinaleStep.standing && (
            <section
              key={activeFinaleStep.id}
              className={`frost-panel animate-phase-enter flex w-full max-w-2xl flex-col items-center justify-center rounded-3xl px-8 py-12 text-center ${
                activeFinaleStep.tier === 'first'
                  ? 'gold-accent-glow animate-gold-pulse border-2 border-[#F4C430] bg-gradient-to-b from-[#F4C430]/28 to-[#360914]/95 ring-2 ring-[#F4C430]/75'
                  : activeFinaleStep.tier === 'second'
                    ? 'gold-accent-glow border-2 border-[#FFE082]/70 bg-gradient-to-b from-[#FFE082]/16 to-[#360914]/92'
                    : activeFinaleStep.tier === 'third'
                      ? 'border-2 border-[#E63946]/70 bg-gradient-to-b from-[#E63946]/18 to-[#360914]/92'
                      : 'border border-[#F4C430]/40 bg-gradient-to-b from-[#540B1C]/80 to-[#26060E]/92'
              }`}
            >
              {activeFinaleStep.tier === 'first' ? (
                <div className="flex items-center gap-2.5 text-[#F4C430]">
                  <Crown className="h-10 w-10" />
                  <Trophy className="h-10 w-10" />
                </div>
              ) : (
                <span className="font-mono-tabular rounded-full border border-[#F4C430]/35 bg-[#1F050B]/75 px-4 py-1 text-xs font-bold uppercase tracking-[0.18em] text-[#FFE082]">
                  {activeFinaleStep.standing.ordinalLabel} Place
                </span>
              )}

              {activeFinaleStep.tier === 'first' && (
                <p className="mt-3 text-sm font-bold uppercase tracking-[0.24em] text-[#F4C430]">
                  {activeFinaleStep.standing.ordinalLabel} Place · Holiday Champion
                </p>
              )}

              <h1
                className={`font-display mt-4 font-bold text-[#FFF8F0] ${
                  activeFinaleStep.tier === 'first' ? 'text-5xl sm:text-6xl' : 'text-4xl sm:text-5xl'
                }`}
              >
                {activeFinaleStep.standing.player.name}
              </h1>

              <div
                className={`font-mono-tabular mt-5 font-bold ${
                  activeFinaleStep.tier === 'first'
                    ? 'text-5xl text-[#F4C430] sm:text-6xl'
                    : activeFinaleStep.tier === 'third'
                      ? 'text-4xl text-[#FFE082]'
                      : 'text-4xl text-[#F4C430]'
                }`}
              >
                <AnimatedScoreCounter
                  target={activeFinaleStep.standing.player.score}
                  durationMs={activeFinaleStep.tier === 'first' ? 750 : 480}
                />{' '}
                <span className="text-lg font-medium text-[#E8D5CE]">pts</span>
              </div>
            </section>
          )}

        {/* Revealed Ladder Ribbon (climbing from last place toward 1st) */}
        {revealedSoFar.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-4xl">
            {revealedSoFar.map((entry) => (
              <div
                key={entry.player.uid}
                className="flex items-center gap-2 rounded-xl border border-[#F4C430]/20 bg-[#1F050B]/75 px-3 py-1.5 text-xs"
              >
                <span className="font-mono-tabular font-bold text-[#FFE082]">
                  {entry.ordinalLabel}
                </span>
                <span className="font-semibold text-[#FFF8F0]">{entry.player.name}</span>
                <span className="font-mono-tabular text-[#F4C430]">
                  {formatScore(entry.player.score)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Subtle Skip Reveal Control */}
        <button
          type="button"
          onClick={handleSkipReveal}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#F4C430]/25 bg-[#360914]/75 px-3.5 py-1.5 text-xs font-semibold text-[#E8D5CE] opacity-65 transition hover:opacity-100 hover:border-[#F4C430]/55 hover:text-[#FFE082] cursor-pointer"
        >
          <FastForward className="h-3.5 w-3.5" />
          Skip to Full Podium
        </button>
      </div>
    );
  }

  // =========================================================================
  // FINAL_LEADERBOARD: Full Holiday Champions Podium (2nd, 1st, 3rd + Rest)
  // =========================================================================
  const first = standings[0] ?? null;
  const second = standings[1] ?? null;
  const third = standings[2] ?? null;
  const others = standings.slice(3);

  return (
    <div className="animate-phase-enter mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="text-center">
        <p className="text-sm font-semibold text-[#F4C430]">{APP_TITLE} Finale</p>
        <h1 className="font-display mt-1 text-4xl font-bold text-[#FFF8F0] sm:text-5xl">
          Holiday Champions Podium
        </h1>
      </div>

      <section className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3 pt-4">
        {/* 2nd Place (Left) */}
        <div className="order-2 sm:order-1">
          {second && (
            <div className="frost-panel flex min-h-[210px] flex-col items-center justify-between rounded-3xl border-[#FFE082]/45 p-6 text-center">
              <span className="font-mono-tabular text-sm font-bold text-[#FFE082]">
                {second.ordinalLabel}
              </span>
              <div className="my-3">
                <p className="font-display text-2xl font-bold text-[#FFF8F0]">
                  {second.player.name}
                </p>
              </div>
              <div className="font-mono-tabular text-3xl font-bold text-[#FFE082]">
                {formatScore(second.player.score)}{' '}
                <span className="text-sm font-medium text-[#E8D5CE]">pts</span>
              </div>
            </div>
          )}
        </div>

        {/* 1st Place (Tall Center with Crown + Trophy + Animated Gold Glow) */}
        <div className="order-1 sm:order-2">
          {first && (
            <div className="frost-panel gold-accent-glow animate-gold-pulse flex min-h-[268px] flex-col items-center justify-between rounded-3xl border-[#F4C430] bg-gradient-to-b from-[#F4C430]/24 to-[#360914]/94 p-7 text-center ring-2 ring-[#F4C430]/75">
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex items-center gap-2 text-[#F4C430]">
                  <Crown className="h-7 w-7" />
                  <Trophy className="h-7 w-7" />
                </div>
                <span className="font-mono-tabular text-sm font-bold text-[#F4C430]">
                  {first.ordinalLabel}
                </span>
              </div>
              <div className="my-4">
                <p className="font-display text-3xl font-bold text-[#FFF8F0]">
                  {first.player.name}
                </p>
              </div>
              <div className="font-mono-tabular text-4xl font-bold text-[#F4C430]">
                {formatScore(first.player.score)}{' '}
                <span className="text-base font-medium text-[#FFF8F0]">pts</span>
              </div>
            </div>
          )}
        </div>

        {/* 3rd Place (Right) */}
        <div className="order-3">
          {third && (
            <div className="frost-panel flex min-h-[185px] flex-col items-center justify-between rounded-3xl border-[#E63946]/55 p-6 text-center">
              <span className="font-mono-tabular text-sm font-bold text-[#E63946]">
                {third.ordinalLabel}
              </span>
              <div className="my-3">
                <p className="font-display text-2xl font-bold text-[#FFF8F0]">
                  {third.player.name}
                </p>
              </div>
              <div className="font-mono-tabular text-3xl font-bold text-[#E63946]">
                {formatScore(third.player.score)}{' '}
                <span className="text-sm font-medium text-[#E8D5CE]">pts</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {others.length > 0 && (
        <section className="frost-panel-subtle rounded-3xl p-5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((entry) => (
              <div
                key={entry.player.uid}
                className="flex items-center justify-between rounded-xl border border-[#F4C430]/15 bg-[#1F050B]/60 px-3.5 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono-tabular text-xs font-bold text-[#C9A9A0]">
                    {entry.rankLabel}
                  </span>
                  <span className="truncate font-medium text-[#FFF8F0]">{entry.player.name}</span>
                </div>
                <span className="font-mono-tabular font-bold text-[#F4C430]">
                  {formatScore(entry.player.score)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {standings.length > 0 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleReplayReveal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F4C430]/25 bg-[#360914]/75 px-4 py-2 text-xs font-semibold text-[#E8D5CE] opacity-70 transition hover:opacity-100 hover:border-[#F4C430]/55 hover:text-[#FFE082] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay Drumroll Reveal
          </button>
        </div>
      )}
    </div>
  );
};
