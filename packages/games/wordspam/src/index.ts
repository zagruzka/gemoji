import type { GameModule } from "@gemoji/game-core";
import { WordspamActionSchema, type WordspamAction } from "./actions";
import {
  ANAGRAM_SHUFFLE_INTERVAL_MS,
  CORRECT_GUESS_POINTS,
  DUPLICATE_GUESS_PENALTY,
  REVEAL_INTERVAL_MS,
  ROUND_END_DURATION_MS,
  getWordspamChatChannels,
  getWordspamPlayerView,
  initWordspam,
  onWordspamTimeout,
  reduceWordspam,
  validateWordspamAction,
} from "./engine";
import {
  WordspamConfigSchema,
  type WordspamConfig,
  type WordspamPlayerView,
  type WordspamState,
} from "./state";

export * from "./state";
export * from "./actions";
export {
  ANAGRAM_SHUFFLE_INTERVAL_MS,
  CORRECT_GUESS_POINTS,
  DUPLICATE_GUESS_PENALTY,
  REVEAL_INTERVAL_MS,
  ROUND_END_DURATION_MS,
};

export const wordspamGameModule: GameModule<
  WordspamState,
  WordspamAction,
  WordspamConfig,
  WordspamPlayerView
> = {
  meta: {
    id: "wordspam",
    name: "Wordspam",
    description:
      "Adu cepat spam tebakan kata rahasia di mode Reveal atau Anagram. Hati-hati, meniru tebakan lawan kena penalti!",
    minPlayers: 2,
    maxPlayers: 12,
    status: "available",
  },
  defaultConfig: WordspamConfigSchema.parse({}),

  parseConfig(raw) {
    return WordspamConfigSchema.parse(raw ?? {});
  },

  parseAction(raw) {
    return WordspamActionSchema.parse(raw);
  },

  init: initWordspam,
  validateAction: validateWordspamAction,
  reduce: (state, playerId, action, now) => reduceWordspam(state, playerId, action, now),
  onTimeout: onWordspamTimeout,
  getPlayerView: getWordspamPlayerView,
  getAllowedChatChannels: getWordspamChatChannels,
  getWinner: (state) => state.winner,
};
