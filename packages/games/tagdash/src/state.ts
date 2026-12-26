import type { BaseGameState, GameResult } from "@gemoji/game-core";
import type { AvatarId } from "@gemoji/shared";
import { z } from "zod";

export const ARENA_WIDTH = 540;
export const ARENA_HEIGHT = 840;
export const PLAYER_RADIUS = 19;
export const TAGDASH_TICK_MS = 50; // 20 Hz server simulation

export const TagdashModeSchema = z.enum(["bomb", "flag", "infection"]);
export type TagdashMode = z.infer<typeof TagdashModeSchema>;

export const TagdashMapChoiceSchema = z.enum(["random", "garden", "city", "temple", "space", "ice"]);
export type TagdashMapChoice = z.infer<typeof TagdashMapChoiceSchema>;
export type TagdashMapId = Exclude<TagdashMapChoice, "random">;

export const TagdashDurationSchema = z.union([z.literal(60), z.literal(90), z.literal(120)]);
export type TagdashDuration = z.infer<typeof TagdashDurationSchema>;

export const TagdashBombDurationSchema = z.union([z.literal(15), z.literal(20), z.literal(30)]);
export type TagdashBombDuration = z.infer<typeof TagdashBombDurationSchema>;

export const TagdashConfigSchema = z.object({
  mode: TagdashModeSchema.default("bomb"),
  mapId: TagdashMapChoiceSchema.default("random"),
  matchDurationSec: TagdashDurationSchema.default(90),
  bombDurationSec: TagdashBombDurationSchema.default(20),
});
export type TagdashConfig = z.infer<typeof TagdashConfigSchema>;

export type TagdashPhase = "COUNTDOWN" | "PLAYING" | "GAME_OVER";

export type ArenaObstacleShape = "rect" | "circle";

export type ArenaObstacleKind =
  // Taman Rimbun (garden)
  | "hedge_l"
  | "tree_cluster"
  | "gazebo"
  | "picnic_set"
  | "bench_corner"
  | "fountain_garden"
  | "rock_cluster"
  // Plaza Metro (city)
  | "cafe_corner"
  | "bus_stop"
  | "construction_l"
  | "food_truck"
  | "parked_car"
  | "plaza_planter"
  // Kuil Emas (temple labyrinth)
  | "maze_wall"
  | "ruin_l"
  | "ruin_t"
  | "pillar_arch"
  | "shrine_altar"
  | "rubble_cluster"
  | "totem_plinth"
  // Orbit Nova (space)
  | "bulkhead_l"
  | "bulkhead_t"
  | "twin_reactor"
  | "cargo_stack"
  | "command_deck"
  | "radar_array"
  // Danau Beku (ice)
  | "igloo"
  | "ice_wall_l"
  | "pine_cluster"
  | "snow_fort"
  | "ice_crystal"
  | "cabin_dock";

export interface ArenaColliderPart {
  shape: ArenaObstacleShape;
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
}

export interface ArenaWall {
  x: number;
  y: number;
  w: number;
  h: number;
  shape: ArenaObstacleShape;
  kind: ArenaObstacleKind;
  angle?: number;
  parts?: ArenaColliderPart[];
  seed?: number;
}

export interface ArenaPortal {
  id: string;
  pairId: string;
  x: number;
  y: number;
  radius: number;
  color: "cyan" | "magenta";
}

export interface ArenaSpeedPad {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dirX: number;
  dirY: number;
}

export type ArenaSlowZoneKind = "mud" | "quicksand";

export interface ArenaSlowZone {
  id: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  kind: ArenaSlowZoneKind;
  state?: "forming" | "active";
  activatedAt?: number;
  seed?: number;
}

export interface ArenaTrampoline {
  id: string;
  x: number;
  y: number;
  radius: number;
  seed?: number;
}

export type IcePatchState = "solid" | "cracked" | "hole";

export interface ArenaIceZone {
  id: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  state: IcePatchState;
  stateUntil: number;
  seed?: number;
}

export interface ArenaMovingCar {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  color: "red" | "blue" | "yellow" | "teal" | "orange";
}

export type FallingRockPhase = "shadow" | "impact";

export interface ArenaFallingRockInternal {
  id: string;
  x: number;
  y: number;
  radius: number;
  phase: FallingRockPhase;
  spawnedAt: number;
  impactAt: number;
  endsAt: number;
  seed: number;
}

export interface ArenaFallingRockPublic {
  id: string;
  x: number;
  y: number;
  radius: number;
  phase: FallingRockPhase;
  /** 0..1 within current phase (shadow countdown 0->1 over 1.5s, impact crumble 0->1 over 0.65s) */
  progress: number;
  seed: number;
}

export interface TagdashMapDef {
  id: TagdashMapId;
  name: string;
  description: string;
  walls: ArenaWall[];
  portals: ArenaPortal[];
  speedPads: ArenaSpeedPad[];
  slowZones: ArenaSlowZone[];
  trampolines: ArenaTrampoline[];
  iceZones: ArenaIceZone[];
  spawns: Array<{ x: number; y: number }>;
  flagSpawn: { x: number; y: number };
}

export interface TagdashPlayerInternal {
  id: string;
  nickname: string;
  avatar: AvatarId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  inputX: number;
  inputY: number;
  facingX: number;
  facingY: number;
  alive: boolean;
  isChaser: boolean;
  isOriginalChaser: boolean;
  score: number;
  tagsCount: number;
  eliminatedAt: number | null;
  dashUntil: number;
  dashCooldownUntil: number;
  dashDirX: number;
  dashDirY: number;
  bounceUntil: number;
  bounceDirX: number;
  bounceDirY: number;
  trampolineCooldownUntil: number;
  tagImmuneUntil: number;
  stunUntil: number;
  carHitImmuneUntil: number;
  rockHitImmuneUntil: number;
  iceFallImmuneUntil: number;
  lastSafeX: number;
  lastSafeY: number;
  boostUntil: number;
  slowedUntil: number;
  slowKind: ArenaSlowZoneKind | null;
  quicksandZoneId: string | null;
  quicksandPullUntil: number;
  onIce: boolean;
  portalCooldownUntil: number;
}

export type TagdashEventKind =
  | "dash"
  | "bounce"
  | "bomb_pass"
  | "bomb_explode"
  | "flag_pickup"
  | "flag_steal"
  | "infect"
  | "portal"
  | "boost"
  | "car_hit"
  | "rock_impact"
  | "rock_hit"
  | "ice_crack"
  | "ice_break"
  | "ice_fall";

export interface TagdashVisualEvent {
  id: number;
  kind: TagdashEventKind;
  x: number;
  y: number;
  at: number;
  color?: string;
  label?: string;
}

export interface TagdashState extends BaseGameState {
  phase: TagdashPhase;
  config: TagdashConfig;
  mapId: TagdashMapId;
  walls: ArenaWall[];
  speedPads: ArenaSpeedPad[];
  slowZones: ArenaSlowZone[];
  trampolines: ArenaTrampoline[];
  iceZones: ArenaIceZone[];
  movingCars: ArenaMovingCar[];
  fallingRocks: ArenaFallingRockInternal[];
  nextFallingRockAt: number | null;
  fallingRockSeq: number;
  nextQuicksandShiftAt: number | null;
  quicksandShiftSeq: number;
  startedAt: number;
  matchEndsAt: number | null;
  bombHolderId: string | null;
  bombEndsAt: number | null;
  bombRound: number;
  nextBombAt: number | null;
  flagHolderId: string | null;
  flagX: number;
  flagY: number;
  flagTargetScore: number;
  players: TagdashPlayerInternal[];
  events: TagdashVisualEvent[];
  eventSeq: number;
  winner: GameResult | null;
}

export interface TagdashPlayerPublic {
  id: string;
  nickname: string;
  avatar: AvatarId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  alive: boolean;
  isChaser: boolean;
  isOriginalChaser: boolean;
  score: number;
  tagsCount: number;
  isDashing: boolean;
  isBouncing: boolean;
  bounceProgress: number;
  dashCooldownRatio: number;
  dashCooldownRemainingMs: number;
  isImmune: boolean;
  isStunned: boolean;
  isBoosted: boolean;
  isSlowed: boolean;
  slowKind: ArenaSlowZoneKind | null;
  onIce: boolean;
}

export interface TagdashPlayerView {
  phase: TagdashPhase;
  mode: TagdashMode;
  mapId: TagdashMapId;
  mapName: string;
  arenaWidth: number;
  arenaHeight: number;
  playerRadius: number;
  walls: ArenaWall[];
  portals: ArenaPortal[];
  speedPads: ArenaSpeedPad[];
  slowZones: ArenaSlowZone[];
  trampolines: ArenaTrampoline[];
  iceZones: ArenaIceZone[];
  movingCars: ArenaMovingCar[];
  fallingRocks: ArenaFallingRockPublic[];
  serverTime: number;
  countdownRemainingMs: number | null;
  matchRemainingMs: number | null;
  bombHolderId: string | null;
  bombRemainingMs: number | null;
  bombRound: number;
  flagHolderId: string | null;
  flagX: number;
  flagY: number;
  flagTargetScore: number;
  players: TagdashPlayerPublic[];
  myPlayerId: string;
  events: TagdashVisualEvent[];
  winner: GameResult | null;
}
