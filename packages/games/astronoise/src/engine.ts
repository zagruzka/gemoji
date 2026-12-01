import {
  shuffle,
  type GameActionResult,
  type GameInitContext,
  type GameResult,
} from "@gemoji/game-core";
import type { ChatChannel, Player } from "@gemoji/shared";
import type { AstronoiseAction } from "./actions";
import {
  applyGlyphPress,
  createAlienGlyphsPuzzle,
  getAlienGlyphsModifiersForOccurrence,
} from "./glyphs";
import {
  applyMazeStep,
  createMazePuzzle,
  getMazeModifiersForOccurrence,
} from "./maze";
import type {
  AstronoiseConfig,
  AstronoiseDurationPreset,
  AstronoiseLogEntry,
  AstronoiseLogKind,
  AstronoiseModuleType,
  AstronoisePlayerInternal,
  AstronoisePlayerView,
  AstronoiseState,
  AstronoiseSummary,
  MyPuzzleView,
  PenaltyEvent,
  SectorLeaderboardEntry,
  SectorRecord,
  SquadAccent,
  SquadInternal,
  SquadProgressPublic,
  SquadRole,
} from "./state";

export const SECTOR_PREP_DURATION_MS = 3_500;

export const BASE_SECTOR_TIME_MS: Record<AstronoiseModuleType, number> = {
  MAZE: 50_000,
  ALIEN_GLYPHS: 45_000,
};

export const PENALTY_MS: Record<AstronoiseModuleType, number> = {
  MAZE: 5_000,
  ALIEN_GLYPHS: 3_000,
};

export const DURATION_PRESET_MULTIPLIER: Record<AstronoiseDurationPreset, number> = {
  practice: 0,
  relaxed: 1.3,
  normal: 1.0,
  panic: 0.75,
};

export const MODULE_NAMES: Record<AstronoiseModuleType, string> = {
  MAZE: "Maze Navigation",
  ALIEN_GLYPHS: "Alien Glyphs",
};

/**
 * Unique fantasy squad names (non-English) designed to be shouted aloud during blind pairing.
 */
export const WEIRD_SQUAD_NAMES: readonly string[] = [
  "Zorvath",
  "Kaeloria",
  "Vexilora",
  "Drakmor",
  "Sylphira",
  "Morgulon",
  "Thalorix",
  "Quorath",
  "Nyxalor",
  "Zyphera",
  "Gorvok",
  "Veldrin",
  "Xaldris",
  "Brazul",
  "Ophirion",
  "Kravos",
  "Lunaris",
  "Aethelon",
  "Vorathis",
  "Rhyzoka",
  "Ulthrak",
  "Faelorn",
  "Zelgath",
  "Myrkalon",
];

const SQUAD_ACCENTS: readonly SquadAccent[] = ["cyan", "amber", "violet", "emerald"];

export function calculateSectorDurationMs(
  moduleType: AstronoiseModuleType,
  preset: AstronoiseDurationPreset,
): number {
  if (preset === "practice") return 0;
  const base = BASE_SECTOR_TIME_MS[moduleType];
  const mult = DURATION_PRESET_MULTIPLIER[preset];
  return Math.round((base * mult) / 1000) * 1000;
}

export function buildSectorSchedule(
  config: AstronoiseConfig,
  rng: () => number,
): AstronoiseModuleType[] {
  const total = config.totalSectors;
  if (config.moduleFilter === "maze") {
    return Array.from({ length: total }, () => "MAZE");
  }
  if (config.moduleFilter === "alien_glyphs") {
    return Array.from({ length: total }, () => "ALIEN_GLYPHS");
  }
  const first: AstronoiseModuleType = rng() < 0.5 ? "MAZE" : "ALIEN_GLYPHS";
  const second: AstronoiseModuleType = first === "MAZE" ? "ALIEN_GLYPHS" : "MAZE";
  return Array.from({ length: total }, (_, idx) => (idx % 2 === 0 ? first : second));
}

export function getModuleOccurrenceAtSector(
  schedule: AstronoiseModuleType[],
  sector: number,
): number {
  const target = schedule[sector - 1] ?? "MAZE";
  let count = 0;
  for (let i = 0; i < sector && i < schedule.length; i++) {
    if (schedule[i] === target) count++;
  }
  return Math.max(1, count);
}

export function getActiveModifierLabels(
  moduleType: AstronoiseModuleType,
  occurrence: number,
): string[] {
  if (moduleType === "MAZE") {
    const mods = getMazeModifiersForOccurrence(occurrence);
    const labels: string[] = [];
    if (mods.gridSize === 6) labels.push("Grid 6×6");
    if (mods.rotateEvery5) labels.push("Rotasi 90° / 5 Langkah");
    if (mods.invertedControls) labels.push("Kontrol Terbalik");
    return labels;
  }

  const mods = getAlienGlyphsModifiersForOccurrence(occurrence);
  const labels: string[] = [];
  if (mods.columnCount === 4) labels.push("4 Kolom · 8 Simbol");
  if (mods.rotatedGlyphs) labels.push("Simbol Terputar");
  if (mods.shuffleOnPress) labels.push("Simbol Teracak");
  return labels;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function assignSquadsForSector(
  playerIds: string[],
  moduleType: AstronoiseModuleType,
  occurrence: number,
  previousRoles: Record<string, SquadRole>,
  previousPairs: string[],
  rng: () => number,
): {
  squads: SquadInternal[];
  roles: Record<string, SquadRole>;
  pairs: string[];
} {
  const squadCount = Math.max(1, Math.floor(playerIds.length / 2));

  // Prioritize previous ACTORs to become INSTRUCTORs so roles swap evenly every sector
  const prevActors = shuffle(
    playerIds.filter((id) => previousRoles[id] === "ACTOR"),
    rng,
  );
  const prevUnassigned = shuffle(
    playerIds.filter((id) => previousRoles[id] === undefined),
    rng,
  );
  const prevInstructors = shuffle(
    playerIds.filter((id) => previousRoles[id] === "INSTRUCTOR"),
    rng,
  );

  const orderedPool = [...prevActors, ...prevUnassigned, ...prevInstructors];
  const instructors = shuffle(orderedPool.slice(0, squadCount), rng);
  const actorPool = orderedPool.slice(squadCount);

  // Pick an actor assignment that minimizes repeat pairs from the previous sector
  const prevPairSet = new Set(previousPairs);
  let bestActors = shuffle([...actorPool], rng);
  let bestRepeatScore = Number.POSITIVE_INFINITY;

  const attempts = squadCount > 1 ? 12 : 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const candidate = shuffle([...actorPool], rng);
    let repeatScore = 0;
    for (let i = 0; i < squadCount; i++) {
      const instId = instructors[i]!;
      const actId = candidate[i]!;
      if (prevPairSet.has(pairKey(instId, actId))) repeatScore += 2;
    }
    if (candidate.length > squadCount) {
      const extraActor = candidate[squadCount]!;
      const extraSquadIdx = squadCount - 1;
      if (prevPairSet.has(pairKey(instructors[extraSquadIdx]!, extraActor))) repeatScore += 1;
      if (prevPairSet.has(pairKey(candidate[extraSquadIdx]!, extraActor))) repeatScore += 1;
    }
    if (repeatScore < bestRepeatScore) {
      bestRepeatScore = repeatScore;
      bestActors = candidate;
      if (repeatScore === 0) break;
    }
  }

  // Distribute extra actor (for odd player count) to a random squad for fairness
  const extraSquadIndex = bestActors.length > squadCount ? Math.floor(rng() * squadCount) : -1;
  const extraActorId = bestActors.length > squadCount ? bestActors[squadCount]! : null;

  const roles: Record<string, SquadRole> = {};
  const pairs: string[] = [];
  const squads: SquadInternal[] = [];
  const pickedNames = shuffle([...WEIRD_SQUAD_NAMES], rng).slice(0, squadCount);
  const pickedAccents = shuffle([...SQUAD_ACCENTS], rng);

  for (let i = 0; i < squadCount; i++) {
    const squadName = pickedNames[i] ?? `Frekuensi #${i + 1}`;
    const squadAccent = pickedAccents[i % pickedAccents.length] ?? "cyan";
    const instructorId = instructors[i]!;
    const actorIds = [bestActors[i]!];
    if (i === extraSquadIndex && extraActorId) {
      actorIds.push(extraActorId);
    }

    roles[instructorId] = "INSTRUCTOR";
    for (const actId of actorIds) {
      roles[actId] = "ACTOR";
      pairs.push(pairKey(instructorId, actId));
    }
    if (actorIds.length === 2) {
      pairs.push(pairKey(actorIds[0]!, actorIds[1]!));
    }

    const puzzle =
      moduleType === "MAZE"
        ? createMazePuzzle(actorIds, occurrence, rng)
        : createAlienGlyphsPuzzle(actorIds, occurrence, rng);

    squads.push({
      id: `squad_${i + 1}`,
      name: squadName,
      accent: squadAccent,
      instructorId,
      actorIds,
      puzzle,
      completedAt: null,
      completionTimeMs: null,
      mistakes: 0,
    });
  }

  return { squads, roles, pairs };
}

const MAX_LOGS = 80;

function appendLog(
  state: AstronoiseState,
  entry: {
    kind: AstronoiseLogKind;
    squadId: string | null;
    squadName: string | null;
    message: string;
  },
  now: number,
): { logs: AstronoiseLogEntry[]; logSeq: number } {
  const nextSeq = state.logSeq + 1;
  const elapsedMs =
    state.sectorStartedAt !== null ? Math.max(0, now - state.sectorStartedAt) : 0;
  const nextEntry: AstronoiseLogEntry = {
    id: nextSeq,
    sector: state.sector,
    at: now,
    elapsedMs,
    kind: entry.kind,
    squadId: entry.squadId,
    squadName: entry.squadName,
    message: entry.message,
  };
  const nextLogs = [...state.logs, nextEntry].slice(-MAX_LOGS);
  return { logs: nextLogs, logSeq: nextSeq };
}

function buildSectorLeaderboard(squads: SquadInternal[]): SectorLeaderboardEntry[] {
  const sorted = [...squads].sort((a, b) => {
    const aDone = a.completionTimeMs !== null;
    const bDone = b.completionTimeMs !== null;
    if (aDone && !bDone) return -1;
    if (!aDone && bDone) return 1;
    if (aDone && bDone && a.completionTimeMs !== b.completionTimeMs) {
      return a.completionTimeMs! - b.completionTimeMs!;
    }
    return a.mistakes - b.mistakes;
  });

  return sorted.map((s, idx) => ({
    rank: idx + 1,
    squadId: s.id,
    squadName: s.name,
    accent: s.accent,
    instructorId: s.instructorId,
    actorIds: s.actorIds,
    completed: s.completionTimeMs !== null,
    completionTimeMs: s.completionTimeMs,
    mistakes: s.mistakes,
  }));
}

function buildSectorRecord(
  state: AstronoiseState,
  cleared: boolean,
  now: number,
): SectorRecord {
  const remainingMs =
    cleared && state.sectorEndsAt !== null ? Math.max(0, state.sectorEndsAt - now) : 0;
  const sectorMistakes = state.squads.reduce((sum, s) => sum + s.mistakes, 0);

  return {
    sector: state.sector,
    moduleType: state.moduleType,
    occurrence: state.moduleOccurrence,
    cleared,
    durationMs: state.sectorDurationMs,
    remainingMs,
    totalMistakes: sectorMistakes,
    leaderboard: buildSectorLeaderboard(state.squads),
  };
}

function buildGameOverResult(
  state: AstronoiseState,
  victory: boolean,
  finalRecord: SectorRecord,
): GameActionResult<AstronoiseState> {
  const sectorHistory = [...state.sectorHistory, finalRecord];
  const sectorsCleared = victory ? state.config.totalSectors : Math.max(0, state.sector - 1);
  const allPlayerIds = state.players.map((p) => p.id);

  const reason = victory
    ? `Misi selesai! Semua skuad menaklukkan ${state.config.totalSectors} sektor!`
    : `Waktu habis di Sektor ${state.sector} (${MODULE_NAMES[state.moduleType]})!`;

  const summary: AstronoiseSummary = {
    victory,
    sectorsCleared,
    totalSectors: state.config.totalSectors,
    totalMistakes: state.totalMistakes,
    totalPenaltyMs: state.totalPenaltyMs,
    sectorHistory,
  };

  const winner: GameResult = {
    winnerTeam: victory ? "crew" : "noise",
    winnerPlayerIds: victory ? allPlayerIds : [],
    reason,
  };

  return {
    state: {
      ...state,
      phase: "GAME_OVER",
      phaseEndsAt: null,
      sectorEndsAt: null,
      phaseTransitionEndsAt: null,
      lastCompletedSector: finalRecord,
      sectorHistory,
      summary,
      winner,
    },
    systemMessages: [{ channel: "public", content: reason }],
  };
}

export function initAstronoise(
  players: Player[],
  config: AstronoiseConfig,
  context: GameInitContext,
): AstronoiseState {
  const rng = context.rng ?? Math.random;
  const sectorSchedule = buildSectorSchedule(config, rng);
  const moduleType = sectorSchedule[0] ?? "MAZE";
  const moduleOccurrence = getModuleOccurrenceAtSector(sectorSchedule, 1);
  const sectorDurationMs = calculateSectorDurationMs(moduleType, config.durationPreset);

  const playerIds = players.map((p) => p.id);
  const { squads, roles, pairs } = assignSquadsForSector(
    playerIds,
    moduleType,
    moduleOccurrence,
    {},
    [],
    rng,
  );

  const internalPlayers: AstronoisePlayerInternal[] = players.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    avatar: p.avatar,
    isReady: false,
    totalMistakes: 0,
    sectorsCompleted: 0,
  }));

  return {
    phase: "READY_CHECK",
    phaseEndsAt: null,
    config,
    sectorSchedule,
    sector: 1,
    moduleType,
    moduleOccurrence,
    sectorDurationMs,
    sectorStartedAt: null,
    sectorEndsAt: null,
    phaseTransitionEndsAt: null,
    squads,
    players: internalPlayers,
    previousRoles: roles,
    previousPairs: pairs,
    lastPenalty: null,
    penaltySeq: 0,
    logs: [],
    logSeq: 0,
    totalMistakes: 0,
    totalPenaltyMs: 0,
    lastCompletedSector: null,
    sectorHistory: [],
    summary: null,
    winner: null,
  };
}

export function validateAstronoiseAction(
  state: AstronoiseState,
  playerId: string,
  action: AstronoiseAction,
): string | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return "Pemain tidak ditemukan di game ini";

  switch (action.actionType) {
    case "PLAYER_READY": {
      if (state.phase !== "READY_CHECK") {
        return "Bukan fase konfirmasi kesiapan";
      }
      if (player.isReady) {
        return "Kamu sudah menekan Siap";
      }
      return null;
    }

    case "MAZE_MOVE": {
      if (state.phase !== "PLAYING") {
        return "Navigasi hanya bisa dilakukan saat sektor sedang berjalan";
      }
      if (state.moduleType !== "MAZE") {
        return "Modul aktif saat ini bukan Maze Navigation";
      }
      const squad = state.squads.find((s) => s.actorIds.includes(playerId));
      if (!squad) {
        return "Hanya Aktor yang bisa menggerakkan bidak";
      }
      if (squad.completedAt !== null) {
        return "Skuadmu sudah menyelesaikan modul ini";
      }
      if (squad.puzzle.kind !== "MAZE") {
        return "Puzzle skuad tidak sesuai";
      }
      const allowed = squad.puzzle.actorDirections[playerId] ?? [];
      if (!allowed.includes(action.data.direction)) {
        return "Tombol arah ini bukan milikmu";
      }
      return null;
    }

    case "GLYPH_PRESS": {
      if (state.phase !== "PLAYING") {
        return "Simbol hanya bisa ditekan saat sektor sedang berjalan";
      }
      if (state.moduleType !== "ALIEN_GLYPHS") {
        return "Modul aktif saat ini bukan Alien Glyphs";
      }
      const squad = state.squads.find((s) => s.actorIds.includes(playerId));
      if (!squad) {
        return "Hanya Aktor yang bisa menekan simbol";
      }
      if (squad.completedAt !== null) {
        return "Skuadmu sudah menyelesaikan modul ini";
      }
      if (squad.puzzle.kind !== "ALIEN_GLYPHS") {
        return "Puzzle skuad tidak sesuai";
      }
      const myButtons = squad.puzzle.actorButtons[playerId] ?? [];
      if (!myButtons.some((b) => b.glyphId === action.data.glyphId)) {
        return "Simbol tersebut tidak ada di layarmu";
      }
      return null;
    }
  }
}

function advanceAfterAllSquadsCompleted(
  state: AstronoiseState,
  now: number,
  rng: () => number,
): GameActionResult<AstronoiseState> {
  const completedRecord = buildSectorRecord(state, true, now);
  const sectorClearMsg =
    completedRecord.durationMs > 0
      ? `Sektor ${state.sector} selesai! (sisa ${(completedRecord.remainingMs / 1000).toFixed(1)} detik)`
      : `Sektor ${state.sector} selesai!`;
  const { logs, logSeq } = appendLog(
    state,
    {
      kind: "sector_clear",
      squadId: null,
      squadName: null,
      message: sectorClearMsg,
    },
    now,
  );
  const loggedState: AstronoiseState = { ...state, logs, logSeq };

  if (state.sector >= state.config.totalSectors) {
    return buildGameOverResult(loggedState, true, completedRecord);
  }

  const nextSector = state.sector + 1;
  const nextModule = state.sectorSchedule[nextSector - 1] ?? "MAZE";
  const nextOccurrence = getModuleOccurrenceAtSector(state.sectorSchedule, nextSector);
  const nextDurationMs = calculateSectorDurationMs(nextModule, state.config.durationPreset);

  const playerIds = state.players.map((p) => p.id);
  const { squads, roles, pairs } = assignSquadsForSector(
    playerIds,
    nextModule,
    nextOccurrence,
    state.previousRoles,
    state.previousPairs,
    rng,
  );

  const nextState: AstronoiseState = {
    ...loggedState,
    phase: "READY_CHECK",
    phaseEndsAt: null,
    sector: nextSector,
    moduleType: nextModule,
    moduleOccurrence: nextOccurrence,
    sectorDurationMs: nextDurationMs,
    sectorStartedAt: null,
    sectorEndsAt: null,
    phaseTransitionEndsAt: null,
    squads,
    players: state.players.map((p) => ({ ...p, isReady: false })),
    previousRoles: roles,
    previousPairs: pairs,
    lastCompletedSector: completedRecord,
    sectorHistory: [...state.sectorHistory, completedRecord],
  };

  return {
    state: nextState,
    systemMessages: [
      {
        channel: "public",
        content: `Sektor ${state.sector} (${MODULE_NAMES[state.moduleType]}) selesai! Pasangan & peran diacak ulang untuk Sektor ${nextSector}.`,
      },
    ],
  };
}

function applyGlobalPenalty(
  state: AstronoiseState,
  squad: SquadInternal,
  actorId: string,
  reason: string,
  updatedSquads: SquadInternal[],
  now: number,
  extraLog?: { kind: AstronoiseLogKind; message: string },
): GameActionResult<AstronoiseState> {
  const isPractice = state.config.durationPreset === "practice" || state.sectorEndsAt === null;
  const amountMs = isPractice ? 0 : PENALTY_MS[state.moduleType];
  const nextPenaltySeq = state.penaltySeq + 1;
  const finalReason = isPractice
    ? reason.replace(/\s*\(-\d+\s*(?:s|detik)\)$/, " (Latihan)")
    : reason;
  const penaltyEvent: PenaltyEvent = {
    id: nextPenaltySeq,
    at: now,
    amountMs,
    squadId: squad.id,
    squadName: squad.name,
    moduleType: state.moduleType,
    reason: finalReason,
  };

  const nextEndsAt =
    !isPractice && state.sectorEndsAt !== null
      ? Math.max(now, state.sectorEndsAt - amountMs)
      : null;

  let working: AstronoiseState = {
    ...state,
    sectorEndsAt: nextEndsAt,
    phaseEndsAt: nextEndsAt,
    squads: updatedSquads,
    players: state.players.map((p) =>
      p.id === actorId ? { ...p, totalMistakes: p.totalMistakes + 1 } : p,
    ),
    lastPenalty: penaltyEvent,
    penaltySeq: nextPenaltySeq,
    totalMistakes: state.totalMistakes + 1,
    totalPenaltyMs: state.totalPenaltyMs + amountMs,
  };

  const log1 = appendLog(
    working,
    {
      kind: "penalty",
      squadId: squad.id,
      squadName: squad.name,
      message: finalReason,
    },
    now,
  );
  working = { ...working, ...log1 };

  if (extraLog) {
    const log2 = appendLog(
      working,
      {
        kind: extraLog.kind,
        squadId: squad.id,
        squadName: squad.name,
        message: extraLog.message,
      },
      now,
    );
    working = { ...working, ...log2 };
  }

  // Timer reached 00:00 immediately from penalty -> Game Over (never in practice mode)
  if (!isPractice && nextEndsAt !== null && nextEndsAt <= now) {
    const failedRecord = buildSectorRecord(working, false, now);
    return buildGameOverResult(working, false, failedRecord);
  }

  return { state: working };
}

export function reduceAstronoise(
  state: AstronoiseState,
  playerId: string,
  action: AstronoiseAction,
  now: number,
  rng: () => number = Math.random,
): GameActionResult<AstronoiseState> {
  switch (action.actionType) {
    case "PLAYER_READY": {
      if (state.phase !== "READY_CHECK") return { state };
      const updatedPlayers = state.players.map((p) =>
        p.id === playerId ? { ...p, isReady: true } : p,
      );
      const allReady = updatedPlayers.every((p) => p.isReady);

      if (allReady) {
        const prepEndsAt = now + SECTOR_PREP_DURATION_MS;
        return {
          state: {
            ...state,
            phase: "SECTOR_PREP",
            phaseEndsAt: prepEndsAt,
            phaseTransitionEndsAt: prepEndsAt,
            players: updatedPlayers,
          },
        };
      }

      return {
        state: {
          ...state,
          players: updatedPlayers,
        },
      };
    }

    case "MAZE_MOVE": {
      if (state.phase !== "PLAYING" || state.moduleType !== "MAZE") return { state };
      if (state.sectorEndsAt !== null && now >= state.sectorEndsAt) {
        const failedRecord = buildSectorRecord(state, false, now);
        return buildGameOverResult(state, false, failedRecord);
      }

      const squad = state.squads.find((s) => s.actorIds.includes(playerId));
      if (!squad || squad.completedAt !== null || squad.puzzle.kind !== "MAZE") {
        return { state };
      }

      const stepResult = applyMazeStep(squad.puzzle, action.data.direction, now);

      if (stepResult.hitWall) {
        const updatedSquads = state.squads.map((s) =>
          s.id === squad.id
            ? { ...s, puzzle: stepResult.puzzle, mistakes: s.mistakes + 1 }
            : s,
        );
        return applyGlobalPenalty(
          state,
          squad,
          playerId,
          `Squad ${squad.name} menabrak tembok (-5 detik)`,
          updatedSquads,
          now,
          stepResult.rotated
            ? { kind: "rotate", message: `Squad ${squad.name}: peta berputar 90°` }
            : undefined,
        );
      }

      const completionTimeMs =
        stepResult.reachedFinish && state.sectorStartedAt !== null
          ? Math.max(0, now - state.sectorStartedAt)
          : null;

      const updatedSquads = state.squads.map((s) =>
        s.id === squad.id
          ? {
              ...s,
              puzzle: stepResult.puzzle,
              completedAt: stepResult.reachedFinish ? now : null,
              completionTimeMs,
            }
          : s,
      );

      const updatedPlayers = stepResult.reachedFinish
        ? state.players.map((p) =>
            p.id === squad.instructorId || squad.actorIds.includes(p.id)
              ? { ...p, sectorsCompleted: p.sectorsCompleted + 1 }
              : p,
          )
        : state.players;

      let nextState: AstronoiseState = {
        ...state,
        squads: updatedSquads,
        players: updatedPlayers,
      };

      if (stepResult.rotated) {
        const rotLog = appendLog(
          nextState,
          {
            kind: "rotate",
            squadId: squad.id,
            squadName: squad.name,
            message: `Squad ${squad.name}: peta berputar 90°`,
          },
          now,
        );
        nextState = { ...nextState, ...rotLog };
      }

      if (stepResult.reachedFinish) {
        const clearLog = appendLog(
          nextState,
          {
            kind: "squad_clear",
            squadId: squad.id,
            squadName: squad.name,
            message: `Squad ${squad.name} selesai (${((completionTimeMs ?? 0) / 1000).toFixed(1)}d)`,
          },
          now,
        );
        nextState = { ...nextState, ...clearLog };
      }

      if (stepResult.reachedFinish && updatedSquads.every((s) => s.completedAt !== null)) {
        return advanceAfterAllSquadsCompleted(nextState, now, rng);
      }

      return { state: nextState };
    }

    case "GLYPH_PRESS": {
      if (state.phase !== "PLAYING" || state.moduleType !== "ALIEN_GLYPHS") return { state };
      if (state.sectorEndsAt !== null && now >= state.sectorEndsAt) {
        const failedRecord = buildSectorRecord(state, false, now);
        return buildGameOverResult(state, false, failedRecord);
      }

      const squad = state.squads.find((s) => s.actorIds.includes(playerId));
      if (!squad || squad.completedAt !== null || squad.puzzle.kind !== "ALIEN_GLYPHS") {
        return { state };
      }

      const pressResult = applyGlyphPress(
        squad.puzzle,
        action.data.glyphId,
        squad.actorIds,
        now,
        rng,
      );

      if (pressResult.wrong) {
        const updatedSquads = state.squads.map((s) =>
          s.id === squad.id
            ? { ...s, puzzle: pressResult.puzzle, mistakes: s.mistakes + 1 }
            : s,
        );
        return applyGlobalPenalty(
          state,
          squad,
          playerId,
          `Squad ${squad.name} salah urutan simbol (-3 detik)`,
          updatedSquads,
          now,
          pressResult.shuffled
            ? { kind: "shuffle", message: `Squad ${squad.name}: posisi tombol diacak` }
            : undefined,
        );
      }

      const completionTimeMs =
        pressResult.completed && state.sectorStartedAt !== null
          ? Math.max(0, now - state.sectorStartedAt)
          : null;

      const updatedSquads = state.squads.map((s) =>
        s.id === squad.id
          ? {
              ...s,
              puzzle: pressResult.puzzle,
              completedAt: pressResult.completed ? now : null,
              completionTimeMs,
            }
          : s,
      );

      const updatedPlayers = pressResult.completed
        ? state.players.map((p) =>
            p.id === squad.instructorId || squad.actorIds.includes(p.id)
              ? { ...p, sectorsCompleted: p.sectorsCompleted + 1 }
              : p,
          )
        : state.players;

      let nextState: AstronoiseState = {
        ...state,
        squads: updatedSquads,
        players: updatedPlayers,
      };

      if (pressResult.shuffled) {
        const shufLog = appendLog(
          nextState,
          {
            kind: "shuffle",
            squadId: squad.id,
            squadName: squad.name,
            message: `Squad ${squad.name}: posisi tombol diacak`,
          },
          now,
        );
        nextState = { ...nextState, ...shufLog };
      }

      if (pressResult.completed) {
        const clearLog = appendLog(
          nextState,
          {
            kind: "squad_clear",
            squadId: squad.id,
            squadName: squad.name,
            message: `Squad ${squad.name} selesai (${((completionTimeMs ?? 0) / 1000).toFixed(1)}d)`,
          },
          now,
        );
        nextState = { ...nextState, ...clearLog };
      }

      if (pressResult.completed && updatedSquads.every((s) => s.completedAt !== null)) {
        return advanceAfterAllSquadsCompleted(nextState, now, rng);
      }

      return { state: nextState };
    }
  }
}

export function onAstronoiseTimeout(
  state: AstronoiseState,
  now: number,
): GameActionResult<AstronoiseState> {
  if (state.phase === "GAME_OVER" || state.phase === "READY_CHECK") {
    return { state };
  }

  if (state.phase === "SECTOR_PREP") {
    if (state.phaseTransitionEndsAt !== null && now < state.phaseTransitionEndsAt) {
      return { state };
    }
    const endsAt = state.sectorDurationMs > 0 ? now + state.sectorDurationMs : null;
    return {
      state: {
        ...state,
        phase: "PLAYING",
        sectorStartedAt: now,
        sectorEndsAt: endsAt,
        phaseEndsAt: endsAt,
        phaseTransitionEndsAt: null,
        players: state.players.map((p) => ({ ...p, isReady: false })),
      },
    };
  }

  // PLAYING phase -> global timer expired -> Game Over!
  if (state.sectorEndsAt !== null && now >= state.sectorEndsAt) {
    const failedRecord = buildSectorRecord(state, false, now);
    return buildGameOverResult(state, false, failedRecord);
  }

  return { state };
}

function buildSquadProgressPublic(
  squad: SquadInternal,
  revealName: boolean,
): SquadProgressPublic {
  const actorCount = squad.actorIds.length;
  const memberCount = 1 + actorCount;
  const compositionLabel: "1+1" | "1+2" = actorCount >= 2 ? "1+2" : "1+1";
  const displayName = revealName ? squad.name : "";

  if (squad.completedAt !== null) {
    const sec = ((squad.completionTimeMs ?? 0) / 1000).toFixed(1);
    return {
      id: squad.id,
      name: displayName,
      accent: squad.accent,
      memberCount,
      actorCount,
      compositionLabel,
      completed: true,
      completionTimeMs: squad.completionTimeMs,
      mistakes: squad.mistakes,
      progressLabel: `Selesai ${sec}d`,
      progressRatio: 1,
    };
  }

  if (squad.puzzle.kind === "MAZE") {
    const steps = squad.puzzle.stepCount;
    return {
      id: squad.id,
      name: displayName,
      accent: squad.accent,
      memberCount,
      actorCount,
      compositionLabel,
      completed: false,
      completionTimeMs: null,
      mistakes: squad.mistakes,
      progressLabel: steps === 0 ? "Mulai navigasi" : `${steps} langkah`,
      progressRatio: Math.min(0.85, steps / (squad.puzzle.modifiers.gridSize * 2.5)),
    };
  }

  const entered = squad.puzzle.enteredSequence.length;
  const total = squad.puzzle.modifiers.sequenceLength;
  return {
    id: squad.id,
    name: displayName,
    accent: squad.accent,
    memberCount,
    actorCount,
    compositionLabel,
    completed: false,
    completionTimeMs: null,
    mistakes: squad.mistakes,
    progressLabel: `${entered}/${total} Simbol`,
    progressRatio: total > 0 ? entered / total : 0,
  };
}

function buildMyPuzzleView(
  squad: SquadInternal,
  playerId: string,
  role: SquadRole,
): MyPuzzleView {
  if (squad.puzzle.kind === "MAZE") {
    if (role === "INSTRUCTOR") {
      return {
        kind: "MAZE",
        role: "INSTRUCTOR",
        modifiers: squad.puzzle.modifiers,
        cells: squad.puzzle.cells,
        finish: squad.puzzle.finish,
        stepCount: squad.puzzle.stepCount,
        rotationCount: squad.puzzle.rotationCount,
        lastRotatedAt: squad.puzzle.lastRotatedAt,
      };
    }
    return {
      kind: "MAZE",
      role: "ACTOR",
      modifiers: squad.puzzle.modifiers,
      piece: squad.puzzle.piece,
      allowedDirections: squad.puzzle.actorDirections[playerId] ?? [],
      stepCount: squad.puzzle.stepCount,
      rotationCount: squad.puzzle.rotationCount,
      lastRotatedAt: squad.puzzle.lastRotatedAt,
    };
  }

  if (role === "INSTRUCTOR") {
    return {
      kind: "ALIEN_GLYPHS",
      role: "INSTRUCTOR",
      modifiers: squad.puzzle.modifiers,
      columns: squad.puzzle.columns,
      enteredCount: squad.puzzle.enteredSequence.length,
    };
  }

  return {
    kind: "ALIEN_GLYPHS",
    role: "ACTOR",
    modifiers: squad.puzzle.modifiers,
    myButtons: squad.puzzle.actorButtons[playerId] ?? [],
    enteredSequence: squad.puzzle.enteredSequence,
    lastShuffleAt: squad.puzzle.lastShuffleAt,
  };
}

export function getAstronoisePlayerView(
  state: AstronoiseState,
  playerId: string,
  now: number = Date.now(),
): AstronoisePlayerView {
  const mePlayer = state.players.find((p) => p.id === playerId);
  const mySquad =
    state.squads.find(
      (s) => s.instructorId === playerId || s.actorIds.includes(playerId),
    ) ?? null;

  const myRole: SquadRole | null = mySquad
    ? mySquad.instructorId === playerId
      ? "INSTRUCTOR"
      : "ACTOR"
    : null;

  const revealSquadNames = state.phase === "PLAYING" || state.phase === "GAME_OVER";

  // Only reveal puzzle data during PLAYING phase so players cannot peek before countdown finishes
  const myPuzzle: MyPuzzleView | null =
    state.phase === "PLAYING" && mySquad && myRole && mySquad.completedAt === null
      ? buildMyPuzzleView(mySquad, playerId, myRole)
      : null;

  const squadsPublic = state.squads.map((s) => buildSquadProgressPublic(s, revealSquadNames));
  const completedSquadCount = squadsPublic.filter((s) => s.completed).length;

  return {
    phase: state.phase,
    config: state.config,
    sector: state.sector,
    totalSectors: state.config.totalSectors,
    moduleType: state.moduleType,
    moduleOccurrence: state.moduleOccurrence,
    activeModifierLabels: getActiveModifierLabels(state.moduleType, state.moduleOccurrence),
    sectorDurationMs: state.sectorDurationMs,
    sectorStartedAt: state.sectorStartedAt,
    sectorEndsAt: state.sectorEndsAt,
    phaseTransitionEndsAt: state.phaseTransitionEndsAt,
    serverNow: now,
    lastPenalty: state.lastPenalty,
    logs: state.logs,
    completedSquadCount,
    totalSquadCount: squadsPublic.length,
    squads: squadsPublic,
    players: state.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatar: p.avatar,
      isReady: p.isReady,
      totalMistakes: p.totalMistakes,
      sectorsCompleted: p.sectorsCompleted,
    })),
    me: {
      id: playerId,
      isReady: mePlayer?.isReady ?? false,
      squadId: mySquad?.id ?? null,
      squadName: revealSquadNames ? (mySquad?.name ?? null) : null,
      squadAccent: revealSquadNames ? (mySquad?.accent ?? null) : null,
      squadComposition: mySquad
        ? mySquad.actorIds.length >= 2
          ? "1+2"
          : "1+1"
        : null,
      role: revealSquadNames ? myRole : null,
      squadCompleted: mySquad?.completedAt !== null && mySquad !== null,
      squadCompletionTimeMs: mySquad?.completionTimeMs ?? null,
      squadMistakes: mySquad?.mistakes ?? 0,
      puzzle: myPuzzle,
    },
    lastCompletedSector: state.lastCompletedSector,
    summary: state.summary,
    winner: state.winner,
  };
}

export function getAstronoiseChatChannels(
  state: AstronoiseState,
  playerId: string,
): ChatChannel[] {
  if (state.phase === "GAME_OVER") return ["public", "lobby"];
  const exists = state.players.some((p) => p.id === playerId);
  return exists ? ["public"] : [];
}
