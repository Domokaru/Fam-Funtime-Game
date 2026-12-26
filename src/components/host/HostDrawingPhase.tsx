import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Palette, Sparkles, Star } from 'lucide-react';
import {
  ARTIST_SPOTLIGHT_SEC,
  computeDrawingRoundScores,
  formatCountdown,
  formatGuestDisplayName,
  formatScore,
  isPlayerGuessCorrect,
  type DrawingStroke,
  type PlayerRecord,
  type RoomState,
} from '../../shared/gameTypes';
import { DrawingCanvasView } from '../DrawingCanvasView';

interface HostDrawingPhaseProps {
  room: RoomState;
  players: PlayerRecord[];
  strokes: DrawingStroke[];
  remainingSeconds: number;
  readOnly?: boolean;
}

export const HostDrawingPhase: React.FC<HostDrawingPhaseProps> = ({
  room,
  players,
  strokes,
  remainingSeconds,
}) => {
  const artist = players.find((p) => p.uid === room.activeDrawerId) ?? null;
  const artistName = artist ? formatGuestDisplayName(artist, players) : 'Holiday Artist';

  const eligibleSet = new Set(room.eligibleGuesserIds);
  const guessers = players.filter(
    (p) => p.uid !== room.activeDrawerId && (eligibleSet.size === 0 || eligibleSet.has(p.uid))
  );
  const submittedCount = guessers.filter((p) => p.currentGuess.trim().length > 0).length;
  const remainingGuessers = Math.max(0, guessers.length - submittedCount);

  const isDrawing = room.phase === 'DRAWING';
  const isGuessing = room.phase === 'DRAWING_GUESS';
  const isReveal = room.phase === 'DRAWING_REVEAL';

  // Synchronized 4-second "Up Next: [Artist] is Drawing!" spotlight before canvas timer ticks
  const [spotlightSecondsLeft, setSpotlightSecondsLeft] = useState<number>(0);

  useEffect(() => {
    if (!isDrawing) {
      setSpotlightSecondsLeft(0);
      return;
    }
    const updateSpotlight = () => {
      const elapsedSec = (Date.now() - room.phaseChangedAt) / 1000;
      const left = Math.ceil(ARTIST_SPOTLIGHT_SEC - elapsedSec);
      setSpotlightSecondsLeft(left > 0 && strokes.length === 0 ? left : 0);
    };
    updateSpotlight();
    const timer = window.setInterval(updateSpotlight, 200);
    return () => window.clearInterval(timer);
  }, [isDrawing, room.phaseChangedAt, room.activeDrawerId, strokes.length]);

  const displaySeconds = isDrawing
    ? Math.min(room.drawingDurationSec, remainingSeconds)
    : remainingSeconds;

  const phaseDuration = isDrawing
    ? Math.max(1, room.drawingDurationSec)
    : Math.max(1, room.drawingGuessDurationSec);
  const progressPct = isReveal
    ? 0
    : Math.max(0, Math.min(100, (displaySeconds / phaseDuration) * 100));
  const isUrgent = !isReveal && spotlightSecondsLeft === 0 && displaySeconds <= 10 && displaySeconds > 0;

  const drawingScoring = isReveal
    ? computeDrawingRoundScores(
        players,
        room.activeDrawerId,
        room.eligibleGuesserIds,
        room.canvasPrompt,
        room.canvasAliases,
        room.roundBaseScores
      )
    : null;

  if (isDrawing && spotlightSecondsLeft > 0) {
    return (
      <div className="animate-phase-enter mx-auto flex w-full max-w-4xl flex-col items-center justify-center">
        <section className="frost-panel gold-accent-glow animate-gold-pulse flex w-full flex-col items-center rounded-3xl border-[#F4C430]/60 p-10 text-center sm:p-14">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F4C430]/20 text-[#F4C430]">
            <Sparkles className="h-9 w-9" aria-hidden="true" />
          </div>
          <p className="text-sm font-bold uppercase tracking-[0.22em] text-[#FFE082]">
            Up Next — Live Drawing Round
          </p>
          <h1 className="font-display mt-3 text-4xl font-bold text-[#FFF8F0] sm:text-6xl">
            <span className="text-[#F4C430]">{artistName}</span> is Drawing!
          </h1>
          <p className="mt-4 max-w-xl text-base text-[#E8D5CE] sm:text-lg">
            {artistName}, check your phone for your secret holiday prompt. Everyone else—get ready to
            watch the live canvas!
          </p>
          <div className="font-mono-tabular mt-7 flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#F4C430] bg-[#1F050B]/85 text-4xl font-bold text-[#F4C430] shadow-xl">
            {spotlightSecondsLeft}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="animate-phase-enter mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
      {/* Left 7 cols: Live 4:3 Canvas + Artist + Gold Countdown */}
      <section className="frost-panel flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-7">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4C430]/20 text-[#F4C430]">
              <Palette className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#FFE082]">Live Holiday Canvas</p>
              <h2 className="font-display text-xl font-bold text-[#FFF8F0]">
                Artist: {artistName}
              </h2>
            </div>
          </div>

          {!isReveal && (
            <div
              className={`font-mono-tabular min-w-[74px] rounded-xl px-3 py-1.5 text-center text-xl font-bold ${
                isUrgent
                  ? 'bg-[#E63946]/30 text-[#FFE082] border border-[#E63946]/70'
                  : 'bg-[#1F050B]/75 text-[#F4C430] border border-[#F4C430]/25'
              }`}
            >
              {formatCountdown(displaySeconds)}
            </div>
          )}
        </div>

        {/* Gold Sparkle Countdown Bar */}
        {!isReveal && (
          <div className="mb-4 h-2.5 w-full overflow-hidden rounded-full bg-[#1F050B]/85">
            <div
              className={`h-full transition-[width] duration-300 ease-linear ${
                isUrgent
                  ? 'bg-[#E63946]'
                  : 'bg-gradient-to-r from-[#B91C1C] via-[#F4C430] to-[#FFE082]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        <DrawingCanvasView strokes={strokes} interactive={false} />
      </section>

      {/* Right 5 cols: Phase-Specific Context */}
      <section className="frost-panel flex flex-col rounded-3xl p-6 lg:col-span-5">
        {isDrawing && (
          <div className="flex h-full flex-col justify-between gap-6">
            <div>
              <p className="text-sm font-semibold text-[#F4C430]">Drawing in Progress</p>
              <h1 className="font-display mt-2 text-3xl font-bold text-[#FFF8F0]">
                {artistName} is sketching a secret holiday prompt!
              </h1>
              <p className="mt-3 text-base leading-relaxed text-[#E8D5CE]">
                Keep your eyes on the canvas. As soon as the timer ends—or the artist finishes—every
                guest will type their best guess from their phone.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#F4C430]/20 bg-[#1F050B]/60 p-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#E8D5CE]">Guessers watching</span>
                <span className="font-mono-tabular font-bold text-[#FFE082]">{guessers.length}</span>
              </div>
              <div className="border-t border-[#F4C430]/15 pt-3 text-sm text-[#E8D5CE] leading-relaxed">
                <strong className="text-[#F4C430]">Fair Scoring:</strong> Every correct guess earns{' '}
                <span className="font-mono-tabular text-[#FFF8F0] font-semibold">+1 pt</span>, and the
                artist earns{' '}
                <span className="font-mono-tabular text-[#FFF8F0] font-semibold">+1/N pt</span> for
                each guesser who gets it right.
              </div>
            </div>
          </div>
        )}

        {isGuessing && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-2 border-b border-[#F4C430]/15 pb-4">
              <div>
                <p className="text-sm font-semibold text-[#F4C430]">Time to Guess!</p>
                <h1 className="font-display text-2xl font-bold text-[#FFF8F0]">
                  Lock in your guesses
                </h1>
              </div>
              <span className="font-mono-tabular rounded-xl bg-[#1F050B]/75 border border-[#F4C430]/25 px-3 py-1.5 text-lg font-bold text-[#FFE082]">
                {submittedCount} / {guessers.length}
              </span>
            </div>

            {remainingGuessers === 1 && guessers.length > 1 && (
              <div className="mt-3 rounded-xl bg-[#F4C430]/18 px-3 py-2 text-center text-xs font-semibold text-[#F4C430] animate-pulse">
                Waiting on 1 more...
              </div>
            )}

            <div className="mt-4 grid flex-1 grid-cols-2 gap-2 content-start overflow-y-auto max-h-[420px]">
              {guessers.map((g) => {
                const submitted = g.currentGuess.trim().length > 0;
                return (
                  <div
                    key={g.uid}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm ${
                      submitted
                        ? 'border-[#1B7F5C]/65 bg-[#1B7F5C]/24 text-[#FFF8F0]'
                        : 'border-[#F4C430]/15 bg-[#1F050B]/55 text-[#E8D5CE]'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {formatGuestDisplayName(g, players)}
                    </span>
                    {submitted ? (
                      <Check className="h-4 w-4 shrink-0 text-[#FFE082]" />
                    ) : (
                      <span className="text-xs text-[#C9A9A0] shrink-0">Typing...</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {isReveal && (
          <div className="flex h-full flex-col">
            <div className="rounded-2xl border border-[#F4C430]/50 bg-[#F4C430]/14 p-4 text-center animate-gold-pulse">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F4C430]">
                Official Holiday Prompt
              </p>
              <h1 className="font-display mt-1 text-2xl font-bold text-[#F4C430] sm:text-3xl">
                {room.canvasPrompt || 'Holiday Surprise'}
              </h1>
              <div className="mt-2 flex items-center justify-center gap-3 text-sm text-[#FFF8F0]">
                <span className="font-mono-tabular font-semibold">
                  {drawingScoring?.correctGuesserIds.length ?? 0} of {guessers.length} matched
                </span>
                <span aria-hidden="true" className="text-[#C9A9A0]/60">
                  ·
                </span>
                <span className="font-mono-tabular font-semibold text-[#FFE082]">
                  Artist +{formatScore(drawingScoring?.artistPointsEarned ?? 0)} pts
                  {drawingScoring?.isFullSweep ? ' (Sweep!)' : ''}
                </span>
              </div>
            </div>

            <div className="mt-3.5 grid flex-1 grid-cols-1 gap-2 content-start overflow-y-auto pr-1 sm:grid-cols-2 max-h-[420px]">
              {guessers.length === 0 ? (
                <p className="col-span-full py-8 text-center text-sm text-[#C9A9A0]">
                  No guesses submitted this round.
                </p>
              ) : (
                guessers.map((g) => {
                  const matched = isPlayerGuessCorrect(g, room.canvasPrompt, room.canvasAliases);
                  return (
                    <div
                      key={g.uid}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                        matched
                          ? 'border-[#F4C430]/55 bg-[#F4C430]/14'
                          : 'border-[#F4C430]/15 bg-[#1F050B]/55'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#E8D5CE]">
                          {formatGuestDisplayName(g, players)}
                        </p>
                        <p className="truncate text-sm font-semibold text-[#FFF8F0]">
                          {g.currentGuess ? `"${g.currentGuess}"` : 'No guess'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {matched ? (
                          <>
                            <Star className="h-3.5 w-3.5 fill-[#F4C430] text-[#F4C430]" />
                            <span className="font-mono-tabular text-xs font-bold text-[#F4C430]">
                              +100
                            </span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#C9A9A0]/50" />
                            <span className="font-mono-tabular text-xs font-semibold text-[#C9A9A0]">
                              0
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

