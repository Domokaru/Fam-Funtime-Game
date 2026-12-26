import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Database,
  Lock,
  LogOut,
  Minus,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  SkipForward,
  Trophy,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { useClientIdentity } from '../contexts/FirebaseAuthContext';
import { useRoomSocket } from '../hooks/useRoomSocket';
import {
  computeDrawingRoundScores,
  estimateMatchDurationMinutes,
  formatCountdown,
  formatDurationSetting,
  formatScore,
  getMinTriviaForDrawingCount,
  getRecommendedTriviaForDrawingCount,
  isPlayerGuessCorrect,
  MAX_DRAWING_ROUNDS,
  MAX_TRIVIA_BETWEEN_DRAWINGS,
  MAX_TRIVIA_ROUNDS,
  MIN_DRAWING_DURATION_SEC,
  MIN_TRIVIA_BETWEEN_DRAWINGS,
  MIN_TRIVIA_DURATION_SEC,
  ROOM_CODE,
  snapTriviaSliderValue,
  type GuessOverride,
} from '../shared/gameTypes';
import { HOLIDAY_DRAWING_BANK, HOLIDAY_TRIVIA_BANK } from '../shared/holidayContent';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface HostViewProps {
  onExit: () => void;
}

const PHASE_LABELS: Record<string, string> = {
  LOBBY: 'Lobby',
  TRIVIA_QUESTION: 'Trivia Live',
  TRIVIA_REVEAL: 'Trivia Reveal',
  DRAWING: 'Live Drawing',
  DRAWING_GUESS: 'Guessing',
  DRAWING_REVEAL: 'Drawing Reveal',
  LEADERBOARD: 'Leaderboard',
  FINAL_LEADERBOARD: 'Final Podium',
};

export const HostView: React.FC<HostViewProps> = ({ onExit }) => {
  const { clientId } = useClientIdentity();
  const {
    room,
    players,
    secret,
    triviaBank,
    drawingBank,
    currentQuestion,
    remainingSeconds,
    usedTriviaCount,
    usedDrawingCount,
    updateSettings,
    toggleLockRoom,
    reseedBanks,
    kickPlayer,
    startGame,
    skipToTriviaReveal,
    endDrawingEarly,
    pickDifferentArtist,
    closeGuessingAndReveal,
    toggleGuessOverride,
    showLeaderboard,
    advanceToNextRound,
    playAgainKeepPlayers,
    startFreshLobby,
    endGameEarly,
    resetUsedTrivia,
    resetUsedDrawings,
  } = useRoomSocket('host', clientId);

  const [showReseedModal, setShowReseedModal] = useState(false);
  const [reseeding, setReseeding] = useState(false);
  const [reseedSuccess, setReseedSuccess] = useState(false);
  const [confirmEndGame, setConfirmEndGame] = useState(false);

  const phase = room?.phase ?? 'LOBBY';
  const isLobby = phase === 'LOBBY';
  const isActiveGame = !isLobby && phase !== 'FINAL_LEADERBOARD';
  const timersEditable =
    phase === 'LOBBY' ||
    phase === 'TRIVIA_REVEAL' ||
    phase === 'DRAWING_REVEAL' ||
    phase === 'LEADERBOARD' ||
    phase === 'FINAL_LEADERBOARD';

  const totalRounds = room?.gamePlan.length ?? 0;
  const currentRoundDisplay =
    room && room.currentRoundIndex >= 0 ? `${room.currentRoundIndex + 1}/${Math.max(1, totalRounds)}` : '—';
  const isLastRound = room ? room.currentRoundIndex >= room.gamePlan.length - 1 : false;

  const connectedPlayers = players.filter((p) => p.connected);
  const expectedPlayers = connectedPlayers.length > 0 ? connectedPlayers.length : players.length;
  const answeredCount = players.filter((p) => p.currentTriviaAnswer !== '').length;
  const correctTriviaCount = currentQuestion
    ? players.filter((p) => p.currentTriviaAnswer === currentQuestion.correctOption).length
    : 0;

  const activeArtist = players.find((p) => p.uid === room?.activeDrawerId) ?? null;
  const eligibleSet = new Set(room?.eligibleGuesserIds ?? []);
  const guessers = players.filter(
    (p) => p.uid !== room?.activeDrawerId && (eligibleSet.size === 0 || eligibleSet.has(p.uid))
  );
  const submittedGuessesCount = guessers.filter((p) => p.currentGuess.trim().length > 0).length;

  const drawingScoring =
    room && phase === 'DRAWING_REVEAL'
      ? computeDrawingRoundScores(
          players,
          room.activeDrawerId,
          room.eligibleGuesserIds,
          room.canvasPrompt,
          room.canvasAliases,
          room.roundBaseScores
        )
      : null;

  const freshTriviaRemaining = Math.max(0, triviaBank.length - usedTriviaCount);
  const freshDrawingsRemaining = Math.max(0, drawingBank.length - usedDrawingCount);

  const handleConfirmReseed = async () => {
    setReseeding(true);
    try {
      await reseedBanks();
      setShowReseedModal(false);
      setReseedSuccess(true);
      window.setTimeout(() => setReseedSuccess(false), 3500);
    } finally {
      setReseeding(false);
    }
  };

  const handleEndGameClick = () => {
    if (!confirmEndGame) {
      setConfirmEndGame(true);
      window.setTimeout(() => setConfirmEndGame(false), 4000);
      return;
    }
    setConfirmEndGame(false);
    void endGameEarly();
  };

  const renderRoundTimersControls = () => {
    const triviaSec = room?.triviaDurationSec ?? 60;
    const drawSec = room?.drawingDurationSec ?? 90;
    const guessSec = room?.drawingGuessDurationSec ?? 60;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#FFF8F0]">Round Timers</h3>
          {!timersEditable && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F4C430]">
              <Lock className="h-3.5 w-3.5" />
              Locked mid-round
            </span>
          )}
        </div>

        {/* Question Answer Time: 15s to 240s, 15s steps */}
        <div>
          <div className="flex items-center justify-between text-xs text-[#E8D5CE]">
            <label htmlFor="timer-trivia">Question Answer Time</label>
            <span className="font-mono-tabular font-bold text-[#FFE082]">
              {formatDurationSetting(triviaSec)}
            </span>
          </div>
          <input
            id="timer-trivia"
            type="range"
            min={MIN_TRIVIA_DURATION_SEC}
            max={240}
            step={15}
            disabled={!timersEditable}
            value={triviaSec}
            onChange={(e) => void updateSettings({ triviaDurationSec: Number(e.target.value) })}
            className="mt-1.5 w-full accent-[#F4C430] disabled:opacity-40 cursor-pointer"
          />
        </div>

        {/* Drawing Time: 30s to 300s, 15s steps */}
        <div>
          <div className="flex items-center justify-between text-xs text-[#E8D5CE]">
            <label htmlFor="timer-drawing">Drawing Time</label>
            <span className="font-mono-tabular font-bold text-[#FFE082]">
              {formatDurationSetting(drawSec)}
            </span>
          </div>
          <input
            id="timer-drawing"
            type="range"
            min={MIN_DRAWING_DURATION_SEC}
            max={300}
            step={15}
            disabled={!timersEditable}
            value={drawSec}
            onChange={(e) => void updateSettings({ drawingDurationSec: Number(e.target.value) })}
            className="mt-1.5 w-full accent-[#F4C430] disabled:opacity-40 cursor-pointer"
          />
        </div>

        {/* Drawing Guess Time: 0s to 120s, 15s steps */}
        <div>
          <div className="flex items-center justify-between text-xs text-[#E8D5CE]">
            <label htmlFor="timer-guess">Drawing Guess Time</label>
            <span className="font-mono-tabular font-bold text-[#FFE082]">
              {formatDurationSetting(guessSec)}
            </span>
          </div>
          <input
            id="timer-guess"
            type="range"
            min={0}
            max={120}
            step={15}
            disabled={!timersEditable}
            value={guessSec}
            onChange={(e) =>
              void updateSettings({ drawingGuessDurationSec: Number(e.target.value) })
            }
            className="mt-1.5 w-full accent-[#F4C430] disabled:opacity-40 cursor-pointer"
          />
        </div>
      </div>
    );
  };

  return (
    <div
      className="min-h-screen w-full bg-[#1F050B] text-[#FFF8F0] pb-12"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at top, rgba(145, 22, 42, 0.36) 0%, rgba(31, 5, 11, 0.96) 62%)',
      }}
    >
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-5 sm:px-6">
        {/* Header */}
        <header className="frost-panel gold-accent-glow flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
          <div>
            <h1 className="font-display text-lg font-bold text-[#FFF8F0] sm:text-xl">
              Game Master Controls
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#E8D5CE]">
              <span className="font-semibold text-[#F4C430]">{PHASE_LABELS[phase] ?? phase}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">Round {currentRoundDisplay}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {players.length} {players.length === 1 ? 'player' : 'players'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#F4C430]/25 bg-[#1F050B]/75 px-3 py-1.5 text-xs font-semibold text-[#FFF8F0] transition hover:bg-[#F4C430]/15 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Exit
            </button>
          </div>
        </header>

        {reseedSuccess && (
          <div className="rounded-2xl border border-[#1B7F5C]/55 bg-[#1B7F5C]/24 px-4 py-3 text-sm font-medium text-[#FFE082]">
            Holiday trivia ({triviaBank.length}) and drawing ({drawingBank.length}) banks synced to Firestore.
          </div>
        )}

        {/* Primary Phase Action Card */}
        <section className="frost-panel rounded-3xl p-5 sm:p-6">
          {phase === 'LOBBY' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#FFF8F0]">Ready in Lobby</h2>
                  <p className="mt-0.5 text-sm text-[#E8D5CE]">
                    <span className="font-mono-tabular mr-1 font-bold text-[#F4C430]">{players.length}</span>
                    {players.length === 1 ? 'guest joined' : 'guests joined'}
                    {room?.isLocked ? ' · Room Locked' : ' · Room Open'}
                  </p>
                </div>
                {room?.isLocked && <Lock className="h-5 w-5 text-[#E63946]" />}
              </div>

              <button
                type="button"
                disabled={players.length < 1}
                onClick={() => void startGame()}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EAB308] via-[#F4C430] to-[#FFE082] px-5 py-3.5 text-base font-bold text-[#1F050B] shadow-lg transition hover:brightness-105 active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" />
                Start Game
              </button>
              {players.length < 1 && (
                <p className="text-center text-xs text-[#C9A9A0]">
                  At least 1 player must join with code {ROOM_CODE} before starting.
                </p>
              )}
            </div>
          )}

          {phase === 'TRIVIA_QUESTION' && currentQuestion && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className="text-[#F4C430]">{currentQuestion.category}</span>
                <div className="flex items-center gap-3 font-mono-tabular">
                  <span className="text-[#FFE082]">
                    {answeredCount}/{expectedPlayers} answered
                  </span>
                  <span className="text-[#FFF8F0]">{formatCountdown(remainingSeconds)}</span>
                </div>
              </div>

              <p className="font-display text-lg font-bold text-[#FFF8F0]">
                {currentQuestion.question}
              </p>

              {/* Private Green Answer Key Box */}
              <div className="rounded-2xl border border-[#1B7F5C]/70 bg-[#1B7F5C]/22 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#FFE082]">
                  Private Answer Key
                </p>
                <p className="mt-1 text-base font-bold text-[#FFF8F0]">
                  {currentQuestion.correctOption}: {currentQuestion.options[currentQuestion.correctOption]}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void skipToTriviaReveal()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F4C430] px-4 py-3 text-sm font-bold text-[#1F050B] transition hover:bg-[#FFE082] cursor-pointer"
              >
                <SkipForward className="h-4 w-4" />
                Skip Timer &amp; Reveal Answer
              </button>
            </div>
          )}

          {phase === 'TRIVIA_REVEAL' && currentQuestion && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#FFE082]">Trivia Reveal</span>
                <span className="font-mono-tabular text-[#F4C430]">
                  {correctTriviaCount} correct
                </span>
              </div>

              <div className="rounded-2xl border border-[#1B7F5C]/55 bg-[#1F050B]/60 p-4 space-y-2">
                <p className="text-sm font-bold text-[#F4C430]">
                  Answer: {currentQuestion.correctOption} —{' '}
                  {currentQuestion.options[currentQuestion.correctOption]}
                </p>
                <p className="text-xs leading-relaxed text-[#E8D5CE]">{currentQuestion.funFact}</p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void showLeaderboard()}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#F4C430] px-4 py-3 text-sm font-bold text-[#1F050B] transition hover:bg-[#FFE082] cursor-pointer"
                >
                  <Trophy className="h-4 w-4" />
                  {isLastRound ? 'Show Final Podium' : 'Show Leaderboard'}
                </button>
                {!isLastRound && (
                  <button
                    type="button"
                    onClick={() => void advanceToNextRound()}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#F4C430]/25 bg-[#1F050B]/75 px-4 py-3 text-sm font-semibold text-[#FFF8F0] transition hover:bg-[#F4C430]/15 cursor-pointer"
                  >
                    Next Round (Skip Leaderboard)
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {phase === 'DRAWING' && room && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#FFE082]">Artist: {activeArtist?.name ?? 'Selecting...'}</span>
                <span className="font-mono-tabular text-base text-[#F4C430]">
                  {formatCountdown(remainingSeconds)}
                </span>
              </div>

              {/* Private Secret Prompt Box */}
              <div className="rounded-2xl border border-[#F4C430]/55 bg-[#F4C430]/14 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#F4C430]">
                  Private Secret Prompt (Hidden on Presenter)
                </p>
                <p className="font-display mt-1 text-2xl font-bold text-[#FFF8F0]">
                  {secret?.prompt || 'Loading prompt...'}
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void endDrawingEarly()}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#F4C430] px-4 py-3 text-sm font-bold text-[#1F050B] transition hover:bg-[#FFE082] cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" />
                  {room.drawingGuessDurationSec === 0 ? 'End Drawing & Reveal' : 'End Drawing & Guess'}
                </button>
                <button
                  type="button"
                  disabled={players.length < 2}
                  onClick={() => void pickDifferentArtist()}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#F4C430]/25 bg-[#1F050B]/75 px-4 py-3 text-sm font-semibold text-[#FFF8F0] transition hover:bg-[#F4C430]/15 disabled:opacity-40 cursor-pointer"
                >
                  <Shuffle className="h-4 w-4" />
                  Pick Different Artist
                </button>
              </div>
            </div>
          )}

          {phase === 'DRAWING_GUESS' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#FFE082]">
                  Guesses: {submittedGuessesCount} / {guessers.length}
                </span>
                <span className="font-mono-tabular text-base text-[#F4C430]">
                  {formatCountdown(remainingSeconds)}
                </span>
              </div>

              <div className="rounded-2xl border border-[#F4C430]/20 bg-[#1F050B]/60 p-4">
                <p className="text-xs text-[#C9A9A0]">Secret Prompt Reminder</p>
                <p className="font-display mt-0.5 text-xl font-bold text-[#F4C430]">
                  {secret?.prompt || '—'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void closeGuessingAndReveal()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F4C430] px-4 py-3 text-sm font-bold text-[#1F050B] transition hover:bg-[#FFE082] cursor-pointer"
              >
                <Check className="h-4 w-4" />
                Close Guessing &amp; Reveal
              </button>
            </div>
          )}

          {phase === 'DRAWING_REVEAL' && room && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-[#C9A9A0]">Revealed Prompt</p>
                  <h2 className="font-display text-2xl font-bold text-[#F4C430]">
                    {room.canvasPrompt || '—'}
                  </h2>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#C9A9A0]">Artist Points</p>
                  <p className="font-mono-tabular text-lg font-bold text-[#FFE082]">
                    +{formatScore(drawingScoring?.artistPointsEarned ?? 0)} pts
                    {drawingScoring?.isFullSweep ? ' (Sweep!)' : ''}
                  </p>
                </div>
              </div>

              {/* Interactive Guess Override List */}
              <div className="space-y-2">
                {(room.drawingGuessDurationSec === 0 ||
                  (guessers.length > 0 && guessers.every((g) => !g.currentGuess.trim()))) && (
                  <div className="rounded-xl border border-[#F4C430]/45 bg-[#F4C430]/14 px-3.5 py-2.5 text-xs leading-relaxed text-[#FFE082]">
                    <strong className="text-[#F4C430]">Shout-Out Mode:</strong> Tap{' '}
                    <strong>Mark Right</strong> next to anyone who guessed aloud to award +100 pts
                    and score the artist automatically.
                  </div>
                )}
                <p className="text-xs font-semibold text-[#E8D5CE]">
                  Guess Scoring Overrides (recalculates guesser &amp; artist scores live)
                </p>
                {guessers.length === 0 ? (
                  <p className="rounded-xl bg-[#1F050B]/55 p-3 text-xs text-[#C9A9A0]">
                    No eligible guessers this round.
                  </p>
                ) : (
                  guessers.map((g) => {
                    const isRight = isPlayerGuessCorrect(g, room.canvasPrompt, room.canvasAliases);
                    const nextOverride: GuessOverride = isRight ? 'incorrect' : 'correct';
                    return (
                      <div
                        key={g.uid}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                          isRight
                            ? 'border-[#1B7F5C]/65 bg-[#1B7F5C]/22'
                            : 'border-[#F4C430]/15 bg-[#1F050B]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#E8D5CE]">{g.name}</p>
                          <p className="truncate text-sm font-semibold text-[#FFF8F0]">
                            {g.currentGuess ? `"${g.currentGuess}"` : 'No guess'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void toggleGuessOverride(g.uid, nextOverride)}
                          className={`min-h-[38px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                            isRight
                              ? 'border border-[#E63946]/55 bg-[#E63946]/18 text-[#FFE082] hover:bg-[#E63946]/30'
                              : 'bg-[#1B7F5C] text-white hover:bg-[#2A9D8F]'
                          }`}
                        >
                          {isRight ? 'Mark Wrong' : 'Mark Right'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row pt-1">
                <button
                  type="button"
                  onClick={() => void showLeaderboard()}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#F4C430] px-4 py-3 text-sm font-bold text-[#1F050B] transition hover:bg-[#FFE082] cursor-pointer"
                >
                  <Trophy className="h-4 w-4" />
                  {isLastRound ? 'Show Final Podium' : 'Show Leaderboard'}
                </button>
                {!isLastRound && (
                  <button
                    type="button"
                    onClick={() => void advanceToNextRound()}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#F4C430]/25 bg-[#1F050B]/75 px-4 py-3 text-sm font-semibold text-[#FFF8F0] transition hover:bg-[#F4C430]/15 cursor-pointer"
                  >
                    Next Round (Skip Leaderboard)
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {phase === 'LEADERBOARD' && (
            <div className="space-y-4">
              <p className="text-sm text-[#E8D5CE]">
                Top standings are live on the Presenter screen. Ready for the next round?
              </p>
              <button
                type="button"
                onClick={() => void advanceToNextRound()}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F4C430] px-5 py-3 text-base font-bold text-[#1F050B] transition hover:bg-[#FFE082] cursor-pointer"
              >
                Start Next Round
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          )}

          {phase === 'FINAL_LEADERBOARD' && (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold text-[#F4C430]">
                Holiday Champions Crowned!
              </h2>
              <p className="text-sm text-[#E8D5CE]">
                Play another match with the current group (scores reset, fresh questions) or open a brand-new lobby.
              </p>
              <div className="flex flex-col gap-2.5 sm:flex-row pt-1">
                <button
                  type="button"
                  onClick={() => void playAgainKeepPlayers()}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1B7F5C] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#2A9D8F] cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  Play Again (Keep Players)
                </button>
                <button
                  type="button"
                  onClick={() => void startFreshLobby()}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#E63946]/50 bg-[#E63946]/18 px-4 py-3 text-sm font-bold text-[#FFE082] transition hover:bg-[#E63946]/30 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Start Fresh Lobby
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Lobby Settings Panel (only in LOBBY) */}
        {isLobby && room && (
          <section className="frost-panel rounded-3xl p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#FFF8F0]">Lobby Settings</h2>
              <span className="font-mono-tabular rounded-xl border border-[#F4C430]/25 bg-[#1F050B]/70 px-3 py-1 text-xs font-semibold text-[#FFE082]">
                Est. ~
                {estimateMatchDurationMinutes(
                  room.triviaRoundCount,
                  room.drawingRoundCount,
                  room.triviaDurationSec,
                  room.drawingDurationSec,
                  room.drawingGuessDurationSec
                )}{' '}
                min
              </span>
            </div>

            {/* Trivia Questions Slider + -/+ steppers (min based on drawing spacing to 75) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <label htmlFor="slider-trivia-count" className="font-semibold text-[#FFF8F0]">
                  Trivia Questions
                </label>
                <div className="flex items-center gap-2 text-xs text-[#C9A9A0]">
                  <span>
                    {freshTriviaRemaining} of {triviaBank.length} fresh
                  </span>
                  {usedTriviaCount > 0 && (
                    <button
                      type="button"
                      onClick={resetUsedTrivia}
                      className="font-semibold text-[#F4C430] underline hover:text-white cursor-pointer"
                    >
                      Reset Used Trivia
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Decrease trivia questions"
                  disabled={room.triviaRoundCount <= getMinTriviaForDrawingCount(room.drawingRoundCount)}
                  onClick={() =>
                    void updateSettings({ triviaRoundCount: room.triviaRoundCount - 1 })
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F4C430]/20 bg-[#1F050B]/75 text-[#FFF8F0] hover:bg-[#F4C430]/15 disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  id="slider-trivia-count"
                  type="range"
                  min={getMinTriviaForDrawingCount(room.drawingRoundCount)}
                  max={MAX_TRIVIA_ROUNDS}
                  step={1}
                  value={Math.max(
                    room.triviaRoundCount,
                    getMinTriviaForDrawingCount(room.drawingRoundCount)
                  )}
                  onChange={(e) =>
                    void updateSettings({
                      triviaRoundCount: Math.max(
                        getMinTriviaForDrawingCount(room.drawingRoundCount),
                        snapTriviaSliderValue(Number(e.target.value))
                      ),
                    })
                  }
                  className="flex-1 accent-[#F4C430] cursor-pointer"
                />
                <button
                  type="button"
                  aria-label="Increase trivia questions"
                  disabled={room.triviaRoundCount >= MAX_TRIVIA_ROUNDS}
                  onClick={() =>
                    void updateSettings({ triviaRoundCount: room.triviaRoundCount + 1 })
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F4C430]/20 bg-[#1F050B]/75 text-[#FFF8F0] hover:bg-[#F4C430]/15 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <span className="font-mono-tabular w-9 text-right text-base font-bold text-[#F4C430]">
                  {room.triviaRoundCount}
                </span>
              </div>
            </div>

            {/* Drawing Rounds Slider + -/+ steppers (1 to 20) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <label htmlFor="slider-drawing-count" className="font-semibold text-[#FFF8F0]">
                  Drawing Rounds
                </label>
                <div className="flex items-center gap-2 text-xs text-[#C9A9A0]">
                  <span>
                    {freshDrawingsRemaining} of {drawingBank.length} fresh
                  </span>
                  {usedDrawingCount > 0 && (
                    <button
                      type="button"
                      onClick={resetUsedDrawings}
                      className="font-semibold text-[#F4C430] underline hover:text-white cursor-pointer"
                    >
                      Reset Used Drawings
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Decrease drawing rounds"
                  disabled={room.drawingRoundCount <= 1}
                  onClick={() =>
                    void updateSettings({ drawingRoundCount: Math.max(1, room.drawingRoundCount - 1) })
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F4C430]/20 bg-[#1F050B]/75 text-[#FFF8F0] hover:bg-[#F4C430]/15 disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  id="slider-drawing-count"
                  type="range"
                  min={1}
                  max={MAX_DRAWING_ROUNDS}
                  step={1}
                  value={Math.max(1, room.drawingRoundCount)}
                  onChange={(e) =>
                    void updateSettings({ drawingRoundCount: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#FFE082] cursor-pointer"
                />
                <button
                  type="button"
                  aria-label="Increase drawing rounds"
                  disabled={room.drawingRoundCount >= MAX_DRAWING_ROUNDS}
                  onClick={() =>
                    void updateSettings({ drawingRoundCount: room.drawingRoundCount + 1 })
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F4C430]/20 bg-[#1F050B]/75 text-[#FFF8F0] hover:bg-[#F4C430]/15 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <span className="font-mono-tabular w-9 text-right text-base font-bold text-[#FFE082]">
                  {room.drawingRoundCount}
                </span>
              </div>
              {room.drawingRoundCount >= 2 && (
                <p className="text-[11px] text-[#C9A9A0]">
                  Randomized order with {MIN_TRIVIA_BETWEEN_DRAWINGS}–{MAX_TRIVIA_BETWEEN_DRAWINGS}{' '}
                  trivia questions between every drawing prompt (min{' '}
                  {getMinTriviaForDrawingCount(room.drawingRoundCount)} trivia).
                </p>
              )}
              {players.length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    const targetDrawings = Math.min(MAX_DRAWING_ROUNDS, players.length);
                    void updateSettings({
                      drawingRoundCount: targetDrawings,
                      triviaRoundCount: getRecommendedTriviaForDrawingCount(targetDrawings),
                    });
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#F4C430]/35 bg-[#F4C430]/12 px-3 py-1.5 text-xs font-semibold text-[#FFE082] transition hover:bg-[#F4C430]/22 cursor-pointer"
                >
                  <Users className="h-3.5 w-3.5 text-[#F4C430]" />
                  Match Players ({Math.min(MAX_DRAWING_ROUNDS, players.length)} Drawings,{' '}
                  {getRecommendedTriviaForDrawingCount(Math.min(MAX_DRAWING_ROUNDS, players.length))}{' '}
                  Trivia)
                </button>
              )}
            </div>

            {/* Show Questions on Phones Switch */}
            <div className="flex items-center justify-between gap-4 border-t border-[#F4C430]/15 pt-4">
              <div>
                <p className="text-sm font-semibold text-[#FFF8F0]">Show Questions on Phones</p>
                <p className="text-xs text-[#C9A9A0]">
                  Display trivia question text above A–D buttons on mobile controllers.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={room.showQuestionOnPhones}
                aria-label="Show Questions on Phones"
                onClick={() =>
                  void updateSettings({ showQuestionOnPhones: !room.showQuestionOnPhones })
                }
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  room.showQuestionOnPhones ? 'bg-[#1B7F5C]' : 'bg-[#4D0F1D]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    room.showQuestionOnPhones ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Round Timers embedded inside Lobby Settings */}
            <div className="border-t border-[#F4C430]/15 pt-4">{renderRoundTimersControls()}</div>
          </section>
        )}

        {/* Standalone Round Timers Card during active game */}
        {!isLobby && room && (
          <section className="frost-panel rounded-3xl p-5 sm:p-6">
            {renderRoundTimersControls()}
          </section>
        )}

        {/* Utility Row */}
        <section className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void toggleLockRoom()}
            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              room?.isLocked
                ? 'border-[#E63946]/55 bg-[#E63946]/20 text-[#FFE082]'
                : 'border-[#F4C430]/20 bg-[#360914]/85 text-[#FFF8F0] hover:bg-[#4D0F1D]'
            }`}
          >
            {room?.isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            {room?.isLocked ? 'Unlock Room' : 'Lock Room'}
          </button>

          <button
            type="button"
            onClick={() => setShowReseedModal(true)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#F4C430]/20 bg-[#360914]/85 px-4 py-2.5 text-xs font-semibold text-[#FFF8F0] transition hover:bg-[#4D0F1D] whitespace-nowrap cursor-pointer"
          >
            <Database className="h-4 w-4 text-[#F4C430]" />
            Re-seed Banks
          </button>

          {isActiveGame && (
            <button
              type="button"
              onClick={handleEndGameClick}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                confirmEndGame
                  ? 'border-[#E63946] bg-[#E63946] text-white'
                  : 'border-[#E63946]/50 bg-[#E63946]/18 text-[#FFE082] hover:bg-[#E63946]/30'
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              {confirmEndGame ? 'Confirm End' : 'End Game'}
            </button>
          )}
        </section>

        {/* Player Roster Card */}
        <section className="frost-panel rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-[#F4C430]/15 pb-3.5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#F4C430]" />
              <h2 className="font-display text-lg font-bold text-[#FFF8F0]">Player Roster</h2>
            </div>
            <span className="font-mono-tabular text-sm font-bold text-[#F4C430]">
              {players.length}
            </span>
          </div>

          {players.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#C9A9A0]">
              Share code <strong className="font-mono-tabular text-[#F4C430]">{ROOM_CODE}</strong> for guests to join.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {players.map((p) => (
                <div
                  key={p.uid}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[#F4C430]/15 bg-[#1F050B]/60 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[#FFF8F0]">{p.name}</span>
                      {!p.connected && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          Away
                        </span>
                      )}
                    </div>
                    <p className="font-mono-tabular text-xs text-[#F4C430]">
                      {formatScore(p.score)} pts
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Kick ${p.name}`}
                    onClick={() => void kickPlayer(p.uid)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#C9A9A0] transition hover:bg-[#E63946]/25 hover:text-[#FFE082] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Re-seed Confirmation Modal */}
      {showReseedModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reseed-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="frost-panel w-full max-w-sm rounded-3xl p-6">
            <h2 id="reseed-modal-title" className="font-display text-xl font-bold text-[#FFF8F0]">
              Re-seed Trivia &amp; Drawing Banks?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#E8D5CE]">
              This will write all {HOLIDAY_TRIVIA_BANK.length} holiday trivia questions and{' '}
              {HOLIDAY_DRAWING_BANK.length} drawing prompts to Firestore. Player scores and the active
              roster will not be affected.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowReseedModal(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#F4C430]/25 bg-[#1F050B]/75 px-4 py-2 text-sm font-semibold text-[#FFF8F0] hover:bg-[#F4C430]/15 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reseeding}
                onClick={() => void handleConfirmReseed()}
                className="flex-1 min-h-[44px] rounded-xl bg-[#1B7F5C] px-4 py-2 text-sm font-bold text-white hover:bg-[#2A9D8F] disabled:opacity-50 cursor-pointer"
              >
                {reseeding ? 'Seeding...' : 'Confirm Re-seed'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
