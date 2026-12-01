import { describe, expect, it } from "bun:test";
import type { Player } from "@gemoji/shared";
import {
  AstronoiseConfigSchema,
  PENALTY_MS,
  SECTOR_PREP_DURATION_MS,
  WEIRD_SQUAD_NAMES,
  applyGlyphPress,
  applyMazeStep,
  assignSquadsForSector,
  computeMazeDistances,
  createAlienGlyphsPuzzle,
  createMazePuzzle,
  getAlienGlyphsModifiersForOccurrence,
  getAstronoisePlayerView,
  getMazeModifiersForOccurrence,
  initAstronoise,
  onAstronoiseTimeout,
  reduceAstronoise,
  rotateMazeClockwise,
  validateAstronoiseAction,
  type AstronoiseState,
  type MazeDirection,
} from "../src";

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    nickname: `Player ${idx + 1}`,
    avatar: "cat",
    isHost: idx === 0,
    isConnected: true,
    joinedAt: 1000 + idx,
  }));
}

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function startPlaying(state: AstronoiseState, now = 10_000, rng = makeSeededRng(99)): AstronoiseState {
  let curr = state;
  for (const p of curr.players) {
    curr = reduceAstronoise(curr, p.id, { actionType: "PLAYER_READY", data: {} }, now, rng).state;
  }
  expect(curr.phase).toBe("SECTOR_PREP");
  curr = onAstronoiseTimeout(curr, now + SECTOR_PREP_DURATION_MS).state;
  expect(curr.phase).toBe("PLAYING");
  return curr;
}

describe("Astronoise squad division & role swap", () => {
  it("matches the GDD 1+1 and 1+2 composition table for 2..8 players", () => {
    const expected: Record<number, number[]> = {
      2: [1],
      3: [2],
      4: [1, 1],
      5: [1, 2],
      6: [1, 1, 1],
      7: [1, 1, 2],
      8: [1, 1, 1, 1],
    };

    for (const [countStr, expectedActorCounts] of Object.entries(expected)) {
      const count = Number(countStr);
      const players = makePlayers(count);
      const { squads } = assignSquadsForSector(
        players.map((p) => p.id),
        "MAZE",
        1,
        {},
        [],
        makeSeededRng(count * 17),
      );

      expect(squads.length).toBe(expectedActorCounts.length);
      const actualActorCounts = squads.map((s) => s.actorIds.length).sort((a, b) => a - b);
      expect(actualActorCounts).toEqual(expectedActorCounts);

      // Every player appears exactly once
      const assigned = new Set<string>();
      for (const s of squads) {
        assigned.add(s.instructorId);
        for (const a of s.actorIds) assigned.add(a);
      }
      expect(assigned.size).toBe(count);
    }
  });

  it("swaps roles so previous actors become instructors on the next sector", () => {
    const players = makePlayers(4);
    const ids = players.map((p) => p.id);
    const rng = makeSeededRng(7);

    const first = assignSquadsForSector(ids, "MAZE", 1, {}, [], rng);
    const second = assignSquadsForSector(ids, "ALIEN_GLYPHS", 1, first.roles, first.pairs, rng);

    for (const id of ids) {
      expect(second.roles[id]).not.toBe(first.roles[id]);
    }
  });
});

describe("Astronoise progressive difficulty modifiers", () => {
  it("escalates MAZE difficulty on each repeat occurrence", () => {
    expect(getMazeModifiersForOccurrence(1)).toEqual({
      gridSize: 5,
      rotateEvery5: false,
      invertedControls: false,
    });
    expect(getMazeModifiersForOccurrence(2)).toEqual({
      gridSize: 6,
      rotateEvery5: false,
      invertedControls: false,
    });
    expect(getMazeModifiersForOccurrence(3)).toEqual({
      gridSize: 6,
      rotateEvery5: true,
      invertedControls: false,
    });
    expect(getMazeModifiersForOccurrence(4)).toEqual({
      gridSize: 6,
      rotateEvery5: true,
      invertedControls: true,
    });
  });

  it("escalates ALIEN_GLYPHS difficulty on each repeat occurrence", () => {
    expect(getAlienGlyphsModifiersForOccurrence(1)).toEqual({
      columnCount: 3,
      sequenceLength: 6,
      rotatedGlyphs: false,
      shuffleOnPress: false,
    });
    expect(getAlienGlyphsModifiersForOccurrence(2)).toEqual({
      columnCount: 4,
      sequenceLength: 8,
      rotatedGlyphs: false,
      shuffleOnPress: false,
    });
    expect(getAlienGlyphsModifiersForOccurrence(3)).toEqual({
      columnCount: 4,
      sequenceLength: 8,
      rotatedGlyphs: true,
      shuffleOnPress: false,
    });
    expect(getAlienGlyphsModifiersForOccurrence(4)).toEqual({
      columnCount: 4,
      sequenceLength: 8,
      rotatedGlyphs: true,
      shuffleOnPress: true,
    });
  });
});

describe("MAZE module mechanics", () => {
  it("generates solvable mazes and rotating 4x clockwise restores exact original grid", () => {
    const puzzle = createMazePuzzle(["p2"], 3, makeSeededRng(123));
    expect(puzzle.modifiers.gridSize).toBe(6);
    expect(puzzle.modifiers.rotateEvery5).toBe(true);

    // Solvable check via BFS
    const dist = computeMazeDistances(puzzle.cells, puzzle.piece);
    expect(dist[puzzle.finish.row]![puzzle.finish.col]!).toBeGreaterThanOrEqual(1);

    // Rotate 4 times -> identical cells, piece, finish
    let rotated = puzzle;
    for (let i = 0; i < 4; i++) {
      rotated = rotateMazeClockwise(rotated, 5000 + i);
    }
    expect(rotated.piece).toEqual(puzzle.piece);
    expect(rotated.finish).toEqual(puzzle.finish);
    expect(rotated.cells).toEqual(puzzle.cells);
  });

  it("enforces split buttons in 1+2 mode and strict asymmetric views", () => {
    const players = makePlayers(3);
    const config = AstronoiseConfigSchema.parse({
      totalSectors: 5,
      moduleFilter: "maze",
      durationPreset: "normal",
    });
    const init = initAstronoise(players, config, { now: 1000, rng: makeSeededRng(5) });
    const playing = startPlaying(init, 2000);

    const squad = playing.squads[0]!;
    expect(squad.actorIds.length).toBe(2);

    const instView = getAstronoisePlayerView(playing, squad.instructorId, 6000);
    expect(instView.me.puzzle?.kind).toBe("MAZE");
    expect(instView.me.puzzle?.role).toBe("INSTRUCTOR");
    expect("piece" in (instView.me.puzzle ?? {})).toBe(false);

    const actorA = squad.actorIds[0]!;
    const actorB = squad.actorIds[1]!;
    const actorAView = getAstronoisePlayerView(playing, actorA, 6000);
    const actorBView = getAstronoisePlayerView(playing, actorB, 6000);
    expect(actorAView.me.puzzle?.role).toBe("ACTOR");
    expect("cells" in (actorAView.me.puzzle ?? {})).toBe(false);

    if (actorAView.me.puzzle?.kind === "MAZE" && actorAView.me.puzzle.role === "ACTOR") {
      expect(actorAView.me.puzzle.allowedDirections.length).toBe(2);
      const forbidden: MazeDirection = actorAView.me.puzzle.allowedDirections.includes("UP")
        ? "LEFT"
        : "UP";
      expect(
        validateAstronoiseAction(playing, actorA, {
          actionType: "MAZE_MOVE",
          data: { direction: forbidden },
        }),
      ).not.toBeNull();
    }
    if (actorBView.me.puzzle?.kind === "MAZE" && actorBView.me.puzzle.role === "ACTOR") {
      expect(actorBView.me.puzzle.allowedDirections.length).toBe(2);
    }
  });

  it("rotates the entire grid every 5 steps of ANY kind (including wall bumps) and deducts -5s on wall hit", () => {
    const puzzle = createMazePuzzle(["p2"], 3, makeSeededRng(77));
    // Force piece to top-left (0,0) which definitely has top & left walls
    const forced = { ...puzzle, piece: { row: 0, col: 0 } };
    let curr = forced;
    for (let i = 1; i <= 4; i++) {
      const res = applyMazeStep(curr, "UP", 1000 + i * 100);
      expect(res.hitWall).toBe(true);
      expect(res.rotated).toBe(false);
      curr = res.puzzle;
    }
    const fifth = applyMazeStep(curr, "UP", 1500);
    expect(fifth.hitWall).toBe(true);
    expect(fifth.rotated).toBe(true);
    expect(fifth.puzzle.rotationCount).toBe(1);
    // Piece (0,0) rotated 90° clockwise on 6×6 grid becomes (0,5)
    expect(fifth.puzzle.piece).toEqual({ row: 0, col: 5 });

    // Also verify -5s global timer penalty in engine
    const players = makePlayers(2);
    const config = AstronoiseConfigSchema.parse({ moduleFilter: "maze" });
    const init = initAstronoise(players, config, { now: 1000, rng: makeSeededRng(11) });
    let playing = startPlaying(init, 2000);
    const squad = playing.squads[0]!;
    const actorId = squad.actorIds[0]!;
    if (squad.puzzle.kind === "MAZE") {
      playing = {
        ...playing,
        squads: [{ ...squad, puzzle: { ...squad.puzzle, piece: { row: 0, col: 0 } } }],
      };
    }
    const beforeEndsAt = playing.sectorEndsAt!;
    const afterHit = reduceAstronoise(
      playing,
      actorId,
      { actionType: "MAZE_MOVE", data: { direction: "UP" } },
      playing.sectorStartedAt! + 1000,
    ).state;

    expect(afterHit.sectorEndsAt).toBe(beforeEndsAt - PENALTY_MS.MAZE);
    expect(afterHit.lastPenalty?.amountMs).toBe(5000);
  });
});

describe("ALIEN_GLYPHS module mechanics", () => {
  it("guarantees every column has at least 1 exclusive unique glyph", () => {
    for (const occ of [1, 2, 3, 4]) {
      const puzzle = createAlienGlyphsPuzzle(["p2", "p3"], occ, makeSeededRng(occ * 31));
      for (let c = 0; c < puzzle.columns.length; c++) {
        const col = puzzle.columns[c]!;
        const others = new Set(
          puzzle.columns.filter((_, idx) => idx !== c).flat(),
        );
        const uniqueInCol = col.filter((g) => !others.has(g));
        expect(uniqueInCol.length).toBeGreaterThanOrEqual(1);
      }
      // 1+2 split evenly
      const countA = puzzle.actorButtons["p2"]!.length;
      const countB = puzzle.actorButtons["p3"]!.length;
      expect(countA).toBe(puzzle.modifiers.sequenceLength / 2);
      expect(countB).toBe(puzzle.modifiers.sequenceLength / 2);
    }
  });

  it("validates batch ONLY once all entries are filled, deducts -3s on wrong batch, and shuffles across actors", () => {
    const players = makePlayers(3);
    const config = AstronoiseConfigSchema.parse({
      totalSectors: 5,
      moduleFilter: "alien_glyphs",
      durationPreset: "normal",
    });
    const init = initAstronoise(players, config, { now: 1000, rng: makeSeededRng(21) });
    let playing = startPlaying(init, 2000);
    const squad = playing.squads[0]!;
    expect(squad.puzzle.kind).toBe("ALIEN_GLYPHS");
    if (squad.puzzle.kind !== "ALIEN_GLYPHS") return;

    const target = [...squad.puzzle.targetSequence];
    const beforeEndsAt = playing.sectorEndsAt!;

    // Helper to find which actor currently holds a glyph
    const findHolder = (st: AstronoiseState, glyphId: string) => {
      const sq = st.squads[0]!;
      if (sq.puzzle.kind !== "ALIEN_GLYPHS") throw new Error("not glyphs");
      for (const actId of sq.actorIds) {
        if ((sq.puzzle.actorButtons[actId] ?? []).some((b) => b.glyphId === glyphId)) {
          return actId;
        }
      }
      throw new Error(`glyph ${glyphId} not found`);
    };

    // Enter wrong order (reversed) -> first 5 presses must NOT trigger penalty!
    const wrongOrder = [...target].reverse();
    for (let i = 0; i < wrongOrder.length - 1; i++) {
      const g = wrongOrder[i]!;
      const actor = findHolder(playing, g);
      playing = reduceAstronoise(
        playing,
        actor,
        { actionType: "GLYPH_PRESS", data: { glyphId: g } },
        playing.sectorStartedAt! + 1000 + i * 100,
      ).state;
      expect(playing.sectorEndsAt).toBe(beforeEndsAt);
      expect(playing.lastPenalty).toBeNull();
    }

    // 6th press evaluates full batch -> wrong -> -3s penalty & reset enteredSequence to []
    const lastWrongGlyph = wrongOrder[wrongOrder.length - 1]!;
    const lastActor = findHolder(playing, lastWrongGlyph);
    playing = reduceAstronoise(
      playing,
      lastActor,
      { actionType: "GLYPH_PRESS", data: { glyphId: lastWrongGlyph } },
      playing.sectorStartedAt! + 2000,
    ).state;

    expect(playing.sectorEndsAt).toBe(beforeEndsAt - PENALTY_MS.ALIEN_GLYPHS);
    expect(playing.lastPenalty?.amountMs).toBe(3000);
    if (playing.squads[0]!.puzzle.kind === "ALIEN_GLYPHS") {
      expect(playing.squads[0]!.puzzle.enteredSequence).toEqual([]);
    }

    // Now enter the EXACT correct sequence -> completes Sector 1 & moves to Sector 2 READY_CHECK with leaderboard!
    for (let i = 0; i < target.length; i++) {
      const g = target[i]!;
      const actor = findHolder(playing, g);
      playing = reduceAstronoise(
        playing,
        actor,
        { actionType: "GLYPH_PRESS", data: { glyphId: g } },
        playing.sectorStartedAt! + 4000 + i * 100,
      ).state;
    }

    expect(playing.phase).toBe("READY_CHECK");
    expect(playing.sector).toBe(2);
    expect(playing.moduleOccurrence).toBe(2); // Escalated to 4 columns x 8 symbols!
    expect(playing.lastCompletedSector).not.toBeNull();
    expect(playing.lastCompletedSector!.leaderboard[0]!.completed).toBe(true);
    expect(playing.lastCompletedSector!.leaderboard[0]!.completionTimeMs).toBe(4500);

    // Verify occurrence 4 shuffle-across-actors actually changes actor glyph ownership
    const p4 = createAlienGlyphsPuzzle(["a1", "a2"], 4, makeSeededRng(10));
    expect(p4.modifiers.shuffleOnPress).toBe(true);
    const beforeSetA = new Set(p4.actorButtons["a1"]!.map((b) => b.glyphId));
    let changedOwner = false;
    let curPuzzle = p4;
    const rng = makeSeededRng(55);
    for (let i = 0; i < 4; i++) {
      const firstGlyph = curPuzzle.actorButtons["a1"]![0]!.glyphId;
      const res = applyGlyphPress(curPuzzle, firstGlyph, ["a1", "a2"], 5000 + i * 100, rng);
      curPuzzle = res.puzzle;
      const nextSetA = new Set(curPuzzle.actorButtons["a1"]!.map((b) => b.glyphId));
      if ([...nextSetA].some((g) => !beforeSetA.has(g))) {
        changedOwner = true;
      }
    }
    expect(changedOwner).toBe(true);
  });
});

describe("Global timer & Game Over conditions", () => {
  it("ends the game in defeat when the global timer expires", () => {
    const players = makePlayers(2);
    const config = AstronoiseConfigSchema.parse({ totalSectors: 3, moduleFilter: "alien_glyphs" });
    const init = initAstronoise(players, config, { now: 1000, rng: makeSeededRng(3) });
    const playing = startPlaying(init, 2000);

    const ended = onAstronoiseTimeout(playing, playing.sectorEndsAt!).state;
    expect(ended.phase).toBe("GAME_OVER");
    expect(ended.summary?.victory).toBe(false);
    expect(ended.summary?.sectorsCleared).toBe(0);
    expect(ended.winner?.winnerTeam).toBe("noise");
  });

  it("wins the game after clearing all configured sectors", () => {
    const players = makePlayers(2);
    const config = AstronoiseConfigSchema.parse({ totalSectors: 3, moduleFilter: "alien_glyphs" });
    const rng = makeSeededRng(42);
    let state = initAstronoise(players, config, { now: 1000, rng });
    let clock = 2000;

    for (let sec = 1; sec <= 3; sec++) {
      state = startPlaying(state, clock, rng);
      clock = state.sectorStartedAt! + 1000;
      const squad = state.squads[0]!;
      expect(squad.puzzle.kind).toBe("ALIEN_GLYPHS");
      if (squad.puzzle.kind !== "ALIEN_GLYPHS") return;
      const actorId = squad.actorIds[0]!;
      for (const glyphId of squad.puzzle.targetSequence) {
        clock += 200;
        state = reduceAstronoise(
          state,
          actorId,
          { actionType: "GLYPH_PRESS", data: { glyphId } },
          clock,
          rng,
        ).state;
      }
    }

    expect(state.phase).toBe("GAME_OVER");
    expect(state.summary?.victory).toBe(true);
    expect(state.summary?.sectorsCleared).toBe(3);
    expect(state.summary?.sectorHistory.length).toBe(3);
    expect(state.winner?.winnerTeam).toBe("crew");
    expect(state.winner?.winnerPlayerIds).toEqual(["p1", "p2"]);
  });

  it("supports Practice mode (no timer, never times out) and hides teammate identities behind weird unique squad names", () => {
    const players = makePlayers(6);
    const config = AstronoiseConfigSchema.parse({
      totalSectors: 3,
      moduleFilter: "maze",
      durationPreset: "practice",
    });
    const init = initAstronoise(players, config, { now: 1000, rng: makeSeededRng(73) });

    // Before PLAYING (during READY_CHECK), squad name & role are hidden
    const readyView = getAstronoisePlayerView(init, "p1", 1500);
    expect(readyView.me.squadName).toBeNull();
    expect(readyView.me.role).toBeNull();
    expect(readyView.squads[0]!.name).toBe("");

    let playing = startPlaying(init, 2000);

    // Practice mode has no countdown timer
    expect(playing.sectorDurationMs).toBe(0);
    expect(playing.sectorEndsAt).toBeNull();
    expect(playing.phaseEndsAt).toBeNull();

    // Unique weird foreign squad names assigned
    const names = playing.squads.map((s) => s.name);
    expect(new Set(names).size).toBe(3);
    for (const n of names) {
      expect(WEIRD_SQUAD_NAMES.includes(n)).toBe(true);
    }

    // Teammate identities are hidden in active player view
    const view = getAstronoisePlayerView(playing, "p1", 6000);
    expect(view.me.squadName).toBeTruthy();
    expect("instructorId" in view.squads[0]!).toBe(false);
    expect("actorIds" in view.squads[0]!).toBe(false);

    // Timeout does nothing in practice mode
    const afterWait = onAstronoiseTimeout(playing, 999_999).state;
    expect(afterWait.phase).toBe("PLAYING");

    // Wall hit records mistake with 0s time penalty and never causes Game Over
    const sq = playing.squads[0]!;
    if (sq.puzzle.kind === "MAZE") {
      playing = {
        ...playing,
        squads: [
          { ...sq, puzzle: { ...sq.puzzle, piece: { row: 0, col: 0 } } },
          ...playing.squads.slice(1),
        ],
      };
    }
    const actorId = sq.actorIds[0]!;
    const afterMistake = reduceAstronoise(
      playing,
      actorId,
      { actionType: "MAZE_MOVE", data: { direction: "UP" } },
      playing.sectorStartedAt! + 1500,
    ).state;

    expect(afterMistake.phase).toBe("PLAYING");
    expect(afterMistake.sectorEndsAt).toBeNull();
    expect(afterMistake.totalMistakes).toBe(1);
    expect(afterMistake.totalPenaltyMs).toBe(0);
    expect(afterMistake.lastPenalty?.amountMs).toBe(0);
    expect(afterMistake.logs.length).toBeGreaterThanOrEqual(1);
    expect(afterMistake.logs[afterMistake.logs.length - 1]!.kind).toBe("penalty");
  });
});
