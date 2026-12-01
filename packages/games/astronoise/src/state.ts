import type { BaseGameState, GameResult } from "@gemoji/game-core";
import type { AvatarId } from "@gemoji/shared";
import { z } from "zod";
import type { MazeDirection } from "./actions";

export const AstronoiseModuleTypeSchema = z.enum(["MAZE", "ALIEN_GLYPHS"]);
export type AstronoiseModuleType = z.infer<typeof AstronoiseModuleTypeSchema>;

export const AstronoiseModuleFilterSchema = z.enum(["all", "maze", "alien_glyphs"]);
export type AstronoiseModuleFilter = z.infer<typeof AstronoiseModuleFilterSchema>;

export const AstronoiseDurationPresetSchema = z.enum(["practice", "relaxed", "normal", "panic"]);
export type AstronoiseDurationPreset = z.infer<typeof AstronoiseDurationPresetSchema>;

export const AstronoiseTotalSectorsSchema = z.union([z.literal(3), z.literal(5), z.literal(7)]);
export type AstronoiseTotalSectors = z.infer<typeof AstronoiseTotalSectorsSchema>;

export const AstronoiseConfigSchema = z.object({
  totalSectors: AstronoiseTotalSectorsSchema.default(5),
  moduleFilter: AstronoiseModuleFilterSchema.default("all"),
  durationPreset: AstronoiseDurationPresetSchema.default("normal"),
});
export type AstronoiseConfig = z.infer<typeof AstronoiseConfigSchema>;

export type AstronoisePhase = "READY_CHECK" | "SECTOR_PREP" | "PLAYING" | "GAME_OVER";

export type SquadRole = "INSTRUCTOR" | "ACTOR";
export type SquadAccent = "cyan" | "amber" | "violet" | "emerald";

export interface GridCoord {
  row: number;
  col: number;
}

export interface MazeCellWalls {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export interface MazeModifiers {
  gridSize: 5 | 6;
  rotateEvery5: boolean;
  invertedControls: boolean;
}

export interface MazePuzzleInternal {
  kind: "MAZE";
  modifiers: MazeModifiers;
  cells: MazeCellWalls[][];
  piece: GridCoord;
  finish: GridCoord;
  /** Direction ownership per actor playerId (1+1: all 4; 1+2: UP/DOWN vs LEFT/RIGHT) */
  actorDirections: Record<string, MazeDirection[]>;
  stepCount: number;
  rotationCount: number;
  lastRotatedAt: number | null;
}

export interface GlyphButtonItem {
  glyphId: string;
  rotation: 0 | 90 | 180 | 270;
}

export interface AlienGlyphsModifiers {
  columnCount: 3 | 4;
  sequenceLength: 6 | 8;
  rotatedGlyphs: boolean;
  shuffleOnPress: boolean;
}

export interface AlienGlyphsPuzzleInternal {
  kind: "ALIEN_GLYPHS";
  modifiers: AlienGlyphsModifiers;
  columns: string[][];
  activeColumnIndex: number;
  targetSequence: string[];
  /** Per-glyph rotation fixed for this sector when rotatedGlyphs is true */
  glyphRotations: Record<string, 0 | 90 | 180 | 270>;
  /** Current buttons assigned to each actor playerId */
  actorButtons: Record<string, GlyphButtonItem[]>;
  /** Ordered glyph IDs pressed so far in current attempt */
  enteredSequence: string[];
  lastShuffleAt: number | null;
}

export type SquadPuzzleInternal = MazePuzzleInternal | AlienGlyphsPuzzleInternal;

export interface SquadInternal {
  id: string;
  name: string;
  accent: SquadAccent;
  instructorId: string;
  actorIds: string[];
  puzzle: SquadPuzzleInternal;
  completedAt: number | null;
  completionTimeMs: number | null;
  mistakes: number;
}

export interface AstronoisePlayerInternal {
  id: string;
  nickname: string;
  avatar: AvatarId;
  isReady: boolean;
  totalMistakes: number;
  sectorsCompleted: number;
}

export interface PenaltyEvent {
  id: number;
  at: number;
  amountMs: number;
  squadId: string;
  squadName: string;
  moduleType: AstronoiseModuleType;
  reason: string;
}

export type AstronoiseLogKind =
  | "penalty"
  | "squad_clear"
  | "rotate"
  | "shuffle"
  | "sector_clear";

export interface AstronoiseLogEntry {
  id: number;
  sector: number;
  at: number;
  elapsedMs: number;
  kind: AstronoiseLogKind;
  squadId: string | null;
  squadName: string | null;
  message: string;
}

export interface SectorLeaderboardEntry {
  rank: number;
  squadId: string;
  squadName: string;
  accent: SquadAccent;
  instructorId: string;
  actorIds: string[];
  completed: boolean;
  completionTimeMs: number | null;
  mistakes: number;
}

export interface SectorRecord {
  sector: number;
  moduleType: AstronoiseModuleType;
  occurrence: number;
  cleared: boolean;
  durationMs: number;
  remainingMs: number;
  totalMistakes: number;
  leaderboard: SectorLeaderboardEntry[];
}

export interface AstronoiseSummary {
  victory: boolean;
  sectorsCleared: number;
  totalSectors: number;
  totalMistakes: number;
  totalPenaltyMs: number;
  sectorHistory: SectorRecord[];
}

export interface AstronoiseState extends BaseGameState {
  phase: AstronoisePhase;
  phaseEndsAt: number | null;
  config: AstronoiseConfig;
  sectorSchedule: AstronoiseModuleType[];
  sector: number;
  moduleType: AstronoiseModuleType;
  moduleOccurrence: number;
  sectorDurationMs: number;
  sectorStartedAt: number | null;
  sectorEndsAt: number | null;
  phaseTransitionEndsAt: number | null;
  squads: SquadInternal[];
  players: AstronoisePlayerInternal[];
  previousRoles: Record<string, SquadRole>;
  previousPairs: string[];
  lastPenalty: PenaltyEvent | null;
  penaltySeq: number;
  logs: AstronoiseLogEntry[];
  logSeq: number;
  totalMistakes: number;
  totalPenaltyMs: number;
  lastCompletedSector: SectorRecord | null;
  sectorHistory: SectorRecord[];
  summary: AstronoiseSummary | null;
  winner: GameResult | null;
}

/* ---------- Client Player Views (strictly asymmetric) ---------- */

export interface MazeInstructorView {
  kind: "MAZE";
  role: "INSTRUCTOR";
  modifiers: MazeModifiers;
  cells: MazeCellWalls[][];
  finish: GridCoord;
  stepCount: number;
  rotationCount: number;
  lastRotatedAt: number | null;
}

export interface MazeActorView {
  kind: "MAZE";
  role: "ACTOR";
  modifiers: MazeModifiers;
  piece: GridCoord;
  allowedDirections: MazeDirection[];
  stepCount: number;
  rotationCount: number;
  lastRotatedAt: number | null;
}

export interface AlienGlyphsInstructorView {
  kind: "ALIEN_GLYPHS";
  role: "INSTRUCTOR";
  modifiers: AlienGlyphsModifiers;
  columns: string[][];
  enteredCount: number;
}

export interface AlienGlyphsActorView {
  kind: "ALIEN_GLYPHS";
  role: "ACTOR";
  modifiers: AlienGlyphsModifiers;
  myButtons: GlyphButtonItem[];
  enteredSequence: string[];
  lastShuffleAt: number | null;
}

export type MyPuzzleView =
  | MazeInstructorView
  | MazeActorView
  | AlienGlyphsInstructorView
  | AlienGlyphsActorView;

export interface SquadProgressPublic {
  id: string;
  name: string;
  accent: SquadAccent;
  /** Composition shown without revealing member identities during active sector */
  memberCount: number;
  actorCount: number;
  compositionLabel: "1+1" | "1+2";
  completed: boolean;
  completionTimeMs: number | null;
  mistakes: number;
  /** Human-readable progress badge, e.g. "4/6 Simbol" or "5 Langkah" */
  progressLabel: string;
  /** 0..1 progress estimate for UI */
  progressRatio: number;
}

export interface AstronoisePlayerPublic {
  id: string;
  nickname: string;
  avatar: AvatarId;
  isReady: boolean;
  totalMistakes: number;
  sectorsCompleted: number;
}

export interface AstronoisePlayerView {
  phase: AstronoisePhase;
  config: AstronoiseConfig;
  sector: number;
  totalSectors: number;
  moduleType: AstronoiseModuleType;
  moduleOccurrence: number;
  activeModifierLabels: string[];
  sectorDurationMs: number;
  sectorStartedAt: number | null;
  sectorEndsAt: number | null;
  phaseTransitionEndsAt: number | null;
  serverNow: number;
  lastPenalty: PenaltyEvent | null;
  logs: AstronoiseLogEntry[];
  completedSquadCount: number;
  totalSquadCount: number;
  squads: SquadProgressPublic[];
  players: AstronoisePlayerPublic[];
  me: {
    id: string;
    isReady: boolean;
    squadId: string | null;
    squadName: string | null;
    squadAccent: SquadAccent | null;
    squadComposition: "1+1" | "1+2" | null;
    role: SquadRole | null;
    squadCompleted: boolean;
    squadCompletionTimeMs: number | null;
    squadMistakes: number;
    puzzle: MyPuzzleView | null;
  };
  lastCompletedSector: SectorRecord | null;
  summary: AstronoiseSummary | null;
  winner: GameResult | null;
}
