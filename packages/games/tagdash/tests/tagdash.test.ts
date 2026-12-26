import { describe, expect, test } from "bun:test";
import { createSeededRng } from "@gemoji/game-core";
import type { Player } from "@gemoji/shared";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  PLAYER_RADIUS,
  TAGDASH_MAPS,
  generateMapLayout,
  getTagdashPlayerView,
  onTagdashTick,
  tagdashGameModule,
} from "../src/index";

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    nickname: `Pemain${i + 1}`,
    avatar: "fox",
    isHost: i === 0,
    isConnected: true,
    joinedAt: i,
  }));
}

describe("tagdash game engine", () => {
  test("Bomb mode: countdown -> playing with configurable bombDurationSec, bomb pass, detonation, and silent game-over input", () => {
    expect(ARENA_WIDTH).toBe(540);
    expect(ARENA_HEIGHT).toBe(840);
    expect(PLAYER_RADIUS).toBe(19);

    const players = makePlayers(2);
    const config = tagdashGameModule.parseConfig({
      mode: "bomb",
      mapId: "garden",
      bombDurationSec: 30,
    });
    let state = tagdashGameModule.init(players, config, {
      now: 1000,
      rng: createSeededRng(42),
    });

    expect(state.phase).toBe("COUNTDOWN");
    expect(state.bombHolderId).not.toBeNull();

    state = onTagdashTick(state, 4000, 50).state;
    expect(state.phase).toBe("PLAYING");
    expect(state.bombEndsAt).toBe(4000 + 30_000);

    const holderId = state.bombHolderId!;
    const otherId = players.find((p) => p.id !== holderId)!.id;
    const holder = state.players.find((p) => p.id === holderId)!;
    const other = state.players.find((p) => p.id === otherId)!;

    holder.x = 260;
    holder.y = 350;
    other.x = 275;
    other.y = 350;
    state = onTagdashTick(state, 4100, 50).state;
    expect(state.bombHolderId).toBe(otherId);
    expect(holder.tagsCount).toBe(1);

    state = onTagdashTick(state, 4200, 50).state;
    expect(state.bombHolderId).toBe(otherId);

    const detonateAt = state.bombEndsAt! + 10;
    state = onTagdashTick(state, detonateAt, 50).state;
    expect(state.phase).toBe("GAME_OVER");
    expect(other.alive).toBe(false);
    expect(state.winner?.winnerPlayerIds).toEqual([holderId]);

    // Late inputs arriving after GAME_OVER must NOT produce an error warning
    expect(
      tagdashGameModule.validateAction(state, holderId, {
        actionType: "SET_INPUT",
        data: { dx: 1, dy: 0 },
      }),
    ).toBeNull();
    expect(
      tagdashGameModule.validateAction(state, otherId, {
        actionType: "DASH",
        data: { dx: 0, dy: 1 },
      }),
    ).toBeNull();
  });

  test("Flag mode: pickup, score accumulation, steal, and winning at target score", () => {
    const players = makePlayers(2);
    const config = tagdashGameModule.parseConfig({
      mode: "flag",
      mapId: "garden",
      matchDurationSec: 90,
    });
    let state = tagdashGameModule.init(players, config, {
      now: 1000,
      rng: createSeededRng(7),
    });
    state = onTagdashTick(state, 4000, 50).state;
    expect(state.phase).toBe("PLAYING");

    const p1 = state.players[0]!;
    const p2 = state.players[1]!;

    p1.x = state.flagX;
    p1.y = state.flagY;
    p2.x = 60;
    p2.y = 60;
    state = onTagdashTick(state, 4050, 50).state;
    expect(state.flagHolderId).toBe(p1.id);

    let t = 4050;
    for (let i = 0; i < 10; i++) {
      t += 100;
      state = onTagdashTick(state, t, 100).state;
    }
    expect(p1.score).toBeGreaterThanOrEqual(0.95);

    p2.x = p1.x + 10;
    p2.y = p1.y;
    state = onTagdashTick(state, t + 1000, 50).state;
    expect(state.flagHolderId).toBe(p2.id);
    expect(p2.tagsCount).toBe(1);

    p2.score = state.flagTargetScore - 0.02;
    p1.x = 50;
    p1.y = 50;
    state = onTagdashTick(state, t + 1100, 100).state;
    expect(state.phase).toBe("GAME_OVER");
    expect(state.winner?.winnerPlayerIds).toEqual([p2.id]);
  });

  test("Infection mode: chaser tags runners and wins when all are infected", () => {
    const players = makePlayers(3);
    const config = tagdashGameModule.parseConfig({
      mode: "infection",
      mapId: "temple",
      matchDurationSec: 60,
    });
    let state = tagdashGameModule.init(players, config, {
      now: 1000,
      rng: createSeededRng(12),
    });
    state = onTagdashTick(state, 4000, 50).state;

    const chaser = state.players.find((p) => p.isChaser)!;
    const runners = state.players.filter((p) => !p.isChaser);
    expect(runners.length).toBe(2);

    runners[0]!.x = chaser.x + 10;
    runners[0]!.y = chaser.y;
    state = onTagdashTick(state, 4100, 50).state;
    expect(runners[0]!.isChaser).toBe(true);
    expect(state.phase).toBe("PLAYING");

    runners[1]!.x = chaser.x + 10;
    runners[1]!.y = chaser.y;
    state = onTagdashTick(state, 4200, 50).state;
    expect(runners[1]!.isChaser).toBe(true);
    expect(state.phase).toBe("GAME_OVER");
    expect(state.winner?.winnerTeam).toBe("chasers");
  });

  test("Unique map mechanics: Garden mud + trampoline bounce, City moving car stun, Temple labyrinth + 5 wide shifting quicksands, Space portals + speed pads, Ice slippery drift", () => {
    const players = makePlayers(2);

    // 1. GARDEN: Large deep mud slows players + trampolines launch players far!
    const gardenState = onTagdashTick(
      tagdashGameModule.init(
        players,
        tagdashGameModule.parseConfig({ mode: "flag", mapId: "garden" }),
        { now: 1000, rng: createSeededRng(101) },
      ),
      4000,
      50,
    ).state;
    expect(gardenState.speedPads.length).toBe(0);
    expect(gardenState.movingCars.length).toBe(0);
    expect(gardenState.slowZones.length).toBeGreaterThanOrEqual(2);
    expect(gardenState.trampolines.length).toBeGreaterThanOrEqual(5);
    const mud = gardenState.slowZones[0]!;
    expect(mud.kind).toBe("mud");
    expect(mud.rx).toBeGreaterThanOrEqual(60);
    const gp = gardenState.players[0]!;
    gp.x = mud.x;
    gp.y = mud.y;
    onTagdashTick(gardenState, 4050, 50);
    expect(gp.slowedUntil).toBeGreaterThan(4050);
    expect(gp.slowKind).toBe("mud");

    // Step on Garden Trampoline from the LEFT -> bounces OPPOSITE (back LEFT, away from trampoline)!
    const tramp = gardenState.trampolines[0]!;
    gp.x = tramp.x - 16;
    gp.y = tramp.y;
    gp.inputX = 1;
    gp.inputY = 0;
    onTagdashTick(gardenState, 4150, 50);
    expect(gp.bounceUntil).toBeGreaterThan(4150);
    expect(gp.bounceDirX).toBeLessThan(-0.9);
    expect(gardenState.events.some((e) => e.kind === "bounce")).toBe(true);
    const startBounceX = gp.x;
    onTagdashTick(gardenState, 4200, 50);
    expect(gp.x).toBeLessThan(startBounceX - 20);

    // 2. CITY: Dense traffic (8 moving cars, 2 per lane) & stun players on impact
    const cityState = onTagdashTick(
      tagdashGameModule.init(
        players,
        tagdashGameModule.parseConfig({ mode: "flag", mapId: "city" }),
        { now: 1000, rng: createSeededRng(202) },
      ),
      4000,
      50,
    ).state;
    expect(cityState.movingCars.length).toBe(8);
    expect(cityState.slowZones.length).toBe(0);
    expect(cityState.speedPads.length).toBe(0);
    const car = cityState.movingCars[0]!;
    const prevY = car.y;
    const cp = cityState.players[0]!;
    cp.x = car.x;
    cp.y = car.y + car.vy * 0.05;
    onTagdashTick(cityState, 4050, 50);
    expect(car.y).not.toBe(prevY);
    expect(cp.stunUntil).toBeGreaterThan(4050);
    expect(cityState.events.some((e) => e.kind === "car_hit")).toBe(true);

    // 3. TEMPLE: True labyrinth maze + 5 shifting quicksands that immediately pull player to center!
    const templeState = onTagdashTick(
      tagdashGameModule.init(
        players,
        tagdashGameModule.parseConfig({ mode: "flag", mapId: "temple" }),
        { now: 1000, rng: createSeededRng(303) },
      ),
      4000,
      50,
    ).state;
    expect(templeState.walls.some((w) => w.kind === "maze_wall")).toBe(true);
    expect(templeState.slowZones.length).toBe(5);
    const qs = templeState.slowZones[0]!;
    const tp = templeState.players[0]!;
    tp.x = qs.x + 26;
    tp.y = qs.y;
    tp.inputX = 0;
    tp.inputY = 0;
    const distBeforePull = Math.hypot(tp.x - qs.x, tp.y - qs.y);
    onTagdashTick(templeState, 4050, 50);
    expect(tp.quicksandPullUntil).toBeGreaterThan(4050);
    onTagdashTick(templeState, 4150, 100);
    expect(Math.hypot(tp.x - qs.x, tp.y - qs.y)).toBeLessThan(distBeforePull - 15);

    const initialQsSnapshot = JSON.stringify(templeState.slowZones.map((z) => [z.x, z.y]));
    const shiftAt = templeState.nextQuicksandShiftAt! + 10;
    onTagdashTick(templeState, shiftAt, 50);
    expect(templeState.slowZones.every((z) => z.state === "forming")).toBe(true);
    expect(JSON.stringify(templeState.slowZones.map((z) => [z.x, z.y]))).not.toBe(initialQsSnapshot);
    onTagdashTick(templeState, shiftAt + 1300, 50);
    expect(templeState.slowZones.every((z) => z.state === "active")).toBe(true);

    // Temple falling boulders: 3 giant rocks, 1.5s shadow -> impact -> STUN player caught underneath!
    templeState.fallingRocks = [];
    tp.stunUntil = 0;
    tp.rockHitImmuneUntil = 0;
    const rockSpawnAt = templeState.nextFallingRockAt! + 10;
    onTagdashTick(templeState, rockSpawnAt, 50);
    expect(templeState.fallingRocks.length).toBe(3);
    const rock = templeState.fallingRocks[0]!;
    expect(rock.phase).toBe("shadow");
    expect(rock.impactAt - rock.spawnedAt).toBe(1500);
    expect(rock.radius).toBeGreaterThanOrEqual(56);
    tp.x = rock.x;
    tp.y = rock.y;
    onTagdashTick(templeState, rock.impactAt + 10, 50);
    expect(rock.phase).toBe("impact");
    expect(tp.stunUntil).toBeGreaterThan(rock.impactAt);
    expect(templeState.events.some((e) => e.kind === "rock_hit")).toBe(true);
    onTagdashTick(templeState, rock.endsAt + 10, 50);
    expect(templeState.fallingRocks.some((r) => r.id === rock.id)).toBe(false);

    // 4. SPACE: Portals + Speed Pads + 5s Dash cooldown
    let spaceState = onTagdashTick(
      tagdashGameModule.init(
        players,
        tagdashGameModule.parseConfig({ mode: "flag", mapId: "space" }),
        { now: 1000, rng: createSeededRng(404) },
      ),
      4000,
      50,
    ).state;
    expect(spaceState.slowZones.length).toBe(0);
    expect(spaceState.movingCars.length).toBe(0);
    expect(spaceState.speedPads.length).toBe(4);
    const sp = spaceState.players[0]!;
    const portalA = TAGDASH_MAPS.space.portals[0]!;
    const portalB = TAGDASH_MAPS.space.portals.find((p) => p.id === portalA.pairId)!;
    sp.x = portalA.x;
    sp.y = portalA.y;
    spaceState = onTagdashTick(spaceState, 4100, 50).state;
    expect(Math.hypot(sp.x - portalB.x, sp.y - portalB.y)).toBeLessThan(2);

    const pad = spaceState.speedPads[0]!;
    sp.x = pad.x + pad.w / 2;
    sp.y = pad.y + pad.h / 2;
    spaceState = onTagdashTick(spaceState, 4200, 50).state;
    expect(sp.boostUntil).toBeGreaterThan(4200);

    spaceState = tagdashGameModule.reduce(
      spaceState,
      sp.id,
      { actionType: "DASH", data: { dx: 1, dy: 0 } },
      4300,
    ).state;
    spaceState = onTagdashTick(spaceState, 4350, 50).state;
    expect(sp.dashCooldownUntil).toBe(4300 + 5000);
    const viewAfterDash = getTagdashPlayerView(spaceState, sp.id, 4350);
    expect(viewAfterDash.players.find((p) => p.id === sp.id)!.dashCooldownRemainingMs).toBe(4950);

    // 5. ICE (Danau Beku): ENTIRE floor is slippery + thin ice patches crack -> hole -> respawn w/ stun -> refreeze!
    const iceState = onTagdashTick(
      tagdashGameModule.init(
        players,
        tagdashGameModule.parseConfig({ mode: "flag", mapId: "ice" }),
        { now: 1000, rng: createSeededRng(505) },
      ),
      4000,
      50,
    ).state;
    expect(iceState.iceZones.length).toBeGreaterThanOrEqual(12);
    expect(iceState.iceZones[0]!.rx).toBeGreaterThanOrEqual(38);
    const ip = iceState.players[0]!;
    // Even at spawn corner (outside thin-ice patches), surface is slippery!
    ip.inputX = 1;
    ip.inputY = 0;
    onTagdashTick(iceState, 4050, 100);
    onTagdashTick(iceState, 4150, 100);
    expect(ip.onIce).toBe(true);
    expect(ip.vx).toBeGreaterThan(50);
    ip.inputX = 0;
    ip.inputY = 0;
    const xBeforeSlide = ip.x;
    onTagdashTick(iceState, 4250, 100);
    expect(ip.x).toBeGreaterThan(xBeforeSlide + 4);

    // Step onto a thin-ice patch -> cracks -> breaks into hole -> player returns to safe entry with STUN -> refreezes!
    const patch = iceState.iceZones[0]!;
    expect(patch.state).toBe("solid");
    // Record safe entry position just outside the patch
    const safeX = patch.x - patch.rx - 26;
    const safeY = patch.y;
    ip.x = safeX;
    ip.y = safeY;
    ip.vx = 0;
    ip.vy = 0;
    onTagdashTick(iceState, 4350, 50);
    expect(Math.hypot(ip.lastSafeX - safeX, ip.lastSafeY - safeY)).toBeLessThan(2);

    // Move onto patch -> cracks!
    ip.x = patch.x;
    ip.y = patch.y;
    onTagdashTick(iceState, 4400, 50);
    expect(patch.state).toBe("cracked");

    // Advance past crack duration -> becomes open hole, player falls back to safe entry + STUN!
    const breakAt = patch.stateUntil + 10;
    onTagdashTick(iceState, breakAt, 50);
    expect(patch.state).toBe("hole");
    expect(ip.stunUntil).toBeGreaterThan(breakAt);
    expect(Math.hypot(ip.x - safeX, ip.y - safeY)).toBeLessThan(3);
    expect(iceState.events.some((e) => e.kind === "ice_fall")).toBe(true);

    // Advance past hole duration -> refreezes back to solid!
    const refreezeAt = patch.stateUntil + 10;
    onTagdashTick(iceState, refreezeAt, 50);
    expect(patch.state).toBe("solid");
  });

  test("Complex obstacles are diverse across all 5 maps and vary per match", () => {
    for (const mapId of ["garden", "city", "temple", "space", "ice"] as const) {
      const layoutA = generateMapLayout(mapId, createSeededRng(700 + mapId.length));
      const layoutB = generateMapLayout(mapId, createSeededRng(900 + mapId.length));
      expect(layoutA.walls.length).toBeGreaterThanOrEqual(7);
      expect(JSON.stringify(layoutA.walls)).not.toBe(JSON.stringify(layoutB.walls));
    }
  });
});
