export const ROOM_CODE = 'FAM' as const;
export const HOST_JOIN_CODE = 'FAM321' as const;
export const PRESENTER_JOIN_CODE = 'FAM123' as const;

export const APP_TITLE = 'Family Holiday Funtimes';

export type GamePhase =
  | 'LOBBY'
  | 'TRIVIA_QUESTION'
  | 'TRIVIA_REVEAL'
  | 'DRAWING'
  | 'DRAWING_GUESS'
  | 'DRAWING_REVEAL'
  | 'LEADERBOARD'
  | 'FINAL_LEADERBOARD';

export type TriviaOptionKey = 'A' | 'B' | 'C' | 'D';
export type GuessOverride = 'auto' | 'correct' | 'incorrect';

export interface TriviaQuestion {
  id: string;
  category: string;
  question: string;
  options: Record<TriviaOptionKey, string>;
  correctOption: TriviaOptionKey;
  funFact: string;
}

export interface DrawingPrompt {
  id: string;
  prompt: string;
  acceptedAliases: string[];
}

export interface GamePlanRound {
  type: 'TRIVIA' | 'DRAWING';
  contentId: string;
}

export interface StrokePoint {
  x: number;
  y: number;
}

export interface DrawingStroke {
  id: string;
  roomId: string;
  drawerUid: string;
  color: string;
  size: 4 | 9 | 16;
  points: StrokePoint[];
  createdAt: number;
  serverCreatedAt?: unknown;
}

export interface PlayerRecord {
  uid: string;
  roomId: string;
  name: string;
  score: number;
  connected: boolean;
  joinedAt: number;
  currentTriviaAnswer: '' | TriviaOptionKey;
  currentTriviaAnsweredAt: unknown;
  currentGuess: string;
  guessCorrectOverride: GuessOverride;
  updatedAt?: unknown;
}

export interface RoomSecretState {
  roomId: string;
  prompt: string;
  acceptedAliases: string[];
  updatedAt?: unknown;
}

export interface RoomState {
  roomCode: string;
  hostUid: string;
  hostJoinCode: string;
  phase: GamePhase;
  isLocked: boolean;
  currentRoundIndex: number;
  timerEndsAt: number;
  activeDrawerId: string;
  currentQuestionId: string;
  triviaRoundCount: number;
  drawingRoundCount: number;
  triviaDurationSec: number;
  drawingDurationSec: number;
  drawingGuessDurationSec: number;
  sessionQuestionIds: string[];
  currentQuestionIndex: number;
  presetId: string;
  gamePlan: GamePlanRound[];
  drawnPlayerIds: string[];
  eligibleGuesserIds: string[];
  roundBaseScores: Record<string, number>;
  canvasPrompt: string;
  canvasAliases: string[];
  canvasIsComplete: boolean;
  phaseChangedAt: number;
  showQuestionOnPhones: boolean;
  fastestTriviaPlayerId: string;
  lobbyResetToken: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RankedStanding {
  player: PlayerRecord;
  rank: number;
  isTied: boolean;
  rankLabel: string;
  ordinalLabel: string;
  roundDelta: number;
}

export const DRAWING_COLORS = [
  { hex: '#1A1E2E', name: 'Charcoal Black', isEraser: false },
  { hex: '#E63946', name: 'Holly Red', isEraser: false },
  { hex: '#1B7F5C', name: 'Evergreen', isEraser: false },
  { hex: '#2563EB', name: 'Royal Blue', isEraser: false },
  { hex: '#F4C430', name: 'Holiday Gold', isEraser: false },
  { hex: '#8B4513', name: 'Gingerbread', isEraser: false },
  { hex: '#38BDF8', name: 'Ice Cyan', isEraser: false },
  { hex: '#FFFFFF', name: 'Snow Eraser', isEraser: true },
] as const;

export const BRUSH_SIZES = [
  { size: 4 as const, label: 'Fine' },
  { size: 9 as const, label: 'Medium' },
  { size: 16 as const, label: 'Bold' },
] as const;

export const TRIVIA_OPTION_META: Record<
  TriviaOptionKey,
  { label: TriviaOptionKey; bg: string; border: string; hover: string; hex: string }
> = {
  A: {
    label: 'A',
    bg: 'bg-[#E63946]',
    border: 'border-[#E63946]/80',
    hover: 'hover:bg-[#f04754]',
    hex: '#E63946',
  },
  B: {
    label: 'B',
    bg: 'bg-[#1B7F5C]',
    border: 'border-[#1B7F5C]/80',
    hover: 'hover:bg-[#2A9D8F]',
    hex: '#1B7F5C',
  },
  C: {
    label: 'C',
    bg: 'bg-[#F4C430]',
    border: 'border-[#F4C430]/80',
    hover: 'hover:bg-[#f8cf52]',
    hex: '#F4C430',
  },
  D: {
    label: 'D',
    bg: 'bg-[#8E244D]',
    border: 'border-[#8E244D]/80',
    hover: 'hover:bg-[#A82D5C]',
    hex: '#8E244D',
  },
};

export const MIN_TRIVIA_BETWEEN_DRAWINGS = 2;
export const MAX_TRIVIA_BETWEEN_DRAWINGS = 5;
export const MAX_TRIVIA_ROUNDS = 75;
export const MAX_DRAWING_ROUNDS = 20;
export const MIN_TRIVIA_DURATION_SEC = 15;
export const MIN_DRAWING_DURATION_SEC = 30;
export const ARTIST_SPOTLIGHT_SEC = 4;

export const TRIVIA_CORRECT_POINTS = 100;
export const TRIVIA_FASTEST_BONUS = 10;
export const DRAWING_GUESS_CORRECT_POINTS = 100;
export const DRAWING_ARTIST_FULL_CREDIT_RATIO = 0.75;
export const DRAWING_ARTIST_SWEEP_BONUS = 10;

export function getMinTriviaForDrawingCount(drawingCount: number): number {
  if (drawingCount <= 1) return 1;
  return (drawingCount - 1) * MIN_TRIVIA_BETWEEN_DRAWINGS + 1;
}

export function getRecommendedTriviaForDrawingCount(drawingCount: number): number {
  if (drawingCount <= 1) return 5;
  const minRequired = getMinTriviaForDrawingCount(drawingCount);
  const balanced = Math.round((drawingCount - 1) * 3.2 + 2);
  return Math.min(MAX_TRIVIA_ROUNDS, Math.max(minRequired, balanced));
}

export function estimateMatchDurationMinutes(
  triviaCount: number,
  drawingCount: number,
  triviaDurationSec: number,
  drawingDurationSec: number,
  drawingGuessDurationSec: number
): number {
  const triviaPerRound = triviaDurationSec * 0.65 + 12;
  const drawingPerRound =
    ARTIST_SPOTLIGHT_SEC +
    drawingDurationSec * 0.8 +
    (drawingGuessDurationSec > 0 ? drawingGuessDurationSec * 0.7 : 0) +
    18;
  const totalSec = triviaCount * triviaPerRound + drawingCount * drawingPerRound;
  return Math.max(1, Math.round(totalSec / 60));
}

export const DEFAULT_ROOM_SETTINGS = {
  triviaRoundCount: 15,
  drawingRoundCount: 5,
  triviaDurationSec: 45,
  drawingDurationSec: 75,
  drawingGuessDurationSec: 45,
  showQuestionOnPhones: true,
};

export const USED_TRIVIA_STORAGE_KEY = 'tmhb_used_question_ids_v1';
export const USED_DRAWING_STORAGE_KEY = 'usedDrawingIds';

/**
 * Unbiased Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Selects `count` IDs preferring unused items; wraps cleanly when exhausted.
 */
export function selectNextUnusedIds(
  allIds: readonly string[],
  usedIds: readonly string[],
  count: number,
  rng: () => number = Math.random
): { selected: string[]; nextUsed: string[] } {
  if (count <= 0 || allIds.length === 0) {
    return { selected: [], nextUsed: [...usedIds] };
  }
  const target = Math.min(count, allIds.length);
  const usedSet = new Set(usedIds);
  const freshPool = shuffleArray(
    allIds.filter((id) => !usedSet.has(id)),
    rng
  );

  if (freshPool.length >= target) {
    const selected = freshPool.slice(0, target);
    return {
      selected,
      nextUsed: Array.from(new Set([...usedIds, ...selected])),
    };
  }

  // Wrap around cleanly once fresh bank is exhausted
  const remainder = target - freshPool.length;
  const freshSet = new Set(freshPool);
  const recycledPool = shuffleArray(
    allIds.filter((id) => !freshSet.has(id)),
    rng
  );
  const wrappedPicks = recycledPool.slice(0, remainder);
  const selected = [...freshPool, ...wrappedPicks];
  return {
    selected,
    nextUsed: [...wrappedPicks],
  };
}

/**
 * Builds a randomized game plan interleaving trivia and drawing rounds such that
 * every pair of consecutive drawing prompts is separated by a random number of
 * trivia questions strictly within [2, 5] (inclusive) whenever enough trivia
 * questions exist (>= 2 * (drawingIds.length - 1)). Always opens with trivia when available.
 */
export function buildInterleavedGamePlan(
  triviaIds: readonly string[],
  drawingIds: readonly string[],
  rng: () => number = Math.random
): GamePlanRound[] {
  const tCount = triviaIds.length;
  const dCount = drawingIds.length;
  if (tCount === 0) {
    return drawingIds.map((contentId) => ({ type: 'DRAWING', contentId }));
  }
  if (dCount === 0) {
    return triviaIds.map((contentId) => ({ type: 'TRIVIA', contentId }));
  }

  const randInt = (min: number, max: number): number => {
    if (max <= min) return min;
    return min + Math.floor(rng() * (max - min + 1));
  };

  if (dCount === 1) {
    const maxLead = Math.min(MAX_TRIVIA_BETWEEN_DRAWINGS, tCount);
    const minLead = tCount >= MIN_TRIVIA_BETWEEN_DRAWINGS ? MIN_TRIVIA_BETWEEN_DRAWINGS : 1;
    const lead = randInt(minLead, maxLead);
    const plan: GamePlanRound[] = [];
    for (let i = 0; i < lead; i += 1) {
      plan.push({ type: 'TRIVIA', contentId: triviaIds[i] });
    }
    plan.push({ type: 'DRAWING', contentId: drawingIds[0] });
    for (let i = lead; i < tCount; i += 1) {
      plan.push({ type: 'TRIVIA', contentId: triviaIds[i] });
    }
    return plan;
  }

  const gapCount = dCount - 1;
  const minInternal = gapCount * MIN_TRIVIA_BETWEEN_DRAWINGS;
  const maxInternal = gapCount * MAX_TRIVIA_BETWEEN_DRAWINGS;

  // Graceful fallback only if caller supplies fewer trivia questions than 2 * (dCount - 1)
  if (tCount < minInternal) {
    const plan: GamePlanRound[] = [];
    plan.push({ type: 'TRIVIA', contentId: triviaIds[0] });
    let tIdx = 1;
    let dIdx = 0;
    const remainingTrivia = tCount - 1;
    const totalRemaining = remainingTrivia + dCount;
    for (let step = 1; step <= totalRemaining; step += 1) {
      const idealDrawingsSoFar = Math.round((step * dCount) / totalRemaining);
      if (dIdx < dCount && (dIdx < idealDrawingsSoFar || tIdx >= tCount)) {
        plan.push({ type: 'DRAWING', contentId: drawingIds[dIdx] });
        dIdx += 1;
      } else if (tIdx < tCount) {
        plan.push({ type: 'TRIVIA', contentId: triviaIds[tIdx] });
        tIdx += 1;
      }
    }
    return plan;
  }

  // 1. Sample every internal gap independently and uniformly in [2, 5]
  const gaps: number[] = Array.from({ length: gapCount }, () =>
    randInt(MIN_TRIVIA_BETWEEN_DRAWINGS, MAX_TRIVIA_BETWEEN_DRAWINGS)
  );
  let gapSum = gaps.reduce((acc, g) => acc + g, 0);

  // Reserve at least 1 opening trivia question whenever total trivia allows it
  const minLead = tCount >= minInternal + 1 ? 1 : 0;
  const maxAllowedInternal = Math.min(maxInternal, tCount - minLead);

  // 2. If random gaps exceeded available budget, randomly trim gaps > 2
  while (gapSum > maxAllowedInternal) {
    const reducible: number[] = [];
    for (let i = 0; i < gapCount; i += 1) {
      if (gaps[i] > MIN_TRIVIA_BETWEEN_DRAWINGS) reducible.push(i);
    }
    if (reducible.length === 0) break;
    const pick = reducible[Math.floor(rng() * reducible.length)];
    gaps[pick] -= 1;
    gapSum -= 1;
  }

  // 3. If excess trivia for lead+tail would exceed 2 * MAX_TRIVIA_BETWEEN_DRAWINGS,
  //    absorb excess into random internal gaps < 5 so opening/closing stay brisk
  while (tCount - gapSum > 2 * MAX_TRIVIA_BETWEEN_DRAWINGS && gapSum < maxAllowedInternal) {
    const expandable: number[] = [];
    for (let i = 0; i < gapCount; i += 1) {
      if (gaps[i] < MAX_TRIVIA_BETWEEN_DRAWINGS) expandable.push(i);
    }
    if (expandable.length === 0) break;
    const pick = expandable[Math.floor(rng() * expandable.length)];
    gaps[pick] += 1;
    gapSum += 1;
  }

  // 4. Split remaining trivia between opening lead and closing tail
  const extra = tCount - gapSum;
  let lead = 0;
  if (extra > 0) {
    const leadMax = Math.min(MAX_TRIVIA_BETWEEN_DRAWINGS, extra);
    const leadMin = Math.min(
      leadMax,
      Math.max(minLead, extra > MAX_TRIVIA_BETWEEN_DRAWINGS ? extra - MAX_TRIVIA_BETWEEN_DRAWINGS : minLead)
    );
    lead = randInt(leadMin, leadMax);
  }

  // 5. Assemble the final plan
  const plan: GamePlanRound[] = [];
  let tIdx = 0;

  for (let i = 0; i < lead && tIdx < tCount; i += 1) {
    plan.push({ type: 'TRIVIA', contentId: triviaIds[tIdx++] });
  }

  for (let d = 0; d < dCount; d += 1) {
    plan.push({ type: 'DRAWING', contentId: drawingIds[d] });
    if (d < gapCount) {
      const gap = gaps[d];
      for (let k = 0; k < gap && tIdx < tCount; k += 1) {
        plan.push({ type: 'TRIVIA', contentId: triviaIds[tIdx++] });
      }
    }
  }

  while (tIdx < tCount) {
    plan.push({ type: 'TRIVIA', contentId: triviaIds[tIdx++] });
  }

  return plan;
}

/**
 * Normalizes a drawing guess or prompt for smart fuzzy matching.
 */
export function normalizeGuessText(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const tokens = cleaned
    .split(' ')
    .filter((token) => token !== 'a' && token !== 'an' && token !== 'the');

  return tokens.join(' ').trim();
}

function stripSimplePlural(text: string): string {
  if (text.length > 3 && text.endsWith('s') && !text.endsWith('ss')) {
    return text.slice(0, -1);
  }
  return text;
}

const OPTIONAL_HOLIDAY_PREFIXES = ['christmas ', 'holiday ', 'xmas ', 'festive ', 'winter '] as const;

function stripHolidayPrefix(normalized: string): string {
  for (const prefix of OPTIONAL_HOLIDAY_PREFIXES) {
    if (normalized.startsWith(prefix) && normalized.length > prefix.length) {
      return normalized.slice(prefix.length).trim();
    }
  }
  return normalized;
}

/**
 * Standard Levenshtein edit distance between two normalized strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[b.length];
}

function expandNormalizedForms(raw: string): string[] {
  const norm = normalizeGuessText(raw);
  if (!norm) return [];
  const forms = new Set<string>([norm, stripSimplePlural(norm)]);
  const withoutPrefix = stripHolidayPrefix(norm);
  if (withoutPrefix && withoutPrefix !== norm) {
    forms.add(withoutPrefix);
    forms.add(stripSimplePlural(withoutPrefix));
  }
  return Array.from(forms);
}

/**
 * Smart fuzzy matcher for drawing guesses against prompt + acceptedAliases.
 * Handles articles, punctuation, simple plurals, optional leading holiday words
 * (e.g., "Christmas Sleigh" -> "Sleigh"), and up to 2-letter misspellings on
 * words/phrases of 5+ characters (1-letter tolerance on 4-character words).
 */
export function isGuessAutoMatch(
  guess: string,
  prompt: string,
  acceptedAliases: readonly string[] = []
): boolean {
  const guessForms = expandNormalizedForms(guess);
  if (guessForms.length === 0) return false;

  const candidates = [prompt, ...acceptedAliases];
  for (const candidate of candidates) {
    const candForms = expandNormalizedForms(candidate);
    for (const g of guessForms) {
      const gCompact = g.replace(/\s+/g, '');
      for (const c of candForms) {
        const cCompact = c.replace(/\s+/g, '');

        if (g === c || gCompact === cCompact) {
          return true;
        }

        const minCompactLen = Math.min(gCompact.length, cCompact.length);
        const maxAllowedDistance = minCompactLen >= 5 ? 2 : minCompactLen === 4 ? 1 : 0;

        if (maxAllowedDistance > 0 && Math.abs(gCompact.length - cCompact.length) <= maxAllowedDistance) {
          if (
            levenshteinDistance(g, c) <= maxAllowedDistance ||
            levenshteinDistance(gCompact, cCompact) <= maxAllowedDistance
          ) {
            return true;
          }
        }
      }
    }
  }

  return false;
}

/**
 * Resolves whether a guesser's answer counts as correct considering host override.
 */
export function isPlayerGuessCorrect(
  player: Pick<PlayerRecord, 'currentGuess' | 'guessCorrectOverride'>,
  prompt: string,
  acceptedAliases: readonly string[]
): boolean {
  if (player.guessCorrectOverride === 'correct') return true;
  if (player.guessCorrectOverride === 'incorrect') return false;
  return isGuessAutoMatch(player.currentGuess, prompt, acceptedAliases);
}

/**
 * Formats whole-number party points cleanly with thousands separators (e.g., 0, 110, 1,450).
 */
export function formatScore(score: number): string {
  const safe = Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0;
  return safe.toLocaleString('en-US');
}

/**
 * Formats remaining seconds as `m:ss` (when >= 60s) or `ss`s.
 */
export function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  if (clamped >= 60) {
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }
  return `${clamped}s`;
}

/**
 * Formats timer setting duration cleanly (e.g., 0s (Skip), 1m, 1m 30s).
 */
export function formatDurationSetting(seconds: number): string {
  if (seconds === 0) return '0s (Skip)';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}

function toOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/**
 * Computes standard competition rankings (1, T2, T2, 4) sorted descending by score
 * with tolerance 0.0001 and joinedAt tie-break display ordering.
 */
export function computeRankedStandings(
  players: readonly PlayerRecord[],
  roundBaseScores: Record<string, number> = {}
): RankedStanding[] {
  const sorted = [...players].sort((a, b) => {
    const diff = b.score - a.score;
    if (Math.abs(diff) > 0.0001) return diff;
    return a.joinedAt - b.joinedAt;
  });

  // First pass: assign standard competition rank
  const ranks: number[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i === 0) {
      ranks.push(1);
    } else if (Math.abs(sorted[i].score - sorted[i - 1].score) <= 0.0001) {
      ranks.push(ranks[i - 1]);
    } else {
      ranks.push(i + 1);
    }
  }

  // Count occurrences of each rank to detect ties
  const rankCounts = new Map<number, number>();
  for (const r of ranks) {
    rankCounts.set(r, (rankCounts.get(r) ?? 0) + 1);
  }

  return sorted.map((player, idx) => {
    const rank = ranks[idx];
    const isTied = (rankCounts.get(rank) ?? 0) > 1;
    const base = roundBaseScores[player.uid] ?? player.score;
    const rawDelta = Math.round(player.score - base);
    return {
      player,
      rank,
      isTied,
      rankLabel: isTied ? `T${rank}` : `${rank}`,
      ordinalLabel: isTied ? `T-${toOrdinal(rank)}` : toOrdinal(rank),
      roundDelta: Math.max(0, rawDelta),
    };
  });
}

/**
 * Extracts milliseconds from a Firestore Timestamp, Date, or numeric epoch value.
 */
export function extractTimestampMs(ts: unknown): number | null {
  if (ts == null) return null;
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object') {
    const obj = ts as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof obj.toMillis === 'function') {
      return obj.toMillis();
    }
    if (typeof obj.seconds === 'number') {
      return obj.seconds * 1000 + Math.floor((obj.nanoseconds ?? 0) / 1_000_000);
    }
  }
  return null;
}

/**
 * Computes whole-number artist points on the 100-point Party Scale:
 * - 0 correct guessers = 0 pts
 * - < 75% of guessers = proportional to the 75% threshold, rounded to nearest 5 (5..95)
 * - 75%..99% of guessers = full 100 pts (matches correct guessers even if 1-2 people miss)
 * - 100% of guessers (Full-Room Sweep) = 110 pts (+10 Crowd Favorite bonus)
 */
export function computeArtistDrawingPoints(
  correctCount: number,
  eligibleCount: number
): { points: number; isFullSweep: boolean } {
  if (correctCount <= 0) {
    return { points: 0, isFullSweep: false };
  }
  const denominator = Math.max(1, eligibleCount);
  if (correctCount >= denominator) {
    return {
      points: DRAWING_GUESS_CORRECT_POINTS + DRAWING_ARTIST_SWEEP_BONUS,
      isFullSweep: true,
    };
  }
  const ratio = correctCount / denominator;
  if (ratio >= DRAWING_ARTIST_FULL_CREDIT_RATIO) {
    return { points: DRAWING_GUESS_CORRECT_POINTS, isFullSweep: false };
  }
  const scaled = (ratio / DRAWING_ARTIST_FULL_CREDIT_RATIO) * DRAWING_GUESS_CORRECT_POINTS;
  const roundedTo5 = Math.max(5, Math.min(95, Math.round(scaled / 5) * 5));
  return { points: roundedTo5, isFullSweep: false };
}

/**
 * Computes deterministic trivia round scores from roundBaseScores.
 * Correct = +100 pts, single fastest correct server timestamp = +10 bonus (+110 total).
 */
export function computeTriviaRoundScores(
  players: readonly PlayerRecord[],
  correctOption: TriviaOptionKey,
  roundBaseScores: Record<string, number>
): { updatedScores: Record<string, number>; fastestPlayerId: string; correctPlayerIds: string[] } {
  const correctPlayers = players.filter((p) => p.currentTriviaAnswer === correctOption);

  let fastestPlayerId = '';
  let earliestMs = Number.POSITIVE_INFINITY;

  for (const p of correctPlayers) {
    const ms = extractTimestampMs(p.currentTriviaAnsweredAt);
    if (ms !== null && ms < earliestMs) {
      earliestMs = ms;
      fastestPlayerId = p.uid;
    }
  }

  // Fallback if timestamps are missing in local/edge cases: pick first correct by joinedAt
  if (!fastestPlayerId && correctPlayers.length > 0) {
    const ordered = [...correctPlayers].sort((a, b) => a.joinedAt - b.joinedAt);
    fastestPlayerId = ordered[0].uid;
  }

  const updatedScores: Record<string, number> = {};
  for (const p of players) {
    const base = Math.round(roundBaseScores[p.uid] ?? p.score);
    const isCorrect = p.currentTriviaAnswer === correctOption;
    const bonus = isCorrect && p.uid === fastestPlayerId ? TRIVIA_FASTEST_BONUS : 0;
    updatedScores[p.uid] = base + (isCorrect ? TRIVIA_CORRECT_POINTS : 0) + bonus;
  }

  return {
    updatedScores,
    fastestPlayerId,
    correctPlayerIds: correctPlayers.map((p) => p.uid),
  };
}

/**
 * Computes deterministic drawing round scores from roundBaseScores.
 * Guesser correct = +100 pts; Artist = 0..100 pts (rounded to 5s, full 100 at 75%+) + 10 Full-Room Sweep.
 */
export function computeDrawingRoundScores(
  players: readonly PlayerRecord[],
  activeDrawerId: string,
  eligibleGuesserIds: readonly string[],
  prompt: string,
  acceptedAliases: readonly string[],
  roundBaseScores: Record<string, number>
): {
  updatedScores: Record<string, number>;
  correctGuesserIds: string[];
  artistPointsEarned: number;
  isFullSweep: boolean;
} {
  const eligibleSet = new Set(eligibleGuesserIds);
  const eligiblePlayers = players.filter(
    (p) => p.uid !== activeDrawerId && (eligibleSet.size === 0 || eligibleSet.has(p.uid))
  );

  const correctGuesserIds: string[] = [];
  for (const p of eligiblePlayers) {
    if (isPlayerGuessCorrect(p, prompt, acceptedAliases)) {
      correctGuesserIds.push(p.uid);
    }
  }

  const correctSet = new Set(correctGuesserIds);
  const denominator = Math.max(
    1,
    eligibleGuesserIds.length > 0 ? eligibleGuesserIds.length : eligiblePlayers.length
  );
  const { points: artistPointsEarned, isFullSweep } = computeArtistDrawingPoints(
    correctGuesserIds.length,
    denominator
  );

  const updatedScores: Record<string, number> = {};
  for (const p of players) {
    const base = Math.round(roundBaseScores[p.uid] ?? p.score);
    let delta = 0;
    if (p.uid === activeDrawerId) {
      delta = artistPointsEarned;
    } else if (correctSet.has(p.uid)) {
      delta = DRAWING_GUESS_CORRECT_POINTS;
    }
    updatedScores[p.uid] = base + delta;
  }

  return {
    updatedScores,
    correctGuesserIds,
    artistPointsEarned,
    isFullSweep,
  };
}

/**
 * Fairly picks the next artist from connected players who haven't drawn yet.
 * Resets rotation cleanly once all connected players have drawn.
 */
export function pickFairNextArtist(
  players: readonly PlayerRecord[],
  drawnPlayerIds: readonly string[],
  excludeUid?: string,
  rng: () => number = Math.random
): { artistId: string; nextDrawnPlayerIds: string[] } {
  const connected = players.filter((p) => p.connected);
  const pool = connected.length > 0 ? connected : [...players];
  if (pool.length === 0) {
    return { artistId: '', nextDrawnPlayerIds: [] };
  }

  const drawnSet = new Set(drawnPlayerIds);
  let candidates = pool.filter((p) => !drawnSet.has(p.uid) && p.uid !== excludeUid);
  let resetDrawn = false;

  if (candidates.length === 0) {
    resetDrawn = true;
    candidates = pool.filter((p) => p.uid !== excludeUid);
  }
  if (candidates.length === 0) {
    candidates = pool;
  }

  const chosen = candidates[Math.floor(rng() * candidates.length)];
  const nextDrawnPlayerIds = resetDrawn
    ? [chosen.uid]
    : Array.from(new Set([...drawnPlayerIds, chosen.uid]));

  return { artistId: chosen.uid, nextDrawnPlayerIds };
}

/**
 * Formats guest name for Lobby bubbles: First Name, appending last initial (e.g., "Alex M.")
 * automatically if two or more guests share the same first name.
 */
export function formatGuestDisplayName(
  player: Pick<PlayerRecord, 'name'>,
  allPlayers: readonly Pick<PlayerRecord, 'name'>[]
): string {
  const parts = player.name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Guest';
  const first = parts[0];
  const last = parts.length > 1 ? parts[parts.length - 1] : '';

  const duplicateFirstCount = allPlayers.filter((p) => {
    const pFirst = p.name.trim().split(/\s+/)[0] || '';
    return pFirst.toLowerCase() === first.toLowerCase();
  }).length;

  if (duplicateFirstCount > 1 && last) {
    return `${first} ${last[0].toUpperCase()}.`;
  }
  return first;
}

/**
 * Snaps slider value for Trivia Questions to 1, 5, 10, 15, ..., MAX_TRIVIA_ROUNDS.
 */
export function snapTriviaSliderValue(rawValue: number): number {
  if (rawValue <= 2) return 1;
  const snapped = Math.round(rawValue / 5) * 5;
  return Math.max(1, Math.min(MAX_TRIVIA_ROUNDS, snapped === 0 ? 1 : snapped));
}
