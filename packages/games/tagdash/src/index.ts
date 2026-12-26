import type { GameModule } from "@gemoji/game-core";
import { TagdashActionSchema, type TagdashAction } from "./actions";
import {
  getTagdashChatChannels,
  getTagdashPlayerView,
  initTagdash,
  onTagdashTick,
  onTagdashTimeout,
  reduceTagdash,
  validateTagdashAction,
} from "./engine";
import {
  TAGDASH_TICK_MS,
  TagdashConfigSchema,
  type TagdashConfig,
  type TagdashPlayerView,
  type TagdashState,
} from "./state";

export * from "./state";
export * from "./actions";
export * from "./maps";
export { getTagdashPlayerView, onTagdashTick } from "./engine";

export const tagdashGameModule: GameModule<
  TagdashState,
  TagdashAction,
  TagdashConfig,
  TagdashPlayerView
> = {
  meta: {
    id: "tagdash",
    name: "Tagdash",
    description:
      "Lari, kejar, dan gocek temanmu di berbagai arena penuh kejutan! Mainkan Jangan Meledak, Rebutan Bendera, atau Penyakit Menular.",
    minPlayers: 2,
    maxPlayers: 8,
    status: "available",
  },
  defaultConfig: TagdashConfigSchema.parse({}),
  tickIntervalMs: TAGDASH_TICK_MS,

  parseConfig(raw) {
    return TagdashConfigSchema.parse(raw ?? {});
  },

  parseAction(raw) {
    return TagdashActionSchema.parse(raw);
  },

  init: initTagdash,
  validateAction: validateTagdashAction,
  reduce: (state, playerId, action, now) => reduceTagdash(state, playerId, action, now),
  onTimeout: onTagdashTimeout,
  onTick: (state, now, dtMs) => onTagdashTick(state, now, dtMs),
  getPlayerView: (state, playerId) => getTagdashPlayerView(state, playerId),
  getAllowedChatChannels: getTagdashChatChannels,
  getWinner: (state) => state.winner,
};
