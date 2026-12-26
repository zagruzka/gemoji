import {
  pickRandom,
  shuffle,
  type GameActionResult,
  type GameInitContext,
  type GameResult,
} from "@gemoji/game-core";
import type { ChatChannel, Player } from "@gemoji/shared";
import type { TagdashAction } from "./actions";
import {
  TAGDASH_MAP_IDS,
  TAGDASH_MAPS,
  generateMapLayout,
  generateTempleQuicksands,
} from "./maps";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  PLAYER_RADIUS,
  type ArenaColliderPart,
  type ArenaWall,
  type TagdashConfig,
  type TagdashEventKind,
  type TagdashMapId,
  type TagdashPlayerInternal,
  type TagdashPlayerView,
  type TagdashState,
  type TagdashVisualEvent,
} from "./state";

export const COUNTDOWN_DURATION_MS = 3_000;
export const BASE_SPEED = 205;
export const DASH_SPEED = 530;
export const DASH_DURATION_MS = 200;
export const DASH_COOLDOWN_MS = 5_000;
export const TAG_IMMUNITY_MS = 900;
export const INFECT_STUN_MS = 700;
export const BOOST_DURATION_MS = 1_100;
export const BOOST_SPEED_MULT = 1.55;
export const SLOW_MUD_MULT = 0.36;
export const SLOW_QUICKSAND_MULT = 0.24;
export const QUICKSAND_PULL_SPEED = 18;
export const QUICKSAND_SNAP_DURATION_MS = 260;
export const QUICKSAND_SNAP_SPEED = 420;
export const QUICKSAND_SHIFT_INTERVAL_MS = 6_500;
export const QUICKSAND_FORM_MS = 1_200;
export const BOUNCE_SPEED = 660;
export const BOUNCE_DURATION_MS = 380;
export const TRAMPOLINE_COOLDOWN_MS = 750;
export const ICE_SPEED_MULT = 1.2;
export const ICE_CRACK_DURATION_MS = 1_500;
export const ICE_HOLE_DURATION_MS = 14_000;
export const ICE_FALL_STUN_MS = 1_200;
export const ICE_FALL_IMMUNITY_MS = 1_800;
export const CAR_STUN_MS = 1_100;
export const CAR_HIT_IMMUNITY_MS = 1_800;
export const FALLING_ROCK_SHADOW_MS = 1_500;
export const FALLING_ROCK_IMPACT_MS = 650;
export const FALLING_ROCK_INTERVAL_MS = 2_300;
export const FALLING_ROCK_COUNT = 3;
export const FALLING_ROCK_STUN_MS = 1_400;
export const FALLING_ROCK_IMMUNITY_MS = 1_800;
export const SLOW_LINGER_MS = 220;
export const SLOW_QUICKSAND_LINGER_MS = 380;
export const PORTAL_COOLDOWN_MS = 1_500;
export const BOMB_NEXT_DELAY_MS = 1_600;
export const FLAG_TARGET_SCORE = 30;
const TAG_DISTANCE = PLAYER_RADIUS * 2 + 4;
const FLAG_PICKUP_DISTANCE = PLAYER_RADIUS + 20;
const EVENT_TTL_MS = 1_400;

function bombFuseForRound(baseSec: number, round: number): number {
  return Math.max(8_000, baseSec * 1000 - (round - 1) * 2_000);
}

function normalizeVec(x: number, y: number): { x: number; y: number; mag: number } {
  const mag = Math.hypot(x, y);
  if (mag < 1e-4) return { x: 0, y: 0, mag: 0 };
  if (mag > 1) return { x: x / mag, y: y / mag, mag: 1 };
  return { x, y, mag };
}

function resolveCirclePart(
  x: number,
  y: number,
  radius: number,
  part: ArenaColliderPart,
): { x: number; y: number } {
  if (part.shape === "circle") {
    const cx = part.x + part.w / 2;
    const cy = part.y + part.h / 2;
    const obsRadius = Math.min(part.w, part.h) / 2;
    const minDist = radius + obsRadius;
    const dx = x - cx;
    const dy = y - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq >= minDist * minDist) {
      return { x, y };
    }
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const overlap = minDist - dist;
      return {
        x: x + (dx / dist) * overlap,
        y: y + (dy / dist) * overlap,
      };
    }
    return { x: cx + minDist, y: cy };
  }

  // Oriented Bounding Box (rotated rectangle) collision
  if (part.angle) {
    const cx = part.x + part.w / 2;
    const cy = part.y + part.h / 2;
    const cos = Math.cos(-part.angle);
    const sin = Math.sin(-part.angle);
    const dx = x - cx;
    const dy = y - cy;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const hw = part.w / 2;
    const hh = part.h / 2;
    const closestX = Math.max(-hw, Math.min(lx, hw));
    const closestY = Math.max(-hh, Math.min(ly, hh));
    const rdx = lx - closestX;
    const rdy = ly - closestY;
    const distSq = rdx * rdx + rdy * rdy;

    if (distSq >= radius * radius) {
      return { x, y };
    }

    let nlx = lx;
    let nly = ly;
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const overlap = radius - dist;
      nlx += (rdx / dist) * overlap;
      nly += (rdy / dist) * overlap;
    } else {
      const leftPen = lx + hw;
      const rightPen = hw - lx;
      const topPen = ly + hh;
      const bottomPen = hh - ly;
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
      if (minPen === leftPen) nlx = -hw - radius;
      else if (minPen === rightPen) nlx = hw + radius;
      else if (minPen === topPen) nly = -hh - radius;
      else nly = hh + radius;
    }

    const rCos = Math.cos(part.angle);
    const rSin = Math.sin(part.angle);
    return {
      x: cx + nlx * rCos - nly * rSin,
      y: cy + nlx * rSin + nly * rCos,
    };
  }

  const closestX = Math.max(part.x, Math.min(x, part.x + part.w));
  const closestY = Math.max(part.y, Math.min(y, part.y + part.h));
  const dx = x - closestX;
  const dy = y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { x, y };
  }

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: x + (dx / dist) * overlap,
      y: y + (dy / dist) * overlap,
    };
  }

  const leftPen = x - part.x;
  const rightPen = part.x + part.w - x;
  const topPen = y - part.y;
  const bottomPen = part.y + part.h - y;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
  if (minPen === leftPen) return { x: part.x - radius, y };
  if (minPen === rightPen) return { x: part.x + part.w + radius, y };
  if (minPen === topPen) return { x, y: part.y - radius };
  return { x, y: part.y + part.h + radius };
}

function resolveCircleWall(
  x: number,
  y: number,
  radius: number,
  wall: ArenaWall,
): { x: number; y: number } {
  const parts = wall.parts && wall.parts.length > 0 ? wall.parts : [wall];
  let nx = x;
  let ny = y;
  for (const part of parts) {
    const res = resolveCirclePart(nx, ny, radius, part);
    nx = res.x;
    ny = res.y;
  }
  return { x: nx, y: ny };
}

function resolveArenaBoundsAndWalls(
  x: number,
  y: number,
  walls: ArenaWall[],
): { x: number; y: number } {
  let nx = x;
  let ny = y;
  for (let pass = 0; pass < 2; pass++) {
    for (const wall of walls) {
      const res = resolveCircleWall(nx, ny, PLAYER_RADIUS, wall);
      nx = res.x;
      ny = res.y;
    }
    nx = Math.max(PLAYER_RADIUS, Math.min(ARENA_WIDTH - PLAYER_RADIUS, nx));
    ny = Math.max(PLAYER_RADIUS, Math.min(ARENA_HEIGHT - PLAYER_RADIUS, ny));
  }
  return { x: nx, y: ny };
}

function pushEvent(
  events: TagdashVisualEvent[],
  seqRef: { value: number },
  kind: TagdashEventKind,
  x: number,
  y: number,
  now: number,
  extra?: { color?: string; label?: string },
): void {
  events.push({
    id: ++seqRef.value,
    kind,
    x,
    y,
    at: now,
    color: extra?.color,
    label: extra?.label,
  });
}

function getMoveSpeed(state: TagdashState, p: TagdashPlayerInternal, now: number): number {
  let speed = BASE_SPEED;

  if (state.config.mode === "bomb" && state.bombHolderId === p.id) {
    speed *= 1.14;
  } else if (state.config.mode === "flag" && state.flagHolderId === p.id) {
    speed *= 0.9;
  } else if (state.config.mode === "infection" && p.isChaser) {
    const chaserCount = state.players.filter((pl) => pl.isChaser).length;
    const bonus = Math.max(1.01, 1.09 - (chaserCount - 1) * 0.02);
    speed *= bonus;
  }

  if (now < p.boostUntil) {
    speed *= BOOST_SPEED_MULT;
  } else if (now < p.slowedUntil) {
    speed *= p.slowKind === "mud" ? SLOW_MUD_MULT : SLOW_QUICKSAND_MULT;
  }
  return speed;
}

function getDashCooldownMs(state: TagdashState, p: TagdashPlayerInternal): number {
  if (state.config.mode === "bomb" && state.bombHolderId === p.id) {
    return Math.round(DASH_COOLDOWN_MS * 0.85);
  }
  if (state.config.mode === "flag" && state.flagHolderId === p.id) {
    return Math.round(DASH_COOLDOWN_MS * 1.15);
  }
  return DASH_COOLDOWN_MS;
}

export function initTagdash(
  players: Player[],
  config: TagdashConfig,
  context: GameInitContext,
): TagdashState {
  const rng = context.rng ?? Math.random;
  const mapId: TagdashMapId =
    config.mapId === "random" ? pickRandom([...TAGDASH_MAP_IDS], rng) : config.mapId;
  const map = TAGDASH_MAPS[mapId];
  const layout = generateMapLayout(mapId, rng, context.now);
  const spawns = shuffle([...map.spawns], rng);
  const shuffledIds = shuffle(
    players.map((p) => p.id),
    rng,
  );
  const initialSpecialId = shuffledIds[0] ?? players[0]?.id ?? null;

  const internalPlayers: TagdashPlayerInternal[] = players.map((p, idx) => {
    const spawn = spawns[idx % spawns.length]!;
    const cx = ARENA_WIDTH / 2 - spawn.x;
    const cy = ARENA_HEIGHT / 2 - spawn.y;
    const face = normalizeVec(cx, cy);
    const isChaser = config.mode === "infection" && p.id === initialSpecialId;

    return {
      id: p.id,
      nickname: p.nickname,
      avatar: p.avatar,
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      inputX: 0,
      inputY: 0,
      facingX: face.mag > 0 ? face.x : 0,
      facingY: face.mag > 0 ? face.y : 1,
      alive: true,
      isChaser,
      isOriginalChaser: isChaser,
      score: 0,
      tagsCount: 0,
      eliminatedAt: null,
      dashUntil: 0,
      dashCooldownUntil: 0,
      dashDirX: 0,
      dashDirY: 1,
      bounceUntil: 0,
      bounceDirX: 0,
      bounceDirY: 1,
      trampolineCooldownUntil: 0,
      tagImmuneUntil: 0,
      stunUntil: 0,
      carHitImmuneUntil: 0,
      rockHitImmuneUntil: 0,
      iceFallImmuneUntil: 0,
      lastSafeX: spawn.x,
      lastSafeY: spawn.y,
      boostUntil: 0,
      slowedUntil: 0,
      slowKind: null,
      quicksandZoneId: null,
      quicksandPullUntil: 0,
      onIce: mapId === "ice",
      portalCooldownUntil: 0,
    };
  });

  const countdownEndsAt = context.now + COUNTDOWN_DURATION_MS;

  return {
    phase: "COUNTDOWN",
    phaseEndsAt: countdownEndsAt,
    config,
    mapId,
    walls: layout.walls,
    speedPads: layout.speedPads,
    slowZones: layout.slowZones,
    trampolines: layout.trampolines,
    iceZones: layout.iceZones,
    movingCars: layout.movingCars,
    fallingRocks: [],
    nextFallingRockAt: mapId === "temple" ? countdownEndsAt + 1_400 : null,
    fallingRockSeq: 0,
    nextQuicksandShiftAt: mapId === "temple" ? countdownEndsAt + QUICKSAND_SHIFT_INTERVAL_MS : null,
    quicksandShiftSeq: 1,
    startedAt: context.now,
    matchEndsAt: null,
    bombHolderId: config.mode === "bomb" ? initialSpecialId : null,
    bombEndsAt: null,
    bombRound: config.mode === "bomb" ? 1 : 0,
    nextBombAt: null,
    flagHolderId: null,
    flagX: map.flagSpawn.x,
    flagY: map.flagSpawn.y,
    flagTargetScore: FLAG_TARGET_SCORE,
    players: internalPlayers,
    events: [],
    eventSeq: 0,
    winner: null,
  };
}

export function validateTagdashAction(
  state: TagdashState,
  playerId: string,
  action: TagdashAction,
): string | null {
  // Silently ignore late inputs after game over or elimination so no error toast pops up
  if (state.phase === "GAME_OVER") return null;
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return "Pemain tidak ditemukan";
  if (!player.alive) return null;
  if (action.actionType === "DASH" && state.phase !== "PLAYING") return null;
  return null;
}

export function reduceTagdash(
  state: TagdashState,
  playerId: string,
  action: TagdashAction,
  now: number,
): GameActionResult<TagdashState> {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !player.alive || state.phase === "GAME_OVER") {
    return { state };
  }

  if (action.actionType === "SET_INPUT") {
    const norm = normalizeVec(action.data.dx, action.data.dy);
    player.inputX = norm.x;
    player.inputY = norm.y;
    if (norm.mag > 0.15) {
      const len = Math.hypot(norm.x, norm.y);
      player.facingX = norm.x / len;
      player.facingY = norm.y / len;
    }
    return { state };
  }

  // DASH
  if (state.phase !== "PLAYING") return { state };
  if (now < player.dashCooldownUntil || now < player.stunUntil) {
    return { state };
  }

  let dirX = action.data.dx ?? player.inputX;
  let dirY = action.data.dy ?? player.inputY;
  let mag = Math.hypot(dirX, dirY);
  if (mag < 0.15) {
    dirX = player.facingX;
    dirY = player.facingY;
    mag = Math.hypot(dirX, dirY);
  }
  if (mag < 0.15) {
    dirX = 0;
    dirY = -1;
    mag = 1;
  }

  player.dashDirX = dirX / mag;
  player.dashDirY = dirY / mag;
  player.facingX = player.dashDirX;
  player.facingY = player.dashDirY;
  player.dashUntil = now + DASH_DURATION_MS;
  player.dashCooldownUntil = now + getDashCooldownMs(state, player);

  const seqRef = { value: state.eventSeq };
  const events = state.events.filter((e) => now - e.at < EVENT_TTL_MS);
  pushEvent(events, seqRef, "dash", player.x, player.y, now);
  state.events = events;
  state.eventSeq = seqRef.value;

  return { state };
}

function transitionToPlaying(state: TagdashState, now: number): TagdashState {
  const mode = state.config.mode;
  const matchEndsAt =
    mode === "flag" || mode === "infection"
      ? now + state.config.matchDurationSec * 1000
      : null;
  const bombEndsAt =
    mode === "bomb" ? now + bombFuseForRound(state.config.bombDurationSec, 1) : null;

  return {
    ...state,
    phase: "PLAYING",
    phaseEndsAt: null,
    startedAt: now,
    matchEndsAt,
    bombEndsAt,
  };
}

export function onTagdashTimeout(state: TagdashState, now: number): GameActionResult<TagdashState> {
  if (state.phase === "COUNTDOWN") {
    return { state: transitionToPlaying(state, now) };
  }
  return { state };
}

export function onTagdashTick(
  state: TagdashState,
  now: number,
  dtMs: number,
  rng: () => number = Math.random,
): GameActionResult<TagdashState> {
  if (state.phase === "GAME_OVER") {
    return { state };
  }

  if (state.phase === "COUNTDOWN") {
    if (state.phaseEndsAt !== null && now >= state.phaseEndsAt) {
      return { state: transitionToPlaying(state, now) };
    }
    return { state };
  }

  const dtSec = Math.min(0.12, Math.max(0.01, dtMs / 1000));
  const map = TAGDASH_MAPS[state.mapId];
  const events = state.events.filter((e) => now - e.at < EVENT_TTL_MS);
  const seqRef = { value: state.eventSeq };
  const systemMessages: Array<{ channel: ChatChannel; content: string }> = [];

  // 0a. Temple unique mechanic: shifting quicksand locations every ~6.5s
  if (state.mapId === "temple") {
    for (const sz of state.slowZones) {
      if (sz.state === "forming" && sz.activatedAt !== undefined && now >= sz.activatedAt) {
        sz.state = "active";
      }
    }
    if (state.nextQuicksandShiftAt !== null && now >= state.nextQuicksandShiftAt) {
      const nextSeq = state.quicksandShiftSeq + 1;
      let seedVal = (nextSeq * 2654435761 + Math.floor(now)) >>> 0;
      const shiftRng = () => {
        seedVal = (seedVal * 1664525 + 1013904223) >>> 0;
        return seedVal / 4294967296;
      };
      state.slowZones = generateTempleQuicksands(
        state.walls,
        shiftRng,
        "forming",
        now + QUICKSAND_FORM_MS,
        nextSeq,
      );
      state.quicksandShiftSeq = nextSeq;
      state.nextQuicksandShiftAt = now + QUICKSAND_SHIFT_INTERVAL_MS;
    }

    // Temple falling boulders: 3 giant rocks per wave, fast cadence, 1.5s shadow -> smash -> STUN!
    if (state.nextFallingRockAt !== null && now >= state.nextFallingRockAt) {
      let rSeed = ((state.fallingRockSeq + 1) * 2654435761 + Math.floor(now)) >>> 0;
      const rockRng = () => {
        rSeed = (rSeed * 1664525 + 1013904223) >>> 0;
        return rSeed / 4294967296;
      };
      const alivePlayers = state.players.filter((p) => p.alive);
      const firstTargetIdx = alivePlayers.length > 0 ? Math.floor(rockRng() * alivePlayers.length) : -1;
      const waveRocks: Array<{ x: number; y: number; radius: number }> = [];

      for (let i = 0; i < FALLING_ROCK_COUNT; i++) {
        const radius = Math.round(56 + rockRng() * 12);
        let bestX = ARENA_WIDTH / 2;
        let bestY = ARENA_HEIGHT / 2;

        for (let attempt = 0; attempt < 16; attempt++) {
          let rx: number;
          let ry: number;
          if (i === 0 && attempt === 0 && firstTargetIdx >= 0) {
            const target = alivePlayers[firstTargetIdx]!;
            rx = target.x + (rockRng() - 0.5) * 76;
            ry = target.y + (rockRng() - 0.5) * 76;
          } else if (i === 1 && attempt === 0 && alivePlayers.length > 1) {
            const secondIdx = (firstTargetIdx + 1 + Math.floor(rockRng() * (alivePlayers.length - 1))) % alivePlayers.length;
            const target = alivePlayers[secondIdx]!;
            rx = target.x + (rockRng() - 0.5) * 96;
            ry = target.y + (rockRng() - 0.5) * 96;
          } else {
            rx = radius + 14 + rockRng() * (ARENA_WIDTH - (radius + 14) * 2);
            ry = radius + 14 + rockRng() * (ARENA_HEIGHT - (radius + 14) * 2);
          }

          rx = Math.round(Math.max(radius + 12, Math.min(ARENA_WIDTH - radius - 12, rx)));
          ry = Math.round(Math.max(radius + 12, Math.min(ARENA_HEIGHT - radius - 12, ry)));
          bestX = rx;
          bestY = ry;

          const tooClose = waveRocks.some(
            (other) => Math.hypot(rx - other.x, ry - other.y) < radius + other.radius * 0.65,
          );
          if (!tooClose) break;
        }

        waveRocks.push({ x: bestX, y: bestY, radius });
        const seq = ++state.fallingRockSeq;
        const impactAt = now + FALLING_ROCK_SHADOW_MS;
        state.fallingRocks.push({
          id: `rock_${seq}`,
          x: bestX,
          y: bestY,
          radius,
          phase: "shadow",
          spawnedAt: now,
          impactAt,
          endsAt: impactAt + FALLING_ROCK_IMPACT_MS,
          seed: Math.floor(rockRng() * 10000),
        });
      }
      state.nextFallingRockAt = now + FALLING_ROCK_INTERVAL_MS;
    }

    // Advance falling rock impacts & prune finished rocks
    const survivingRocks = [];
    for (const rock of state.fallingRocks) {
      if (rock.phase === "shadow" && now >= rock.impactAt) {
        rock.phase = "impact";
        pushEvent(events, seqRef, "rock_impact", rock.x, rock.y, now, { color: "#d97706" });

        for (const p of state.players) {
          if (!p.alive || now < p.rockHitImmuneUntil) continue;
          const dist = Math.hypot(p.x - rock.x, p.y - rock.y);
          if (dist <= rock.radius + PLAYER_RADIUS * 0.55) {
            p.stunUntil = now + FALLING_ROCK_STUN_MS;
            p.rockHitImmuneUntil = now + FALLING_ROCK_IMMUNITY_MS;
            p.vx = 0;
            p.vy = 0;
            p.dashUntil = 0;
            p.bounceUntil = 0;
            pushEvent(events, seqRef, "rock_hit", p.x, p.y, now, {
              color: "#f59e0b",
              label: "🪨 STUN!",
            });
          }
        }
      }
      if (now < rock.endsAt) {
        survivingRocks.push(rock);
      }
    }
    state.fallingRocks = survivingRocks;
  }

  // 0b. City unique mechanic: advance moving cars along cross-avenues
  if (state.movingCars.length > 0) {
    const padOut = 58;
    for (const car of state.movingCars) {
      car.x += car.vx * dtSec;
      car.y += car.vy * dtSec;
      if (car.vx > 0 && car.x > ARENA_WIDTH + padOut) car.x = -padOut;
      if (car.vx < 0 && car.x < -padOut) car.x = ARENA_WIDTH + padOut;
      if (car.vy > 0 && car.y > ARENA_HEIGHT + padOut) car.y = -padOut;
      if (car.vy < 0 && car.y < -padOut) car.y = ARENA_HEIGHT + padOut;
    }
  }

  // 0c. Ice unique mechanic: update thin-ice patch lifecycle (cracked -> hole -> solid)
  if (state.mapId === "ice" && state.iceZones.length > 0) {
    for (const iz of state.iceZones) {
      if (iz.state === "cracked" && now >= iz.stateUntil) {
        iz.state = "hole";
        iz.stateUntil = now + ICE_HOLE_DURATION_MS;
        pushEvent(events, seqRef, "ice_break", iz.x, iz.y, now, { color: "#38bdf8" });
      } else if (iz.state === "hole" && now >= iz.stateUntil) {
        iz.state = "solid";
        iz.stateUntil = 0;
      }
    }
  }

  // 1. Move all alive players & resolve walls, moving cars, portals, speed pads, and slow zones
  for (const p of state.players) {
    if (!p.alive) {
      p.vx = 0;
      p.vy = 0;
      continue;
    }

    if (now < p.stunUntil) {
      p.vx = 0;
      p.vy = 0;
      continue;
    }

    // Danau Beku: ENTIRE map surface is slippery ice!
    const onIce = state.mapId === "ice";
    p.onIce = onIce;

    const isBouncing = now < p.bounceUntil;
    const activePullZone =
      p.quicksandZoneId && now < p.quicksandPullUntil
        ? state.slowZones.find(
            (z) => z.id === p.quicksandZoneId && z.kind === "quicksand" && z.state !== "forming",
          )
        : undefined;

    if (isBouncing) {
      const bounceRemRatio = Math.max(0, (p.bounceUntil - now) / BOUNCE_DURATION_MS);
      const speedNow = BOUNCE_SPEED * (0.72 + 0.56 * bounceRemRatio);
      p.vx = p.bounceDirX * speedNow;
      p.vy = p.bounceDirY * speedNow;
    } else if (now < p.dashUntil) {
      p.vx = p.dashDirX * DASH_SPEED;
      p.vy = p.dashDirY * DASH_SPEED;
    } else if (activePullZone) {
      // Quicksand initial grab: rapidly pull player straight toward vortex center!
      const qdx = activePullZone.x - p.x;
      const qdy = activePullZone.y - p.y;
      const qdist = Math.hypot(qdx, qdy);
      if (qdist > 5) {
        const pullSpd = Math.min(QUICKSAND_SNAP_SPEED, qdist / dtSec);
        p.vx = (qdx / qdist) * pullSpd;
        p.vy = (qdy / qdist) * pullSpd;
      } else {
        p.vx = 0;
        p.vy = 0;
        p.quicksandPullUntil = 0;
      }
    } else if (onIce) {
      // Slippery low-friction drift/slide momentum across the entire frozen lake!
      const speed = getMoveSpeed(state, p, now) * ICE_SPEED_MULT;
      const hasInput = Math.hypot(p.inputX, p.inputY) > 0.08;
      const targetVx = p.inputX * speed;
      const targetVy = p.inputY * speed;
      const blend = Math.min(1, (hasInput ? 2.4 : 1.0) * dtSec);
      p.vx += (targetVx - p.vx) * blend;
      p.vy += (targetVy - p.vy) * blend;
    } else {
      const speed = getMoveSpeed(state, p, now);
      p.vx = p.inputX * speed;
      p.vy = p.inputY * speed;
    }

    const rawX = p.x + p.vx * dtSec;
    const rawY = p.y + p.vy * dtSec;
    const resolved = resolveArenaBoundsAndWalls(rawX, rawY, state.walls);
    if (onIce) {
      if (Math.abs(resolved.x - rawX) > 0.5) p.vx *= 0.25;
      if (Math.abs(resolved.y - rawY) > 0.5) p.vy *= 0.25;
    }
    p.x = resolved.x;
    p.y = resolved.y;

    // Trampolines (Garden unique mechanic: bounce OPPOSITE / away from trampoline!)
    if (!isBouncing && now >= p.trampolineCooldownUntil && state.trampolines.length > 0) {
      for (const tr of state.trampolines) {
        const dist = Math.hypot(p.x - tr.x, p.y - tr.y);
        if (dist <= tr.radius + PLAYER_RADIUS * 0.45) {
          // Bounce away from trampoline center (opposite to incoming side)
          let dirX = p.x - tr.x;
          let dirY = p.y - tr.y;
          let mag = Math.hypot(dirX, dirY);
          if (mag < 4) {
            dirX = -p.inputX;
            dirY = -p.inputY;
            mag = Math.hypot(dirX, dirY);
          }
          if (mag < 0.15) {
            dirX = -p.facingX;
            dirY = -p.facingY;
            mag = Math.hypot(dirX, dirY);
          }
          if (mag < 0.15) {
            dirX = 0;
            dirY = -1;
            mag = 1;
          }
          p.bounceDirX = dirX / mag;
          p.bounceDirY = dirY / mag;
          p.facingX = p.bounceDirX;
          p.facingY = p.bounceDirY;
          p.bounceUntil = now + BOUNCE_DURATION_MS;
          p.trampolineCooldownUntil = now + TRAMPOLINE_COOLDOWN_MS;
          p.dashUntil = 0;
          p.slowedUntil = 0;
          pushEvent(events, seqRef, "bounce", tr.x, tr.y, now, {
            color: "#4ade80",
            label: "BOING!",
          });
          break;
        }
      }
    }

    // Thin-Ice Patches (Danau Beku: step -> crack -> break into hole -> fall back to entry + STUN!)
    if (state.mapId === "ice" && state.iceZones.length > 0) {
      let insideHazardousPatch = false;
      let fellInHole = false;

      for (const iz of state.iceZones) {
        const nx = (p.x - iz.x) / (iz.rx + PLAYER_RADIUS * 0.15);
        const ny = (p.y - iz.y) / (iz.ry + PLAYER_RADIUS * 0.15);
        const inside = nx * nx + ny * ny <= 1;

        if (iz.state === "solid" && inside) {
          iz.state = "cracked";
          iz.stateUntil = now + ICE_CRACK_DURATION_MS;
          insideHazardousPatch = true;
          pushEvent(events, seqRef, "ice_crack", iz.x, iz.y, now, { color: "#bae6fd" });
        } else if (iz.state === "cracked" && inside) {
          insideHazardousPatch = true;
        } else if (iz.state === "hole") {
          // Slightly tighter inner hitbox for actually falling into the water hole
          const hx = (p.x - iz.x) / Math.max(8, iz.rx - 4);
          const hy = (p.y - iz.y) / Math.max(8, iz.ry - 4);
          if (hx * hx + hy * hy <= 1) {
            insideHazardousPatch = true;
            if (now >= p.iceFallImmuneUntil) {
              fellInHole = true;
              const holeX = p.x;
              const holeY = p.y;
              const safePos = resolveArenaBoundsAndWalls(p.lastSafeX, p.lastSafeY, state.walls);
              p.x = safePos.x;
              p.y = safePos.y;
              p.vx = 0;
              p.vy = 0;
              p.dashUntil = 0;
              p.stunUntil = now + ICE_FALL_STUN_MS;
              p.iceFallImmuneUntil = now + ICE_FALL_IMMUNITY_MS;
              pushEvent(events, seqRef, "ice_fall", holeX, holeY, now, {
                color: "#38bdf8",
                label: "🥶 STUN!",
              });
              break;
            }
          } else if (inside) {
            insideHazardousPatch = true;
          }
        }
      }

      // Record safe entry position whenever player is firmly on solid non-cracked ice
      if (!insideHazardousPatch && !fellInHole) {
        p.lastSafeX = p.x;
        p.lastSafeY = p.y;
      }
    }

    // Speed pads (Speed Up attribute zone)
    if (now >= p.boostUntil) {
      for (const pad of state.speedPads) {
        if (
          p.x >= pad.x - PLAYER_RADIUS * 0.4 &&
          p.x <= pad.x + pad.w + PLAYER_RADIUS * 0.4 &&
          p.y >= pad.y - PLAYER_RADIUS * 0.4 &&
          p.y <= pad.y + pad.h + PLAYER_RADIUS * 0.4
        ) {
          p.boostUntil = now + BOOST_DURATION_MS;
          pushEvent(events, seqRef, "boost", p.x, p.y, now, { color: "#ffd42e" });
          break;
        }
      }
    }

    // Slow zones (Garden Mud / Temple Shifting Quicksand — skipped while airborne from trampoline!)
    let touchedQuicksandId: string | null = null;
    if (now >= p.bounceUntil) {
      for (const sz of state.slowZones) {
        if (sz.state === "forming") continue;
        const nx = (p.x - sz.x) / (sz.rx + PLAYER_RADIUS * 0.2);
        const ny = (p.y - sz.y) / (sz.ry + PLAYER_RADIUS * 0.2);
        if (nx * nx + ny * ny <= 1) {
          p.slowedUntil =
            now + (sz.kind === "quicksand" ? SLOW_QUICKSAND_LINGER_MS : SLOW_LINGER_MS);
          p.slowKind = sz.kind;
          if (sz.kind === "quicksand") {
            touchedQuicksandId = sz.id;
            // First touch pulls player straight to the vortex center!
            if (p.quicksandZoneId !== sz.id && now >= p.dashUntil) {
              p.quicksandZoneId = sz.id;
              p.quicksandPullUntil = now + QUICKSAND_SNAP_DURATION_MS;
            } else if (now >= p.dashUntil && now >= p.quicksandPullUntil) {
              // Ongoing heavy drag back toward vortex center when struggling to walk out
              const pdx = sz.x - p.x;
              const pdy = sz.y - p.y;
              const pdist = Math.hypot(pdx, pdy);
              if (pdist > 6) {
                const pulled = resolveArenaBoundsAndWalls(
                  p.x + (pdx / pdist) * QUICKSAND_PULL_SPEED * dtSec,
                  p.y + (pdy / pdist) * QUICKSAND_PULL_SPEED * dtSec,
                  state.walls,
                );
                p.x = pulled.x;
                p.y = pulled.y;
              }
            }
          }
          break;
        }
      }
    }
    if (touchedQuicksandId === null) {
      p.quicksandZoneId = null;
      p.quicksandPullUntil = 0;
    }

    // Moving Cars collision (City unique mechanic: hit -> knockback + STUN!)
    if (state.movingCars.length > 0 && now >= p.carHitImmuneUntil) {
      for (const car of state.movingCars) {
        const halfW = car.w / 2;
        const halfH = car.h / 2;
        const closestX = Math.max(car.x - halfW, Math.min(p.x, car.x + halfW));
        const closestY = Math.max(car.y - halfH, Math.min(p.y, car.y + halfH));
        const cdx = p.x - closestX;
        const cdy = p.y - closestY;
        if (cdx * cdx + cdy * cdy < (PLAYER_RADIUS - 2) * (PLAYER_RADIUS - 2)) {
          p.stunUntil = now + CAR_STUN_MS;
          p.carHitImmuneUntil = now + CAR_HIT_IMMUNITY_MS;
          p.dashUntil = 0;

          // Knock player sideways out of car lane so they don't get chain-run-over
          let pushX = 0;
          let pushY = 0;
          if (Math.abs(car.vx) > Math.abs(car.vy)) {
            pushY = p.y >= car.y ? 32 : -32;
            pushX = Math.sign(car.vx) * 14;
          } else {
            pushX = p.x >= car.x ? 32 : -32;
            pushY = Math.sign(car.vy) * 14;
          }
          const pushed = resolveArenaBoundsAndWalls(p.x + pushX, p.y + pushY, state.walls);
          p.x = pushed.x;
          p.y = pushed.y;
          pushEvent(events, seqRef, "car_hit", p.x, p.y, now, {
            color: "#facc15",
            label: "💫 STUN!",
          });
          break;
        }
      }
    }

    // Portals
    if (now >= p.portalCooldownUntil && map.portals.length > 0) {
      for (const portal of map.portals) {
        const dist = Math.hypot(p.x - portal.x, p.y - portal.y);
        if (dist <= portal.radius + PLAYER_RADIUS * 0.35) {
          const dest = map.portals.find((other) => other.id === portal.pairId);
          if (dest) {
            pushEvent(events, seqRef, "portal", portal.x, portal.y, now, {
              color: portal.color === "cyan" ? "#35d9f7" : "#f65287",
            });
            p.x = dest.x;
            p.y = dest.y;
            p.portalCooldownUntil = now + PORTAL_COOLDOWN_MS;
            pushEvent(events, seqRef, "portal", dest.x, dest.y, now, {
              color: portal.color === "cyan" ? "#35d9f7" : "#f65287",
            });
            break;
          }
        }
      }
    }
  }

  // 2. Mode-specific rules
  let winner: GameResult | null = null;

  if (state.config.mode === "bomb") {
    // Spawn next bomb after explosion breather
    if (!state.bombHolderId && state.nextBombAt !== null && now >= state.nextBombAt) {
      const alivePlayers = state.players.filter((p) => p.alive);
      if (alivePlayers.length > 1) {
        const nextHolder = pickRandom(alivePlayers, rng);
        state.bombHolderId = nextHolder.id;
        state.bombRound += 1;
        state.bombEndsAt = now + bombFuseForRound(state.config.bombDurationSec, state.bombRound);
        state.nextBombAt = null;
        nextHolder.tagImmuneUntil = now + 600;
      }
    }

    const holder = state.bombHolderId
      ? state.players.find((p) => p.id === state.bombHolderId && p.alive) ?? null
      : null;

    if (holder) {
      // Check bomb detonation first if fuse already expired
      if (state.bombEndsAt !== null && now >= state.bombEndsAt) {
        holder.alive = false;
        holder.eliminatedAt = now;
        holder.vx = 0;
        holder.vy = 0;
        pushEvent(events, seqRef, "bomb_explode", holder.x, holder.y, now, {
          color: "#ff3b5c",
          label: "DUAR!",
        });
        systemMessages.push({
          channel: "public",
          content: `💥 Bom meledak! ${holder.nickname} tereliminasi.`,
        });
        state.bombHolderId = null;
        state.bombEndsAt = null;

        const aliveLeft = state.players.filter((p) => p.alive);
        if (aliveLeft.length <= 1) {
          const champ = aliveLeft[0];
          winner = {
            winnerTeam: champ?.id ?? "none",
            winnerPlayerIds: champ ? [champ.id] : [],
            reason: champ
              ? `${champ.nickname} bertahan hidup terakhir dan memenangkan Jangan Meledak!`
              : "Semua pemain tereliminasi!",
          };
        } else {
          state.nextBombAt = now + BOMB_NEXT_DELAY_MS;
        }
      } else if (now >= holder.tagImmuneUntil) {
        // Check bomb pass collision
        let closestTarget: TagdashPlayerInternal | null = null;
        let closestDist = TAG_DISTANCE;

        for (const other of state.players) {
          if (other.id === holder.id || !other.alive) continue;
          if (now < other.tagImmuneUntil) continue;
          const dist = Math.hypot(holder.x - other.x, holder.y - other.y);
          if (dist <= closestDist) {
            closestDist = dist;
            closestTarget = other;
          }
        }

        if (closestTarget) {
          state.bombHolderId = closestTarget.id;
          holder.tagsCount += 1;
          holder.tagImmuneUntil = now + TAG_IMMUNITY_MS;
          closestTarget.tagImmuneUntil = now + TAG_IMMUNITY_MS;
          pushEvent(
            events,
            seqRef,
            "bomb_pass",
            (holder.x + closestTarget.x) / 2,
            (holder.y + closestTarget.y) / 2,
            now,
            { color: "#ff7a18", label: "OPER!" },
          );
        }
      }
    }
  } else if (state.config.mode === "flag") {
    const holder = state.flagHolderId
      ? state.players.find((p) => p.id === state.flagHolderId && p.alive) ?? null
      : null;

    if (!holder) {
      // Pick up dropped/center flag
      for (const p of state.players) {
        if (!p.alive) continue;
        const dist = Math.hypot(p.x - state.flagX, p.y - state.flagY);
        if (dist <= FLAG_PICKUP_DISTANCE) {
          state.flagHolderId = p.id;
          p.tagImmuneUntil = now + TAG_IMMUNITY_MS;
          pushEvent(events, seqRef, "flag_pickup", p.x, p.y, now, {
            color: "#ffd42e",
            label: "BENDERA!",
          });
          break;
        }
      }
    } else {
      state.flagX = holder.x;
      state.flagY = holder.y;
      holder.score += dtSec;

      // Check steal collision
      if (now >= holder.tagImmuneUntil) {
        let stealer: TagdashPlayerInternal | null = null;
        let closestDist = TAG_DISTANCE;
        for (const other of state.players) {
          if (other.id === holder.id || !other.alive) continue;
          const dist = Math.hypot(holder.x - other.x, holder.y - other.y);
          if (dist <= closestDist) {
            closestDist = dist;
            stealer = other;
          }
        }
        if (stealer) {
          state.flagHolderId = stealer.id;
          state.flagX = stealer.x;
          state.flagY = stealer.y;
          stealer.tagsCount += 1;
          holder.tagImmuneUntil = now + TAG_IMMUNITY_MS;
          stealer.tagImmuneUntil = now + TAG_IMMUNITY_MS;
          pushEvent(
            events,
            seqRef,
            "flag_steal",
            (holder.x + stealer.x) / 2,
            (holder.y + stealer.y) / 2,
            now,
            { color: "#ffd42e", label: "REBUT!" },
          );
        }
      }

      // Check target score reached
      const currentHolder = state.flagHolderId
        ? state.players.find((p) => p.id === state.flagHolderId)
        : null;
      if (currentHolder && currentHolder.score >= state.flagTargetScore) {
        currentHolder.score = state.flagTargetScore;
        winner = {
          winnerTeam: currentHolder.id,
          winnerPlayerIds: [currentHolder.id],
          reason: `🚩 ${currentHolder.nickname} mencapai ${state.flagTargetScore} poin dan memenangkan Rebutan Bendera!`,
        };
      }
    }

    // Check match timer expired
    if (!winner && state.matchEndsAt !== null && now >= state.matchEndsAt) {
      const sorted = [...state.players].sort((a, b) => b.score - a.score);
      const topScore = sorted[0]?.score ?? 0;
      const topPlayers = sorted.filter((p) => Math.abs(p.score - topScore) < 0.05);
      winner = {
        winnerTeam: topPlayers.length === 1 ? topPlayers[0]!.id : "tie",
        winnerPlayerIds: topPlayers.map((p) => p.id),
        reason:
          topScore <= 0
            ? "Waktu habis! Belum ada yang memegang bendera."
            : topPlayers.length === 1
              ? `🚩 ${topPlayers[0]!.nickname} menang dengan ${Math.floor(topScore)} poin!`
              : `🚩 Seri! ${topPlayers.map((p) => p.nickname).join(" & ")} sama-sama meraih ${Math.floor(topScore)} poin!`,
      };
    }
  } else if (state.config.mode === "infection") {
    // Runners accumulate survival seconds as score
    for (const p of state.players) {
      if (p.alive && !p.isChaser) {
        p.score += dtSec;
      }
    }

    // Chasers tag runners
    const chasers = state.players.filter((p) => p.alive && p.isChaser && now >= p.stunUntil);
    const runners = state.players.filter((p) => p.alive && !p.isChaser);

    for (const chaser of chasers) {
      for (const runner of runners) {
        if (runner.isChaser) continue;
        const dist = Math.hypot(chaser.x - runner.x, chaser.y - runner.y);
        if (dist <= TAG_DISTANCE) {
          runner.isChaser = true;
          runner.stunUntil = now + INFECT_STUN_MS;
          runner.dashUntil = 0;
          chaser.tagsCount += 1;
          pushEvent(
            events,
            seqRef,
            "infect",
            runner.x,
            runner.y,
            now,
            { color: "#a855f7", label: "KENA!" },
          );
          systemMessages.push({
            channel: "public",
            content: `👾 ${runner.nickname} tertangkap oleh ${chaser.nickname} dan ikut menjadi pengejar!`,
          });
        }
      }
    }

    const remainingRunners = state.players.filter((p) => p.alive && !p.isChaser);
    if (remainingRunners.length === 0) {
      const origChaser = state.players.find((p) => p.isOriginalChaser);
      const topTagger = [...state.players].sort((a, b) => b.tagsCount - a.tagsCount)[0];
      winner = {
        winnerTeam: "chasers",
        winnerPlayerIds: origChaser ? [origChaser.id] : [],
        reason: `👾 Semua pelari tertangkap! Tim Pengejar menang${topTagger && topTagger.tagsCount > 0 ? ` (MVP: ${topTagger.nickname}, ${topTagger.tagsCount} tangkapan)` : ""}!`,
      };
    } else if (state.matchEndsAt !== null && now >= state.matchEndsAt) {
      winner = {
        winnerTeam: "runners",
        winnerPlayerIds: remainingRunners.map((p) => p.id),
        reason: `🛡️ Waktu habis! ${remainingRunners.map((p) => p.nickname).join(", ")} berhasil bertahan hingga akhir!`,
      };
    }
  }

  state.events = events;
  state.eventSeq = seqRef.value;

  if (winner) {
    state.phase = "GAME_OVER";
    state.phaseEndsAt = null;
    state.winner = winner;
    for (const p of state.players) {
      p.vx = 0;
      p.vy = 0;
    }
    systemMessages.push({ channel: "public", content: winner.reason });
  }

  return {
    state,
    systemMessages: systemMessages.length > 0 ? systemMessages : undefined,
  };
}

export function getTagdashPlayerView(
  state: TagdashState,
  playerId: string,
  now: number = Date.now(),
): TagdashPlayerView {
  const map = TAGDASH_MAPS[state.mapId];
  return {
    phase: state.phase,
    mode: state.config.mode,
    mapId: state.mapId,
    mapName: map.name,
    arenaWidth: ARENA_WIDTH,
    arenaHeight: ARENA_HEIGHT,
    playerRadius: PLAYER_RADIUS,
    walls: state.walls,
    portals: map.portals,
    speedPads: state.speedPads,
    slowZones: state.slowZones,
    trampolines: state.trampolines,
    iceZones: state.iceZones,
    movingCars: state.movingCars,
    fallingRocks: state.fallingRocks.map((rock) => ({
      id: rock.id,
      x: rock.x,
      y: rock.y,
      radius: rock.radius,
      phase: rock.phase,
      progress:
        rock.phase === "shadow"
          ? Math.max(0, Math.min(1, (now - rock.spawnedAt) / Math.max(1, rock.impactAt - rock.spawnedAt)))
          : Math.max(0, Math.min(1, (now - rock.impactAt) / Math.max(1, rock.endsAt - rock.impactAt))),
      seed: rock.seed,
    })),
    serverTime: now,
    countdownRemainingMs:
      state.phase === "COUNTDOWN" && state.phaseEndsAt !== null
        ? Math.max(0, state.phaseEndsAt - now)
        : null,
    matchRemainingMs:
      state.phase === "PLAYING" && state.matchEndsAt !== null
        ? Math.max(0, state.matchEndsAt - now)
        : null,
    bombHolderId: state.bombHolderId,
    bombRemainingMs:
      state.phase === "PLAYING" && state.bombEndsAt !== null
        ? Math.max(0, state.bombEndsAt - now)
        : null,
    bombRound: state.bombRound,
    flagHolderId: state.flagHolderId,
    flagX: state.flagX,
    flagY: state.flagY,
    flagTargetScore: state.flagTargetScore,
    players: state.players.map((p) => {
      const cdTotal = getDashCooldownMs(state, p);
      const cdRem = Math.max(0, p.dashCooldownUntil - now);
      return {
        id: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        vx: Math.round(p.vx),
        vy: Math.round(p.vy),
        facingX: Math.round(p.facingX * 100) / 100,
        facingY: Math.round(p.facingY * 100) / 100,
        alive: p.alive,
        isChaser: p.isChaser,
        isOriginalChaser: p.isOriginalChaser,
        score: Math.round(p.score * 10) / 10,
        tagsCount: p.tagsCount,
        isDashing: now < p.dashUntil,
        isBouncing: now < p.bounceUntil,
        bounceProgress:
          now < p.bounceUntil
            ? Math.max(0, Math.min(1, 1 - (p.bounceUntil - now) / BOUNCE_DURATION_MS))
            : 0,
        dashCooldownRatio: cdTotal > 0 ? Math.min(1, cdRem / cdTotal) : 0,
        dashCooldownRemainingMs: cdRem,
        isImmune: now < p.tagImmuneUntil,
        isStunned: now < p.stunUntil,
        isBoosted: now < p.boostUntil,
        isSlowed: now < p.slowedUntil && now >= p.boostUntil && now >= p.bounceUntil,
        slowKind:
          now < p.slowedUntil && now >= p.boostUntil && now >= p.bounceUntil ? p.slowKind : null,
        onIce: p.onIce,
      };
    }),
    myPlayerId: playerId,
    events: state.events,
    winner: state.winner,
  };
}

export function getTagdashChatChannels(): ChatChannel[] {
  return ["public"];
}
