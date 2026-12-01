import { shuffle } from "@gemoji/game-core";
import type {
  AlienGlyphsModifiers,
  AlienGlyphsPuzzleInternal,
  GlyphButtonItem,
} from "./state";

/**
 * 24 abstract, asymmetric alien glyph IDs.
 * Rendered as bespoke crisp SVG shapes on the frontend so they never render as tofu boxes
 * and remain unmistakably distinguishable (including under 90°/180°/270° rotation).
 */
export const ALIEN_GLYPH_IDS = [
  "g01",
  "g02",
  "g03",
  "g04",
  "g05",
  "g06",
  "g07",
  "g08",
  "g09",
  "g10",
  "g11",
  "g12",
  "g13",
  "g14",
  "g15",
  "g16",
  "g17",
  "g18",
  "g19",
  "g20",
  "g21",
  "g22",
  "g23",
  "g24",
] as const;

export type AlienGlyphId = (typeof ALIEN_GLYPH_IDS)[number];

const NON_ZERO_ROTATIONS: readonly (90 | 180 | 270)[] = [90, 180, 270];

export function getAlienGlyphsModifiersForOccurrence(occurrence: number): AlienGlyphsModifiers {
  return {
    columnCount: occurrence >= 2 ? 4 : 3,
    sequenceLength: occurrence >= 2 ? 8 : 6,
    rotatedGlyphs: occurrence >= 3,
    shuffleOnPress: occurrence >= 4,
  };
}

/**
 * Distributes all target glyphs evenly across actors in random order.
 * In 1+2 mode, glyphs are shuffled across BOTH actors so positions can jump between actors.
 */
export function distributeGlyphButtons(
  targetSequence: string[],
  actorIds: string[],
  glyphRotations: Record<string, 0 | 90 | 180 | 270>,
  rng: () => number,
): Record<string, GlyphButtonItem[]> {
  const shuffledGlyphs = shuffle([...targetSequence], rng);
  const items: GlyphButtonItem[] = shuffledGlyphs.map((glyphId) => ({
    glyphId,
    rotation: glyphRotations[glyphId] ?? 0,
  }));

  const actorButtons: Record<string, GlyphButtonItem[]> = {};
  if (actorIds.length <= 1) {
    if (actorIds[0]) {
      actorButtons[actorIds[0]] = items;
    }
    return actorButtons;
  }

  // Split evenly across 2 actors (3+3 for length 6; 4+4 for length 8)
  const half = Math.ceil(items.length / 2);
  actorButtons[actorIds[0]!] = items.slice(0, half);
  actorButtons[actorIds[1]!] = items.slice(half);
  return actorButtons;
}

/**
 * Creates an Alien Glyphs puzzle satisfying the GDD Multi-Column uniqueness invariant:
 * - Every column has at least 1 exclusive unique glyph that appears in NO other column.
 * - Remaining slots draw from a shared overlap pool so columns look plausibly similar
 *   and require real two-way voice communication.
 */
export function createAlienGlyphsPuzzle(
  actorIds: string[],
  occurrence: number,
  rng: () => number,
): AlienGlyphsPuzzleInternal {
  const modifiers = getAlienGlyphsModifiersForOccurrence(occurrence);
  const { columnCount, sequenceLength, rotatedGlyphs } = modifiers;

  const pool = shuffle([...ALIEN_GLYPH_IDS], rng);

  // Reserve 1 guaranteed exclusive glyph per column
  const exclusiveByColumn = pool.slice(0, columnCount);

  // Shared pool sized to ensure realistic overlap between columns
  const sharedPoolSize = Math.min(pool.length - columnCount, sequenceLength + 3);
  const sharedPool = pool.slice(columnCount, columnCount + sharedPoolSize);

  const columns: string[][] = [];
  for (let c = 0; c < columnCount; c++) {
    const exclusiveGlyph = exclusiveByColumn[c]!;
    const sharedPick = shuffle([...sharedPool], rng).slice(0, sequenceLength - 1);
    const columnGlyphs = shuffle([exclusiveGlyph, ...sharedPick], rng);
    columns.push(columnGlyphs);
  }

  const activeColumnIndex = Math.floor(rng() * columnCount);
  const targetSequence = [...columns[activeColumnIndex]!];

  const glyphRotations: Record<string, 0 | 90 | 180 | 270> = {};
  for (const glyphId of targetSequence) {
    glyphRotations[glyphId] = rotatedGlyphs
      ? NON_ZERO_ROTATIONS[Math.floor(rng() * NON_ZERO_ROTATIONS.length)]!
      : 0;
  }

  const actorButtons = distributeGlyphButtons(targetSequence, actorIds, glyphRotations, rng);

  return {
    kind: "ALIEN_GLYPHS",
    modifiers,
    columns,
    activeColumnIndex,
    targetSequence,
    glyphRotations,
    actorButtons,
    enteredSequence: [],
    lastShuffleAt: null,
  };
}

export interface GlyphPressResult {
  puzzle: AlienGlyphsPuzzleInternal;
  /** True only once all slots are filled */
  evaluated: boolean;
  /** True when evaluated && entire sequence matched */
  completed: boolean;
  /** True when evaluated && sequence had any mismatch */
  wrong: boolean;
  shuffled: boolean;
}

/**
 * Batch validation:
 * - No per-press right/wrong signal while filling slots.
 * - Appends glyphId to enteredSequence.
 * - Once enteredSequence.length === targetSequence.length, validates the entire sequence at once.
 *   - All match -> completed = true
 *   - Any mismatch -> wrong = true & resets enteredSequence to []
 * - If shuffleOnPress is enabled (and not completed), reshuffles all buttons across actors.
 */
export function applyGlyphPress(
  puzzle: AlienGlyphsPuzzleInternal,
  glyphId: string,
  actorIds: string[],
  now: number,
  rng: () => number,
): GlyphPressResult {
  const nextEntered = [...puzzle.enteredSequence, glyphId];

  if (nextEntered.length >= puzzle.targetSequence.length) {
    const allMatch = puzzle.targetSequence.every((expected, idx) => nextEntered[idx] === expected);
    if (allMatch) {
      return {
        puzzle: {
          ...puzzle,
          enteredSequence: nextEntered,
        },
        evaluated: true,
        completed: true,
        wrong: false,
        shuffled: false,
      };
    }

    // Wrong batch -> reset enteredSequence to empty, reshuffle if modifier active
    const shouldShuffle = puzzle.modifiers.shuffleOnPress;
    const nextButtons = shouldShuffle
      ? distributeGlyphButtons(puzzle.targetSequence, actorIds, puzzle.glyphRotations, rng)
      : puzzle.actorButtons;

    return {
      puzzle: {
        ...puzzle,
        enteredSequence: [],
        actorButtons: nextButtons,
        lastShuffleAt: shouldShuffle ? now : puzzle.lastShuffleAt,
      },
      evaluated: true,
      completed: false,
      wrong: true,
      shuffled: shouldShuffle,
    };
  }

  // Still filling entries -> do NOT validate yet; reshuffle buttons across actors if modifier active
  const shouldShuffle = puzzle.modifiers.shuffleOnPress;
  const nextButtons = shouldShuffle
    ? distributeGlyphButtons(puzzle.targetSequence, actorIds, puzzle.glyphRotations, rng)
    : puzzle.actorButtons;

  return {
    puzzle: {
      ...puzzle,
      enteredSequence: nextEntered,
      actorButtons: nextButtons,
      lastShuffleAt: shouldShuffle ? now : puzzle.lastShuffleAt,
    },
    evaluated: false,
    completed: false,
    wrong: false,
    shuffled: shouldShuffle,
  };
}
