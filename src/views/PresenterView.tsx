import React, { useEffect, useRef, useState } from 'react';
import { LogOut, Maximize2, Minimize2, Music, Volume2, VolumeX } from 'lucide-react';
import { useClientIdentity } from '../contexts/FirebaseAuthContext';
import { useRoomSocket } from '../hooks/useRoomSocket';
import { useLobbyMusic } from '../hooks/useLobbyMusic';
import { computeDrawingRoundScores } from '../shared/gameTypes';
import {
  createInitialJingleDirectorState,
  evaluateJingleBellTrigger,
  LOBBY_MUSIC_ASSET_PATH,
  resolvePublicAssetUrl,
  type JingleBellDirectorState,
  type JingleBellEvent,
} from '../shared/finaleAndAudio';
import { holidayAudio } from '../utils/holidayAudio';
import {
  AmbientGoldStardustCanvas,
  GoldStardustTransition,
  HolidayStringLights,
} from '../components/WinterAtmosphere';
import { HostLobbyPhase } from '../components/host/HostLobbyPhase';
import { HostTriviaPhase } from '../components/host/HostTriviaPhase';
import { HostDrawingPhase } from '../components/host/HostDrawingPhase';
import { HostLeaderboardPhase } from '../components/host/HostLeaderboardPhase';

interface PresenterViewProps {
  onExit: () => void;
}

export const PresenterView: React.FC<PresenterViewProps> = ({ onExit }) => {
  const { clientId } = useClientIdentity();
  const { room, players, strokes, currentQuestion, remainingSeconds, loading } = useRoomSocket(
    'presenter',
    clientId
  );

  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const phase = room?.phase ?? 'LOBBY';
  const { audioRef: lobbyAudioRef, autoplayBlocked, retryPlayback } = useLobbyMusic({
    active: !loading && phase === 'LOBBY',
    muted,
  });

  const prevPhaseRef = useRef<string | null>(null);
  const prevPlayerCountRef = useRef<number | null>(null);
  const lastTickSecondRef = useRef<number>(-1);
  const jingleStateRef = useRef<JingleBellDirectorState>(createInitialJingleDirectorState());

  const triggerJingleBellIfAppropriate = (event: JingleBellEvent, delaySec = 0) => {
    const { play, nextState } = evaluateJingleBellTrigger(
      event,
      jingleStateRef.current,
      Date.now()
    );
    jingleStateRef.current = nextState;
    if (play) {
      holidayAudio.playJingleBells(play, delaySec);
    }
  };

  // Auto-unlock Web Audio on first click/key gesture
  useEffect(() => {
    return holidayAudio.attachAutoUnlock();
  }, []);

  // Track fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Welcome sleigh-bell sparkle when the 1st guest or every 4th guest joins the lobby
  useEffect(() => {
    const count = players.length;
    if (prevPlayerCountRef.current === null) {
      prevPlayerCountRef.current = count;
      return;
    }
    if ((room?.phase ?? 'LOBBY') === 'LOBBY' && count > prevPlayerCountRef.current) {
      triggerJingleBellIfAppropriate({ type: 'GUEST_JOINED', playerCount: count }, 0.05);
    }
    prevPlayerCountRef.current = count;
  }, [players.length, room?.phase]);

  // Phase transition sound cues + intelligent occasional jingle bells
  useEffect(() => {
    const phase = room?.phase ?? 'LOBBY';
    if (prevPhaseRef.current === null) {
      prevPhaseRef.current = phase;
      return;
    }
    if (prevPhaseRef.current === phase) return;
    prevPhaseRef.current = phase;

    if (phase !== 'FINAL_LEADERBOARD') {
      holidayAudio.stopDrumroll();
    }

    if (phase === 'TRIVIA_REVEAL') {
      holidayAudio.playRevealChord();
      if (currentQuestion && players.length >= 3) {
        const allCorrect = players.every(
          (p) => p.currentTriviaAnswer === currentQuestion.correctOption
        );
        if (allCorrect) {
          triggerJingleBellIfAppropriate(
            { type: 'TRIVIA_PERFECT_ROOM', playerCount: players.length },
            0.28
          );
        }
      }
    } else if (phase === 'DRAWING_REVEAL' && room) {
      holidayAudio.playRevealChord();
      const scoring = computeDrawingRoundScores(
        players,
        room.activeDrawerId,
        room.eligibleGuesserIds,
        room.canvasPrompt,
        room.canvasAliases,
        room.roundBaseScores
      );
      if (scoring.isFullSweep) {
        triggerJingleBellIfAppropriate({ type: 'DRAWING_SWEEP' }, 0.28);
      }
    } else if (phase === 'FINAL_LEADERBOARD') {
      // HostLeaderboardPhase choreographs the drumroll, rank chimes, fanfare & jingle flourish
      return;
    } else {
      holidayAudio.playPhaseChime();
      if (phase === 'TRIVIA_QUESTION' || phase === 'DRAWING') {
        triggerJingleBellIfAppropriate({ type: 'ROUND_START' }, 0.25);
      } else if (phase === 'LEADERBOARD') {
        triggerJingleBellIfAppropriate({ type: 'MIDGAME_LEADERBOARD' }, 0.25);
      }
    }
  }, [room?.phase]);

  // Final 5-second countdown tick
  useEffect(() => {
    const timed =
      room?.phase === 'TRIVIA_QUESTION' ||
      room?.phase === 'DRAWING' ||
      room?.phase === 'DRAWING_GUESS';
    if (!timed) {
      lastTickSecondRef.current = -1;
      return;
    }
    if (remainingSeconds >= 1 && remainingSeconds <= 5 && remainingSeconds !== lastTickSecondRef.current) {
      lastTickSecondRef.current = remainingSeconds;
      holidayAudio.playCountdownTick();
    }
  }, [room?.phase, remainingSeconds]);

  const toggleMute = () => {
    holidayAudio.unlock();
    const next = !muted;
    setMuted(next);
    holidayAudio.setMuted(next);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const phaseKey = `${phase}_${room?.currentRoundIndex ?? -1}_${room?.currentQuestionId ?? ''}_${room?.phaseChangedAt ?? 0}`;

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#1F050B] text-[#FFF8F0]">
      <audio
        ref={lobbyAudioRef}
        src={resolvePublicAssetUrl(LOBBY_MUSIC_ASSET_PATH, import.meta.env.BASE_URL)}
        loop
        preload="auto"
        data-testid="presenter-lobby-audio"
        aria-hidden="true"
        className="hidden"
      />
      {/* Deep Holiday Velvet Crimson Stage + Warm Gold Ambient Glows */}
      <div aria-hidden="true" className="fixed inset-0 z-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at top, rgba(168, 28, 48, 0.44) 0%, rgba(62, 10, 22, 0.88) 48%, rgba(25, 4, 9, 0.99) 100%)',
          }}
        />
        <div
          className="absolute -top-24 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(244, 196, 48, 0.55) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute -bottom-32 -left-24 h-[380px] w-[380px] rounded-full opacity-20 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(217, 38, 56, 0.65) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute -bottom-32 -right-24 h-[380px] w-[380px] rounded-full opacity-20 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(244, 196, 48, 0.45) 0%, transparent 70%)',
          }}
        />
      </div>

      <AmbientGoldStardustCanvas celebrate={phase === 'FINAL_LEADERBOARD'} />
      <HolidayStringLights />
      <GoldStardustTransition phaseKey={phaseKey} />

      {/* Subtle Corner Broadcast Utility Bar */}
      <div className="fixed top-12 right-5 z-40 flex items-center gap-2">
        {autoplayBlocked && phase === 'LOBBY' && !muted && (
          <button
            type="button"
            onClick={() => {
              holidayAudio.unlock();
              retryPlayback();
            }}
            className="flex items-center gap-2 rounded-2xl border border-[#F4C430]/50 bg-[#360914]/95 px-3.5 py-2 text-xs font-semibold tracking-wide text-[#FFE082] shadow-[0_0_24px_rgba(244,196,48,0.28)] backdrop-blur-md transition hover:border-[#F4C430] hover:bg-[#4E0D1D] cursor-pointer"
          >
            <Music className="h-3.5 w-3.5 animate-pulse" />
            <span>Play Lobby Music</span>
          </button>
        )}
        <div className="flex items-center gap-1.5 rounded-2xl border border-[#F4C430]/25 bg-[#360914]/90 p-1.5 backdrop-blur-md opacity-25 transition-opacity duration-200 hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound and music' : 'Mute sound and music'}
            title={muted ? 'Unmute sound & music' : 'Mute sound & music'}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#F5E6E0] transition hover:bg-[#F4C430]/15 hover:text-[#FFE082] cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#F5E6E0] transition hover:bg-[#F4C430]/15 hover:text-[#FFE082] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit Presenter Screen"
            title="Exit to Login"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#F5E6E0] transition hover:bg-[#E63946]/25 hover:text-[#FFE082] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Broadcast Stage */}
      <main className="relative z-30 flex min-h-screen w-full flex-col justify-center px-5 pt-14 pb-8 sm:px-8 lg:px-10">
        {phase === 'LOBBY' && <HostLobbyPhase room={room} players={players} />}

        {(phase === 'TRIVIA_QUESTION' || phase === 'TRIVIA_REVEAL') && room && currentQuestion && (
          <HostTriviaPhase
            room={room}
            question={currentQuestion}
            players={players}
            remainingSeconds={remainingSeconds}
          />
        )}

        {(phase === 'DRAWING' || phase === 'DRAWING_GUESS' || phase === 'DRAWING_REVEAL') &&
          room && (
            <HostDrawingPhase
              room={room}
              players={players}
              strokes={strokes}
              remainingSeconds={remainingSeconds}
              readOnly={true}
            />
          )}

        {(phase === 'LEADERBOARD' || phase === 'FINAL_LEADERBOARD') && room && (
          <HostLeaderboardPhase room={room} players={players} readOnly={true} />
        )}
      </main>
    </div>
  );
};
