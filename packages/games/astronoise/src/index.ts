import type { GameModule } from "@gemoji/game-core";
import { AstronoiseActionSchema, type AstronoiseAction } from "./actions";
import {
  BASE_SECTOR_TIME_MS,
  DURATION_PRESET_MULTIPLIER,
  MODULE_NAMES,
  PENALTY_MS,
  SECTOR_PREP_DURATION_MS,
  WEIRD_SQUAD_NAMES,
  assignSquadsForSector,
  buildSectorSchedule,
  calculateSectorDurationMs,
  getActiveModifierLabels,
  getAstronoiseChatChannels,
  getAstronoisePlayerView,
  getModuleOccurrenceAtSector,
  initAstronoise,
  onAstronoiseTimeout,
  reduceAstronoise,
  validateAstronoiseAction,
} from "./engine";
import {
  ALIEN_GLYPH_IDS,
  applyGlyphPress,
  createAlienGlyphsPuzzle,
  distributeGlyphButtons,
  getAlienGlyphsModifiersForOccurrence,
  type AlienGlyphId,
} from "./glyphs";
import {
  applyMazeStep,
  computeMazeDistances,
  createMazePuzzle,
  getMazeModifiersForOccurrence,
  invertMazeDirection,
  rotateCoordClockwise,
  rotateMazeClockwise,
} from "./maze";
import {
  AstronoiseConfigSchema,
  type AstronoiseConfig,
  type AstronoisePlayerView,
  type AstronoiseState,
} from "./state";

export * from "./state";
export * from "./actions";
export {
  ALIEN_GLYPH_IDS,
  BASE_SECTOR_TIME_MS,
  DURATION_PRESET_MULTIPLIER,
  MODULE_NAMES,
  PENALTY_MS,
  SECTOR_PREP_DURATION_MS,
  WEIRD_SQUAD_NAMES,
  applyGlyphPress,
  applyMazeStep,
  assignSquadsForSector,
  buildSectorSchedule,
  calculateSectorDurationMs,
  computeMazeDistances,
  createAlienGlyphsPuzzle,
  createMazePuzzle,
  distributeGlyphButtons,
  getActiveModifierLabels,
  getAlienGlyphsModifiersForOccurrence,
  getAstronoiseChatChannels,
  getAstronoisePlayerView,
  getMazeModifiersForOccurrence,
  getModuleOccurrenceAtSector,
  initAstronoise,
  invertMazeDirection,
  onAstronoiseTimeout,
  reduceAstronoise,
  rotateCoordClockwise,
  rotateMazeClockwise,
  validateAstronoiseAction,
  type AlienGlyphId,
};

export const astronoiseGameModule: GameModule<
  AstronoiseState,
  AstronoiseAction,
  AstronoiseConfig,
  AstronoisePlayerView
> = {
  meta: {
    id: "astronoise",
    name: "Astronoise",
    description:
      "Teka-teki co-op asimetris berpasangan di bawah 1 timer global — koordinasikan suara di tengah keributan antar-skuad!",
    minPlayers: 2,
    maxPlayers: 8,
    status: "available",
  },
  defaultConfig: AstronoiseConfigSchema.parse({}),

  parseConfig(raw) {
    return AstronoiseConfigSchema.parse(raw ?? {});
  },

  parseAction(raw) {
    return AstronoiseActionSchema.parse(raw);
  },

  init: initAstronoise,
  validateAction: validateAstronoiseAction,
  reduce: (state, playerId, action, now) => reduceAstronoise(state, playerId, action, now),
  onTimeout: onAstronoiseTimeout,
  getPlayerView: (state, playerId) => getAstronoisePlayerView(state, playerId),
  getAllowedChatChannels: getAstronoiseChatChannels,
  getWinner: (state) => state.winner,
};
