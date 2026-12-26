import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Lock,
  LogOut,
  Send,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import { useClientIdentity } from '../contexts/FirebaseAuthContext';
import { useRoomSocket } from '../hooks/useRoomSocket';
import {
  APP_TITLE,
  ARTIST_SPOTLIGHT_SEC,
  computeDrawingRoundScores,
  computeRankedStandings,
  formatCountdown,
  formatGuestDisplayName,
  formatScore,
  HOST_JOIN_CODE,
  isPlayerGuessCorrect,
  PRESENTER_JOIN_CODE,
  ROOM_CODE,
  TRIVIA_OPTION_META,
  type TriviaOptionKey,
} from '../shared/gameTypes';
import {
  buildFinaleRevealSchedule,
  CREST_ASSET_PATH,
  resolvePublicAssetUrl,
} from '../shared/finaleAndAudio';
import {
  AmbientGoldStardustCanvas,
  GoldShimmerTransition,
  HolidayStringLights,
} from '../components/WinterAtmosphere';
import { PortraitOrientationGuard } from '../components/OrientationGuards';
import { TriviaOptionIcon } from '../components/TriviaOptionIcon';
import { PlayerDrawingController } from '../components/player/PlayerDrawingController';
import { PWAInstallButton } from '../components/PWAInstallButton';

const CREST_SRC = resolvePublicAssetUrl(CREST_ASSET_PATH, import.meta.env.BASE_URL);
const OPTION_KEYS: TriviaOptionKey[] = ['A', 'B', 'C', 'D'];

interface PlayerViewProps {
  onUnlockRole: (role: 'host' | 'presenter') => void;
}

export const PlayerView: React.FC<PlayerViewProps> = ({ onUnlockRole }) => {
  const { clientId } = useClientIdentity();
  const {
    room,
    players,
    strokes,
    secret,
    currentQuestion,
    me,
    connected,
    error,
    clearError,
    kickedNotice,
    clearKickedNotice,
    remainingSeconds,
    joinRoom,
    leaveRoom,
    submitTriviaAnswer,
    submitDrawingGuess,
    markDrawingComplete,
    createStroke,
    updateStrokePoints,
    deleteStroke,
    clearAllStrokes,
  } = useRoomSocket('player', clientId);

  const [step, setStep] = useState<'code' | 'name'>('code');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [joining, setJoining] = useState(false);
  const [crestFailed, setCrestFailed] = useState(false);
  const [guessDraft, setGuessDraft] = useState('');
  const [submittingGuess, setSubmittingGuess] = useState(false);
  const [spotlightSecondsLeft, setSpotlightSecondsLeft] = useState<number>(0);
  const [finaleSuspenseActive, setFinaleSuspenseActive] = useState<boolean>(false);

  const guessInputRef = useRef<HTMLInputElement | null>(null);

  // Synchronized 4-second Artist Spotlight at the start of each DRAWING round
  useEffect(() => {
    if (room?.phase !== 'DRAWING') {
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
  }, [room?.phase, room?.phaseChangedAt, room?.activeDrawerId, strokes.length]);

  // Synchronized Finale Drumroll Suspense so phones don't spoil 1st place before the TV count-up
  useEffect(() => {
    if (room?.phase !== 'FINAL_LEADERBOARD') {
      setFinaleSuspenseActive(false);
      return;
    }
    const standingsNow = computeRankedStandings(players, room.roundBaseScores ?? {});
    const schedule = buildFinaleRevealSchedule(standingsNow);
    if (schedule.championRevealAtMs <= 0) {
      setFinaleSuspenseActive(false);
      return;
    }
    const checkSuspense = () => {
      const elapsed = Date.now() - room.phaseChangedAt;
      setFinaleSuspenseActive(elapsed >= 0 && elapsed < schedule.championRevealAtMs);
    };
    checkSuspense();
    const timer = window.setInterval(checkSuspense, 200);
    return () => window.clearInterval(timer);
  }, [room?.phase, room?.phaseChangedAt, players, room?.roundBaseScores]);

  // Reset local guess draft & autofocus when entering DRAWING_GUESS
  useEffect(() => {
    if (room?.phase === 'DRAWING_GUESS') {
      setGuessDraft('');
      if (me && room.activeDrawerId !== me.uid && !me.currentGuess) {
        window.setTimeout(() => guessInputRef.current?.focus(), 120);
      }
    }
  }, [room?.phase, room?.currentRoundIndex, me?.uid]);

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase();
    setCodeError(null);
    clearError();
    clearKickedNotice();

    if (cleaned === HOST_JOIN_CODE) {
      onUnlockRole('host');
      return;
    }
    if (cleaned === PRESENTER_JOIN_CODE) {
      onUnlockRole('presenter');
      return;
    }
    if (cleaned === ROOM_CODE) {
      setStep('name');
      return;
    }
    setCodeError('Invalid code. Check the Presenter screen and try again.');
  };

  const handleNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (joining) return;
    setJoining(true);
    try {
      await joinRoom(firstName, lastName);
    } finally {
      setJoining(false);
    }
  };

  const handleGuessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guessDraft.trim();
    if (!trimmed || submittingGuess) return;
    setSubmittingGuess(true);
    try {
      await submitDrawingGuess(trimmed);
    } finally {
      setSubmittingGuess(false);
    }
  };

  // =========================================================================
  // UNJOINED 2-STEP ENTRY FLOW
  // =========================================================================
  if (!me) {
    const canJoinPlayer =
      connected &&
      Boolean(room) &&
      !room?.isLocked &&
      firstName.trim().length > 0 &&
      lastName.trim().length > 0 &&
      !joining;

    return (
      <div className="relative min-h-screen w-full overflow-hidden bg-[#1F050B] text-[#FFF8F0] flex flex-col items-center justify-center px-4 py-14">
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0"
          style={{
            background:
              'radial-gradient(ellipse at top, rgba(168, 28, 48, 0.45) 0%, rgba(56, 9, 20, 0.92) 52%, rgba(25, 4, 9, 0.99) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="fixed -top-24 left-1/2 z-0 h-[360px] w-[580px] -translate-x-1/2 rounded-full opacity-25 blur-3xl pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(244, 196, 48, 0.52) 0%, transparent 70%)',
          }}
        />
        <AmbientGoldStardustCanvas />
        <HolidayStringLights />

        <main className="relative z-30 w-full max-w-md">
          <div className="frost-panel gold-accent-glow rounded-3xl p-6 sm:p-8">
            <div className="flex flex-col items-center text-center">
              <div className="mb-5 flex h-36 w-36 sm:h-40 sm:w-40 items-center justify-center overflow-hidden rounded-3xl border-2 border-[#F4C430]/75 bg-[#1F050B] shadow-[0_0_32px_rgba(244,196,48,0.28)] animate-gold-pulse">
                {!crestFailed ? (
                  <img
                    src={CREST_SRC}
                    alt={`${APP_TITLE} Crest`}
                    referrerPolicy="no-referrer"
                    onError={() => setCrestFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Sparkles className="h-12 w-12 text-[#F4C430]" aria-hidden="true" />
                )}
              </div>

              <h1 className="font-display text-2xl font-bold text-[#FFF8F0] sm:text-3xl">
                {APP_TITLE}
              </h1>
              <p className="mt-1 text-sm text-[#E8D5CE]">
                Holiday Trivia &amp; Live Drawing Party
              </p>

              <div className="mt-3">
                <PWAInstallButton compact />
              </div>
            </div>

            {kickedNotice && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#F4C430]/45 bg-[#F4C430]/14 p-3.5 text-xs leading-relaxed text-[#FFE082]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{kickedNotice}</span>
              </div>
            )}

            {(codeError || error) && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#E63946]/55 bg-[#E63946]/18 p-3.5 text-xs leading-relaxed text-[#FFF8F0]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFE082]" />
                <span>{codeError || error}</span>
              </div>
            )}

            {step === 'code' ? (
              <form onSubmit={handleCodeSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="join-code-input"
                    className="block text-xs font-semibold text-[#E8D5CE]"
                  >
                    Enter Join Code
                  </label>
                  <input
                    id="join-code-input"
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    maxLength={10}
                    value={joinCodeInput}
                    onChange={(e) => {
                      setJoinCodeInput(e.target.value.toUpperCase());
                      if (codeError) setCodeError(null);
                    }}
                    className="font-mono-tabular mt-2 w-full rounded-2xl border border-[#F4C430]/25 bg-[#1F050B]/80 px-4 py-3.5 text-center text-2xl font-bold uppercase tracking-[0.2em] text-[#F4C430] placeholder:text-[#8E5B65] focus:border-[#F4C430] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={joinCodeInput.trim().length === 0}
                  className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-gradient-to-r from-[#EAB308] via-[#F4C430] to-[#FFE082] px-5 py-3 text-base font-bold text-[#1F050B] shadow-lg transition hover:brightness-105 active:scale-[0.99] disabled:opacity-45 cursor-pointer"
                >
                  Continue
                </button>
              </form>
            ) : (
              <form onSubmit={handleNameSubmit} className="mt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#FFE082]">Joining as a Player</span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('code');
                      clearError();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E8D5CE] hover:text-white cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change Code
                  </button>
                </div>

                {room?.isLocked && (
                  <div className="flex items-center gap-2 rounded-2xl border border-[#E63946]/55 bg-[#E63946]/18 p-3 text-xs font-medium text-[#FFF8F0]">
                    <Lock className="h-4 w-4 shrink-0 text-[#FFE082]" />
                    <span>The Game Master has locked the lobby for new entries.</span>
                  </div>
                )}

                {!room && connected && (
                  <div className="rounded-2xl border border-[#F4C430]/35 bg-[#F4C430]/12 p-3 text-xs text-[#FFE082]">
                    Waiting for the Game Master to open the party room...
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="first-name-input"
                      className="block text-xs font-semibold text-[#E8D5CE]"
                    >
                      First Name
                    </label>
                    <input
                      id="first-name-input"
                      type="text"
                      maxLength={20}
                      required
                      placeholder="Alex"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#F4C430]/22 bg-[#1F050B]/80 px-3.5 py-3 text-sm font-medium text-[#FFF8F0] placeholder:text-[#9D6B74] focus:border-[#F4C430] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="last-name-input"
                      className="block text-xs font-semibold text-[#E8D5CE]"
                    >
                      Last Name
                    </label>
                    <input
                      id="last-name-input"
                      type="text"
                      maxLength={22}
                      required
                      placeholder="Hallauer"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#F4C430]/22 bg-[#1F050B]/80 px-3.5 py-3 text-sm font-medium text-[#FFF8F0] placeholder:text-[#9D6B74] focus:border-[#F4C430] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!canJoinPlayer}
                  className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#1B7F5C] px-5 py-3 text-base font-bold text-white shadow-lg transition hover:bg-[#2A9D8F] active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {joining ? 'Joining...' : 'Join Holiday Party'}
                </button>
              </form>
            )}

            <div className="mt-6 border-t border-[#F4C430]/15 pt-4 text-center text-xs text-[#C9A9A0]">
              <span className="font-mono-tabular font-semibold text-[#F4C430]">
                {players.length}
              </span>{' '}
              {players.length === 1 ? 'player' : 'players'} in lobby
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // JOINED MOBILE PLAYER CONTROLLER (Zero-scroll 100dvh Portrait-First)
  // =========================================================================
  const phase = room?.phase ?? 'LOBBY';
  const phaseKey = `${phase}_${room?.currentRoundIndex ?? -1}_${room?.currentQuestionId ?? ''}_${room?.phaseChangedAt ?? 0}`;
  const isArtist = Boolean(room && room.activeDrawerId === me.uid);
  const artistPlayer = players.find((p) => p.uid === room?.activeDrawerId) ?? null;
  const artistShortName = artistPlayer ? formatGuestDisplayName(artistPlayer, players) : 'Artist';

  const standings = computeRankedStandings(players, room?.roundBaseScores ?? {});
  const myStanding = standings.find((s) => s.player.uid === me.uid) ?? null;

  const isFastest = Boolean(
    phase === 'TRIVIA_REVEAL' && room?.fastestTriviaPlayerId === me.uid
  );
  const triviaCorrect = Boolean(
    currentQuestion && me.currentTriviaAnswer === currentQuestion.correctOption
  );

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

  const myGuessMatched = Boolean(
    room &&
      phase === 'DRAWING_REVEAL' &&
      !isArtist &&
      isPlayerGuessCorrect(me, room.canvasPrompt, room.canvasAliases)
  );

  return (
    <div className="mobile-viewport relative flex w-full flex-col bg-[#1F050B] text-[#FFF8F0]">
      <PortraitOrientationGuard />
      <GoldShimmerTransition phaseKey={phaseKey} />

      {/* Compact Header (h-11) */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[#F4C430]/20 bg-[#360914]/95 px-3.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-sm font-semibold text-[#FFF8F0]">{me.name}</span>
          {phase !== 'LOBBY' && room && room.gamePlan.length > 0 && room.currentRoundIndex >= 0 && (
            <span className="font-mono-tabular shrink-0 rounded-md border border-[#F4C430]/25 bg-[#1F050B]/75 px-1.5 py-0.5 text-[10px] font-bold text-[#FFE082]">
              R{Math.min(room.currentRoundIndex + 1, room.gamePlan.length)}/{room.gamePlan.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-tabular text-sm font-bold text-[#F4C430]">
            {formatScore(me.score)} pts
          </span>
          <button
            type="button"
            onClick={() => void leaveRoom()}
            aria-label="Leave party room"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#F4C430]/25 bg-[#1F050B]/75 px-2 text-xs font-semibold text-[#E8D5CE] hover:bg-[#F4C430]/15 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3 w-3" />
            Leave
          </button>
        </div>
      </header>

      {/* Persistent Role Status Banner during Drawing & Guessing */}
      {phase === 'DRAWING' && isArtist && (
        <div className="shrink-0 bg-gradient-to-r from-[#EAB308] via-[#F4C430] to-[#FFE082] px-4 py-2 text-center text-[#1F050B] shadow-md">
          <p className="text-[11px] font-bold uppercase tracking-wider">YOUR TURN TO DRAW</p>
          <p
            data-testid="drawer-prompt"
            className="font-display text-xl font-bold leading-tight sm:text-2xl"
          >
            {secret?.prompt || 'Loading prompt...'}
          </p>
        </div>
      )}

      {phase === 'DRAWING' && !isArtist && (
        <div className="shrink-0 bg-[#F4C430]/16 border-b border-[#F4C430]/35 px-4 py-2 text-center text-xs font-bold text-[#FFE082]">
          WATCH TEAMS: {artistShortName} is drawing...
        </div>
      )}

      {phase === 'DRAWING_GUESS' && isArtist && (
        <div className="shrink-0 bg-[#F4C430]/16 border-b border-[#F4C430]/35 px-4 py-2 text-center text-xs font-bold text-[#FFE082]">
          WAITING FOR GUESSES...
        </div>
      )}

      {phase === 'DRAWING_GUESS' && !isArtist && (
        <div className="shrink-0 bg-gradient-to-r from-[#EAB308] via-[#F4C430] to-[#FFE082] px-4 py-2 text-center text-xs font-bold uppercase tracking-wider text-[#1F050B]">
          TIME TO GUESS!
        </div>
      )}

      {/* Main Controller Body */}
      <main className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col justify-center overflow-hidden p-3.5 sm:p-5">
        {/* LOBBY */}
        {phase === 'LOBBY' && (
          <div className="frost-panel gold-accent-glow animate-phase-enter rounded-3xl p-7 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4C430]/20 text-[#F4C430]">
              <Sparkles className="h-7 w-7" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#FFF8F0]">
              You&apos;re on the list!
            </h1>
            <p className="mt-2 text-sm text-[#E8D5CE]">
              Signed in as <strong className="text-[#F4C430]">{me.name}</strong>
            </p>
            <p className="mt-4 text-xs text-[#C9A9A0]">
              Keep your phone handy—the game begins as soon as the Game Master starts!
            </p>
          </div>
        )}

        {/* TRIVIA_QUESTION */}
        {phase === 'TRIVIA_QUESTION' && room && currentQuestion && (
          <div className="flex h-full min-h-0 flex-col justify-between gap-3">
            {/* Timer + Progress */}
            <div className="shrink-0 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#FFE082]">{currentQuestion.category}</span>
                <span
                  className={`font-mono-tabular text-sm font-bold ${
                    remainingSeconds <= 10 ? 'text-[#E63946]' : 'text-[#F4C430]'
                  }`}
                >
                  {formatCountdown(remainingSeconds)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#360914]">
                <div
                  className={`h-full transition-[width] duration-300 ease-linear ${
                    remainingSeconds <= 10
                      ? 'bg-[#E63946]'
                      : 'bg-gradient-to-r from-[#B91C1C] via-[#F4C430] to-[#FFE082]'
                  }`}
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (remainingSeconds / Math.max(1, room.triviaDurationSec)) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>

            {me.currentTriviaAnswer ? (
              <div className="frost-panel flex flex-1 flex-col items-center justify-center rounded-3xl p-6 text-center">
                <CheckCircle2 className="h-12 w-12 text-[#F4C430]" />
                <h2 className="font-display mt-3 text-2xl font-bold text-[#FFF8F0]">Locked In!</h2>
                <p className="mt-2 text-sm text-[#E8D5CE]">
                  You selected{' '}
                  <span className="font-mono-tabular font-bold text-[#F4C430]">
                    Option {me.currentTriviaAnswer}
                  </span>
                </p>
                <p className="mt-3 text-xs text-[#C9A9A0]">
                  Waiting for remaining guests to finish...
                </p>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col justify-between gap-2.5">
                {room.showQuestionOnPhones && (
                  <div className="frost-panel-subtle shrink-0 rounded-2xl p-3.5">
                    <p className="font-display text-base font-bold leading-snug text-[#FFF8F0] sm:text-lg line-clamp-3">
                      {currentQuestion.question}
                    </p>
                  </div>
                )}

                <div className="grid flex-1 grid-cols-1 gap-2.5 content-center">
                  {OPTION_KEYS.map((key) => {
                    const meta = TRIVIA_OPTION_META[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => void submitTriviaAnswer(key)}
                        className={`flex min-h-[64px] w-full items-center gap-3.5 rounded-2xl border px-4 py-3 text-left text-white shadow-md transition active:scale-[0.98] cursor-pointer ${meta.bg} ${meta.border} ${meta.hover}`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            key === 'C' ? 'bg-[#1F050B]/20 text-[#1F050B]' : 'bg-black/20 text-white'
                          }`}
                        >
                          <TriviaOptionIcon option={key} className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <span
                            className={`font-mono-tabular block text-[11px] font-bold uppercase ${
                              key === 'C' ? 'text-[#1F050B]/75' : 'text-white/80'
                            }`}
                          >
                            Option {key}
                          </span>
                          <span
                            className={`block truncate text-sm font-bold sm:text-base ${
                              key === 'C' ? 'text-[#1F050B]' : 'text-white'
                            }`}
                          >
                            {currentQuestion.options[key]}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TRIVIA_REVEAL */}
        {phase === 'TRIVIA_REVEAL' && currentQuestion && (
          <div className="frost-panel animate-phase-enter rounded-3xl p-7 text-center">
            {triviaCorrect ? (
              <>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F4C430]/20 text-[#F4C430] animate-gold-pulse">
                  {isFastest ? <Zap className="h-8 w-8" /> : <Star className="h-8 w-8 fill-[#F4C430]" />}
                </div>
                {isFastest && (
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#F4C430]/60 bg-[#F4C430]/20 px-3.5 py-1 text-xs font-bold text-[#F4C430]">
                    <Zap className="h-3.5 w-3.5" />
                    FASTEST FINGER BONUS (+10)
                  </div>
                )}
                <h2 className="font-display text-2xl font-bold text-[#F4C430]">
                  {isFastest ? 'Correct! +110 Points' : 'Correct! +100 Points'}
                </h2>
              </>
            ) : (
              <>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E63946]/25 text-[#FFE082]">
                  <AlertCircle className="h-8 w-8" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#FFF8F0]">
                  {me.currentTriviaAnswer ? 'Not Quite!' : 'Time Expired'}
                </h2>
              </>
            )}

            <div className="mt-5 rounded-2xl border border-[#F4C430]/20 bg-[#1F050B]/65 p-4">
              <p className="text-xs font-semibold text-[#C9A9A0]">Correct Answer</p>
              <p className="mt-1 text-base font-bold text-[#FFF8F0]">
                {currentQuestion.correctOption}:{' '}
                {currentQuestion.options[currentQuestion.correctOption]}
              </p>
            </div>
          </div>
        )}

        {/* DRAWING (Artist Spotlight -> Artist Canvas vs Guesser Watch Screen) */}
        {phase === 'DRAWING' && room && (
          spotlightSecondsLeft > 0 ? (
            <div className="frost-panel gold-accent-glow animate-phase-enter animate-gold-pulse rounded-3xl border-[#F4C430]/60 p-7 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4C430]/20 text-[#F4C430]">
                <Sparkles className="h-7 w-7" />
              </div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FFE082]">
                {isArtist ? "You're Up Next!" : 'Up Next — Live Drawing'}
              </p>
              <h2 className="font-display mt-2 text-2xl font-bold text-[#FFF8F0]">
                {isArtist ? 'Get Ready to Draw!' : `${artistShortName} is Drawing!`}
              </h2>
              {isArtist ? (
                <p className="mt-2 text-sm text-[#E8D5CE]">
                  Your secret prompt is highlighted above. Canvas opens in...
                </p>
              ) : (
                <p className="mt-2 text-sm text-[#E8D5CE]">
                  Keep your eyes on the shared screen to guess first!
                </p>
              )}
              <div className="font-mono-tabular mt-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#F4C430] bg-[#1F050B]/85 text-3xl font-bold text-[#F4C430]">
                {spotlightSecondsLeft}
              </div>
            </div>
          ) : isArtist ? (
            <PlayerDrawingController
              strokes={strokes}
              drawerUid={me.uid}
              remainingSeconds={Math.min(room.drawingDurationSec, remainingSeconds)}
              durationSec={room.drawingDurationSec}
              onCreateStroke={createStroke}
              onUpdateStrokePoints={updateStrokePoints}
              onDeleteStroke={deleteStroke}
              onClearAllStrokes={clearAllStrokes}
              onDoneDrawing={markDrawingComplete}
            />
          ) : (
            <div className="frost-panel animate-phase-enter rounded-3xl p-7 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4C430]/18 text-[#F4C430]">
                <Eye className="h-7 w-7" />
              </div>
              <h2 className="font-display text-2xl font-bold text-[#FFF8F0]">
                Eyes on the Shared Screen
              </h2>
              <p className="mt-2 text-sm text-[#E8D5CE]">
                Watch <strong className="text-[#F4C430]">{artistShortName}</strong> draw live on the
                shared screen!
              </p>
              <div className="font-mono-tabular mt-5 inline-block rounded-2xl border border-[#F4C430]/25 bg-[#1F050B]/75 px-5 py-2.5 text-2xl font-bold text-[#F4C430]">
                {formatCountdown(Math.min(room.drawingDurationSec, remainingSeconds))}
              </div>
            </div>
          )
        )}

        {/* DRAWING_GUESS */}
        {phase === 'DRAWING_GUESS' && room && (
          isArtist ? (
            <div className="frost-panel animate-phase-enter rounded-3xl p-7 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#F4C430]" />
              <h2 className="font-display mt-3 text-2xl font-bold text-[#FFF8F0]">
                Masterpiece Submitted!
              </h2>
              <p className="mt-2 text-sm text-[#E8D5CE]">
                Everyone is typing their guesses right now.
              </p>
              <div className="font-mono-tabular mt-5 inline-block rounded-2xl border border-[#F4C430]/25 bg-[#1F050B]/75 px-5 py-2.5 text-2xl font-bold text-[#F4C430]">
                {formatCountdown(remainingSeconds)}
              </div>
            </div>
          ) : me.currentGuess ? (
            <div className="frost-panel animate-phase-enter rounded-3xl p-7 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#F4C430]" />
              <h2 className="font-display mt-3 text-2xl font-bold text-[#FFF8F0]">
                Guess Submitted!
              </h2>
              <p className="mt-3 rounded-2xl border border-[#F4C430]/45 bg-[#F4C430]/14 px-4 py-3 text-lg font-bold text-[#F4C430]">
                &ldquo;{me.currentGuess}&rdquo;
              </p>
              <p className="mt-3 text-xs text-[#C9A9A0]">
                Waiting for the timer ({formatCountdown(remainingSeconds)})...
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleGuessSubmit}
              className="frost-panel animate-phase-enter rounded-3xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#FFE082]">What did {artistShortName} draw?</span>
                <span className="font-mono-tabular text-sm text-[#F4C430]">
                  {formatCountdown(remainingSeconds)}
                </span>
              </div>

              <input
                ref={guessInputRef}
                type="text"
                maxLength={64}
                placeholder="Type your holiday guess..."
                value={guessDraft}
                onChange={(e) => setGuessDraft(e.target.value)}
                aria-label="Your drawing guess"
                className="w-full rounded-2xl border border-[#F4C430]/25 bg-[#1F050B]/85 px-4 py-3.5 text-base font-semibold text-[#FFF8F0] placeholder:text-[#9D6B74] focus:border-[#F4C430] focus:outline-none"
              />

              <button
                type="submit"
                disabled={guessDraft.trim().length === 0 || submittingGuess}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B7F5C] px-5 py-3 text-base font-bold text-white shadow-lg transition hover:bg-[#2A9D8F] disabled:opacity-45 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                Submit Guess
              </button>
            </form>
          )
        )}

        {/* DRAWING_REVEAL */}
        {phase === 'DRAWING_REVEAL' && room && (
          <div className="frost-panel animate-phase-enter rounded-3xl p-7 text-center">
            {isArtist ? (
              <>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F4C430]/20 text-[#F4C430]">
                  <Star className="h-8 w-8 fill-[#F4C430]" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#F4C430]">
                  {drawingScoring?.isFullSweep
                    ? `Full-Room Sweep! +${formatScore(drawingScoring.artistPointsEarned)} Points!`
                    : (drawingScoring?.artistPointsEarned ?? 0) > 0
                      ? `+${formatScore(drawingScoring?.artistPointsEarned ?? 0)} Points Earned!`
                      : 'Tough Prompt! 0 pts'}
                </h2>
                <p className="mt-2 text-sm text-[#E8D5CE]">
                  {drawingScoring?.correctGuesserIds.length ?? 0} of{' '}
                  {Math.max(1, room.eligibleGuesserIds.length)} guessed{' '}
                  <strong className="text-[#FFF8F0]">&ldquo;{room.canvasPrompt}&rdquo;</strong>
                </p>
              </>
            ) : myGuessMatched ? (
              <>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F4C430]/20 text-[#F4C430]">
                  <Star className="h-8 w-8 fill-[#F4C430]" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#F4C430]">
                  Spot On! +100 Points
                </h2>
                <p className="mt-2 text-sm text-[#E8D5CE]">
                  The prompt was <strong className="text-[#FFF8F0]">&ldquo;{room.canvasPrompt}&rdquo;</strong>
                </p>
              </>
            ) : (
              <>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#8E244D]/35 text-[#FFE082]">
                  <Sparkles className="h-8 w-8" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#FFF8F0]">
                  It was &ldquo;{room.canvasPrompt}&rdquo;
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#C9A9A0]">
                  Close call? The Game Master can still award credit for creative answers!
                </p>
              </>
            )}
          </div>
        )}

        {/* LEADERBOARD / FINAL_LEADERBOARD */}
        {(phase === 'LEADERBOARD' || phase === 'FINAL_LEADERBOARD') && myStanding && (
          phase === 'FINAL_LEADERBOARD' && finaleSuspenseActive ? (
            <div className="frost-panel gold-accent-glow animate-phase-enter animate-gold-pulse rounded-3xl border-[#F4C430]/60 p-7 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F4C430]/20 text-[#F4C430]">
                <Sparkles className="h-8 w-8" />
              </div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FFE082]">
                Drumroll Please...
              </p>
              <h2 className="font-display mt-2 text-2xl font-bold text-[#FFF8F0]">
                Eyes on the Shared Screen!
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#E8D5CE]">
                Counting up final standings from last place to our Holiday Champion!
              </p>
            </div>
          ) : (
            <div className="frost-panel gold-accent-glow animate-phase-enter rounded-3xl p-7 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F4C430]/20 text-[#F4C430] animate-gold-pulse">
                <Trophy className="h-8 w-8" />
              </div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FFE082]">
                {phase === 'FINAL_LEADERBOARD' ? 'Final Standing' : 'Current Standing'}
              </p>
              <div className="font-mono-tabular mt-2 text-5xl font-bold text-[#F4C430]">
                {myStanding.isTied ? `T-#${myStanding.rank}` : `#${myStanding.rank}`}
              </div>
              {myStanding.isTied && (
                <p className="mt-1 text-xs font-semibold text-[#FFE082]">Tied for {myStanding.ordinalLabel}</p>
              )}
              <p className="font-mono-tabular mt-4 text-2xl font-bold text-[#FFF8F0]">
                {formatScore(me.score)} <span className="text-sm font-medium text-[#C9A9A0]">pts</span>
              </p>
              <p className="mt-4 text-xs text-[#C9A9A0]">
                {phase === 'FINAL_LEADERBOARD'
                  ? `Happy Holidays from ${APP_TITLE}!`
                  : 'Look up at the shared screen for the top leaderboard!'}
              </p>
            </div>
          )
        )}
      </main>
    </div>
  );
};
