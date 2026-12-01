import { shuffle } from "@gemoji/game-core";
import type { MazeDirection } from "./actions";
import type { GridCoord, MazeCellWalls, MazeModifiers, MazePuzzleInternal } from "./state";

const DIR_DELTAS: Record<MazeDirection, { dr: number; dc: number; wall: keyof MazeCellWalls; opposite: keyof MazeCellWalls }> = {
  UP: { dr: -1, dc: 0, wall: "top", opposite: "bottom" },
  DOWN: { dr: 1, dc: 0, wall: "bottom", opposite: "top" },
  LEFT: { dr: 0, dc: -1, wall: "left", opposite: "right" },
  RIGHT: { dr: 0, dc: 1, wall: "right", opposite: "left" },
};

const ALL_DIRECTIONS: readonly MazeDirection[] = ["UP", "DOWN", "LEFT", "RIGHT"];

export function invertMazeDirection(dir: MazeDirection): MazeDirection {
  switch (dir) {
    case "UP":
      return "DOWN";
    case "DOWN":
      return "UP";
    case "LEFT":
      return "RIGHT";
    case "RIGHT":
      return "LEFT";
  }
}

export function getMazeModifiersForOccurrence(occurrence: number): MazeModifiers {
  return {
    gridSize: occurrence >= 2 ? 6 : 5,
    rotateEvery5: occurrence >= 3,
    invertedControls: occurrence >= 4,
  };
}

function createEmptyGrid(size: number): MazeCellWalls[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({
      top: true,
      right: true,
      bottom: true,
      left: true,
    })),
  );
}

/**
 * Generates a perfect (spanning tree) maze using iterative randomized DFS.
 * Every cell is reachable from every other cell with a unique simple path.
 */
function generateMazeCells(size: number, rng: () => number): MazeCellWalls[][] {
  const cells = createEmptyGrid(size);
  const visited: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );

  const startR = Math.floor(rng() * size);
  const startC = Math.floor(rng() * size);
  const stack: GridCoord[] = [{ row: startR, col: startC }];
  visited[startR]![startC] = true;

  while (stack.length > 0) {
    const current = stack[stack.length - 1]!;
    const dirs = shuffle([...ALL_DIRECTIONS], rng);
    let carved = false;

    for (const dir of dirs) {
      const delta = DIR_DELTAS[dir];
      const nr = current.row + delta.dr;
      const nc = current.col + delta.dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      if (visited[nr]![nc]) continue;

      cells[current.row]![current.col]![delta.wall] = false;
      cells[nr]![nc]![delta.opposite] = false;
      visited[nr]![nc] = true;
      stack.push({ row: nr, col: nc });
      carved = true;
      break;
    }

    if (!carved) {
      stack.pop();
    }
  }

  return cells;
}

/**
 * Computes BFS shortest distances from a starting coordinate to all cells.
 */
export function computeMazeDistances(cells: MazeCellWalls[][], from: GridCoord): number[][] {
  const size = cells.length;
  const dist: number[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => -1),
  );
  dist[from.row]![from.col] = 0;
  const queue: GridCoord[] = [from];

  for (let head = 0; head < queue.length; head++) {
    const curr = queue[head]!;
    const currDist = dist[curr.row]![curr.col]!;
    const cell = cells[curr.row]![curr.col]!;

    for (const dir of ALL_DIRECTIONS) {
      const delta = DIR_DELTAS[dir];
      if (cell[delta.wall]) continue;
      const nr = curr.row + delta.dr;
      const nc = curr.col + delta.dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      if (dist[nr]![nc] !== -1) continue;
      dist[nr]![nc] = currDist + 1;
      queue.push({ row: nr, col: nc });
    }
  }

  return dist;
}

/**
 * Rotates the entire maze (walls, piece, finish) 90 degrees clockwise.
 * Coordinate mapping: (r, c) -> (c, N - 1 - r)
 * Wall mapping: new.top = old.left, new.right = old.top, new.bottom = old.right, new.left = old.bottom
 */
export function rotateCoordClockwise(coord: GridCoord, size: number): GridCoord {
  return {
    row: coord.col,
    col: size - 1 - coord.row,
  };
}

export function rotateMazeClockwise(puzzle: MazePuzzleInternal, now: number): MazePuzzleInternal {
  const size = puzzle.modifiers.gridSize;
  const rotatedCells = createEmptyGrid(size);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const oldCell = puzzle.cells[r]![c]!;
      const next = rotateCoordClockwise({ row: r, col: c }, size);
      rotatedCells[next.row]![next.col] = {
        top: oldCell.left,
        right: oldCell.top,
        bottom: oldCell.right,
        left: oldCell.bottom,
      };
    }
  }

  return {
    ...puzzle,
    cells: rotatedCells,
    piece: rotateCoordClockwise(puzzle.piece, size),
    finish: rotateCoordClockwise(puzzle.finish, size),
    rotationCount: puzzle.rotationCount + 1,
    lastRotatedAt: now,
  };
}

export function createMazePuzzle(
  actorIds: string[],
  occurrence: number,
  rng: () => number,
): MazePuzzleInternal {
  const modifiers = getMazeModifiersForOccurrence(occurrence);
  const size = modifiers.gridSize;
  const cells = generateMazeCells(size, rng);

  // Pick a random starting piece position and a sufficiently distant finish position
  const start: GridCoord = {
    row: Math.floor(rng() * size),
    col: Math.floor(rng() * size),
  };
  const distances = computeMazeDistances(cells, start);
  const minDist = size + 1;

  const farCandidates: GridCoord[] = [];
  let maxDist = 0;
  let farthest: GridCoord = { row: (start.row + 1) % size, col: start.col };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const d = distances[r]![c]!;
      if (d > maxDist) {
        maxDist = d;
        farthest = { row: r, col: c };
      }
      if (d >= minDist) {
        farCandidates.push({ row: r, col: c });
      }
    }
  }

  const finish =
    farCandidates.length > 0
      ? farCandidates[Math.floor(rng() * farCandidates.length)]!
      : farthest;

  // Assign directional controls: 1+1 gets all 4; 1+2 splits UP/DOWN vs LEFT/RIGHT
  const actorDirections: Record<string, MazeDirection[]> = {};
  if (actorIds.length === 1) {
    actorDirections[actorIds[0]!] = ["UP", "DOWN", "LEFT", "RIGHT"];
  } else if (actorIds.length >= 2) {
    const shuffledActors = shuffle([...actorIds], rng);
    actorDirections[shuffledActors[0]!] = ["UP", "DOWN"];
    actorDirections[shuffledActors[1]!] = ["LEFT", "RIGHT"];
  }

  return {
    kind: "MAZE",
    modifiers,
    cells,
    piece: start,
    finish,
    actorDirections,
    stepCount: 0,
    rotationCount: 0,
    lastRotatedAt: null,
  };
}

export interface MazeStepResult {
  puzzle: MazePuzzleInternal;
  hitWall: boolean;
  reachedFinish: boolean;
  rotated: boolean;
}

export function applyMazeStep(
  puzzle: MazePuzzleInternal,
  rawDirection: MazeDirection,
  now: number,
): MazeStepResult {
  const effectiveDirection = puzzle.modifiers.invertedControls
    ? invertMazeDirection(rawDirection)
    : rawDirection;
  const delta = DIR_DELTAS[effectiveDirection];
  const size = puzzle.modifiers.gridSize;

  const nextStepCount = puzzle.stepCount + 1;
  const currentCell = puzzle.cells[puzzle.piece.row]![puzzle.piece.col]!;
  const nr = puzzle.piece.row + delta.dr;
  const nc = puzzle.piece.col + delta.dc;

  const blocked =
    currentCell[delta.wall] || nr < 0 || nr >= size || nc < 0 || nc >= size;

  if (blocked) {
    let nextPuzzle: MazePuzzleInternal = {
      ...puzzle,
      stepCount: nextStepCount,
    };
    let rotated = false;
    // Rotate every 5 steps of ANY kind (including wall hits)
    if (nextPuzzle.modifiers.rotateEvery5 && nextStepCount % 5 === 0) {
      nextPuzzle = rotateMazeClockwise(nextPuzzle, now);
      rotated = true;
    }
    return {
      puzzle: nextPuzzle,
      hitWall: true,
      reachedFinish: false,
      rotated,
    };
  }

  const nextPiece: GridCoord = { row: nr, col: nc };
  const reachedFinish =
    nextPiece.row === puzzle.finish.row && nextPiece.col === puzzle.finish.col;

  let nextPuzzle: MazePuzzleInternal = {
    ...puzzle,
    piece: nextPiece,
    stepCount: nextStepCount,
  };
  let rotated = false;

  if (!reachedFinish && nextPuzzle.modifiers.rotateEvery5 && nextStepCount % 5 === 0) {
    nextPuzzle = rotateMazeClockwise(nextPuzzle, now);
    rotated = true;
  }

  return {
    puzzle: nextPuzzle,
    hitWall: false,
    reachedFinish,
    rotated,
  };
}
