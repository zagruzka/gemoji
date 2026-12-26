import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  PLAYER_RADIUS,
  type ArenaColliderPart,
  type ArenaIceZone,
  type ArenaMovingCar,
  type ArenaObstacleKind,
  type ArenaSlowZone,
  type ArenaSpeedPad,
  type ArenaTrampoline,
  type ArenaWall,
  type TagdashMapDef,
  type TagdashMapId,
} from "./state";

const STANDARD_SPAWNS: Array<{ x: number; y: number }> = [
  { x: 66, y: 74 },
  { x: ARENA_WIDTH - 66, y: 74 },
  { x: 66, y: ARENA_HEIGHT - 74 },
  { x: ARENA_WIDTH - 66, y: ARENA_HEIGHT - 74 },
  { x: ARENA_WIDTH / 2 - 74, y: 68 },
  { x: ARENA_WIDTH / 2 + 74, y: ARENA_HEIGHT - 68 },
  { x: 60, y: ARENA_HEIGHT / 2 - 90 },
  { x: ARENA_WIDTH - 60, y: ARENA_HEIGHT / 2 + 90 },
];

// Dedicated Temple Labyrinth cell-center spawns (5x7 grid on 540x840) so players never spawn inside maze walls!
const TEMPLE_MAZE_SPAWNS: Array<{ x: number; y: number }> = [
  { x: 90, y: 102 },
  { x: 450, y: 102 },
  { x: 90, y: 738 },
  { x: 450, y: 738 },
  { x: 270, y: 102 },
  { x: 270, y: 738 },
  { x: 90, y: 420 },
  { x: 450, y: 420 },
];

export const TAGDASH_MAPS: Record<TagdashMapId, TagdashMapDef> = {
  garden: {
    id: "garden",
    name: "Taman Rimbun",
    description: "Taman penuh semak sudut, gazebo, kubangan lumpur besar, dan trampolin pemantul!",
    walls: [],
    portals: [],
    speedPads: [],
    slowZones: [{ id: "sl_g1", x: 150, y: 350, rx: 68, ry: 52, kind: "mud", state: "active", seed: 1 }],
    trampolines: [{ id: "tr_g1", x: ARENA_WIDTH - 140, y: 220, radius: 30, seed: 1 }],
    iceZones: [],
    spawns: STANDARD_SPAWNS,
    flagSpawn: { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 },
  },
  city: {
    id: "city",
    name: "Plaza Metro",
    description: "Alun-alun kota padat dengan 8 mobil melaju yang bikin stun, kafe sudut, & halte bus!",
    walls: [],
    portals: [],
    speedPads: [],
    slowZones: [],
    trampolines: [],
    iceZones: [],
    spawns: STANDARD_SPAWNS,
    flagSpawn: { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 },
  },
  temple: {
    id: "temple",
    name: "Kuil Emas",
    description: "Labirin candi berliku dengan pasir hisap yang menarik ke tengah dan berat untuk keluar!",
    walls: [],
    portals: [],
    speedPads: [],
    slowZones: [
      { id: "sl_t1", x: 180, y: 500, rx: 60, ry: 52, kind: "quicksand", state: "active", seed: 3 },
    ],
    trampolines: [],
    iceZones: [],
    spawns: TEMPLE_MAZE_SPAWNS,
    flagSpawn: { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 },
  },
  space: {
    id: "space",
    name: "Orbit Nova",
    description: "Stasiun luar angkasa dengan 2 pasang portal teleportasi, jalur hyper-boost, & reaktor kembar!",
    walls: [],
    portals: [
      { id: "p_c1", pairId: "p_c2", x: 48, y: 220, radius: 24, color: "cyan" },
      {
        id: "p_c2",
        pairId: "p_c1",
        x: ARENA_WIDTH - 48,
        y: ARENA_HEIGHT - 220,
        radius: 24,
        color: "cyan",
      },
      { id: "p_m1", pairId: "p_m2", x: ARENA_WIDTH - 48, y: 220, radius: 24, color: "magenta" },
      {
        id: "p_m2",
        pairId: "p_m1",
        x: 48,
        y: ARENA_HEIGHT - 220,
        radius: 24,
        color: "magenta",
      },
    ],
    speedPads: [
      { id: "sp_top", x: ARENA_WIDTH / 2 - 46, y: 132, w: 92, h: 28, dirX: 0, dirY: 1 },
      {
        id: "sp_bot",
        x: ARENA_WIDTH / 2 - 46,
        y: ARENA_HEIGHT - 160,
        w: 92,
        h: 28,
        dirX: 0,
        dirY: -1,
      },
      { id: "sp_left", x: 56, y: ARENA_HEIGHT / 2 - 48, w: 28, h: 96, dirX: 0, dirY: 1 },
      { id: "sp_right", x: ARENA_WIDTH - 84, y: ARENA_HEIGHT / 2 - 48, w: 28, h: 96, dirX: 0, dirY: -1 },
    ],
    slowZones: [],
    trampolines: [],
    iceZones: [],
    spawns: STANDARD_SPAWNS,
    flagSpawn: { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 },
  },
  ice: {
    id: "ice",
    name: "Danau Beku",
    description: "Seluruh permukaan licin! Awas petak es tipis yang retak lalu bolong dan bikin stun!",
    walls: [],
    portals: [],
    speedPads: [],
    slowZones: [],
    trampolines: [],
    iceZones: [
      { id: "ice_fb_1", x: 170, y: 240, rx: 32, ry: 28, state: "solid", stateUntil: 0, seed: 10 },
      { id: "ice_fb_2", x: 370, y: 460, rx: 32, ry: 28, state: "solid", stateUntil: 0, seed: 20 },
    ],
    spawns: STANDARD_SPAWNS,
    flagSpawn: { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 },
  },
};

export const TAGDASH_MAP_IDS: readonly TagdashMapId[] = ["garden", "city", "temple", "space", "ice"];

/* ==================== COMPOUND OBSTACLE BUILDERS ==================== */

function makeBoundingWall(
  kind: ArenaObstacleKind,
  parts: ArenaColliderPart[],
  seed: number,
): ArenaWall {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const p of parts) {
    if (p.shape === "rect" && p.angle) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const c = Math.abs(Math.cos(p.angle));
      const s = Math.abs(Math.sin(p.angle));
      const halfW = (p.w * c + p.h * s) / 2;
      const halfH = (p.w * s + p.h * c) / 2;
      minX = Math.min(minX, cx - halfW);
      minY = Math.min(minY, cy - halfH);
      maxX = Math.max(maxX, cx + halfW);
      maxY = Math.max(maxY, cy + halfH);
    } else {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + p.w);
      maxY = Math.max(maxY, p.y + p.h);
    }
  }

  return {
    x: Math.round(minX),
    y: Math.round(minY),
    w: Math.round(maxX - minX),
    h: Math.round(maxY - minY),
    shape: parts.length === 1 ? parts[0]!.shape : "rect",
    kind,
    angle: parts.length === 1 ? parts[0]!.angle : undefined,
    parts,
    seed,
  };
}

function buildLParts(
  cx: number,
  cy: number,
  armA: number,
  armB: number,
  thick: number,
  corner: number,
): ArenaColliderPart[] {
  const flipX = corner === 1 || corner === 2 ? -1 : 1;
  const flipY = corner === 2 || corner === 3 ? -1 : 1;
  const hx = flipX > 0 ? cx - thick / 2 : cx + thick / 2 - armA;
  const hy = cy - thick / 2;
  const vx = cx - thick / 2;
  const vy = flipY > 0 ? cy - thick / 2 : cy + thick / 2 - armB;
  return [
    { shape: "rect", x: Math.round(hx), y: Math.round(hy), w: armA, h: thick },
    { shape: "rect", x: Math.round(vx), y: Math.round(vy), w: thick, h: armB },
  ];
}

function buildTParts(
  cx: number,
  cy: number,
  barLen: number,
  stemLen: number,
  thick: number,
  orient: number,
): ArenaColliderPart[] {
  if (orient === 0 || orient === 1) {
    const dir = orient === 0 ? 1 : -1;
    const stemY = dir > 0 ? cy - thick / 2 : cy + thick / 2 - stemLen;
    return [
      { shape: "rect", x: Math.round(cx - barLen / 2), y: Math.round(cy - thick / 2), w: barLen, h: thick },
      { shape: "rect", x: Math.round(cx - thick / 2), y: Math.round(stemY), w: thick, h: stemLen },
    ];
  }
  const dir = orient === 2 ? 1 : -1;
  const stemX = dir > 0 ? cx - thick / 2 : cx + thick / 2 - stemLen;
  return [
    { shape: "rect", x: Math.round(cx - thick / 2), y: Math.round(cy - barLen / 2), w: thick, h: barLen },
    { shape: "rect", x: Math.round(stemX), y: Math.round(cy - thick / 2), w: stemLen, h: thick },
  ];
}

function buildComplexObstacle(
  kind: ArenaObstacleKind,
  cx: number,
  cy: number,
  rng: () => number,
): ArenaWall {
  const seed = Math.floor(rng() * 10000);
  const corner = Math.floor(rng() * 4);
  const diagAngle = (rng() < 0.5 ? 1 : -1) * (0.28 + rng() * 0.34);

  switch (kind) {
    /* ===== GARDEN ===== */
    case "hedge_l": {
      const a = Math.round(58 + rng() * 24);
      const b = Math.round(52 + rng() * 22);
      return makeBoundingWall(kind, buildLParts(cx, cy, a, b, 22, corner), seed);
    }
    case "tree_cluster": {
      const r1 = Math.round(22 + rng() * 6);
      const r2 = Math.round(16 + rng() * 5);
      const r3 = Math.round(14 + rng() * 5);
      const a1 = rng() * Math.PI * 2;
      const a2 = a1 + 1.8 + rng() * 0.9;
      return makeBoundingWall(
        kind,
        [
          { shape: "circle", x: cx - r1, y: cy - r1, w: r1 * 2, h: r1 * 2 },
          {
            shape: "circle",
            x: Math.round(cx + Math.cos(a1) * (r1 * 0.85) - r2),
            y: Math.round(cy + Math.sin(a1) * (r1 * 0.85) - r2),
            w: r2 * 2,
            h: r2 * 2,
          },
          {
            shape: "circle",
            x: Math.round(cx + Math.cos(a2) * (r1 * 0.82) - r3),
            y: Math.round(cy + Math.sin(a2) * (r1 * 0.82) - r3),
            w: r3 * 2,
            h: r3 * 2,
          },
        ],
        seed,
      );
    }
    case "gazebo": {
      const r = Math.round(27 + rng() * 5);
      return makeBoundingWall(kind, [{ shape: "circle", x: cx - r, y: cy - r, w: r * 2, h: r * 2 }], seed);
    }
    case "picnic_set": {
      const w = 56;
      const h = 34;
      return makeBoundingWall(
        kind,
        [
          { shape: "rect", x: cx - w / 2, y: cy - h / 2, w, h, angle: diagAngle },
          {
            shape: "circle",
            x: Math.round(cx + Math.cos(diagAngle) * 18 - 16),
            y: Math.round(cy + Math.sin(diagAngle) * 18 - 16),
            w: 32,
            h: 32,
          },
        ],
        seed,
      );
    }
    case "bench_corner": {
      return makeBoundingWall(kind, buildLParts(cx, cy, 60, 52, 18, corner), seed);
    }
    case "fountain_garden": {
      const r = 26;
      const side = rng() < 0.5 ? 1 : -1;
      return makeBoundingWall(
        kind,
        [
          { shape: "circle", x: cx - r, y: cy - r, w: r * 2, h: r * 2 },
          { shape: "circle", x: cx + side * 24 - 12, y: cy - 15, w: 24, h: 24 },
          { shape: "circle", x: cx - side * 24 - 10, y: cy + 5, w: 20, h: 20 },
        ],
        seed,
      );
    }
    case "rock_cluster": {
      const r1 = 18;
      const r2 = 14;
      const a = rng() * Math.PI * 2;
      return makeBoundingWall(
        kind,
        [
          { shape: "circle", x: cx - r1, y: cy - r1, w: r1 * 2, h: r1 * 2 },
          {
            shape: "circle",
            x: Math.round(cx + Math.cos(a) * 18 - r2),
            y: Math.round(cy + Math.sin(a) * 18 - r2),
            w: r2 * 2,
            h: r2 * 2,
          },
          {
            shape: "circle",
            x: Math.round(cx + Math.cos(a + 2.2) * 16 - 11),
            y: Math.round(cy + Math.sin(a + 2.2) * 16 - 11),
            w: 22,
            h: 22,
          },
        ],
        seed,
      );
    }

    /* ===== CITY ===== */
    case "cafe_corner": {
      const parts = buildLParts(cx, cy, 56, 48, 22, corner);
      const ux = corner === 0 || corner === 3 ? cx + 24 : cx - 24;
      const uy = corner === 0 || corner === 1 ? cy + 24 : cy - 24;
      parts.push({ shape: "circle", x: ux - 14, y: uy - 14, w: 28, h: 28 });
      return makeBoundingWall(kind, parts, seed);
    }
    case "bus_stop": {
      const horiz = rng() < 0.5;
      const w = horiz ? 68 : 26;
      const h = horiz ? 26 : 68;
      return makeBoundingWall(kind, [{ shape: "rect", x: cx - w / 2, y: cy - h / 2, w, h }], seed);
    }
    case "construction_l": {
      return makeBoundingWall(kind, buildLParts(cx, cy, 58, 50, 18, corner), seed);
    }
    case "food_truck": {
      const w = 68;
      const h = 34;
      return makeBoundingWall(
        kind,
        [{ shape: "rect", x: cx - w / 2, y: cy - h / 2, w, h, angle: rng() < 0.5 ? 0 : diagAngle * 0.7 }],
        seed,
      );
    }
    case "parked_car": {
      const w = 62;
      const h = 30;
      return makeBoundingWall(kind, [{ shape: "rect", x: cx - w / 2, y: cy - h / 2, w, h, angle: diagAngle }], seed);
    }
    case "plaza_planter": {
      const horiz = rng() < 0.5;
      const offset = 18;
      const parts: ArenaColliderPart[] = horiz
        ? [
            { shape: "circle", x: cx - offset - 17, y: cy - 17, w: 34, h: 34 },
            { shape: "circle", x: cx + offset - 17, y: cy - 17, w: 34, h: 34 },
            { shape: "rect", x: cx - offset, y: cy - 14, w: offset * 2, h: 28 },
          ]
        : [
            { shape: "circle", x: cx - 17, y: cy - offset - 17, w: 34, h: 34 },
            { shape: "circle", x: cx - 17, y: cy + offset - 17, w: 34, h: 34 },
            { shape: "rect", x: cx - 14, y: cy - offset, w: 28, h: offset * 2 },
          ];
      return makeBoundingWall(kind, parts, seed);
    }

    /* ===== SPACE ===== */
    case "bulkhead_l": {
      return makeBoundingWall(kind, buildLParts(cx, cy, 62, 52, 20, corner), seed);
    }
    case "bulkhead_t": {
      return makeBoundingWall(kind, buildTParts(cx, cy, 72, 44, 19, corner), seed);
    }
    case "twin_reactor": {
      const horiz = rng() < 0.5;
      const span = 22;
      const parts: ArenaColliderPart[] = horiz
        ? [
            { shape: "circle", x: cx - span - 18, y: cy - 18, w: 36, h: 36 },
            { shape: "circle", x: cx + span - 18, y: cy - 18, w: 36, h: 36 },
            { shape: "rect", x: cx - span, y: cy - 9, w: span * 2, h: 18 },
          ]
        : [
            { shape: "circle", x: cx - 18, y: cy - span - 18, w: 36, h: 36 },
            { shape: "circle", x: cx - 18, y: cy + span - 18, w: 36, h: 36 },
            { shape: "rect", x: cx - 9, y: cy - span, w: 18, h: span * 2 },
          ];
      return makeBoundingWall(kind, parts, seed);
    }
    case "cargo_stack": {
      return makeBoundingWall(
        kind,
        [
          { shape: "rect", x: cx - 28, y: cy - 18, w: 44, h: 32, angle: diagAngle * 0.6 },
          { shape: "rect", x: cx - 4, y: cy - 6, w: 34, h: 28, angle: -diagAngle * 0.5 },
        ],
        seed,
      );
    }
    case "command_deck": {
      return makeBoundingWall(kind, buildLParts(cx, cy, 60, 48, 22, corner), seed);
    }
    case "radar_array": {
      const a = rng() * Math.PI * 2;
      return makeBoundingWall(
        kind,
        [
          { shape: "circle", x: cx - 22, y: cy - 22, w: 44, h: 44 },
          {
            shape: "circle",
            x: Math.round(cx + Math.cos(a) * 24 - 14),
            y: Math.round(cy + Math.sin(a) * 24 - 14),
            w: 28,
            h: 28,
          },
        ],
        seed,
      );
    }

    /* ===== ICE ===== */
    case "igloo": {
      const r = 24;
      const dir = corner * (Math.PI / 2);
      const tx = Math.round(cx + Math.cos(dir) * 20 - 11);
      const ty = Math.round(cy + Math.sin(dir) * 20 - 11);
      return makeBoundingWall(
        kind,
        [
          { shape: "circle", x: cx - r, y: cy - r, w: r * 2, h: r * 2 },
          { shape: "rect", x: tx, y: ty, w: 22, h: 22, angle: dir },
        ],
        seed,
      );
    }
    case "ice_wall_l": {
      return makeBoundingWall(kind, buildLParts(cx, cy, 60, 50, 19, corner), seed);
    }
    case "pine_cluster": {
      const a = rng() * Math.PI * 2;
      return makeBoundingWall(
        kind,
        [
          { shape: "circle", x: cx - 21, y: cy - 21, w: 42, h: 42 },
          {
            shape: "circle",
            x: Math.round(cx + Math.cos(a) * 21 - 15),
            y: Math.round(cy + Math.sin(a) * 21 - 15),
            w: 30,
            h: 30,
          },
          {
            shape: "circle",
            x: Math.round(cx + Math.cos(a + 2.1) * 19 - 13),
            y: Math.round(cy + Math.sin(a + 2.1) * 19 - 13),
            w: 26,
            h: 26,
          },
        ],
        seed,
      );
    }
    case "snow_fort": {
      return makeBoundingWall(kind, buildTParts(cx, cy, 68, 42, 18, corner), seed);
    }
    case "ice_crystal": {
      const a = rng() * Math.PI * 2;
      return makeBoundingWall(
        kind,
        [
          { shape: "circle", x: cx - 18, y: cy - 18, w: 36, h: 36 },
          {
            shape: "circle",
            x: Math.round(cx + Math.cos(a) * 17 - 12),
            y: Math.round(cy + Math.sin(a) * 17 - 12),
            w: 24,
            h: 24,
          },
        ],
        seed,
      );
    }
    case "cabin_dock":
    default: {
      const w = 62;
      const h = 36;
      return makeBoundingWall(
        kind,
        [{ shape: "rect", x: cx - w / 2, y: cy - h / 2, w, h, angle: rng() < 0.5 ? 0 : diagAngle * 0.6 }],
        seed,
      );
    }
  }
}

/* ==================== TEMPLE TRUE LABYRINTH GENERATOR ==================== */

const MAZE_COLS = 5;
const MAZE_ROWS = 7;
const MAZE_OFFSET_X = 45; // 45..495 -> 450px / 5 = 90px cell width
const MAZE_OFFSET_Y = 49; // 49..791 -> 742px / 7 = 106px cell height (row 3 center = 420 = ARENA_HEIGHT/2!)
const MAZE_CELL_W = 90;
const MAZE_CELL_H = 106;
const MAZE_WALL_THICK = 16;

/**
 * Builds an authentic randomized braided labyrinth for Kuil Emas (Temple):
 * 100% connected corridors via DFS spanning tree, braided loops so players never hit hopeless dead-ends,
 * open central shrine for Flag, plus carved stone walls & corner braziers!
 */
function generateTempleMazeWalls(rng: () => number): ArenaWall[] {
  // Track walls between adjacent cells:
  // vWalls[r][c] = wall between (c, r) and (c+1, r), for c in 0..COLS-2
  // hWalls[r][c] = wall between (c, r) and (c, r+1), for r in 0..ROWS-2
  const vWalls: boolean[][] = Array.from({ length: MAZE_ROWS }, () =>
    Array.from({ length: MAZE_COLS - 1 }, () => true),
  );
  const hWalls: boolean[][] = Array.from({ length: MAZE_ROWS - 1 }, () =>
    Array.from({ length: MAZE_COLS }, () => true),
  );

  // 1. Randomized DFS spanning tree (guarantees every corridor & spawn is reachable)
  const visited: boolean[][] = Array.from({ length: MAZE_ROWS }, () =>
    Array.from({ length: MAZE_COLS }, () => false),
  );
  const stack: Array<[number, number]> = [[2, 3]];
  visited[3]![2] = true;

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1]!;
    const neighbors: Array<[number, number, "v" | "h", number, number]> = [];
    if (cx > 0 && !visited[cy]![cx - 1]) neighbors.push([cx - 1, cy, "v", cy, cx - 1]);
    if (cx < MAZE_COLS - 1 && !visited[cy]![cx + 1]) neighbors.push([cx + 1, cy, "v", cy, cx]);
    if (cy > 0 && !visited[cy - 1]![cx]) neighbors.push([cx, cy - 1, "h", cy - 1, cx]);
    if (cy < MAZE_ROWS - 1 && !visited[cy + 1]![cx]) neighbors.push([cx, cy + 1, "h", cy, cx]);

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const pick = neighbors[Math.floor(rng() * neighbors.length)]!;
    const [nx, ny, kind, wr, wc] = pick;
    if (kind === "v") vWalls[wr]![wc] = false;
    else hWalls[wr]![wc] = false;
    visited[ny]![nx] = true;
    stack.push([nx, ny]);
  }

  // 2. Open an extra doorway into the central flag chamber (2, 3) for exciting flank access
  hWalls[2]![2] = false;

  // 3. Braid ~22% of remaining walls so chases always have clever flank loops (not 1-way dead-ends)
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS - 1; c++) {
      if (vWalls[r]![c] && rng() < 0.22) vWalls[r]![c] = false;
    }
  }
  for (let r = 0; r < MAZE_ROWS - 1; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if (hWalls[r]![c] && rng() < 0.22) hWalls[r]![c] = false;
    }
  }

  // 4. Convert surviving wall segments into connected carved stone walls (merge contiguous runs!)
  const walls: ArenaWall[] = [];
  let seq = 1;

  // Merge vertical segments down each internal column
  for (let c = 0; c < MAZE_COLS - 1; c++) {
    let r = 0;
    while (r < MAZE_ROWS) {
      if (!vWalls[r]![c]) {
        r++;
        continue;
      }
      const startR = r;
      while (r < MAZE_ROWS && vWalls[r]![c]) r++;
      const endR = r;
      const x = MAZE_OFFSET_X + (c + 1) * MAZE_CELL_W - MAZE_WALL_THICK / 2;
      const y = MAZE_OFFSET_Y + startR * MAZE_CELL_H - MAZE_WALL_THICK / 2;
      const h = (endR - startR) * MAZE_CELL_H + MAZE_WALL_THICK;
      walls.push(
        makeBoundingWall(
          "maze_wall",
          [{ shape: "rect", x: Math.round(x), y: Math.round(y), w: MAZE_WALL_THICK, h: Math.round(h) }],
          Math.floor(rng() * 10000) + seq++,
        ),
      );
    }
  }

  // Merge horizontal segments across each internal row
  for (let r = 0; r < MAZE_ROWS - 1; r++) {
    let c = 0;
    while (c < MAZE_COLS) {
      if (!hWalls[r]![c]) {
        c++;
        continue;
      }
      const startC = c;
      while (c < MAZE_COLS && hWalls[r]![c]) c++;
      const endC = c;
      const x = MAZE_OFFSET_X + startC * MAZE_CELL_W - MAZE_WALL_THICK / 2;
      const y = MAZE_OFFSET_Y + (r + 1) * MAZE_CELL_H - MAZE_WALL_THICK / 2;
      const w = (endC - startC) * MAZE_CELL_W + MAZE_WALL_THICK;
      walls.push(
        makeBoundingWall(
          "maze_wall",
          [{ shape: "rect", x: Math.round(x), y: Math.round(y), w: Math.round(w), h: MAZE_WALL_THICK }],
          Math.floor(rng() * 10000) + seq++,
        ),
      );
    }
  }

  // Add 4 decorative outer maze teeth along the sides to make outer loops feel woven into the temple
  const sideTeeth: ArenaColliderPart[] = [
    { shape: "rect", x: 0, y: MAZE_OFFSET_Y + 2 * MAZE_CELL_H - 8, w: 46, h: 16 },
    { shape: "rect", x: ARENA_WIDTH - 46, y: MAZE_OFFSET_Y + 5 * MAZE_CELL_H - 8, w: 46, h: 16 },
    { shape: "rect", x: MAZE_OFFSET_X + 1 * MAZE_CELL_W - 8, y: 0, w: 16, h: 48 },
    { shape: "rect", x: MAZE_OFFSET_X + 4 * MAZE_CELL_W - 8, y: ARENA_HEIGHT - 48, w: 16, h: 48 },
  ];
  for (const tooth of sideTeeth) {
    if (rng() < 0.78) {
      walls.push(makeBoundingWall("maze_wall", [tooth], Math.floor(rng() * 10000) + seq++));
    }
  }

  return walls;
}

interface WeightedKind {
  kind: ArenaObstacleKind;
  weight: number;
  maxCount: number;
}

const MAP_COMPLEX_POOLS: Record<
  Exclude<TagdashMapId, "temple">,
  { min: number; max: number; kinds: WeightedKind[] }
> = {
  garden: {
    min: 12,
    max: 15,
    kinds: [
      { kind: "hedge_l", weight: 2.8, maxCount: 4 },
      { kind: "tree_cluster", weight: 2.8, maxCount: 4 },
      { kind: "bench_corner", weight: 2.2, maxCount: 3 },
      { kind: "picnic_set", weight: 2.1, maxCount: 3 },
      { kind: "gazebo", weight: 1.7, maxCount: 2 },
      { kind: "fountain_garden", weight: 1.4, maxCount: 1 },
      { kind: "rock_cluster", weight: 2.2, maxCount: 3 },
    ],
  },
  city: {
    min: 12,
    max: 15,
    kinds: [
      { kind: "cafe_corner", weight: 2.6, maxCount: 3 },
      { kind: "construction_l", weight: 2.4, maxCount: 3 },
      { kind: "plaza_planter", weight: 2.6, maxCount: 4 },
      { kind: "bus_stop", weight: 2.0, maxCount: 3 },
      { kind: "food_truck", weight: 1.9, maxCount: 2 },
      { kind: "parked_car", weight: 2.2, maxCount: 3 },
    ],
  },
  space: {
    min: 12,
    max: 15,
    kinds: [
      { kind: "bulkhead_l", weight: 2.8, maxCount: 4 },
      { kind: "bulkhead_t", weight: 2.1, maxCount: 3 },
      { kind: "twin_reactor", weight: 2.5, maxCount: 3 },
      { kind: "cargo_stack", weight: 2.5, maxCount: 3 },
      { kind: "command_deck", weight: 2.2, maxCount: 3 },
      { kind: "radar_array", weight: 2.1, maxCount: 2 },
    ],
  },
  ice: {
    min: 11,
    max: 14,
    kinds: [
      { kind: "ice_wall_l", weight: 2.8, maxCount: 4 },
      { kind: "pine_cluster", weight: 2.7, maxCount: 3 },
      { kind: "igloo", weight: 2.1, maxCount: 2 },
      { kind: "snow_fort", weight: 2.2, maxCount: 3 },
      { kind: "ice_crystal", weight: 2.5, maxCount: 3 },
      { kind: "cabin_dock", weight: 1.9, maxCount: 2 },
    ],
  },
};

function distancePointToPart(px: number, py: number, part: ArenaColliderPart): number {
  if (part.shape === "circle") {
    const cx = part.x + part.w / 2;
    const cy = part.y + part.h / 2;
    const r = Math.min(part.w, part.h) / 2;
    return Math.hypot(px - cx, py - cy) - r;
  }
  if (part.angle) {
    const cx = part.x + part.w / 2;
    const cy = part.y + part.h / 2;
    const cos = Math.cos(-part.angle);
    const sin = Math.sin(-part.angle);
    const dx = px - cx;
    const dy = py - cy;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const clampedX = Math.max(-part.w / 2, Math.min(lx, part.w / 2));
    const clampedY = Math.max(-part.h / 2, Math.min(ly, part.h / 2));
    return Math.hypot(lx - clampedX, ly - clampedY);
  }
  const closestX = Math.max(part.x, Math.min(px, part.x + part.w));
  const closestY = Math.max(part.y, Math.min(py, part.y + part.h));
  return Math.hypot(px - closestX, py - closestY);
}

export function distancePointToWall(px: number, py: number, wall: ArenaWall): number {
  const parts = wall.parts && wall.parts.length > 0 ? wall.parts : [wall];
  let best = Infinity;
  for (const p of parts) {
    const d = distancePointToPart(px, py, p);
    if (d < best) best = d;
  }
  return best;
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  gap: number,
): boolean {
  return (
    ax - gap < bx + bw &&
    ax + aw + gap > bx &&
    ay - gap < by + bh &&
    ay + ah + gap > by
  );
}

function isOnCityRoadway(wall: ArenaWall): boolean {
  const cx = ARENA_WIDTH / 2;
  const cy = ARENA_HEIGHT / 2;
  const roadHalf = 74;
  const overlapsV = wall.x < cx + roadHalf && wall.x + wall.w > cx - roadHalf;
  const overlapsH = wall.y < cy + roadHalf && wall.y + wall.h > cy - roadHalf;
  return overlapsV || overlapsH;
}

function pickWeightedKind(
  kinds: WeightedKind[],
  counts: Map<ArenaObstacleKind, number>,
  rng: () => number,
): ArenaObstacleKind | null {
  const eligible = kinds.filter((k) => (counts.get(k.kind) ?? 0) < k.maxCount);
  if (eligible.length === 0) return null;
  const total = eligible.reduce((s, k) => s + k.weight, 0);
  let r = rng() * total;
  for (const k of eligible) {
    r -= k.weight;
    if (r <= 0) return k.kind;
  }
  return eligible[eligible.length - 1]?.kind ?? null;
}

/**
 * Dense city traffic: 8 moving cars (2 per lane on all 4 cross-avenue lanes)!
 */
export function createCityMovingCars(rng: () => number): ArenaMovingCar[] {
  const cx = ARENA_WIDTH / 2;
  const cy = ARENA_HEIGHT / 2;
  const vOff1 = Math.round(rng() * 140);
  const vOff2 = Math.round(rng() * 140);
  const hOff1 = Math.round(rng() * 120);
  const hOff2 = Math.round(rng() * 120);

  return [
    // Vertical left lane (moving down) — 2 evenly spaced cars along 840px avenue
    { id: "car_vd_1", x: cx - 34, y: 60 + vOff1, w: 30, h: 56, vx: 0, vy: 185, color: "red" },
    { id: "car_vd_2", x: cx - 34, y: 480 + vOff1, w: 30, h: 56, vx: 0, vy: 185, color: "orange" },
    // Vertical right lane (moving up) — 2 evenly spaced cars along 840px avenue
    { id: "car_vu_1", x: cx + 34, y: 130 + vOff2, w: 30, h: 56, vx: 0, vy: -192, color: "blue" },
    { id: "car_vu_2", x: cx + 34, y: 550 + vOff2, w: 30, h: 56, vx: 0, vy: -192, color: "yellow" },
    // Horizontal bottom lane (moving right) — 2 spaced cars
    { id: "car_hr_1", x: 50 + hOff1, y: cy + 34, w: 56, h: 30, vx: 172, vy: 0, color: "yellow" },
    { id: "car_hr_2", x: 375 + hOff1, y: cy + 34, w: 56, h: 30, vx: 172, vy: 0, color: "teal" },
    // Horizontal top lane (moving left) — 2 spaced cars
    { id: "car_hl_1", x: 90 + hOff2, y: cy - 34, w: 56, h: 30, vx: -180, vy: 0, color: "teal" },
    { id: "car_hl_2", x: 415 + hOff2, y: cy - 34, w: 56, h: 30, vx: -180, vy: 0, color: "red" },
  ];
}

/**
 * Generates 5 wide shifting Quicksand vortices centered inside Temple Maze rooms.
 */
export function generateTempleQuicksands(
  _walls: ArenaWall[],
  rng: () => number,
  state: "forming" | "active",
  activatedAt: number,
  seqPrefix: number,
): ArenaSlowZone[] {
  // Collect all maze cell centers except the center flag cell (2, 3)
  const cells: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if (c === 2 && r === 3) continue;
      cells.push({
        x: Math.round(MAZE_OFFSET_X + (c + 0.5) * MAZE_CELL_W),
        y: Math.round(MAZE_OFFSET_Y + (r + 0.5) * MAZE_CELL_H),
      });
    }
  }

  // Shuffle cells with rng
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = cells[i]!;
    cells[i] = cells[j]!;
    cells[j] = tmp;
  }

  const zones: ArenaSlowZone[] = [];
  const target = 5;

  for (const cell of cells) {
    if (zones.length >= target) break;
    let tooClose = false;
    for (const ex of zones) {
      if (Math.hypot(cell.x - ex.x, cell.y - ex.y) < 130) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    zones.push({
      id: `qs_${seqPrefix}_${zones.length + 1}`,
      x: cell.x,
      y: cell.y,
      rx: Math.round(44 + rng() * 10),
      ry: Math.round(40 + rng() * 10),
      kind: "quicksand",
      state,
      activatedAt,
      seed: Math.floor(rng() * 10000),
    });
  }

  return zones;
}

export interface GeneratedMapLayout {
  walls: ArenaWall[];
  speedPads: ArenaSpeedPad[];
  slowZones: ArenaSlowZone[];
  trampolines: ArenaTrampoline[];
  iceZones: ArenaIceZone[];
  movingCars: ArenaMovingCar[];
}

export function generateMapLayout(
  mapId: TagdashMapId,
  rng: () => number,
  now = 0,
): GeneratedMapLayout {
  const map = TAGDASH_MAPS[mapId];
  const speedPads: ArenaSpeedPad[] = mapId === "space" ? [...map.speedPads] : [];
  const movingCars: ArenaMovingCar[] = mapId === "city" ? createCityMovingCars(rng) : [];

  // Temple uses the true braided labyrinth generator!
  if (mapId === "temple") {
    const walls = generateTempleMazeWalls(rng);
    const slowZones = generateTempleQuicksands(walls, rng, "active", now, 1);
    return { walls, speedPads: [], slowZones, trampolines: [], iceZones: [], movingCars: [] };
  }

  const pool = MAP_COMPLEX_POOLS[mapId];
  const edgeMargin = mapId === "city" ? 26 : 42;
  const minGapBetweenWalls = PLAYER_RADIUS * 2 + 12;
  const centerClearance = 64;
  const spawnClearance = PLAYER_RADIUS + 18;

  const targetWalls = pool.min + Math.floor(rng() * (pool.max - pool.min + 1));
  const walls: ArenaWall[] = [];
  const counts = new Map<ArenaObstacleKind, number>();

  for (let attempt = 0; attempt < 750 && walls.length < targetWalls; attempt++) {
    const kind = pickWeightedKind(pool.kinds, counts, rng);
    if (!kind) break;

    const cx = Math.round(edgeMargin + 32 + rng() * (ARENA_WIDTH - (edgeMargin + 32) * 2));
    const cy = Math.round(edgeMargin + 32 + rng() * (ARENA_HEIGHT - (edgeMargin + 32) * 2));
    const candidate = buildComplexObstacle(kind, cx, cy, rng);

    if (
      candidate.x < edgeMargin ||
      candidate.y < edgeMargin ||
      candidate.x + candidate.w > ARENA_WIDTH - edgeMargin ||
      candidate.y + candidate.h > ARENA_HEIGHT - edgeMargin
    ) {
      continue;
    }

    if (mapId === "city" && isOnCityRoadway(candidate)) continue;
    if (distancePointToWall(map.flagSpawn.x, map.flagSpawn.y, candidate) < centerClearance) continue;

    let blocked = false;
    for (const sp of map.spawns) {
      if (distancePointToWall(sp.x, sp.y, candidate) < spawnClearance) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    for (const portal of map.portals) {
      if (distancePointToWall(portal.x, portal.y, candidate) < portal.radius + PLAYER_RADIUS + 24) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    for (const pad of speedPads) {
      if (
        rectsOverlap(
          candidate.x,
          candidate.y,
          candidate.w,
          candidate.h,
          pad.x,
          pad.y,
          pad.w,
          pad.h,
          PLAYER_RADIUS + 14,
        )
      ) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    for (const existing of walls) {
      if (
        rectsOverlap(
          candidate.x,
          candidate.y,
          candidate.w,
          candidate.h,
          existing.x,
          existing.y,
          existing.w,
          existing.h,
          minGapBetweenWalls,
        )
      ) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    walls.push(candidate);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }

  const slowZones: ArenaSlowZone[] = [];
  const trampolines: ArenaTrampoline[] = [];
  const iceZones: ArenaIceZone[] = [];

  if (mapId === "garden") {
    const targetMud = 3;
    for (let attempt = 0; attempt < 280 && slowZones.length < targetMud; attempt++) {
      const rx = Math.round(60 + rng() * 18);
      const ry = Math.round(48 + rng() * 14);
      const x = Math.round(rx + 24 + rng() * (ARENA_WIDTH - (rx + 24) * 2));
      const y = Math.round(ry + 32 + rng() * (ARENA_HEIGHT - (ry + 32) * 2));
      const maxR = Math.max(rx, ry);

      if (Math.hypot(x - map.flagSpawn.x, y - map.flagSpawn.y) < maxR + 36) continue;
      let bad = false;
      for (const sp of map.spawns) {
        if (Math.hypot(x - sp.x, y - sp.y) < maxR + 30) {
          bad = true;
          break;
        }
      }
      if (bad) continue;
      for (const w of walls) {
        if (distancePointToWall(x, y, w) < maxR * 0.4) {
          bad = true;
          break;
        }
      }
      if (bad) continue;
      for (const ex of slowZones) {
        if (Math.hypot(x - ex.x, y - ex.y) < maxR + Math.max(ex.rx, ex.ry) + 52) {
          bad = true;
          break;
        }
      }
      if (bad) continue;

      slowZones.push({
        id: `mud_${slowZones.length + 1}`,
        x,
        y,
        rx,
        ry,
        kind: "mud",
        state: "active",
        seed: Math.floor(rng() * 10000),
      });
    }
    if (slowZones.length === 0) slowZones.push(...map.slowZones);

    const targetTrampolines = 7 + (rng() < 0.5 ? 1 : 0);
    for (let attempt = 0; attempt < 560 && trampolines.length < targetTrampolines; attempt++) {
      const radius = 30;
      const x = Math.round(64 + rng() * (ARENA_WIDTH - 128));
      const y = Math.round(74 + rng() * (ARENA_HEIGHT - 148));
      if (Math.hypot(x - map.flagSpawn.x, y - map.flagSpawn.y) < 74) continue;
      let bad = false;
      for (const sp of map.spawns) {
        if (Math.hypot(x - sp.x, y - sp.y) < 60) {
          bad = true;
          break;
        }
      }
      if (bad) continue;
      for (const w of walls) {
        if (distancePointToWall(x, y, w) < radius + 10) {
          bad = true;
          break;
        }
      }
      if (bad) continue;
      for (const m of slowZones) {
        if (Math.hypot(x - m.x, y - m.y) < Math.max(m.rx, m.ry) + radius + 6) {
          bad = true;
          break;
        }
      }
      if (bad) continue;
      for (const tr of trampolines) {
        if (Math.hypot(x - tr.x, y - tr.y) < 98) {
          bad = true;
          break;
        }
      }
      if (bad) continue;

      trampolines.push({
        id: `tramp_${trampolines.length + 1}`,
        x,
        y,
        radius,
        seed: Math.floor(rng() * 10000),
      });
    }
    if (trampolines.length === 0) trampolines.push(...map.trampolines);
  } else if (mapId === "ice") {
    // 13-16 wider randomized fragile thin-ice patches (crack -> long open hole -> refreeze!)
    const targetPatches = 13 + Math.floor(rng() * 4);
    for (let attempt = 0; attempt < 680 && iceZones.length < targetPatches; attempt++) {
      const rx = Math.round(38 + rng() * 14);
      const ry = Math.round(32 + rng() * 12);
      const x = Math.round(rx + 22 + rng() * (ARENA_WIDTH - (rx + 22) * 2));
      const y = Math.round(ry + 28 + rng() * (ARENA_HEIGHT - (ry + 28) * 2));
      const maxR = Math.max(rx, ry);

      if (Math.hypot(x - map.flagSpawn.x, y - map.flagSpawn.y) < maxR + 28) continue;
      let bad = false;
      for (const sp of map.spawns) {
        if (Math.hypot(x - sp.x, y - sp.y) < maxR + 30) {
          bad = true;
          break;
        }
      }
      if (bad) continue;
      for (const w of walls) {
        if (distancePointToWall(x, y, w) < maxR * 0.52) {
          bad = true;
          break;
        }
      }
      if (bad) continue;
      for (const ex of iceZones) {
        if (Math.hypot(x - ex.x, y - ex.y) < maxR + Math.max(ex.rx, ex.ry) + 14) {
          bad = true;
          break;
        }
      }
      if (bad) continue;

      iceZones.push({
        id: `ice_patch_${iceZones.length + 1}`,
        x,
        y,
        rx,
        ry,
        state: "solid",
        stateUntil: 0,
        seed: Math.floor(rng() * 10000),
      });
    }
    if (iceZones.length === 0) iceZones.push(...map.iceZones);
  }

  return {
    walls,
    speedPads,
    slowZones,
    trampolines,
    iceZones,
    movingCars,
  };
}

export function generateMapWalls(mapId: TagdashMapId, rng: () => number): ArenaWall[] {
  return generateMapLayout(mapId, rng).walls;
}
