import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, IS_FIREBASE_CONFIGURED, OperationType } from '../firebase';
import {
  ARTIST_SPOTLIGHT_SEC,
  buildInterleavedGamePlan,
  computeDrawingRoundScores,
  computeTriviaRoundScores,
  DEFAULT_ROOM_SETTINGS,
  getMinTriviaForDrawingCount,
  HOST_JOIN_CODE,
  MAX_DRAWING_ROUNDS,
  MAX_TRIVIA_ROUNDS,
  MIN_DRAWING_DURATION_SEC,
  MIN_TRIVIA_DURATION_SEC,
  pickFairNextArtist,
  ROOM_CODE,
  selectNextUnusedIds,
  USED_DRAWING_STORAGE_KEY,
  USED_TRIVIA_STORAGE_KEY,
  type DrawingPrompt,
  type DrawingStroke,
  type GamePlanRound,
  type GuessOverride,
  type PlayerRecord,
  type RoomSecretState,
  type RoomState,
  type StrokePoint,
  type TriviaOptionKey,
  type TriviaQuestion,
} from '../shared/gameTypes';
import { HOLIDAY_DRAWING_BANK, HOLIDAY_TRIVIA_BANK } from '../shared/holidayContent';

export type RoomRole = 'player' | 'host' | 'presenter';

function readStoredIdList(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeStoredIdList(key: string, ids: string[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export interface UseRoomSocketResult {
  room: RoomState | null;
  players: PlayerRecord[];
  strokes: DrawingStroke[];
  secret: RoomSecretState | null;
  triviaBank: TriviaQuestion[];
  drawingBank: DrawingPrompt[];
  currentQuestion: TriviaQuestion | null;
  me: PlayerRecord | null;
  connected: boolean;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  kickedNotice: string | null;
  clearKickedNotice: () => void;
  remainingSeconds: number;
  usedTriviaCount: number;
  usedDrawingCount: number;
  // Player actions
  joinRoom: (firstName: string, lastName: string) => Promise<boolean>;
  leaveRoom: () => Promise<void>;
  submitTriviaAnswer: (option: TriviaOptionKey) => Promise<void>;
  submitDrawingGuess: (guess: string) => Promise<void>;
  markDrawingComplete: () => Promise<void>;
  createStroke: (stroke: DrawingStroke) => Promise<void>;
  updateStrokePoints: (strokeId: string, points: StrokePoint[]) => Promise<void>;
  deleteStroke: (strokeId: string) => Promise<void>;
  clearAllStrokes: () => Promise<void>;
  // Host actions
  updateSettings: (
    partial: Partial<
      Pick<
        RoomState,
        | 'triviaRoundCount'
        | 'drawingRoundCount'
        | 'triviaDurationSec'
        | 'drawingDurationSec'
        | 'drawingGuessDurationSec'
        | 'showQuestionOnPhones'
      >
    >
  ) => Promise<void>;
  toggleLockRoom: () => Promise<void>;
  reseedBanks: () => Promise<void>;
  kickPlayer: (playerId: string) => Promise<void>;
  startGame: () => Promise<void>;
  skipToTriviaReveal: () => Promise<void>;
  endDrawingEarly: () => Promise<void>;
  pickDifferentArtist: () => Promise<void>;
  closeGuessingAndReveal: () => Promise<void>;
  toggleGuessOverride: (playerId: string, nextOverride: GuessOverride) => Promise<void>;
  showLeaderboard: () => Promise<void>;
  advanceToNextRound: () => Promise<void>;
  playAgainKeepPlayers: () => Promise<void>;
  startFreshLobby: () => Promise<void>;
  endGameEarly: () => Promise<void>;
  resetUsedTrivia: () => void;
  resetUsedDrawings: () => void;
}

export function useRoomSocket(role: RoomRole, clientId: string): UseRoomSocketResult {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [strokes, setStrokes] = useState<DrawingStroke[]>([]);
  const [secret, setSecret] = useState<RoomSecretState | null>(null);
  const [triviaBank, setTriviaBank] = useState<TriviaQuestion[]>(HOLIDAY_TRIVIA_BANK);
  const [drawingBank, setDrawingBank] = useState<DrawingPrompt[]>(HOLIDAY_DRAWING_BANK);
  const [loading, setLoading] = useState<boolean>(true);
  const [connected, setConnected] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [kickedNotice, setKickedNotice] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const [usedTriviaIds, setUsedTriviaIds] = useState<string[]>(() =>
    readStoredIdList(USED_TRIVIA_STORAGE_KEY)
  );
  const [usedDrawingIds, setUsedDrawingIds] = useState<string[]>(() =>
    readStoredIdList(USED_DRAWING_STORAGE_KEY)
  );

  // Refs for watchdog & race-free transitions
  const transitioningRef = useRef<boolean>(false);
  const wasJoinedRef = useRef<boolean>(false);
  const lastResetTokenRef = useRef<number | null>(null);
  const hasSeededRef = useRef<boolean>(false);
  const hasInitializedRoomRef = useRef<boolean>(false);
  const roomRef = useRef<RoomState | null>(null);
  const playersRef = useRef<PlayerRecord[]>([]);
  const secretRef = useRef<RoomSecretState | null>(null);
  const triviaBankRef = useRef<TriviaQuestion[]>(HOLIDAY_TRIVIA_BANK);
  const drawingBankRef = useRef<DrawingPrompt[]>(HOLIDAY_DRAWING_BANK);

  roomRef.current = room;
  playersRef.current = players;
  secretRef.current = secret;
  triviaBankRef.current = triviaBank;
  drawingBankRef.current = drawingBank;

  const me = useMemo(
    () => (role === 'player' ? players.find((p) => p.uid === clientId) ?? null : null),
    [players, clientId, role]
  );

  const currentQuestion = useMemo(() => {
    if (!room?.currentQuestionId) return null;
    return triviaBank.find((q) => q.id === room.currentQuestionId) ?? null;
  }, [room?.currentQuestionId, triviaBank]);

  const clearError = useCallback(() => setError(null), []);
  const clearKickedNotice = useCallback(() => setKickedNotice(null), []);

  // Load content banks once on mount
  useEffect(() => {
    if (!IS_FIREBASE_CONFIGURED) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadBanks() {
      try {
        const [tSnap, dSnap] = await Promise.all([
          getDoc(doc(db, 'triviaBank', 'default')),
          getDoc(doc(db, 'drawingBank', 'default')),
        ]);
        if (cancelled) return;

        const hasUsaaTrivia = (list: TriviaQuestion[]) =>
          list.some((q) =>
            /\busaa\b/i.test(
              `${q.category} ${q.question} ${q.options.A} ${q.options.B} ${q.options.C} ${q.options.D} ${q.funFact}`
            )
          );

        const remoteTrivia =
          tSnap.exists() && Array.isArray(tSnap.data()?.questions)
            ? (tSnap.data().questions as TriviaQuestion[])
            : [];
        const remoteDrawings =
          dSnap.exists() && Array.isArray(dSnap.data()?.prompts)
            ? (dSnap.data().prompts as DrawingPrompt[])
            : [];

        const needsTriviaSync =
          remoteTrivia.length < HOLIDAY_TRIVIA_BANK.length || hasUsaaTrivia(remoteTrivia);
        const needsDrawingSync = remoteDrawings.length < HOLIDAY_DRAWING_BANK.length;

        if (!needsTriviaSync && remoteTrivia.length > 0) {
          setTriviaBank(remoteTrivia);
        } else {
          setTriviaBank(HOLIDAY_TRIVIA_BANK);
        }

        if (!needsDrawingSync && remoteDrawings.length > 0) {
          setDrawingBank(remoteDrawings);
        } else {
          setDrawingBank(HOLIDAY_DRAWING_BANK);
        }

        // Auto-seed or upgrade banks when Host connects
        if (role === 'host' && !hasSeededRef.current) {
          hasSeededRef.current = true;
          const writes: Promise<void>[] = [];
          if (needsTriviaSync) {
            writes.push(
              setDoc(doc(db, 'triviaBank', 'default'), {
                bankId: 'default',
                hostJoinCode: HOST_JOIN_CODE,
                questionCount: HOLIDAY_TRIVIA_BANK.length,
                questions: HOLIDAY_TRIVIA_BANK,
                updatedAt: serverTimestamp(),
              })
            );
          }
          if (needsDrawingSync) {
            writes.push(
              setDoc(doc(db, 'drawingBank', 'default'), {
                bankId: 'default',
                hostJoinCode: HOST_JOIN_CODE,
                promptCount: HOLIDAY_DRAWING_BANK.length,
                prompts: HOLIDAY_DRAWING_BANK,
                updatedAt: serverTimestamp(),
              })
            );
          }
          if (writes.length > 0) {
            await Promise.all(writes);
          }
        }
      } catch (err) {
        console.warn('Bank load fallback to bundled holiday content:', err);
      }
    }

    void loadBanks();
    return () => {
      cancelled = true;
    };
  }, [role]);

  // Subscribe to /rooms/FAM
  useEffect(() => {
    if (!IS_FIREBASE_CONFIGURED || !clientId) {
      setLoading(false);
      return;
    }

    const roomDocRef = doc(db, 'rooms', ROOM_CODE);
    const unsub = onSnapshot(
      roomDocRef,
      (snap) => {
        setConnected(true);
        setLoading(false);

        if (snap.exists()) {
          const data = snap.data() as RoomState;
          setRoom(data);
          if (lastResetTokenRef.current === null) {
            lastResetTokenRef.current = data.lobbyResetToken ?? 0;
          }
        } else {
          setRoom(null);
          if (role === 'host' && !hasInitializedRoomRef.current) {
            hasInitializedRoomRef.current = true;
            const now = Date.now();
            const initialRoom: RoomState = {
              roomCode: ROOM_CODE,
              hostUid: clientId,
              hostJoinCode: HOST_JOIN_CODE,
              phase: 'LOBBY',
              isLocked: false,
              currentRoundIndex: -1,
              timerEndsAt: 0,
              activeDrawerId: '',
              currentQuestionId: '',
              triviaRoundCount: DEFAULT_ROOM_SETTINGS.triviaRoundCount,
              drawingRoundCount: DEFAULT_ROOM_SETTINGS.drawingRoundCount,
              triviaDurationSec: DEFAULT_ROOM_SETTINGS.triviaDurationSec,
              drawingDurationSec: DEFAULT_ROOM_SETTINGS.drawingDurationSec,
              drawingGuessDurationSec: DEFAULT_ROOM_SETTINGS.drawingGuessDurationSec,
              sessionQuestionIds: [],
              currentQuestionIndex: -1,
              presetId: 'standard',
              gamePlan: [],
              drawnPlayerIds: [],
              eligibleGuesserIds: [],
              roundBaseScores: {},
              canvasPrompt: '',
              canvasAliases: [],
              canvasIsComplete: false,
              phaseChangedAt: now,
              showQuestionOnPhones: DEFAULT_ROOM_SETTINGS.showQuestionOnPhones,
              fastestTriviaPlayerId: '',
              lobbyResetToken: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            void setDoc(roomDocRef, initialRoom).catch((err) => {
              handleFirestoreError(err, OperationType.CREATE, `rooms/${ROOM_CODE}`, clientId);
            });
          }
        }
      },
      (err) => {
        setConnected(false);
        setLoading(false);
        setError(err.message);
        handleFirestoreError(err, OperationType.GET, `rooms/${ROOM_CODE}`, clientId);
      }
    );

    return unsub;
  }, [clientId, role]);

  // Subscribe to /rooms/FAM/players
  useEffect(() => {
    if (!IS_FIREBASE_CONFIGURED || !clientId) return;

    const playersPath = `rooms/${ROOM_CODE}/players`;
    const q = query(
      collection(db, playersPath),
      where('roomId', '==', ROOM_CODE),
      limit(50)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: PlayerRecord[] = snap.docs.map((d) => d.data() as PlayerRecord);
        list.sort((a, b) => a.joinedAt - b.joinedAt);
        setPlayers(list);
      },
      (err) => {
        setError(err.message);
        handleFirestoreError(err, OperationType.LIST, playersPath, clientId);
      }
    );

    return unsub;
  }, [clientId]);

  // Subscribe to /rooms/FAM/strokes ONLY during drawing phases
  const shouldListenStrokes =
    room?.phase === 'DRAWING' || room?.phase === 'DRAWING_GUESS' || room?.phase === 'DRAWING_REVEAL';

  useEffect(() => {
    if (!IS_FIREBASE_CONFIGURED || !clientId || !shouldListenStrokes) {
      setStrokes([]);
      return;
    }

    const strokesPath = `rooms/${ROOM_CODE}/strokes`;
    const q = query(
      collection(db, strokesPath),
      where('roomId', '==', ROOM_CODE),
      limit(180)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as DrawingStroke);
        list.sort((a, b) => a.createdAt - b.createdAt);
        setStrokes(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, strokesPath, clientId);
      }
    );

    return unsub;
  }, [clientId, shouldListenStrokes]);

  // Subscribe to /rooms/FAM/secrets/current ONLY for Host or Active Artist (NEVER Presenter!)
  const shouldListenSecret =
    role === 'host' ||
    (role === 'player' &&
      Boolean(room) &&
      room?.activeDrawerId === clientId &&
      (room.phase === 'DRAWING' || room.phase === 'DRAWING_GUESS'));

  useEffect(() => {
    if (!IS_FIREBASE_CONFIGURED || !clientId || !shouldListenSecret) {
      setSecret(null);
      return;
    }

    const secretPath = `rooms/${ROOM_CODE}/secrets/current`;
    const unsub = onSnapshot(
      doc(db, secretPath),
      (snap) => {
        if (snap.exists()) {
          setSecret(snap.data() as RoomSecretState);
        } else {
          setSecret(null);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, secretPath, clientId);
      }
    );

    return unsub;
  }, [clientId, shouldListenSecret]);

  // Detect player kick or lobby reset + maintain connected presence
  useEffect(() => {
    if (role !== 'player' || !clientId) return;

    if (me) {
      wasJoinedRef.current = true;
      if (room) {
        lastResetTokenRef.current = room.lobbyResetToken ?? 0;
      }
      if (!me.connected) {
        void updateDoc(doc(db, 'rooms', ROOM_CODE, 'players', clientId), {
          connected: true,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    } else if (wasJoinedRef.current) {
      wasJoinedRef.current = false;
      const currentToken = room?.lobbyResetToken ?? 0;
      if (lastResetTokenRef.current !== null && currentToken !== lastResetTokenRef.current) {
        lastResetTokenRef.current = currentToken;
        setKickedNotice('The Game Master started a fresh lobby. Re-enter the code to join the next game!');
      } else {
        setKickedNotice('You were removed from the party room. Enter the code again if you wish to rejoin.');
      }
    }
  }, [me, room, role, clientId]);

  // Best-effort offline presence update on tab hide/close
  useEffect(() => {
    if (role !== 'player' || !clientId || !me) return;

    const handleVisibility = () => {
      const nextConnected = document.visibilityState === 'visible';
      void updateDoc(doc(db, 'rooms', ROOM_CODE, 'players', clientId), {
        connected: nextConnected,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    };

    const handlePageHide = () => {
      void updateDoc(doc(db, 'rooms', ROOM_CODE, 'players', clientId), {
        connected: false,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [role, clientId, me]);

  // Synchronized countdown timer display
  useEffect(() => {
    if (!room || !room.timerEndsAt || room.timerEndsAt <= 0) {
      setRemainingSeconds(0);
      return;
    }

    const updateRemaining = () => {
      const diffMs = room.timerEndsAt - Date.now();
      setRemainingSeconds(Math.max(0, Math.ceil(diffMs / 1000)));
    };

    updateRemaining();
    const timer = window.setInterval(updateRemaining, 250);
    return () => window.clearInterval(timer);
  }, [room?.timerEndsAt, room?.phase]);

  // Helper to delete all strokes in room
  const deleteAllStrokesInternal = useCallback(async () => {
    const strokesPath = `rooms/${ROOM_CODE}/strokes`;
    try {
      const snap = await getDocs(
        query(collection(db, strokesPath), where('roomId', '==', ROOM_CODE), limit(180))
      );
      if (snap.empty) return;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, strokesPath, clientId);
    }
  }, [clientId]);

  // Launch a specific round index from gamePlan
  const launchRoundInternal = useCallback(
    async (
      roundIndex: number,
      plan: GamePlanRound[],
      currentPlayers: PlayerRecord[],
      drawnIds: string[],
      settings: Pick<RoomState, 'triviaDurationSec' | 'drawingDurationSec' | 'drawingGuessDurationSec'>,
      baseScoresOverride?: Record<string, number>
    ) => {
      const round = plan[roundIndex];
      const roomDocRef = doc(db, 'rooms', ROOM_CODE);
      const now = Date.now();

      if (!round) {
        await updateDoc(roomDocRef, {
          phase: 'FINAL_LEADERBOARD',
          timerEndsAt: 0,
          phaseChangedAt: now,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      await deleteAllStrokesInternal();

      const baseScores: Record<string, number> = {};
      for (const p of currentPlayers) {
        baseScores[p.uid] = baseScoresOverride ? baseScoresOverride[p.uid] ?? 0 : p.score;
      }

      const batch = writeBatch(db);
      for (const p of currentPlayers) {
        batch.update(doc(db, 'rooms', ROOM_CODE, 'players', p.uid), {
          score: baseScores[p.uid],
          currentTriviaAnswer: '',
          currentTriviaAnsweredAt: null,
          currentGuess: '',
          guessCorrectOverride: 'auto',
          updatedAt: serverTimestamp(),
        });
      }

      if (round.type === 'TRIVIA') {
        const triviaQuestionIndex = plan
          .slice(0, roundIndex + 1)
          .filter((r) => r.type === 'TRIVIA').length - 1;

        batch.update(roomDocRef, {
          phase: 'TRIVIA_QUESTION',
          currentRoundIndex: roundIndex,
          currentQuestionId: round.contentId,
          currentQuestionIndex: triviaQuestionIndex,
          activeDrawerId: '',
          eligibleGuesserIds: [],
          roundBaseScores: baseScores,
          canvasPrompt: '',
          canvasAliases: [],
          canvasIsComplete: false,
          fastestTriviaPlayerId: '',
          timerEndsAt: now + settings.triviaDurationSec * 1000,
          phaseChangedAt: now,
          updatedAt: serverTimestamp(),
        });
      } else {
        const promptObj =
          drawingBankRef.current.find((d) => d.id === round.contentId) ?? HOLIDAY_DRAWING_BANK[0];
        const { artistId, nextDrawnPlayerIds } = pickFairNextArtist(currentPlayers, drawnIds);
        const eligibleGuesserIds = currentPlayers
          .filter((p) => p.uid !== artistId)
          .map((p) => p.uid);

        batch.set(doc(db, 'rooms', ROOM_CODE, 'secrets', 'current'), {
          roomId: ROOM_CODE,
          prompt: promptObj.prompt,
          acceptedAliases: promptObj.acceptedAliases,
          updatedAt: serverTimestamp(),
        });

        batch.update(roomDocRef, {
          phase: 'DRAWING',
          currentRoundIndex: roundIndex,
          currentQuestionId: '',
          activeDrawerId: artistId,
          drawnPlayerIds: nextDrawnPlayerIds,
          eligibleGuesserIds,
          roundBaseScores: baseScores,
          canvasPrompt: '',
          canvasAliases: [],
          canvasIsComplete: false,
          fastestTriviaPlayerId: '',
          timerEndsAt: now + (settings.drawingDurationSec + ARTIST_SPOTLIGHT_SEC) * 1000,
          phaseChangedAt: now,
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `rooms/${ROOM_CODE}`, clientId);
      }
    },
    [clientId, deleteAllStrokesInternal]
  );

  // Host Action: Score trivia & reveal
  const skipToTriviaReveal = useCallback(async () => {
    const currentRoom = roomRef.current;
    if (!currentRoom || currentRoom.phase !== 'TRIVIA_QUESTION' || transitioningRef.current) return;
    const question = triviaBankRef.current.find((q) => q.id === currentRoom.currentQuestionId);
    if (!question) return;

    transitioningRef.current = true;
    try {
      const currentPlayers = playersRef.current;
      const { updatedScores, fastestPlayerId } = computeTriviaRoundScores(
        currentPlayers,
        question.correctOption,
        currentRoom.roundBaseScores
      );

      const batch = writeBatch(db);
      for (const p of currentPlayers) {
        batch.update(doc(db, 'rooms', ROOM_CODE, 'players', p.uid), {
          score: updatedScores[p.uid] ?? p.score,
          updatedAt: serverTimestamp(),
        });
      }
      batch.update(doc(db, 'rooms', ROOM_CODE), {
        phase: 'TRIVIA_REVEAL',
        fastestTriviaPlayerId: fastestPlayerId,
        timerEndsAt: 0,
        phaseChangedAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rooms/${ROOM_CODE}`, clientId);
    } finally {
      transitioningRef.current = false;
    }
  }, [clientId]);

  // Host Action: Score drawing & reveal
  const closeGuessingAndReveal = useCallback(async () => {
    const currentRoom = roomRef.current;
    if (
      !currentRoom ||
      (currentRoom.phase !== 'DRAWING_GUESS' && currentRoom.phase !== 'DRAWING') ||
      transitioningRef.current
    ) {
      return;
    }

    transitioningRef.current = true;
    try {
      let prompt = secretRef.current?.prompt || currentRoom.canvasPrompt;
      let aliases = secretRef.current?.acceptedAliases || currentRoom.canvasAliases;

      if (!prompt) {
        const secSnap = await getDoc(doc(db, 'rooms', ROOM_CODE, 'secrets', 'current'));
        if (secSnap.exists()) {
          const secData = secSnap.data() as RoomSecretState;
          prompt = secData.prompt;
          aliases = secData.acceptedAliases;
        }
      }

      const currentPlayers = playersRef.current;
      const { updatedScores } = computeDrawingRoundScores(
        currentPlayers,
        currentRoom.activeDrawerId,
        currentRoom.eligibleGuesserIds,
        prompt,
        aliases,
        currentRoom.roundBaseScores
      );

      const batch = writeBatch(db);
      for (const p of currentPlayers) {
        batch.update(doc(db, 'rooms', ROOM_CODE, 'players', p.uid), {
          score: updatedScores[p.uid] ?? p.score,
          updatedAt: serverTimestamp(),
        });
      }
      batch.update(doc(db, 'rooms', ROOM_CODE), {
        phase: 'DRAWING_REVEAL',
        canvasPrompt: prompt,
        canvasAliases: aliases,
        canvasIsComplete: true,
        timerEndsAt: 0,
        phaseChangedAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rooms/${ROOM_CODE}`, clientId);
    } finally {
      transitioningRef.current = false;
    }
  }, [clientId]);

  // Host Action: End drawing -> Guessing (or straight to Reveal if guess time is 0)
  const endDrawingEarly = useCallback(async () => {
    const currentRoom = roomRef.current;
    if (!currentRoom || currentRoom.phase !== 'DRAWING' || transitioningRef.current) return;

    if (currentRoom.drawingGuessDurationSec === 0) {
      await closeGuessingAndReveal();
      return;
    }

    transitioningRef.current = true;
    try {
      const now = Date.now();
      await updateDoc(doc(db, 'rooms', ROOM_CODE), {
        phase: 'DRAWING_GUESS',
        canvasIsComplete: true,
        timerEndsAt: now + currentRoom.drawingGuessDurationSec * 1000,
        phaseChangedAt: now,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rooms/${ROOM_CODE}`, clientId);
    } finally {
      transitioningRef.current = false;
    }
  }, [clientId, closeGuessingAndReveal]);

  // Host Auto-Advance Watchdogs (Timer + All-Answered + Artist-Done)
  useEffect(() => {
    if (role !== 'host' || !room) return;

    const checkWatchdogs = () => {
      const r = roomRef.current;
      if (!r || transitioningRef.current) return;
      const now = Date.now();
      const ps = playersRef.current;
      const connectedPlayers = ps.filter((p) => p.connected);

      if (r.phase === 'TRIVIA_QUESTION') {
        const timerExpired = r.timerEndsAt > 0 && now >= r.timerEndsAt;
        const allAnswered =
          connectedPlayers.length > 0 &&
          connectedPlayers.every((p) => p.currentTriviaAnswer !== '');
        if (timerExpired || allAnswered) {
          void skipToTriviaReveal();
        }
      } else if (r.phase === 'DRAWING') {
        const timerExpired = r.timerEndsAt > 0 && now >= r.timerEndsAt;
        if (r.canvasIsComplete || timerExpired) {
          void endDrawingEarly();
        }
      } else if (r.phase === 'DRAWING_GUESS') {
        const timerExpired = r.timerEndsAt > 0 && now >= r.timerEndsAt;
        const eligibleSet = new Set(r.eligibleGuesserIds);
        const connectedGuessers = connectedPlayers.filter(
          (p) => p.uid !== r.activeDrawerId && (eligibleSet.size === 0 || eligibleSet.has(p.uid))
        );
        const allGuessed =
          connectedGuessers.length > 0 &&
          connectedGuessers.every((p) => p.currentGuess.trim().length > 0);
        if (timerExpired || allGuessed) {
          void closeGuessingAndReveal();
        }
      }
    };

    checkWatchdogs();
    const interval = window.setInterval(checkWatchdogs, 500);
    return () => window.clearInterval(interval);
  }, [role, room?.phase, room?.canvasIsComplete, players, skipToTriviaReveal, endDrawingEarly, closeGuessingAndReveal]);

  // Player Actions
  const joinRoom = useCallback(
    async (firstName: string, lastName: string): Promise<boolean> => {
      const f = firstName.trim();
      const l = lastName.trim();
      if (!f || !l) {
        setError('Please enter both your first and last name.');
        return false;
      }
      const fullName = `${f} ${l}`.slice(0, 44);
      const currentRoom = roomRef.current;

      if (!currentRoom) {
        setError('Waiting for the Game Master to open the party room.');
        return false;
      }
      if (currentRoom.isLocked) {
        setError('The room is currently locked by the Game Master.');
        return false;
      }

      const duplicate = playersRef.current.find(
        (p) => p.uid !== clientId && p.name.trim().toLowerCase() === fullName.toLowerCase()
      );
      if (duplicate) {
        setError(`"${fullName}" is already in the lobby. Please add a nickname or middle initial.`);
        return false;
      }

      setError(null);
      setKickedNotice(null);

      const playerPath = `rooms/${ROOM_CODE}/players/${clientId}`;
      try {
        const existingMe = playersRef.current.find((p) => p.uid === clientId);
        if (existingMe) {
          await updateDoc(doc(db, playerPath), {
            connected: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, playerPath), {
            uid: clientId,
            roomId: ROOM_CODE,
            name: fullName,
            score: 0,
            connected: true,
            joinedAt: Date.now(),
            currentTriviaAnswer: '',
            currentTriviaAnsweredAt: null,
            currentGuess: '',
            guessCorrectOverride: 'auto',
            updatedAt: serverTimestamp(),
          });
        }
        return true;
      } catch (err) {
        setError('Unable to join the room right now. Please try again.');
        handleFirestoreError(err, OperationType.CREATE, playerPath, clientId);
      }
    },
    [clientId]
  );

  const leaveRoom = useCallback(async () => {
    wasJoinedRef.current = false;
    const playerPath = `rooms/${ROOM_CODE}/players/${clientId}`;
    try {
      await deleteDoc(doc(db, playerPath));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, playerPath, clientId);
    }
  }, [clientId]);

  const submitTriviaAnswer = useCallback(
    async (option: TriviaOptionKey) => {
      const playerPath = `rooms/${ROOM_CODE}/players/${clientId}`;
      try {
        await updateDoc(doc(db, playerPath), {
          currentTriviaAnswer: option,
          currentTriviaAnsweredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, playerPath, clientId);
      }
    },
    [clientId]
  );

  const submitDrawingGuess = useCallback(
    async (guess: string) => {
      const trimmed = guess.trim().slice(0, 64);
      if (!trimmed) return;
      const playerPath = `rooms/${ROOM_CODE}/players/${clientId}`;
      try {
        await updateDoc(doc(db, playerPath), {
          currentGuess: trimmed,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, playerPath, clientId);
      }
    },
    [clientId]
  );

  const markDrawingComplete = useCallback(async () => {
    const roomPath = `rooms/${ROOM_CODE}`;
    try {
      await updateDoc(doc(db, roomPath), {
        canvasIsComplete: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, roomPath, clientId);
    }
  }, [clientId]);

  const createStroke = useCallback(
    async (stroke: DrawingStroke) => {
      const strokePath = `rooms/${ROOM_CODE}/strokes/${stroke.id}`;
      try {
        await setDoc(doc(db, strokePath), {
          id: stroke.id,
          roomId: ROOM_CODE,
          drawerUid: clientId,
          color: stroke.color,
          size: stroke.size,
          points: stroke.points.slice(0, 250),
          createdAt: stroke.createdAt,
          serverCreatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, strokePath, clientId);
      }
    },
    [clientId]
  );

  const updateStrokePoints = useCallback(
    async (strokeId: string, points: StrokePoint[]) => {
      const strokePath = `rooms/${ROOM_CODE}/strokes/${strokeId}`;
      try {
        await updateDoc(doc(db, strokePath), {
          points: points.slice(0, 250),
        });
      } catch (err) {
        // Ignore transient update errors if stroke was undone/cleared
        console.warn('Stroke update skipped:', err);
      }
    },
    []
  );

  const deleteStroke = useCallback(
    async (strokeId: string) => {
      const strokePath = `rooms/${ROOM_CODE}/strokes/${strokeId}`;
      try {
        await deleteDoc(doc(db, strokePath));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, strokePath, clientId);
      }
    },
    [clientId]
  );

  const clearAllStrokes = useCallback(async () => {
    await deleteAllStrokesInternal();
  }, [deleteAllStrokesInternal]);

  // Host Actions
  const updateSettings = useCallback(
    async (
      partial: Partial<
        Pick<
          RoomState,
          | 'triviaRoundCount'
          | 'drawingRoundCount'
          | 'triviaDurationSec'
          | 'drawingDurationSec'
          | 'drawingGuessDurationSec'
          | 'showQuestionOnPhones'
        >
      >
    ) => {
      const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
      const currentRoom = roomRef.current;
      let nextDrawingCount = currentRoom?.drawingRoundCount ?? DEFAULT_ROOM_SETTINGS.drawingRoundCount;
      let nextTriviaCount = currentRoom?.triviaRoundCount ?? DEFAULT_ROOM_SETTINGS.triviaRoundCount;

      if (typeof partial.drawingRoundCount === 'number') {
        nextDrawingCount = Math.max(0, Math.min(MAX_DRAWING_ROUNDS, Math.round(partial.drawingRoundCount)));
        sanitized.drawingRoundCount = nextDrawingCount;
      }
      const minTriviaRequired = getMinTriviaForDrawingCount(nextDrawingCount);
      if (typeof partial.triviaRoundCount === 'number') {
        nextTriviaCount = Math.max(
          minTriviaRequired,
          Math.min(MAX_TRIVIA_ROUNDS, Math.round(partial.triviaRoundCount))
        );
        sanitized.triviaRoundCount = nextTriviaCount;
      } else if (typeof partial.drawingRoundCount === 'number' && nextTriviaCount < minTriviaRequired) {
        sanitized.triviaRoundCount = Math.min(MAX_TRIVIA_ROUNDS, minTriviaRequired);
      }
      if (typeof partial.triviaDurationSec === 'number') {
        sanitized.triviaDurationSec = Math.max(
          MIN_TRIVIA_DURATION_SEC,
          Math.min(240, Math.round(partial.triviaDurationSec))
        );
      }
      if (typeof partial.drawingDurationSec === 'number') {
        sanitized.drawingDurationSec = Math.max(
          MIN_DRAWING_DURATION_SEC,
          Math.min(300, Math.round(partial.drawingDurationSec))
        );
      }
      if (typeof partial.drawingGuessDurationSec === 'number') {
        sanitized.drawingGuessDurationSec = Math.max(
          0,
          Math.min(120, Math.round(partial.drawingGuessDurationSec))
        );
      }
      if (typeof partial.showQuestionOnPhones === 'boolean') {
        sanitized.showQuestionOnPhones = partial.showQuestionOnPhones;
      }

      try {
        await updateDoc(doc(db, 'rooms', ROOM_CODE), sanitized);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `rooms/${ROOM_CODE}`, clientId);
      }
    },
    [clientId]
  );

  const toggleLockRoom = useCallback(async () => {
    const currentRoom = roomRef.current;
    if (!currentRoom) return;
    try {
      await updateDoc(doc(db, 'rooms', ROOM_CODE), {
        isLocked: !currentRoom.isLocked,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rooms/${ROOM_CODE}`, clientId);
    }
  }, [clientId]);

  const reseedBanks = useCallback(async () => {
    try {
      await Promise.all([
        setDoc(doc(db, 'triviaBank', 'default'), {
          bankId: 'default',
          hostJoinCode: HOST_JOIN_CODE,
          questionCount: HOLIDAY_TRIVIA_BANK.length,
          questions: HOLIDAY_TRIVIA_BANK,
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'drawingBank', 'default'), {
          bankId: 'default',
          hostJoinCode: HOST_JOIN_CODE,
          promptCount: HOLIDAY_DRAWING_BANK.length,
          prompts: HOLIDAY_DRAWING_BANK,
          updatedAt: serverTimestamp(),
        }),
      ]);
      setTriviaBank(HOLIDAY_TRIVIA_BANK);
      setDrawingBank(HOLIDAY_DRAWING_BANK);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'triviaBank/default', clientId);
    }
  }, [clientId]);

  const kickPlayer = useCallback(
    async (playerId: string) => {
      const path = `rooms/${ROOM_CODE}/players/${playerId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path, clientId);
      }
    },
    [clientId]
  );

  const startGame = useCallback(async () => {
    const currentRoom = roomRef.current;
    const currentPlayers = playersRef.current;
    if (!currentRoom || currentPlayers.length === 0 || transitioningRef.current) return;

    transitioningRef.current = true;
    try {
      const allTriviaIds = triviaBankRef.current.map((q) => q.id);
      const allDrawingIds = drawingBankRef.current.map((d) => d.id);

      const storedUsedTrivia = readStoredIdList(USED_TRIVIA_STORAGE_KEY);
      const storedUsedDrawings = readStoredIdList(USED_DRAWING_STORAGE_KEY);

      const effectiveDrawingCount = Math.max(
        0,
        Math.min(MAX_DRAWING_ROUNDS, currentRoom.drawingRoundCount)
      );
      const minTriviaRequired = getMinTriviaForDrawingCount(effectiveDrawingCount);
      const effectiveTriviaCount = Math.min(
        MAX_TRIVIA_ROUNDS,
        Math.max(currentRoom.triviaRoundCount, minTriviaRequired)
      );

      const triviaSelection = selectNextUnusedIds(
        allTriviaIds,
        storedUsedTrivia,
        effectiveTriviaCount
      );
      const drawingSelection = selectNextUnusedIds(
        allDrawingIds,
        storedUsedDrawings,
        effectiveDrawingCount
      );

      writeStoredIdList(USED_TRIVIA_STORAGE_KEY, triviaSelection.nextUsed);
      writeStoredIdList(USED_DRAWING_STORAGE_KEY, drawingSelection.nextUsed);
      setUsedTriviaIds(triviaSelection.nextUsed);
      setUsedDrawingIds(drawingSelection.nextUsed);

      const gamePlan = buildInterleavedGamePlan(triviaSelection.selected, drawingSelection.selected);

      // Persist gamePlan & sessionQuestionIds first, then launch round 0
      await updateDoc(doc(db, 'rooms', ROOM_CODE), {
        triviaRoundCount: effectiveTriviaCount,
        drawingRoundCount: effectiveDrawingCount,
        sessionQuestionIds: triviaSelection.selected,
        gamePlan,
        drawnPlayerIds: [],
        updatedAt: serverTimestamp(),
      });

      const zeroScores: Record<string, number> = {};
      for (const p of currentPlayers) {
        zeroScores[p.uid] = 0;
      }

      await launchRoundInternal(
        0,
        gamePlan,
        currentPlayers,
        [],
        {
          triviaDurationSec: currentRoom.triviaDurationSec,
          drawingDurationSec: currentRoom.drawingDurationSec,
          drawingGuessDurationSec: currentRoom.drawingGuessDurationSec,
        },
        zeroScores
      );
    } finally {
      transitioningRef.current = false;
    }
  }, [launchRoundInternal]);

  const pickDifferentArtist = useCallback(async () => {
    const currentRoom = roomRef.current;
    const currentPlayers = playersRef.current;
    if (!currentRoom || currentRoom.phase !== 'DRAWING' || currentPlayers.length < 2) return;

    transitioningRef.current = true;
    try {
      await deleteAllStrokesInternal();
      // Remove the swapped-out artist from drawnPlayerIds so they keep their turn later in the rotation
      const drawnWithoutSwapped = currentRoom.drawnPlayerIds.filter(
        (id) => id !== currentRoom.activeDrawerId
      );
      const { artistId, nextDrawnPlayerIds } = pickFairNextArtist(
        currentPlayers,
        drawnWithoutSwapped,
        currentRoom.activeDrawerId
      );
      const eligibleGuesserIds = currentPlayers
        .filter((p) => p.uid !== artistId)
        .map((p) => p.uid);
      const now = Date.now();

      await updateDoc(doc(db, 'rooms', ROOM_CODE), {
        activeDrawerId: artistId,
        drawnPlayerIds: nextDrawnPlayerIds,
        eligibleGuesserIds,
        canvasIsComplete: false,
        timerEndsAt: now + (currentRoom.drawingDurationSec + ARTIST_SPOTLIGHT_SEC) * 1000,
        phaseChangedAt: now,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rooms/${ROOM_CODE}`, clientId);
    } finally {
      transitioningRef.current = false;
    }
  }, [clientId, deleteAllStrokesInternal]);

  const toggleGuessOverride = useCallback(
    async (playerId: string, nextOverride: GuessOverride) => {
      const currentRoom = roomRef.current;
      if (!currentRoom || currentRoom.phase !== 'DRAWING_REVEAL') return;

      const updatedPlayers = playersRef.current.map((p) =>
        p.uid === playerId ? { ...p, guessCorrectOverride: nextOverride } : p
      );

      const { updatedScores } = computeDrawingRoundScores(
        updatedPlayers,
        currentRoom.activeDrawerId,
        currentRoom.eligibleGuesserIds,
        currentRoom.canvasPrompt,
        currentRoom.canvasAliases,
        currentRoom.roundBaseScores
      );

      const batch = writeBatch(db);
      for (const p of updatedPlayers) {
        if (p.uid === playerId) {
          batch.update(doc(db, 'rooms', ROOM_CODE, 'players', p.uid), {
            guessCorrectOverride: nextOverride,
            score: updatedScores[p.uid] ?? p.score,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(doc(db, 'rooms', ROOM_CODE, 'players', p.uid), {
            score: updatedScores[p.uid] ?? p.score,
            updatedAt: serverTimestamp(),
          });
        }
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `rooms/${ROOM_CODE}/players`, clientId);
      }
    },
    [clientId]
  );

  const showLeaderboard = useCallback(async () => {
    const currentRoom = roomRef.current;
    if (!currentRoom || transitioningRef.current) return;
    transitioningRef.current = true;
    try {
      const isLastRound = currentRoom.currentRoundIndex >= currentRoom.gamePlan.length - 1;
      await updateDoc(doc(db, 'rooms', ROOM_CODE), {
        phase: isLastRound ? 'FINAL_LEADERBOARD' : 'LEADERBOARD',
        timerEndsAt: 0,
        phaseChangedAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rooms/${ROOM_CODE}`, clientId);
    } finally {
      transitioningRef.current = false;
    }
  }, [clientId]);

  const advanceToNextRound = useCallback(async () => {
    const currentRoom = roomRef.current;
    if (!currentRoom || transitioningRef.current) return;
    transitioningRef.current = true;
    try {
      const nextIndex = currentRoom.currentRoundIndex + 1;
      await launchRoundInternal(
        nextIndex,
        currentRoom.gamePlan,
        playersRef.current,
        currentRoom.drawnPlayerIds,
        {
          triviaDurationSec: currentRoom.triviaDurationSec,
          drawingDurationSec: currentRoom.drawingDurationSec,
          drawingGuessDurationSec: currentRoom.drawingGuessDurationSec,
        }
      );
    } finally {
      transitioningRef.current = false;
    }
  }, [launchRoundInternal]);

  const playAgainKeepPlayers = useCallback(async () => {
    const currentRoom = roomRef.current;
    if (!currentRoom || transitioningRef.current) return;
    transitioningRef.current = true;
    try {
      await deleteAllStrokesInternal();
      const batch = writeBatch(db);
      for (const p of playersRef.current) {
        batch.update(doc(db, 'rooms', ROOM_CODE, 'players', p.uid), {
          score: 0,
          currentTriviaAnswer: '',
          currentTriviaAnsweredAt: null,
          currentGuess: '',
          guessCorrectOverride: 'auto',
          updatedAt: serverTimestamp(),
        });
      }
      batch.update(doc(db, 'rooms', ROOM_CODE), {
        phase: 'LOBBY',
        isLocked: false,
        currentRoundIndex: -1,
        currentQuestionIndex: -1,
        currentQuestionId: '',
        activeDrawerId: '',
        drawnPlayerIds: [],
        eligibleGuesserIds: [],
        roundBaseScores: {},
        gamePlan: [],
        sessionQuestionIds: [],
        canvasPrompt: '',
        canvasAliases: [],
        canvasIsComplete: false,
        fastestTriviaPlayerId: '',
        timerEndsAt: 0,
        phaseChangedAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rooms/${ROOM_CODE}`, clientId);
    } finally {
      transitioningRef.current = false;
    }
  }, [clientId, deleteAllStrokesInternal]);

  const startFreshLobby = useCallback(async () => {
    const currentRoom = roomRef.current;
    if (!currentRoom || transitioningRef.current) return;
    transitioningRef.current = true;
    try {
      await deleteAllStrokesInternal();
      const batch = writeBatch(db);
      for (const p of playersRef.current) {
        batch.delete(doc(db, 'rooms', ROOM_CODE, 'players', p.uid));
      }
      batch.update(doc(db, 'rooms', ROOM_CODE), {
        phase: 'LOBBY',
        isLocked: false,
        currentRoundIndex: -1,
        currentQuestionIndex: -1,
        currentQuestionId: '',
        activeDrawerId: '',
        drawnPlayerIds: [],
        eligibleGuesserIds: [],
        roundBaseScores: {},
        gamePlan: [],
        sessionQuestionIds: [],
        canvasPrompt: '',
        canvasAliases: [],
        canvasIsComplete: false,
        fastestTriviaPlayerId: '',
        timerEndsAt: 0,
        lobbyResetToken: (currentRoom.lobbyResetToken ?? 0) + 1,
        phaseChangedAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rooms/${ROOM_CODE}`, clientId);
    } finally {
      transitioningRef.current = false;
    }
  }, [clientId, deleteAllStrokesInternal]);

  const endGameEarly = useCallback(async () => {
    try {
      await updateDoc(doc(db, 'rooms', ROOM_CODE), {
        phase: 'FINAL_LEADERBOARD',
        timerEndsAt: 0,
        phaseChangedAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rooms/${ROOM_CODE}`, clientId);
    }
  }, [clientId]);

  const resetUsedTrivia = useCallback(() => {
    writeStoredIdList(USED_TRIVIA_STORAGE_KEY, []);
    setUsedTriviaIds([]);
  }, []);

  const resetUsedDrawings = useCallback(() => {
    writeStoredIdList(USED_DRAWING_STORAGE_KEY, []);
    setUsedDrawingIds([]);
  }, []);

  return {
    room,
    players,
    strokes,
    secret,
    triviaBank,
    drawingBank,
    currentQuestion,
    me,
    connected,
    loading,
    error,
    clearError,
    kickedNotice,
    clearKickedNotice,
    remainingSeconds,
    usedTriviaCount: usedTriviaIds.length,
    usedDrawingCount: usedDrawingIds.length,
    joinRoom,
    leaveRoom,
    submitTriviaAnswer,
    submitDrawingGuess,
    markDrawingComplete,
    createStroke,
    updateStrokePoints,
    deleteStroke,
    clearAllStrokes,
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
  };
}
