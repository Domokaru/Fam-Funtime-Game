import type { RankedStanding } from './gameTypes';

export type FinaleStepKind =
  | 'INTRO_DRUMROLL'
  | 'RANK_CARD'
  | 'CHAMPION_DRUMROLL'
  | 'CHAMPION_CARD';

export type FinaleRankTier = 'other' | 'third' | 'second' | 'first';

export interface FinaleRevealStep {
  id: string;
  kind: FinaleStepKind;
  startMs: number;
  durationMs: number;
  standing?: RankedStanding;
  stepIndex?: number;
  totalReveals?: number;
  tier?: FinaleRankTier;
}

export interface FinaleRevealSchedule {
  steps: FinaleRevealStep[];
  championRevealAtMs: number;
  totalDurationMs: number;
}

export const FINALE_INTRO_DRUMROLL_MS = 1800;
export const FINALE_CHAMPION_DRUMROLL_MS = 1500;
export const FINALE_CHAMPION_CARD_MS = 2600;

/**
 * Builds a deterministic last-place-to-first-place finale reveal schedule
 * with an opening drumroll, brisk ascending rank count-up cards, a suspense
 * drumroll before 1st place, and a champion spotlight before the full podium.
 */
export function buildFinaleRevealSchedule(
  standings: readonly RankedStanding[]
): FinaleRevealSchedule {
  if (standings.length === 0) {
    return { steps: [], championRevealAtMs: 0, totalDurationMs: 0 };
  }

  const steps: FinaleRevealStep[] = [];
  let cursor = 0;

  // 1. Opening snare drumroll
  steps.push({
    id: 'intro-drumroll',
    kind: 'INTRO_DRUMROLL',
    startMs: cursor,
    durationMs: FINALE_INTRO_DRUMROLL_MS,
  });
  cursor += FINALE_INTRO_DRUMROLL_MS;

  // Reverse standings so reveal climbs strictly from last place up to 1st place
  const reversed = [...standings].reverse();
  const totalReveals = reversed.length;
  const nonChampion = reversed.slice(0, -1);
  const champion = reversed[reversed.length - 1];

  // Keep larger rooms (8-15 players) brisk while letting everyone read each card
  const otherCardMs = nonChampion.length >= 7 ? 850 : 1050;

  nonChampion.forEach((entry, idx) => {
    let tier: FinaleRankTier = 'other';
    let durationMs = otherCardMs;

    if (entry.rank === 2) {
      tier = 'second';
      durationMs = 1850;
    } else if (entry.rank === 3) {
      tier = 'third';
      durationMs = 1600;
    }

    steps.push({
      id: `rank-${entry.player.uid}`,
      kind: 'RANK_CARD',
      startMs: cursor,
      durationMs,
      standing: entry,
      stepIndex: idx,
      totalReveals,
      tier,
    });
    cursor += durationMs;
  });

  // 2. Extra suspense drumroll before crowning 1st place when 2+ players competed
  if (standings.length >= 2) {
    steps.push({
      id: 'champion-drumroll',
      kind: 'CHAMPION_DRUMROLL',
      startMs: cursor,
      durationMs: FINALE_CHAMPION_DRUMROLL_MS,
    });
    cursor += FINALE_CHAMPION_DRUMROLL_MS;
  }

  // 3. Crown the Holiday Champion!
  const championRevealAtMs = cursor;
  steps.push({
    id: `champion-${champion.player.uid}`,
    kind: 'CHAMPION_CARD',
    startMs: cursor,
    durationMs: FINALE_CHAMPION_CARD_MS,
    standing: champion,
    stepIndex: totalReveals - 1,
    totalReveals,
    tier: 'first',
  });
  cursor += FINALE_CHAMPION_CARD_MS;

  return {
    steps,
    championRevealAtMs,
    totalDurationMs: cursor,
  };
}

/**
 * Returns the currently active finale reveal step for `elapsedMs`, or `null`
 * once the reveal sequence is complete and the full podium should display.
 */
export function getActiveFinaleStep(
  schedule: FinaleRevealSchedule,
  elapsedMs: number
): FinaleRevealStep | null {
  if (schedule.steps.length === 0 || elapsedMs >= schedule.totalDurationMs) {
    return null;
  }
  const safeElapsed = Math.max(0, elapsedMs);
  for (const step of schedule.steps) {
    if (safeElapsed >= step.startMs && safeElapsed < step.startMs + step.durationMs) {
      return step;
    }
  }
  return null;
}

// ============================================================================
// Intelligent Occasional Jingle Bell Sound Director
// ============================================================================

export type JingleBellVariant = 'light' | 'cheer' | 'flourish';

export type JingleBellEvent =
  | { type: 'GUEST_JOINED'; playerCount: number }
  | { type: 'ROUND_START' }
  | { type: 'MIDGAME_LEADERBOARD' }
  | { type: 'TRIVIA_PERFECT_ROOM'; playerCount: number }
  | { type: 'DRAWING_SWEEP' }
  | { type: 'CHAMPION_CROWNED' };

export interface JingleBellDirectorState {
  lastPlayedAtMs: number;
  transitionsSinceAmbient: number;
}

export const JINGLE_AMBIENT_COOLDOWN_MS = 35_000;
export const JINGLE_LOBBY_COOLDOWN_MS = 8_000;
export const JINGLE_MIN_TRANSITIONS_BETWEEN_AMBIENT = 2;
export const JINGLE_AMBIENT_PROBABILITY = 0.3;

export function createInitialJingleDirectorState(): JingleBellDirectorState {
  return {
    lastPlayedAtMs: -Infinity,
    transitionsSinceAmbient: JINGLE_MIN_TRANSITIONS_BETWEEN_AMBIENT,
  };
}

/**
 * Intelligently decides when to sprinkle jingle bell sound effects so they
 * celebrate special holiday moments reliably while staying tastefully occasional
 * (never spammy or repetitive) during regular round transitions.
 */
export function evaluateJingleBellTrigger(
  event: JingleBellEvent,
  state: JingleBellDirectorState,
  nowMs: number,
  rng: () => number = Math.random
): { play: JingleBellVariant | null; nextState: JingleBellDirectorState } {
  const sinceLast = nowMs - state.lastPlayedAtMs;

  switch (event.type) {
    case 'CHAMPION_CROWNED':
    case 'DRAWING_SWEEP':
      return {
        play: 'flourish',
        nextState: {
          lastPlayedAtMs: nowMs,
          transitionsSinceAmbient: 0,
        },
      };

    case 'TRIVIA_PERFECT_ROOM':
      if (event.playerCount >= 3) {
        return {
          play: 'cheer',
          nextState: {
            lastPlayedAtMs: nowMs,
            transitionsSinceAmbient: 0,
          },
        };
      }
      return { play: null, nextState: state };

    case 'GUEST_JOINED': {
      const isMilestone = event.playerCount === 1 || event.playerCount % 4 === 0;
      if (isMilestone && sinceLast >= JINGLE_LOBBY_COOLDOWN_MS) {
        return {
          play: 'light',
          nextState: {
            lastPlayedAtMs: nowMs,
            transitionsSinceAmbient: 0,
          },
        };
      }
      return { play: null, nextState: state };
    }

    case 'ROUND_START':
    case 'MIDGAME_LEADERBOARD': {
      const nextTransitions = state.transitionsSinceAmbient + 1;
      const cooldownClear = sinceLast >= JINGLE_AMBIENT_COOLDOWN_MS;
      const spacingClear = state.transitionsSinceAmbient >= JINGLE_MIN_TRANSITIONS_BETWEEN_AMBIENT;

      if (cooldownClear && spacingClear && rng() < JINGLE_AMBIENT_PROBABILITY) {
        return {
          play: 'light',
          nextState: {
            lastPlayedAtMs: nowMs,
            transitionsSinceAmbient: 0,
          },
        };
      }

      return {
        play: null,
        nextState: {
          ...state,
          transitionsSinceAmbient: nextTransitions,
        },
      };
    }
  }
}

// ============================================================================
// Presenter Lobby Ambient Music Fade Curve & Config
// ============================================================================

export const CREST_ASSET_PATH = 'assets/aistudio/1798241148386_cba3f6a9.jpg';
export const LOBBY_MUSIC_ASSET_PATH = 'assets/aistudio/HPCAmbiance_974b25f2.mp3';
export const LOBBY_MUSIC_SRC = `/${LOBBY_MUSIC_ASSET_PATH}`;
export const LOBBY_MUSIC_TARGET_VOLUME = 0.42;
export const LOBBY_MUSIC_FADE_IN_MS = 2800;
export const LOBBY_MUSIC_FADE_OUT_MS = 1400;
export const LOBBY_MUSIC_MUTE_FADE_MS = 220;

/**
 * Resolves a public/ asset path against Vite's configured `BASE_URL` so
 * images and audio work identically at `/` and under GitHub Pages subpaths
 * like `/family-holiday-funtimes/`.
 */
export function resolvePublicAssetUrl(assetPath: string, baseUrl = '/'): string {
  const normalizedBase = baseUrl
    ? baseUrl.endsWith('/')
      ? baseUrl
      : `${baseUrl}/`
    : '/';
  const cleanAsset = assetPath.replace(/^\/+/, '');
  return `${normalizedBase}${cleanAsset}`;
}

/**
 * Computes a smoothly eased volume in [0, 1] between `startVolume` and
 * `targetVolume` at `elapsedMs` over `durationMs`.
 * Uses a gentle ease-out curve on fade-in so the ambient harp/orchestra swells
 * in naturally, and a smooth ease-in-out curve on fade-out.
 */
export function computeAudioFadeVolume(
  startVolume: number,
  targetVolume: number,
  elapsedMs: number,
  durationMs: number
): number {
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const from = clamp(startVolume);
  const to = clamp(targetVolume);

  if (durationMs <= 0 || elapsedMs >= durationMs) {
    return to;
  }
  if (elapsedMs <= 0) {
    return from;
  }

  const t = Math.max(0, Math.min(1, elapsedMs / durationMs));
  const eased =
    to >= from
      ? 1 - Math.pow(1 - t, 2) // Warm ease-out swell for fade-in
      : t < 0.5
        ? 2 * t * t
        : 1 - Math.pow(-2 * t + 2, 2) / 2; // Smooth cosine-like glide for fade-out

  return clamp(from + (to - from) * eased);
}

