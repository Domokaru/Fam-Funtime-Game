import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInterleavedGamePlan,
  computeArtistDrawingPoints,
  computeDrawingRoundScores,
  computeRankedStandings,
  computeTriviaRoundScores,
  estimateMatchDurationMinutes,
  formatCountdown,
  formatDurationSetting,
  formatGuestDisplayName,
  formatScore,
  getRecommendedTriviaForDrawingCount,
  HOST_JOIN_CODE,
  isGuessAutoMatch,
  levenshteinDistance,
  pickFairNextArtist,
  PRESENTER_JOIN_CODE,
  ROOM_CODE,
  selectNextUnusedIds,
  snapTriviaSliderValue,
  type PlayerRecord,
} from './gameTypes';
import {
  buildFinaleRevealSchedule,
  computeAudioFadeVolume,
  createInitialJingleDirectorState,
  CREST_ASSET_PATH,
  evaluateJingleBellTrigger,
  getActiveFinaleStep,
  JINGLE_AMBIENT_COOLDOWN_MS,
  LOBBY_MUSIC_ASSET_PATH,
  LOBBY_MUSIC_FADE_IN_MS,
  LOBBY_MUSIC_FADE_OUT_MS,
  LOBBY_MUSIC_SRC,
  LOBBY_MUSIC_TARGET_VOLUME,
  resolvePublicAssetUrl,
} from './finaleAndAudio';
import { HOLIDAY_DRAWING_BANK, HOLIDAY_TRIVIA_BANK } from './holidayContent';

function makePlayer(overrides: Partial<PlayerRecord>): PlayerRecord {
  return {
    uid: 'p_1',
    roomId: ROOM_CODE,
    name: 'Alex Hallauer',
    score: 0,
    connected: true,
    joinedAt: 1000,
    currentTriviaAnswer: '',
    currentTriviaAnsweredAt: null,
    currentGuess: '',
    guessCorrectOverride: 'auto',
    ...overrides,
  };
}

test('join codes match FAM for attendees, FAM123 for presenter, and FAM321 for game master', () => {
  assert.equal(ROOM_CODE, 'FAM');
  assert.equal(PRESENTER_JOIN_CODE, 'FAM123');
  assert.equal(HOST_JOIN_CODE, 'FAM321');
});

test('holiday content banks match exact counts, unique IDs, and exclude USAA trivia', () => {
  assert.equal(HOLIDAY_TRIVIA_BANK.length, 190);
  assert.equal(new Set(HOLIDAY_TRIVIA_BANK.map((q) => q.id)).size, 190);
  for (const q of HOLIDAY_TRIVIA_BANK) {
    assert.ok(['A', 'B', 'C', 'D'].includes(q.correctOption));
    assert.ok(q.question.length > 10);
    assert.ok(q.funFact.length > 10);
    const haystack = `${q.category} ${q.question} ${q.options.A} ${q.options.B} ${q.options.C} ${q.options.D} ${q.funFact}`;
    assert.equal(/\busaa\b/i.test(haystack), false, `Unexpected USAA reference in ${q.id}`);
  }

  assert.equal(HOLIDAY_DRAWING_BANK.length, 125);
  assert.equal(new Set(HOLIDAY_DRAWING_BANK.map((d) => d.id)).size, 125);
  for (const d of HOLIDAY_DRAWING_BANK) {
    assert.ok(d.prompt.length > 0);
    assert.ok(d.acceptedAliases.length > 0);
    const haystack = `${d.prompt} ${d.acceptedAliases.join(' ')}`;
    assert.equal(/\busaa\b/i.test(haystack), false, `Unexpected USAA reference in ${d.id}`);
  }
});

test('selectNextUnusedIds avoids repeats and wraps cleanly when exhausted', () => {
  const bank = ['a', 'b', 'c', 'd', 'e'];
  const first = selectNextUnusedIds(bank, ['a', 'b'], 3, () => 0);
  assert.deepEqual(first.selected.sort(), ['c', 'd', 'e']);
  assert.equal(first.nextUsed.length, 5);

  const wrapped = selectNextUnusedIds(bank, ['a', 'b', 'c', 'd'], 3, () => 0);
  assert.equal(wrapped.selected.length, 3);
  assert.ok(wrapped.selected.includes('e'));
  assert.equal(new Set(wrapped.selected).size, 3);
});

test('buildInterleavedGamePlan enforces randomized 2-to-5 trivia spacing between every pair of drawings', () => {
  const configs = [
    { trivia: 10, drawings: 3 },
    { trivia: 15, drawings: 5 },
    { trivia: 25, drawings: 11 },
    { trivia: 38, drawings: 11 },
    { trivia: 46, drawings: 11 },
    { trivia: 50, drawings: 12 },
  ];

  // Deterministic seeded PRNG for reproducible tests
  let seed = 421225;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const observedGaps = new Set<number>();

  for (const cfg of configs) {
    const triviaIds = Array.from({ length: cfg.trivia }, (_, i) => `q${i + 1}`);
    const drawingIds = Array.from({ length: cfg.drawings }, (_, i) => `d${i + 1}`);

    for (let trial = 0; trial < 25; trial += 1) {
      const plan = buildInterleavedGamePlan(triviaIds, drawingIds, rng);
      assert.equal(plan.length, cfg.trivia + cfg.drawings);
      assert.equal(plan[0].type, 'TRIVIA');
      assert.equal(plan.filter((r) => r.type === 'TRIVIA').length, cfg.trivia);
      assert.equal(plan.filter((r) => r.type === 'DRAWING').length, cfg.drawings);

      const drawingPositions = plan
        .map((r, idx) => (r.type === 'DRAWING' ? idx : -1))
        .filter((idx) => idx >= 0);

      assert.equal(drawingPositions.length, cfg.drawings);
      for (let i = 1; i < drawingPositions.length; i += 1) {
        const triviaBetween = drawingPositions[i] - drawingPositions[i - 1] - 1;
        assert.ok(
          triviaBetween >= 2 && triviaBetween <= 5,
          `Expected 2..5 trivia between drawings for ${cfg.trivia}T/${cfg.drawings}D, got ${triviaBetween}`
        );
        observedGaps.add(triviaBetween);
      }
    }
  }

  // Confirm all 4 gap values (2, 3, 4, 5) actually occur randomly
  assert.deepEqual([...observedGaps].sort(), [2, 3, 4, 5]);
});

test('isGuessAutoMatch handles articles, punctuation, plurals, holiday prefixes, aliases, and 2-letter typos', () => {
  assert.equal(isGuessAutoMatch('a candy cane!', 'Candy Cane', ['candycane', 'candy canes']), true);
  assert.equal(isGuessAutoMatch('Candy Canes', 'Candy Cane', ['candycane']), true);
  assert.equal(isGuessAutoMatch("Santa's Sleigh", 'Sleigh', ['santas sleigh', 'sled']), true);
  assert.equal(isGuessAutoMatch('Christmas Sleigh', 'Sleigh', ['sled']), true);
  assert.equal(isGuessAutoMatch('Holiday Pumpkin Pie', 'Pumpkin Pie', []), true);
  assert.equal(isGuessAutoMatch('The Frosty', 'Snowman', ['frosty', 'frosty the snowman']), true);
  assert.equal(isGuessAutoMatch('gingerbread', 'Gingerbread Man', ['gingerbread']), true);

  // 2-letter misspelling tolerance on 5+ character prompts
  assert.equal(isGuessAutoMatch('mistlto', 'Mistletoe', []), true);
  assert.equal(isGuessAutoMatch('nutcrakr', 'Nutcracker', []), true);
  assert.equal(isGuessAutoMatch('snwmn', 'Snowman', []), true);
  assert.equal(isGuessAutoMatch('gingerbredd', 'Gingerbread Man', ['gingerbread']), true);
  assert.equal(isGuessAutoMatch('coel', 'Coal', []), true);

  // Unrelated guesses must still be rejected
  assert.equal(isGuessAutoMatch('Santa Claus', 'Reindeer', ['rudolph']), false);
  assert.equal(isGuessAutoMatch('Tree', 'Snowman', ['frosty']), false);
  assert.equal(isGuessAutoMatch('', 'Snowman', ['frosty']), false);
  assert.equal(levenshteinDistance('mistletoe', 'mistlto'), 2);
});

test('recommended trivia count and estimated duration scale cleanly for 11 players', () => {
  assert.equal(getRecommendedTriviaForDrawingCount(11), 34);
  const briskMinutes = estimateMatchDurationMinutes(34, 11, 30, 60, 30);
  const relaxedMinutes = estimateMatchDurationMinutes(34, 11, 60, 90, 60);
  assert.ok(briskMinutes < relaxedMinutes);
  assert.ok(briskMinutes >= 20 && briskMinutes <= 45);
});

test('formatScore, formatCountdown, and formatDurationSetting format accurately', () => {
  assert.equal(formatScore(0), '0');
  assert.equal(formatScore(110), '110');
  assert.equal(formatScore(1450), '1,450');
  assert.equal(formatScore(2333.4), '2,333');

  assert.equal(formatCountdown(90), '1:30');
  assert.equal(formatCountdown(60), '1:00');
  assert.equal(formatCountdown(9), '9s');
  assert.equal(formatDurationSetting(0), '0s (Skip)');
  assert.equal(formatDurationSetting(90), '1m 30s');
  assert.equal(formatDurationSetting(120), '2m');
});

test('computeArtistDrawingPoints scales fairly across 4, 8, and 11-player rooms with 75% full credit and +10 sweep', () => {
  // 4 players (3 guessers)
  assert.deepEqual(computeArtistDrawingPoints(0, 3), { points: 0, isFullSweep: false });
  assert.deepEqual(computeArtistDrawingPoints(1, 3), { points: 45, isFullSweep: false });
  assert.deepEqual(computeArtistDrawingPoints(2, 3), { points: 90, isFullSweep: false });
  assert.deepEqual(computeArtistDrawingPoints(3, 3), { points: 110, isFullSweep: true });

  // 8 players (7 guessers)
  assert.deepEqual(computeArtistDrawingPoints(4, 7), { points: 75, isFullSweep: false });
  assert.deepEqual(computeArtistDrawingPoints(6, 7), { points: 100, isFullSweep: false });
  assert.deepEqual(computeArtistDrawingPoints(7, 7), { points: 110, isFullSweep: true });

  // 11 players (10 guessers)
  assert.deepEqual(computeArtistDrawingPoints(5, 10), { points: 65, isFullSweep: false });
  assert.deepEqual(computeArtistDrawingPoints(8, 10), { points: 100, isFullSweep: false });
  assert.deepEqual(computeArtistDrawingPoints(10, 10), { points: 110, isFullSweep: true });
});

test('computeTriviaRoundScores awards +100 correct and +10 fastest server timestamp', () => {
  const players = [
    makePlayer({ uid: 'p1', currentTriviaAnswer: 'B', currentTriviaAnsweredAt: 5000 }),
    makePlayer({ uid: 'p2', currentTriviaAnswer: 'B', currentTriviaAnsweredAt: 3200 }),
    makePlayer({ uid: 'p3', currentTriviaAnswer: 'A', currentTriviaAnsweredAt: 2000 }),
  ];

  const result = computeTriviaRoundScores(players, 'B', { p1: 200, p2: 100, p3: 300 });
  assert.equal(result.fastestPlayerId, 'p2');
  assert.equal(result.updatedScores.p1, 300);
  assert.equal(result.updatedScores.p2, 210);
  assert.equal(result.updatedScores.p3, 300);
});

test('computeDrawingRoundScores computes guesser +100, artist 100-pt curve, sweep bonus, and host override recalculation', () => {
  const baseScores = { artist: 200, g1: 100, g2: 100, g3: 0 };
  const players = [
    makePlayer({ uid: 'artist', score: 200 }),
    makePlayer({ uid: 'g1', score: 100, currentGuess: 'a snowman', guessCorrectOverride: 'auto' }),
    makePlayer({ uid: 'g2', score: 100, currentGuess: 'frosty guy', guessCorrectOverride: 'auto' }),
    makePlayer({ uid: 'g3', score: 0, currentGuess: 'tree', guessCorrectOverride: 'auto' }),
  ];

  const autoRes = computeDrawingRoundScores(
    players,
    'artist',
    ['g1', 'g2', 'g3'],
    'Snowman',
    ['frosty'],
    baseScores
  );
  assert.deepEqual(autoRes.correctGuesserIds, ['g1']);
  assert.equal(autoRes.artistPointsEarned, 45);
  assert.equal(autoRes.isFullSweep, false);
  assert.equal(autoRes.updatedScores.artist, 245);
  assert.equal(autoRes.updatedScores.g1, 200);
  assert.equal(autoRes.updatedScores.g2, 100);

  // Host overrides g2 to 'correct' -> deterministic recalc from baseScores
  const overriddenPlayers = players.map((p) =>
    p.uid === 'g2' ? { ...p, guessCorrectOverride: 'correct' as const } : p
  );
  const overrideRes = computeDrawingRoundScores(
    overriddenPlayers,
    'artist',
    ['g1', 'g2', 'g3'],
    'Snowman',
    ['frosty'],
    baseScores
  );
  assert.deepEqual(overrideRes.correctGuesserIds, ['g1', 'g2']);
  assert.equal(overrideRes.artistPointsEarned, 90);
  assert.equal(overrideRes.isFullSweep, false);
  assert.equal(overrideRes.updatedScores.artist, 290);
  assert.equal(overrideRes.updatedScores.g2, 200);

  // All 3 correct -> Full-Room Sweep (+110 pts)
  const sweepPlayers = overriddenPlayers.map((p) =>
    p.uid === 'g3' ? { ...p, guessCorrectOverride: 'correct' as const } : p
  );
  const sweepRes = computeDrawingRoundScores(
    sweepPlayers,
    'artist',
    ['g1', 'g2', 'g3'],
    'Snowman',
    ['frosty'],
    baseScores
  );
  assert.equal(sweepRes.artistPointsEarned, 110);
  assert.equal(sweepRes.isFullSweep, true);
  assert.equal(sweepRes.updatedScores.artist, 310);
});

test('computeRankedStandings produces competition ties 1, T2, T2, 4', () => {
  const players = [
    makePlayer({ uid: 'p1', name: 'A', score: 500, joinedAt: 10 }),
    makePlayer({ uid: 'p2', name: 'B', score: 310, joinedAt: 20 }),
    makePlayer({ uid: 'p3', name: 'C', score: 310, joinedAt: 30 }),
    makePlayer({ uid: 'p4', name: 'D', score: 100, joinedAt: 40 }),
  ];

  const standings = computeRankedStandings(players, { p1: 400, p2: 200, p3: 310, p4: 100 });
  assert.deepEqual(
    standings.map((s) => s.rankLabel),
    ['1', 'T2', 'T2', '4']
  );
  assert.deepEqual(
    standings.map((s) => s.ordinalLabel),
    ['1st', 'T-2nd', 'T-2nd', '4th']
  );
  assert.equal(standings[0].roundDelta, 100);
  assert.equal(standings[1].roundDelta, 110);
});

test('pickFairNextArtist avoids repeats until full rotation completes', () => {
  const players = [
    makePlayer({ uid: 'p1', connected: true }),
    makePlayer({ uid: 'p2', connected: true }),
    makePlayer({ uid: 'p3', connected: true }),
  ];
  const r1 = pickFairNextArtist(players, ['p1', 'p2'], undefined, () => 0);
  assert.equal(r1.artistId, 'p3');
  assert.equal(r1.nextDrawnPlayerIds.length, 3);

  const r2 = pickFairNextArtist(players, ['p1', 'p2', 'p3'], 'p3', () => 0);
  assert.notEqual(r2.artistId, 'p3');
  assert.equal(r2.nextDrawnPlayerIds.length, 1);
});

test('formatGuestDisplayName disambiguates duplicate first names and snapTriviaSliderValue snaps cleanly', () => {
  const roster = [
    { name: 'Alex Miller' },
    { name: 'Alex Hallauer' },
    { name: 'Jamie Chen' },
  ];
  assert.equal(formatGuestDisplayName(roster[0], roster), 'Alex M.');
  assert.equal(formatGuestDisplayName(roster[1], roster), 'Alex H.');
  assert.equal(formatGuestDisplayName(roster[2], roster), 'Jamie');

  assert.equal(snapTriviaSliderValue(1), 1);
  assert.equal(snapTriviaSliderValue(4), 5);
  assert.equal(snapTriviaSliderValue(12), 10);
  assert.equal(snapTriviaSliderValue(50), 50);
});

test('buildFinaleRevealSchedule reveals players strictly from last place to 1st place with drumrolls', () => {
  const players = [
    makePlayer({ uid: 'p1', name: 'Champ', score: 1200, joinedAt: 1 }),
    makePlayer({ uid: 'p2', name: 'RunnerUp', score: 1000, joinedAt: 2 }),
    makePlayer({ uid: 'p3', name: 'Third', score: 850, joinedAt: 3 }),
    makePlayer({ uid: 'p4', name: 'Fourth', score: 600, joinedAt: 4 }),
  ];
  const standings = computeRankedStandings(players);
  const schedule = buildFinaleRevealSchedule(standings);

  assert.equal(schedule.steps[0].kind, 'INTRO_DRUMROLL');
  const cardSteps = schedule.steps.filter(
    (s) => s.kind === 'RANK_CARD' || s.kind === 'CHAMPION_CARD'
  );
  assert.deepEqual(
    cardSteps.map((s) => s.standing?.player.name),
    ['Fourth', 'Third', 'RunnerUp', 'Champ']
  );

  // Pre-champion suspense drumroll immediately precedes Champion card
  const champDrumrollIdx = schedule.steps.findIndex((s) => s.kind === 'CHAMPION_DRUMROLL');
  assert.ok(champDrumrollIdx > 0);
  assert.equal(schedule.steps[champDrumrollIdx + 1].kind, 'CHAMPION_CARD');
  assert.equal(schedule.championRevealAtMs, schedule.steps[champDrumrollIdx + 1].startMs);

  // Active step lookups work at start, middle, and finish
  assert.equal(getActiveFinaleStep(schedule, 100)?.kind, 'INTRO_DRUMROLL');
  assert.equal(getActiveFinaleStep(schedule, schedule.championRevealAtMs + 100)?.kind, 'CHAMPION_CARD');
  assert.equal(getActiveFinaleStep(schedule, schedule.totalDurationMs), null);
});

test('evaluateJingleBellTrigger plays guaranteed festive milestones and enforces ambient cooldowns', () => {
  let state = createInitialJingleDirectorState();

  // 1st guest joining lobby gets a warm welcome light jingle
  let res = evaluateJingleBellTrigger({ type: 'GUEST_JOINED', playerCount: 1 }, state, 10_000);
  assert.equal(res.play, 'light');
  state = res.nextState;

  // 2nd guest stays quiet
  res = evaluateJingleBellTrigger({ type: 'GUEST_JOINED', playerCount: 2 }, state, 12_000);
  assert.equal(res.play, null);
  state = res.nextState;

  // 4th guest after cooldown gets a milestone light jingle
  res = evaluateJingleBellTrigger({ type: 'GUEST_JOINED', playerCount: 4 }, state, 20_000);
  assert.equal(res.play, 'light');
  state = res.nextState;

  // Ambient round start respects cooldown + minimum 2 transitions spacing
  res = evaluateJingleBellTrigger({ type: 'ROUND_START' }, state, 25_000, () => 0);
  assert.equal(res.play, null);
  state = res.nextState;

  res = evaluateJingleBellTrigger(
    { type: 'ROUND_START' },
    state,
    25_000 + JINGLE_AMBIENT_COOLDOWN_MS,
    () => 0
  );
  // Only 1 transition had passed before this call, so still held back
  assert.equal(res.play, null);
  state = res.nextState;

  // Now both cooldown and 2-transition spacing are clear -> plays light!
  res = evaluateJingleBellTrigger(
    { type: 'MIDGAME_LEADERBOARD' },
    state,
    25_000 + JINGLE_AMBIENT_COOLDOWN_MS + 5_000,
    () => 0.1
  );
  assert.equal(res.play, 'light');
  state = res.nextState;

  // Guaranteed drawing sweep always fires flourish even during ambient cooldown
  res = evaluateJingleBellTrigger(
    { type: 'DRAWING_SWEEP' },
    state,
    25_000 + JINGLE_AMBIENT_COOLDOWN_MS + 7_000
  );
  assert.equal(res.play, 'flourish');
  state = res.nextState;

  // Perfect trivia room requires >= 3 players
  assert.equal(
    evaluateJingleBellTrigger({ type: 'TRIVIA_PERFECT_ROOM', playerCount: 2 }, state, 90_000).play,
    null
  );
  assert.equal(
    evaluateJingleBellTrigger({ type: 'TRIVIA_PERFECT_ROOM', playerCount: 4 }, state, 90_000).play,
    'cheer'
  );
});

test('computeAudioFadeVolume smoothly eases lobby music fade-in, fade-out, and clamps bounds', () => {
  assert.equal(LOBBY_MUSIC_SRC, '/assets/aistudio/HPCAmbiance_974b25f2.mp3');

  // Fade-in starts at 0, increases monotonically, and lands at target volume
  const v0 = computeAudioFadeVolume(0, LOBBY_MUSIC_TARGET_VOLUME, 0, LOBBY_MUSIC_FADE_IN_MS);
  const vMid = computeAudioFadeVolume(
    0,
    LOBBY_MUSIC_TARGET_VOLUME,
    LOBBY_MUSIC_FADE_IN_MS / 2,
    LOBBY_MUSIC_FADE_IN_MS
  );
  const vEnd = computeAudioFadeVolume(
    0,
    LOBBY_MUSIC_TARGET_VOLUME,
    LOBBY_MUSIC_FADE_IN_MS,
    LOBBY_MUSIC_FADE_IN_MS
  );
  assert.equal(v0, 0);
  assert.ok(vMid > 0 && vMid < LOBBY_MUSIC_TARGET_VOLUME);
  assert.equal(vEnd, LOBBY_MUSIC_TARGET_VOLUME);

  // Fade-out glides smoothly down to 0
  const outMid = computeAudioFadeVolume(
    LOBBY_MUSIC_TARGET_VOLUME,
    0,
    LOBBY_MUSIC_FADE_OUT_MS / 2,
    LOBBY_MUSIC_FADE_OUT_MS
  );
  const outEnd = computeAudioFadeVolume(
    LOBBY_MUSIC_TARGET_VOLUME,
    0,
    LOBBY_MUSIC_FADE_OUT_MS,
    LOBBY_MUSIC_FADE_OUT_MS
  );
  assert.ok(outMid > 0 && outMid < LOBBY_MUSIC_TARGET_VOLUME);
  assert.equal(outEnd, 0);

  // Clamping & zero-duration edge cases
  assert.equal(computeAudioFadeVolume(-0.5, 1.5, 500, 0), 1);
  assert.equal(computeAudioFadeVolume(0.4, 0, -100, 1000), 0.4);
});

test('resolvePublicAssetUrl handles root and GitHub Pages subpath base URLs cleanly', () => {
  assert.equal(
    resolvePublicAssetUrl(CREST_ASSET_PATH, '/'),
    '/assets/aistudio/1798241148386_cba3f6a9.jpg'
  );
  assert.equal(
    resolvePublicAssetUrl(LOBBY_MUSIC_ASSET_PATH, '/family-holiday-funtimes/'),
    '/family-holiday-funtimes/assets/aistudio/HPCAmbiance_974b25f2.mp3'
  );
  assert.equal(
    resolvePublicAssetUrl(`/${CREST_ASSET_PATH}`, '/family-holiday-funtimes'),
    '/family-holiday-funtimes/assets/aistudio/1798241148386_cba3f6a9.jpg'
  );
});


