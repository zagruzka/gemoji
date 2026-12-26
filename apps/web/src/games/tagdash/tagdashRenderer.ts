import type {
  ArenaColliderPart,
  ArenaFallingRockPublic,
  ArenaIceZone,
  ArenaMovingCar,
  ArenaSlowZone,
  ArenaSpeedPad,
  ArenaTrampoline,
  ArenaWall,
  TagdashMapId,
} from "@gemoji/game-tagdash";

export type AssetKey =
  | "map-garden"
  | "map-city"
  | "map-temple"
  | "map-space"
  | "map-ice"
  | "wall-hedge"
  | "wall-stone"
  | "wall-cyber";

const ASSET_VERSION = "v5";

export const ASSET_URLS: Record<AssetKey, string> = {
  "map-garden": `/assets/tagdash/map-garden.jpg?${ASSET_VERSION}`,
  "map-city": `/assets/tagdash/map-city.jpg?${ASSET_VERSION}`,
  "map-temple": `/assets/tagdash/map-temple.jpg?${ASSET_VERSION}`,
  "map-space": `/assets/tagdash/map-space.jpg?${ASSET_VERSION}`,
  "map-ice": `/assets/tagdash/map-ice.jpg?${ASSET_VERSION}`,
  "wall-hedge": `/assets/tagdash/wall-hedge.jpg?${ASSET_VERSION}`,
  "wall-stone": `/assets/tagdash/wall-stone.jpg?${ASSET_VERSION}`,
  "wall-cyber": `/assets/tagdash/wall-cyber.jpg?${ASSET_VERSION}`,
};

export const MAP_FLOOR_ASSET: Record<TagdashMapId, AssetKey> = {
  garden: "map-garden",
  city: "map-city",
  temple: "map-temple",
  space: "map-space",
  ice: "map-ice",
};

export interface MapThemePalette {
  floorFallback: string;
  vignette: string;
}

export const MAP_THEMES: Record<TagdashMapId, MapThemePalette> = {
  garden: { floorFallback: "#5c9e47", vignette: "rgba(18, 48, 22, 0.24)" },
  city: { floorFallback: "#cfc7b5", vignette: "rgba(15, 23, 42, 0.28)" },
  temple: { floorFallback: "#cfa66b", vignette: "rgba(62, 38, 14, 0.26)" },
  space: { floorFallback: "#182038", vignette: "rgba(6, 10, 26, 0.36)" },
  ice: { floorFallback: "#d7ecfa", vignette: "rgba(30, 64, 105, 0.22)" },
};

/* ==================== EXPLOSION EFFECT ==================== */

export interface ExplosionSpark {
  angle: number;
  speed: number;
  size: number;
  color: string;
  drag: number;
}

export interface ExplosionSmoke {
  angle: number;
  dist: number;
  startR: number;
  endR: number;
  shade: string;
  delay: number;
}

export interface ExplosionEffect {
  id: number;
  x: number;
  y: number;
  startedAt: number;
  durationMs: number;
  sparks: ExplosionSpark[];
  smokes: ExplosionSmoke[];
}

export function createExplosionEffect(
  id: number,
  x: number,
  y: number,
  startedAt: number,
): ExplosionEffect {
  const sparkPalette = ["#fffbeb", "#fef08a", "#facc15", "#fb923c", "#f97316", "#ef4444"];
  const sparks: ExplosionSpark[] = Array.from({ length: 26 }, (_, i) => {
    const baseAngle = (i / 26) * Math.PI * 2;
    return {
      angle: baseAngle + (Math.random() - 0.5) * 0.28,
      speed: 120 + Math.random() * 210,
      size: 2.8 + Math.random() * 4.5,
      color: sparkPalette[i % sparkPalette.length]!,
      drag: 2.2 + Math.random() * 1.4,
    };
  });

  const smokeShades = ["#1f1b2e", "#2e293d", "#44403c", "#57534e"];
  const smokes: ExplosionSmoke[] = Array.from({ length: 11 }, (_, i) => ({
    angle: (i / 11) * Math.PI * 2 + (Math.random() - 0.5) * 0.4,
    dist: 18 + Math.random() * 48,
    startR: 10 + Math.random() * 8,
    endR: 26 + Math.random() * 22,
    shade: smokeShades[i % smokeShades.length]!,
    delay: Math.random() * 0.14,
  }));

  return { id, x, y, startedAt, durationMs: 1250, sparks, smokes };
}

export function drawExplosionEffect(
  ctx: CanvasRenderingContext2D,
  ex: ExplosionEffect,
  nowPerf: number,
): boolean {
  const elapsed = nowPerf - ex.startedAt;
  if (elapsed >= ex.durationMs) return false;
  const t = elapsed / ex.durationMs;

  ctx.save();

  if (t < 0.95) {
    const scorchAlpha = Math.min(0.42, (1 - t) * 0.55);
    const scorchGrad = ctx.createRadialGradient(ex.x, ex.y, 4, ex.x, ex.y, 58);
    scorchGrad.addColorStop(0, `rgba(15, 10, 18, ${scorchAlpha})`);
    scorchGrad.addColorStop(0.65, `rgba(45, 20, 16, ${scorchAlpha * 0.55})`);
    scorchGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = scorchGrad;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, 58, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const sm of ex.smokes) {
    const st = Math.max(0, Math.min(1, (t - sm.delay) / (1 - sm.delay)));
    if (st <= 0) continue;
    const easeOut = 1 - (1 - st) * (1 - st);
    const sx = ex.x + Math.cos(sm.angle) * sm.dist * easeOut;
    const sy = ex.y + Math.sin(sm.angle) * sm.dist * easeOut - st * 22;
    const sr = sm.startR + (sm.endR - sm.startR) * easeOut;
    ctx.globalAlpha = (1 - st) * (st < 0.15 ? st / 0.15 : 1) * 0.55;
    ctx.fillStyle = sm.shade;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  if (t < 0.52) {
    const ft = t / 0.52;
    const ease = 1 - Math.pow(1 - ft, 3);
    const fireR = 16 + ease * 72;
    const fireAlpha = 1 - ft * ft;
    ctx.globalAlpha = fireAlpha * 0.88;
    const fireGrad = ctx.createRadialGradient(ex.x, ex.y, fireR * 0.12, ex.x, ex.y, fireR);
    fireGrad.addColorStop(0, "#ffffff");
    fireGrad.addColorStop(0.28, "#fef08a");
    fireGrad.addColorStop(0.58, "#f97316");
    fireGrad.addColorStop(0.85, "#dc2626");
    fireGrad.addColorStop(1, "rgba(185, 28, 28, 0)");
    ctx.fillStyle = fireGrad;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, fireR, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = fireAlpha * 0.85;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + ft * 0.35;
      const lobeDist = fireR * 0.52;
      const lobeR = fireR * (0.28 + (i % 2) * 0.09);
      ctx.fillStyle = i % 2 === 0 ? "#fb923c" : "#ef4444";
      ctx.beginPath();
      ctx.arc(
        ex.x + Math.cos(ang) * lobeDist,
        ex.y + Math.sin(ang) * lobeDist,
        lobeR * (1 - ft * 0.35),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  if (t < 0.58) {
    const wt = t / 0.58;
    const ease = 1 - Math.pow(1 - wt, 2.5);
    const ringR = 14 + ease * 116;
    ctx.globalAlpha = (1 - wt) * 0.92;
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = Math.max(1.5, 8 * (1 - wt));
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = (1 - wt) * 0.72;
    ctx.strokeStyle = "#ff3b5c";
    ctx.lineWidth = Math.max(1, 5 * (1 - wt));
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ringR * 0.76, 0, Math.PI * 2);
    ctx.stroke();
  }

  const sec = elapsed / 1000;
  for (const sp of ex.sparks) {
    const decay = (1 - Math.exp(-sp.drag * sec)) / sp.drag;
    const dist = sp.speed * decay;
    const px = ex.x + Math.cos(sp.angle) * dist;
    const py = ex.y + Math.sin(sp.angle) * dist + sec * sec * 32;
    const prevDecay = Math.max(0, (1 - Math.exp(-sp.drag * Math.max(0, sec - 0.045))) / sp.drag);
    const prevDist = sp.speed * prevDecay;
    const ox = ex.x + Math.cos(sp.angle) * prevDist;
    const oy = ex.y + Math.sin(sp.angle) * prevDist + Math.max(0, sec - 0.045) ** 2 * 32;
    const alpha = Math.max(0, 1 - t * 1.15);
    if (alpha <= 0.02) continue;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sp.color;
    ctx.lineWidth = sp.size * (1 - t * 0.55);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(px, py);
    ctx.stroke();
  }

  if (t < 0.16) {
    ctx.globalAlpha = (1 - t / 0.16) * 0.95;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, 46 + t * 140, 0, Math.PI * 2);
    ctx.fill();
  }

  if (t > 0.04 && t < 0.96) {
    const bt = (t - 0.04) / 0.92;
    const popScale =
      bt < 0.18
        ? 0.4 + (bt / 0.18) * 0.85
        : bt < 0.32
          ? 1.25 - ((bt - 0.18) / 0.14) * 0.22
          : 1.03;
    const alpha = bt > 0.65 ? Math.max(0, 1 - (bt - 0.65) / 0.35) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(ex.x, ex.y - 20 - bt * 38);
    ctx.scale(popScale, popScale);
    ctx.font = "900 26px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#450a0a";
    ctx.lineWidth = 7;
    ctx.strokeText("💥 BOOM!", 0, 0);
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 3.5;
    ctx.strokeText("💥 BOOM!", 0, 0);
    ctx.fillStyle = "#fef08a";
    ctx.fillText("💥 BOOM!", 0, 0);
    ctx.restore();
  }

  ctx.restore();
  return true;
}

/* ==================== GEOMETRY HELPERS ==================== */

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function seededRand(seed: number, step: number): number {
  const v = Math.sin(seed * 12.9898 + step * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function traceOrganicBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  lobes: number,
  wobble: number,
  seed: number,
) {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const mult = 1 + (seededRand(seed, i + 1) - 0.5) * 2 * wobble;
    pts.push({ x: cx + Math.cos(a) * rx * mult, y: cy + Math.sin(a) * ry * mult });
  }
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i]!;
    const next = pts[(i + 1) % pts.length]!;
    const mx = (curr.x + next.x) / 2;
    const my = (curr.y + next.y) / 2;
    if (i === 0) {
      const prev = pts[pts.length - 1]!;
      ctx.moveTo((prev.x + curr.x) / 2, (prev.y + curr.y) / 2);
    }
    ctx.quadraticCurveTo(curr.x, curr.y, mx, my);
  }
  ctx.closePath();
}

function traceRockPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  seed: number,
) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + seededRand(seed, i + 20) * 0.25;
    const r = radius * (0.84 + seededRand(seed, i + 40) * 0.24);
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceRegularPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rotOffset = 0,
) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + rotOffset;
    const px = cx + Math.cos(a) * radius;
    const py = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawRotatedPart(
  ctx: CanvasRenderingContext2D,
  part: ArenaColliderPart,
  fn: (w: number, h: number) => void,
) {
  const cx = part.x + part.w / 2;
  const cy = part.y + part.h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  if (part.angle) ctx.rotate(part.angle);
  fn(part.w, part.h);
  ctx.restore();
}

/* ==================== WALKABLE ATTRIBUTE ZONES (NO EMOJI ICONS) ==================== */

/** Space-only Speed-Up Hyper-Boost pad (clean glowing animated chevrons, no icon). */
export function drawSpeedPad(
  ctx: CanvasRenderingContext2D,
  pad: ArenaSpeedPad,
  nowPerf: number,
) {
  const cx = pad.x + pad.w / 2;
  const cy = pad.y + pad.h / 2;
  const isHoriz = pad.w >= pad.h;
  const pulse = 0.72 + Math.sin(nowPerf / 180) * 0.28;

  ctx.save();

  drawRoundedRect(ctx, pad.x - 3, pad.y - 3, pad.w + 6, pad.h + 6, 13);
  ctx.fillStyle = `rgba(56, 232, 255, ${0.2 * pulse})`;
  ctx.fill();

  drawRoundedRect(ctx, pad.x, pad.y, pad.w, pad.h, 10);
  const grad = isHoriz
    ? ctx.createLinearGradient(pad.x, pad.y, pad.x + pad.w, pad.y)
    : ctx.createLinearGradient(pad.x, pad.y, pad.x, pad.y + pad.h);
  grad.addColorStop(0, "rgba(14, 165, 233, 0.34)");
  grad.addColorStop(0.5, "rgba(250, 204, 21, 0.46)");
  grad.addColorStop(1, "rgba(14, 165, 233, 0.34)");
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = -(nowPerf / 30);
  ctx.strokeStyle = "#7dd3fc";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.setLineDash([]);

  const phase = (nowPerf / 220) % 1;
  ctx.strokeStyle = "#fef9c3";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (isHoriz) {
    const dir = pad.dirX !== 0 ? Math.sign(pad.dirX) : 1;
    for (let i = -1; i <= 1; i++) {
      const px = cx + i * 21 + (phase - 0.5) * 14 * dir;
      ctx.beginPath();
      ctx.moveTo(px - 4.5 * dir, cy - 7.5);
      ctx.lineTo(px + 4.5 * dir, cy);
      ctx.lineTo(px - 4.5 * dir, cy + 7.5);
      ctx.stroke();
    }
  } else {
    const dir = pad.dirY !== 0 ? Math.sign(pad.dirY) : 1;
    for (let i = -1; i <= 1; i++) {
      const py = cy + i * 21 + (phase - 0.5) * 14 * dir;
      ctx.beginPath();
      ctx.moveTo(cx - 7.5, py - 4.5 * dir);
      ctx.lineTo(cx, py + 4.5 * dir);
      ctx.lineTo(cx + 7.5, py - 4.5 * dir);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Walkable Slow-Down terrain (Garden: large deep Mud, Temple: shifting Quicksand).
 * Purely natural terrain animation — NO emoji icons!
 */
export function drawSlowZone(
  ctx: CanvasRenderingContext2D,
  sz: ArenaSlowZone,
  nowPerf: number,
) {
  const seed = sz.seed ?? Math.round(sz.x * 5 + sz.y * 11);
  ctx.save();

  if (sz.kind === "mud") {
    // Outer soft sunlit damp dirt halo (brighter, warm clay-mud tone)
    traceOrganicBlob(ctx, sz.x, sz.y, sz.rx * 1.07, sz.ry * 1.07, 13, 0.14, seed);
    ctx.fillStyle = "rgba(154, 106, 58, 0.42)";
    ctx.fill();

    // Main warm lighter wet mud pit
    traceOrganicBlob(ctx, sz.x, sz.y, sz.rx, sz.ry, 12, 0.15, seed + 3);
    const mudGrad = ctx.createRadialGradient(
      sz.x - sz.rx * 0.18,
      sz.y - sz.ry * 0.18,
      6,
      sz.x,
      sz.y,
      Math.max(sz.rx, sz.ry),
    );
    mudGrad.addColorStop(0, "rgba(176, 122, 68, 0.90)");
    mudGrad.addColorStop(0.62, "rgba(150, 100, 52, 0.88)");
    mudGrad.addColorStop(1, "rgba(126, 80, 38, 0.80)");
    ctx.fillStyle = mudGrad;
    ctx.fill();

    ctx.strokeStyle = "rgba(104, 64, 28, 0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle warmer inner mud swirl
    traceOrganicBlob(ctx, sz.x + 3, sz.y + 2, sz.rx * 0.6, sz.ry * 0.56, 9, 0.14, seed + 9);
    ctx.fillStyle = "rgba(124, 78, 36, 0.44)";
    ctx.fill();

    // Sunlit wet clay reflection highlight
    ctx.beginPath();
    ctx.ellipse(sz.x - sz.rx * 0.26, sz.y - sz.ry * 0.22, sz.rx * 0.24, sz.ry * 0.11, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(248, 220, 178, 0.36)";
    ctx.fill();

    // Scattered mud splatter droplets around the edge
    for (let i = 0; i < 6; i++) {
      const a = seededRand(seed, i + 40) * Math.PI * 2;
      const dist = 1.06 + seededRand(seed, i + 50) * 0.14;
      ctx.beginPath();
      ctx.arc(sz.x + Math.cos(a) * sz.rx * dist, sz.y + Math.sin(a) * sz.ry * dist, 3.5 + (i % 3), 0, Math.PI * 2);
      ctx.fillStyle = "rgba(148, 98, 50, 0.78)";
      ctx.fill();
    }

    // Animated bubbling mud pockets
    for (let i = 0; i < 4; i++) {
      const bt = (nowPerf / 1450 + i * 0.25 + (seed % 7) * 0.11) % 1;
      const bx = sz.x + (seededRand(seed, i + 5) - 0.5) * sz.rx * 1.1;
      const by = sz.y + (seededRand(seed, i + 15) - 0.5) * sz.ry * 1.0;
      const br = 2.5 + bt * 7;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(245, 212, 166, ${(1 - bt) * 0.8})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  } else {
    // Shifting Temple Quicksand (supports "forming" warning state and "active" swirling vortex)
    const isForming = sz.state === "forming";
    if (isForming) {
      ctx.globalAlpha = 0.42 + Math.sin(nowPerf / 90) * 0.22;
    }

    traceOrganicBlob(ctx, sz.x, sz.y, sz.rx, sz.ry, 11, 0.1, seed);
    const sandGrad = ctx.createRadialGradient(sz.x, sz.y, 4, sz.x, sz.y, Math.max(sz.rx, sz.ry));
    sandGrad.addColorStop(0, "rgba(84, 44, 10, 0.92)");
    sandGrad.addColorStop(0.5, "rgba(154, 96, 30, 0.84)");
    sandGrad.addColorStop(0.85, "rgba(206, 150, 72, 0.74)");
    sandGrad.addColorStop(1, "rgba(226, 180, 104, 0.25)");
    ctx.fillStyle = sandGrad;
    ctx.fill();

    // Dashed pulsing rim when forming, earthy sunk rim when active
    if (isForming) {
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Swirling inward sand spiral rings
    const rot = (nowPerf / (isForming ? 420 : 720)) % (Math.PI * 2);
    for (let ring = 0; ring < 3; ring++) {
      const rScale = 0.26 + ring * 0.24;
      ctx.beginPath();
      ctx.ellipse(
        sz.x,
        sz.y,
        sz.rx * rScale,
        sz.ry * rScale,
        0,
        rot + ring * 1.4,
        rot + ring * 1.4 + Math.PI * 1.25,
      );
      ctx.strokeStyle = ring === 0 ? "rgba(68, 34, 8, 0.72)" : "rgba(255, 236, 179, 0.56)";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // Center funnel depression
    ctx.beginPath();
    ctx.ellipse(sz.x, sz.y, sz.rx * 0.16, sz.ry * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(52, 26, 6, 0.72)";
    ctx.fill();
  }

  ctx.restore();
}

/* ==================== GARDEN TRAMPOLINES & ICE ZONES ==================== */

/**
 * Pinball-style Bouncy Spring Bumper (Garden): unmistakably signals
 * "bump into this to ricochet/bounce outward in the opposite direction!"
 */
export function drawTrampoline(
  ctx: CanvasRenderingContext2D,
  tr: ArenaTrampoline,
  nowPerf: number,
) {
  const { x: cx, y: cy, radius: r } = tr;
  const seed = tr.seed ?? 1;
  const pulse = 1 + Math.sin(nowPerf / 210 + seed) * 0.055;

  ctx.save();

  // Outward kinetic pulse ring radiating softly around the bumper
  const waveT = (nowPerf / 1000 + seed * 0.17) % 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r * (1.02 + waveT * 0.34), 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - waveT) * 0.65})`;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Cast shadow beneath rubber bumper
  ctx.beginPath();
  ctx.arc(cx + 2, cy + 5, r + 2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15, 32, 16, 0.42)";
  ctx.fill();

  // Outer thick red-and-white elastic rubber bumper tire (segmented pinball bumper!)
  const rubberR = r * pulse;
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rubberR, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? "#ef4444" : "#fffbeb";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, rubberR, 0, Math.PI * 2);
  ctx.strokeStyle = "#7f1d1d";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Glossy raised golden-amber spring dome cap
  const capR = rubberR * 0.68;
  const capGrad = ctx.createRadialGradient(cx - capR * 0.3, cy - capR * 0.3, 2, cx, cy, capR);
  capGrad.addColorStop(0, "#fef9c3");
  capGrad.addColorStop(0.5, "#facc15");
  capGrad.addColorStop(1, "#ea580c");
  ctx.beginPath();
  ctx.arc(cx, cy, capR, 0, Math.PI * 2);
  ctx.fillStyle = capGrad;
  ctx.fill();
  ctx.strokeStyle = "#9a3412";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 4 crisp outward-pointing bounce chevrons (N/E/S/W) -> instantly communicates "repels outward!"
  ctx.strokeStyle = "#7c2d12";
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const arrowDist = capR * 0.56;
  const arrowSize = Math.max(3.5, capR * 0.22);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(ang) * arrowDist, cy + Math.sin(ang) * arrowDist);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-arrowSize * 0.75, -arrowSize);
    ctx.lineTo(arrowSize * 0.75, 0);
    ctx.lineTo(-arrowSize * 0.75, arrowSize);
    ctx.stroke();
    ctx.restore();
  }

  // Glossy specular dot in center
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(3.5, capR * 0.18), 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  ctx.restore();
}

/**
 * Fragile Thin-Ice Patch on Danau Beku (solid -> cracked -> open water hole -> refrozen).
 */
export function drawIceZone(
  ctx: CanvasRenderingContext2D,
  iz: ArenaIceZone,
  nowPerf: number,
) {
  const seed = iz.seed ?? 1;
  ctx.save();

  if (iz.state === "hole") {
    // Deep freezing open-water hole with jagged ice rim & floating ice chunks!
    traceOrganicBlob(ctx, iz.x, iz.y, iz.rx * 1.07, iz.ry * 1.07, 12, 0.12, seed);
    ctx.fillStyle = "#e0f2fe";
    ctx.fill();
    ctx.strokeStyle = "#0369a1";
    ctx.lineWidth = 2;
    ctx.stroke();

    traceOrganicBlob(ctx, iz.x, iz.y, iz.rx * 0.94, iz.ry * 0.94, 12, 0.11, seed);
    const holeGrad = ctx.createRadialGradient(
      iz.x,
      iz.y,
      3,
      iz.x,
      iz.y,
      Math.max(iz.rx, iz.ry),
    );
    holeGrad.addColorStop(0, "#020617");
    holeGrad.addColorStop(0.65, "#0c2d57");
    holeGrad.addColorStop(1, "#0369a1");
    ctx.fillStyle = holeGrad;
    ctx.fill();

    // Cold animated water ripple inside the hole
    const ripT = (nowPerf / 1100 + seed * 0.11) % 1;
    ctx.beginPath();
    ctx.ellipse(iz.x, iz.y, iz.rx * (0.2 + ripT * 0.6), iz.ry * (0.2 + ripT * 0.6), 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - ripT) * 0.7})`;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Bobbing broken ice fragments floating on the dark water
    const bob = Math.sin(nowPerf / 320 + seed) * 2;
    ctx.fillStyle = "rgba(224, 242, 254, 0.85)";
    ctx.beginPath();
    ctx.moveTo(iz.x - iz.rx * 0.42, iz.y - 3 + bob);
    ctx.lineTo(iz.x - iz.rx * 0.2, iz.y - 8 + bob);
    ctx.lineTo(iz.x - iz.rx * 0.16, iz.y + 3 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(iz.x + iz.rx * 0.2, iz.y + 5 - bob);
    ctx.lineTo(iz.x + iz.rx * 0.44, iz.y + 1 - bob);
    ctx.lineTo(iz.x + iz.rx * 0.34, iz.y + 11 - bob);
    ctx.closePath();
    ctx.fill();
  } else if (iz.state === "cracked") {
    // Cracking thin ice shaking intensely right before breaking!
    const jitterX = Math.sin(nowPerf / 26 + seed) * 1.4;
    const jitterY = Math.cos(nowPerf / 31 + seed) * 1.4;
    ctx.translate(jitterX, jitterY);

    traceOrganicBlob(ctx, iz.x, iz.y, iz.rx, iz.ry, 11, 0.1, seed);
    const crackGrad = ctx.createRadialGradient(iz.x, iz.y, 2, iz.x, iz.y, Math.max(iz.rx, iz.ry));
    crackGrad.addColorStop(0, "rgba(12, 74, 110, 0.72)");
    crackGrad.addColorStop(0.65, "rgba(56, 189, 248, 0.56)");
    crackGrad.addColorStop(1, "rgba(224, 242, 254, 0.65)");
    ctx.fillStyle = crackGrad;
    ctx.fill();

    ctx.strokeStyle = Math.floor(nowPerf / 110) % 2 === 0 ? "#ffffff" : "#38bdf8";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Sharp spiderweb fracture cracks radiating from center
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + (seed % 7) * 0.3;
      const mx = iz.x + Math.cos(a + 0.16) * iz.rx * 0.48;
      const my = iz.y + Math.sin(a + 0.16) * iz.ry * 0.48;
      const ex = iz.x + Math.cos(a) * iz.rx * 0.92;
      const ey = iz.y + Math.sin(a) * iz.ry * 0.92;
      ctx.beginPath();
      ctx.moveTo(iz.x, iz.y);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  } else {
    // Solid thin-ice lake patch (translucent deeper blue tint + faint hairline crack hint)
    traceOrganicBlob(ctx, iz.x, iz.y, iz.rx, iz.ry, 11, 0.1, seed);
    const thinGrad = ctx.createRadialGradient(iz.x - 4, iz.y - 4, 3, iz.x, iz.y, Math.max(iz.rx, iz.ry));
    thinGrad.addColorStop(0, "rgba(14, 116, 168, 0.34)");
    thinGrad.addColorStop(0.7, "rgba(56, 189, 248, 0.30)");
    thinGrad.addColorStop(1, "rgba(224, 242, 254, 0.45)");
    ctx.fillStyle = thinGrad;
    ctx.fill();

    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.setLineDash([]);

    // Faint hairline stress crack indicating thin ice
    ctx.strokeStyle = "rgba(255, 255, 255, 0.62)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(iz.x - iz.rx * 0.42, iz.y - iz.ry * 0.22);
    ctx.lineTo(iz.x - 2, iz.y + 3);
    ctx.lineTo(iz.x + iz.rx * 0.4, iz.y - iz.ry * 0.1);
    ctx.stroke();
  }

  ctx.restore();
}

/* ==================== TEMPLE FALLING BOULDERS (1.5S SHADOW -> GIANT IMPACT -> STUN) ==================== */

/** Floor shadow telegraph drawn UNDER players during the 1.5-second warning + impact dust ring. */
export function drawFallingRockShadow(
  ctx: CanvasRenderingContext2D,
  rock: ArenaFallingRockPublic,
  nowPerf: number,
) {
  ctx.save();

  if (rock.phase === "shadow") {
    const t = rock.progress; // 0..1 over 1.5s
    const urgent = t > 0.6;

    // Outer exact impact radius danger ring
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, rock.radius, 0, Math.PI * 2);
    ctx.strokeStyle = urgent
      ? Math.floor(nowPerf / 75) % 2 === 0
        ? "rgba(239, 68, 68, 0.96)"
        : "rgba(250, 204, 21, 0.95)"
      : "rgba(153, 27, 27, 0.68)";
    ctx.lineWidth = urgent ? 3.8 : 2.6;
    ctx.setLineDash([9, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Growing dark boulder shadow as massive rock plummets from above
    const shadowR = rock.radius * (0.36 + t * 0.64);
    const shadowAlpha = 0.28 + t * 0.48;
    const shadGrad = ctx.createRadialGradient(rock.x, rock.y, 4, rock.x, rock.y, shadowR);
    shadGrad.addColorStop(0, `rgba(18, 10, 6, ${shadowAlpha})`);
    shadGrad.addColorStop(0.75, `rgba(28, 16, 8, ${shadowAlpha * 0.85})`);
    shadGrad.addColorStop(1, "rgba(28, 16, 8, 0)");
    ctx.fillStyle = shadGrad;
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, shadowR, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Impact crater & expanding sand dust shockwave
    const t = rock.progress; // 0..1 over 0.65s
    const fade = 1 - t;
    const dustR = rock.radius * (0.95 + t * 0.85);
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, dustR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(245, 208, 140, ${fade * 0.9})`;
    ctx.lineWidth = Math.max(2, 9 * fade);
    ctx.stroke();

    // Ground impact cracks fading away
    ctx.strokeStyle = `rgba(68, 38, 14, ${fade * 0.78})`;
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (rock.seed % 5) * 0.4;
      ctx.beginPath();
      ctx.moveTo(rock.x, rock.y);
      ctx.lineTo(rock.x + Math.cos(a) * rock.radius * 0.98, rock.y + Math.sin(a) * rock.radius * 0.98);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/** Massive falling temple boulder drawn ABOVE players as it drops fast and shatters on impact. */
export function drawFallingRockBoulder(
  ctx: CanvasRenderingContext2D,
  rock: ArenaFallingRockPublic,
) {
  ctx.save();

  const drawBoulderBody = (cx: number, cy: number, r: number) => {
    traceRockPolygon(ctx, cx, cy, r, 10, rock.seed);
    const rockGrad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 6, cx, cy, r);
    rockGrad.addColorStop(0, "#f8e0b5");
    rockGrad.addColorStop(0.5, "#bd8746");
    rockGrad.addColorStop(0.85, "#784c1e");
    rockGrad.addColorStop(1, "#45270c");
    ctx.fillStyle = rockGrad;
    ctx.fill();
    ctx.strokeStyle = "#2c1706";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Carved stone bevel facet & weathered temple cracks so the huge boulder looks chunky & heavy
    ctx.strokeStyle = "rgba(59, 34, 10, 0.55)";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.42, cy - r * 0.12);
    ctx.lineTo(cx - r * 0.06, cy + r * 0.08);
    ctx.lineTo(cx + r * 0.36, cy - r * 0.18);
    ctx.moveTo(cx - r * 0.06, cy + r * 0.08);
    ctx.lineTo(cx + r * 0.14, cy + r * 0.46);
    ctx.stroke();

    // Sunlit top-left specular stone highlight
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.28, cy - r * 0.3, r * 0.26, r * 0.14, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 247, 224, 0.32)";
    ctx.fill();
  };

  if (rock.phase === "shadow") {
    // Plummet fast from overhead during the final 26% (~0.39s) before impact
    if (rock.progress < 0.74) {
      ctx.restore();
      return;
    }
    const fallT = (rock.progress - 0.74) / 0.26; // 0..1
    const dropOffset = (1 - fallT * fallT * fallT) * 280;
    const scale = 1.24 - fallT * 0.24;
    const r = rock.radius * 0.98 * scale;
    const cy = rock.y - dropOffset;

    ctx.globalAlpha = Math.min(1, fallT * 3.0);
    drawBoulderBody(rock.x, cy, r);
  } else {
    // Impact: massive boulder slams down then breaks into flying sandstone chunks!
    const t = rock.progress;
    const alpha = Math.max(0, 1 - t * 1.15);

    if (t < 0.45) {
      const smashScale = 1 + Math.sin((t / 0.45) * Math.PI) * 0.08;
      const r = rock.radius * 0.98 * smashScale;
      ctx.globalAlpha = Math.max(0, 1 - t / 0.45);
      drawBoulderBody(rock.x, rock.y, r);
    }

    // Shattering stone debris chunks flying outward
    if (alpha > 0.02) {
      ctx.globalAlpha = alpha;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + (rock.seed % 7) * 0.3;
        const dist = rock.radius * (0.38 + t * 1.15);
        const cx = rock.x + Math.cos(a) * dist;
        const cy = rock.y + Math.sin(a) * dist - Math.sin(t * Math.PI) * 24;
        const cr = (9 + (i % 3) * 4) * (1 - t * 0.52);
        traceRockPolygon(ctx, cx, cy, cr, 6, rock.seed + i * 13);
        ctx.fillStyle = i % 2 === 0 ? "#d6a564" : "#8c5c28";
        ctx.fill();
        ctx.strokeStyle = "#45270b";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

/* ==================== CITY MOVING CARS (HAZARD -> STUN!) ==================== */

const CAR_PALETTES: Record<ArenaMovingCar["color"], [string, string, string]> = {
  red: ["#ff5252", "#dc2626", "#991b1b"],
  blue: ["#38bdf8", "#2563eb", "#1e3a8a"],
  yellow: ["#fde047", "#eab308", "#a16207"],
  teal: ["#2dd4bf", "#0d9488", "#115e59"],
  orange: ["#fb923c", "#ea580c", "#9a3412"],
};

export function drawMovingCar(
  ctx: CanvasRenderingContext2D,
  car: ArenaMovingCar,
  nowPerf: number,
) {
  const angle = Math.atan2(car.vy, car.vx);
  const length = Math.max(car.w, car.h);
  const width = Math.min(car.w, car.h);
  const [hi, mid, lo] = CAR_PALETTES[car.color] ?? CAR_PALETTES.red;

  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(angle);

  // Bright headlight beams projecting ahead of the moving car
  const beamGrad = ctx.createLinearGradient(length / 2, 0, length / 2 + 54, 0);
  beamGrad.addColorStop(0, "rgba(254, 249, 195, 0.55)");
  beamGrad.addColorStop(1, "rgba(254, 249, 195, 0)");
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(length / 2 - 2, -width * 0.38);
  ctx.lineTo(length / 2 + 54, -width * 0.95);
  ctx.lineTo(length / 2 + 54, width * 0.95);
  ctx.lineTo(length / 2 - 2, width * 0.38);
  ctx.closePath();
  ctx.fill();

  // Motion wind streaks behind the car
  const streakShift = ((nowPerf / 120) % 1) * 10;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-length / 2 - 6 - streakShift, -width * 0.32);
  ctx.lineTo(-length / 2 - 20 - streakShift, -width * 0.32);
  ctx.moveTo(-length / 2 - 10 + streakShift * 0.5, width * 0.32);
  ctx.lineTo(-length / 2 - 26 + streakShift * 0.5, width * 0.32);
  ctx.stroke();

  // Shadow
  drawRoundedRect(ctx, -length / 2 + 2, -width / 2 + 4, length, width, 9);
  ctx.fillStyle = "rgba(10, 15, 30, 0.5)";
  ctx.fill();

  // 4 tires
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(-length / 2 + 7, -width / 2 - 2.5, 11, width + 5);
  ctx.fillRect(length / 2 - 18, -width / 2 - 2.5, 11, width + 5);

  // Chassis
  drawRoundedRect(ctx, -length / 2, -width / 2, length, width, 9);
  const bodyGrad = ctx.createLinearGradient(0, -width / 2, 0, width / 2);
  bodyGrad.addColorStop(0, hi);
  bodyGrad.addColorStop(0.55, mid);
  bodyGrad.addColorStop(1, lo);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Front & rear windshields + roof
  drawRoundedRect(ctx, -length / 2 + 12, -width / 2 + 3.5, length - 24, width - 7, 5);
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  drawRoundedRect(ctx, -length / 2 + 18, -width / 2 + 5.5, length - 38, width - 11, 3.5);
  ctx.fillStyle = hi;
  ctx.fill();

  // Headlights & red taillights
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(length / 2 - 3.5, -width / 2 + 4, 3.5, 6);
  ctx.fillRect(length / 2 - 3.5, width / 2 - 10, 3.5, 6);
  ctx.fillStyle = "#ff4d6d";
  ctx.fillRect(-length / 2, -width / 2 + 4, 3, 6);
  ctx.fillRect(-length / 2, width / 2 - 10, 3, 6);

  // Crisp outline
  drawRoundedRect(ctx, -length / 2, -width / 2, length, width, 9);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.restore();
}

/* ==================== COMPLEX MULTI-PART THEMED OBSTACLES ==================== */

export interface ObstaclePatterns {
  hedge: CanvasPattern | null;
  stone: CanvasPattern | null;
  cyber: CanvasPattern | null;
}

function drawUmbrella(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  colA: string,
  colB: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx + 3, cy + 5, r + 1, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15, 23, 42, 0.36)";
  ctx.fill();

  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? colA : colB;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#fef08a";
  ctx.fill();
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawMiniBrazier(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  seed: number,
  nowPerf: number,
) {
  const flicker = 1 + Math.sin(nowPerf / 90 + seed) * 0.12;
  const fireAura = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r * 1.8 * flicker);
  fireAura.addColorStop(0, "rgba(251, 146, 60, 0.44)");
  fireAura.addColorStop(1, "rgba(251, 146, 60, 0)");
  ctx.fillStyle = fireAura;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.8 * flicker, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#573b26";
  ctx.fill();
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = "#450a0a";
  ctx.fill();

  const sway = Math.sin(nowPerf / 80 + seed) * 2.2;
  ctx.beginPath();
  ctx.arc(cx + sway * 0.3, cy, r * 0.54 * flicker, 0, Math.PI * 2);
  ctx.fillStyle = "#ea580c";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - sway * 0.3, cy - 1, r * 0.34 * flicker, 0, Math.PI * 2);
  ctx.fillStyle = "#facc15";
  ctx.fill();
}

function drawBenchPart(ctx: CanvasRenderingContext2D, p: ArenaColliderPart) {
  const horiz = p.w >= p.h;
  drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 5);
  ctx.fillStyle = "#262c38";
  ctx.fill();
  const planks = ["#9a5b28", "#c27d40", "#ad6a30"];
  if (horiz) {
    const sh = (p.h - 8) / 3;
    for (let i = 0; i < 3; i++) {
      drawRoundedRect(ctx, p.x + 4, p.y + 2 + i * (sh + 2), p.w - 8, sh, 2);
      ctx.fillStyle = planks[i]!;
      ctx.fill();
    }
  } else {
    const sw = (p.w - 8) / 3;
    for (let i = 0; i < 3; i++) {
      drawRoundedRect(ctx, p.x + 2 + i * (sw + 2), p.y + 4, sw, p.h - 8, 2);
      ctx.fillStyle = planks[i]!;
      ctx.fill();
    }
  }
  drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 5);
  ctx.strokeStyle = "#181d26";
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawThemedObstacle(
  ctx: CanvasRenderingContext2D,
  wall: ArenaWall,
  patterns: ObstaclePatterns,
  nowPerf: number,
) {
  const parts = wall.parts && wall.parts.length > 0 ? wall.parts : [wall];
  const seed = wall.seed ?? Math.round(wall.x * 7 + wall.y * 13);

  ctx.save();

  switch (wall.kind) {
    /* ==================== TAMAN RIMBUN (GARDEN) ==================== */
    case "hedge_l": {
      // Unified L-shaped leafy garden hedge (cast shadows -> dark base -> seamless textured top -> flowers)
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 11);
        ctx.fillStyle = "rgba(10, 30, 14, 0.46)";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 11);
        ctx.fillStyle = "#113217";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 1.5, p.y + 1.5, p.w - 3, Math.max(6, p.h - 5), 9);
        ctx.fillStyle = patterns.hedge ?? "#2e6b34";
        ctx.fill();
      }
      // Sunlit leaf puffs & flowers along the L arms
      const flowerCols = ["#fef08a", "#fda4af", "#ffffff", "#facc15"];
      parts.forEach((p, idx) => {
        const horiz = p.w >= p.h;
        const steps = 3;
        for (let i = 0; i < steps; i++) {
          const fx = horiz ? p.x + 12 + (i * (p.w - 24)) / (steps - 1) : p.x + p.w / 2;
          const fy = horiz ? p.y + p.h / 2 - 1 : p.y + 12 + (i * (p.h - 24)) / (steps - 1);
          ctx.beginPath();
          ctx.arc(fx, fy, 3, 0, Math.PI * 2);
          ctx.fillStyle = flowerCols[(seed + idx + i) % flowerCols.length]!;
          ctx.fill();
        }
      });
      break;
    }

    case "tree_cluster": {
      // Cast broad shadow under all lobes
      for (const p of parts) {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        const pr = p.w / 2;
        ctx.beginPath();
        ctx.ellipse(px + 5, py + 9, pr * 1.12, pr * 1.0, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(8, 26, 12, 0.44)";
        ctx.fill();
      }
      // Dark outer foliage silhouette
      parts.forEach((p, i) => {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        const pr = p.w / 2;
        traceOrganicBlob(ctx, px, py + 1, pr * 1.05, pr * 1.05, 9, 0.09, seed + i * 7);
        ctx.fillStyle = "#143b1b";
        ctx.fill();
      });
      // Textured foliage & sunlit upper crown lobes
      parts.forEach((p, i) => {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        const pr = p.w / 2;
        traceOrganicBlob(ctx, px, py - 1, pr * 0.94, pr * 0.94, 9, 0.08, seed + i * 7);
        ctx.fillStyle = patterns.hedge ?? "#2f7d38";
        ctx.fill();

        traceOrganicBlob(ctx, px - pr * 0.18, py - pr * 0.2, pr * 0.55, pr * 0.55, 7, 0.09, seed + i * 13);
        ctx.fillStyle = i === 0 ? "rgba(163, 230, 53, 0.52)" : "rgba(132, 204, 22, 0.4)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px + pr * 0.22, py - pr * 0.14, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? "#fb7185" : "#fef08a";
        ctx.fill();
      });
      break;
    }

    case "gazebo": {
      const p = parts[0]!;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const r = p.w / 2;

      // Hexagonal ground shadow
      traceRegularPolygon(ctx, cx + 6, cy + 10, r * 1.06, 6, Math.PI / 6);
      ctx.fillStyle = "rgba(10, 28, 14, 0.48)";
      ctx.fill();

      // Base warm timber shingle roof (hexagon)
      traceRegularPolygon(ctx, cx, cy, r * 1.04, 6, Math.PI / 6);
      const roofGrad = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, 4, cx, cy, r);
      roofGrad.addColorStop(0, "#e59a54");
      roofGrad.addColorStop(0.65, "#b45309");
      roofGrad.addColorStop(1, "#78350f");
      ctx.fillStyle = roofGrad;
      ctx.fill();
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // 6 roof ridge beams meeting at center
      ctx.strokeStyle = "rgba(255, 237, 213, 0.52)";
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r * 1.02, cy + Math.sin(a) * r * 1.02);
        ctx.stroke();
      }

      // Inner hexagonal cupola cap + floral vines on edge
      traceRegularPolygon(ctx, cx, cy, r * 0.36, 6, Math.PI / 6);
      ctx.fillStyle = "#fde68a";
      ctx.fill();
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#b45309";
      ctx.fill();
      break;
    }

    case "picnic_set": {
      const table = parts[0]!;
      const umb = parts[1];
      drawRotatedPart(ctx, table, (w, h) => {
        drawRoundedRect(ctx, -w / 2 + 4, -h / 2 + 7, w, h, 5);
        ctx.fillStyle = "rgba(12, 30, 16, 0.45)";
        ctx.fill();
        // Side benches
        drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 5);
        ctx.fillStyle = "#854d1e";
        ctx.fill();
        // Tabletop
        drawRoundedRect(ctx, -w / 2 + 3, -h / 2 + 6, w - 6, h - 12, 4);
        ctx.fillStyle = "#c98542";
        ctx.fill();
        ctx.strokeStyle = "#5c3310";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Checkered cloth runner
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(-8, -h / 2 + 7, 16, h - 14);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-8, -3, 16, 6);
        drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 5);
        ctx.strokeStyle = "#45230a";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      });
      if (umb) {
        drawUmbrella(
          ctx,
          umb.x + umb.w / 2,
          umb.y + umb.h / 2,
          umb.w / 2,
          seed % 2 === 0 ? "#ef4444" : "#0ea5e9",
          "#fffbeb",
        );
      }
      break;
    }

    case "bench_corner": {
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 5);
        ctx.fillStyle = "rgba(12, 28, 16, 0.45)";
        ctx.fill();
      }
      for (const p of parts) {
        drawBenchPart(ctx, p);
      }
      // Cute flower pot right at the L corner junction
      const p0 = parts[0]!;
      const p1 = parts[1];
      if (p1) {
        const jx = p1.x + p1.w / 2;
        const jy = p0.y + p0.h / 2;
        ctx.beginPath();
        ctx.arc(jx, jy, 10, 0, Math.PI * 2);
        ctx.fillStyle = "#b45309";
        ctx.fill();
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(jx, jy, 7, 0, Math.PI * 2);
        ctx.fillStyle = "#22c55e";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(jx - 2, jy - 1, 2.5, 0, Math.PI * 2);
        ctx.arc(jx + 2.5, jy + 1.5, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = "#fef08a";
        ctx.fill();
      }
      break;
    }

    case "fountain_garden": {
      // Solid octagonal stone garden flowerbed monument flanked by mossy boulders
      // (static stone + foliage so it never looks like an interactive water/action pad!)
      parts.slice(1).forEach((rp, idx) => {
        const rx = rp.x + rp.w / 2;
        const ry = rp.y + rp.h / 2;
        const rr = rp.w / 2;
        traceRockPolygon(ctx, rx + 3, ry + 6, rr, 7, seed + idx * 9);
        ctx.fillStyle = "rgba(12, 30, 16, 0.44)";
        ctx.fill();
        traceRockPolygon(ctx, rx, ry, rr, 7, seed + idx * 9);
        ctx.fillStyle = "#94a3b8";
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      const main = parts[0]!;
      const cx = main.x + main.w / 2;
      const cy = main.y + main.h / 2;
      const r = main.w / 2;

      // Heavy octagonal shadow
      traceRegularPolygon(ctx, cx + 5, cy + 8, r + 2, 8, Math.PI / 8);
      ctx.fillStyle = "rgba(10, 28, 14, 0.48)";
      ctx.fill();

      // Solid stepped brick-stone planter rim
      traceRegularPolygon(ctx, cx, cy + 2, r, 8, Math.PI / 8);
      ctx.fillStyle = "#64748b";
      ctx.fill();
      traceRegularPolygon(ctx, cx, cy - 1, r * 0.96, 8, Math.PI / 8);
      ctx.fillStyle = "#cbd5e1";
      ctx.fill();
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Earthy planter bed + lush decorative topiary bush & flowers
      traceRegularPolygon(ctx, cx, cy - 1, r * 0.74, 8, Math.PI / 8);
      ctx.fillStyle = "#6b4423";
      ctx.fill();

      traceOrganicBlob(ctx, cx, cy - 2, r * 0.68, r * 0.68, 9, 0.1, seed);
      ctx.fillStyle = patterns.hedge ?? "#2e6b34";
      ctx.fill();
      ctx.strokeStyle = "#14532d";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Carved stone sundial / finial pillar in the middle + floral accents
      ctx.beginPath();
      ctx.arc(cx, cy - 2, r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = "#e2e8f0";
      ctx.fill();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      const blooms = ["#fda4af", "#fef08a", "#ffffff", "#f472b6"];
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r * 0.48, cy - 2 + Math.sin(a) * r * 0.48, 3, 0, Math.PI * 2);
        ctx.fillStyle = blooms[i]!;
        ctx.fill();
      }
      break;
    }

    case "rock_cluster":
    case "rubble_cluster": {
      const warm = wall.kind === "rubble_cluster";
      parts.forEach((p, idx) => {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        const pr = p.w / 2;
        traceRockPolygon(ctx, px + 4, py + 7, pr * 1.03, 8, seed + idx * 11);
        ctx.fillStyle = warm ? "rgba(45, 26, 10, 0.48)" : "rgba(14, 34, 16, 0.46)";
        ctx.fill();
      });
      parts.forEach((p, idx) => {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        const pr = p.w / 2;
        traceRockPolygon(ctx, px, py + 1, pr, 8, seed + idx * 11);
        ctx.fillStyle = warm ? "#7c5529" : "#475569";
        ctx.fill();

        traceRockPolygon(ctx, px - 2, py - 2, pr * 0.84, 8, seed + idx * 11);
        const rockGrad = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
        if (warm) {
          rockGrad.addColorStop(0, "#ebd09c");
          rockGrad.addColorStop(1, "#a87941");
        } else {
          rockGrad.addColorStop(0, "#cbd5e1");
          rockGrad.addColorStop(1, "#64748b");
        }
        ctx.fillStyle = rockGrad;
        ctx.fill();

        if (idx === 0) {
          ctx.beginPath();
          ctx.arc(px - pr * 0.3, py + pr * 0.2, pr * 0.28, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(101, 163, 13, 0.78)";
          ctx.fill();
        }
        traceRockPolygon(ctx, px, py + 1, pr, 8, seed + idx * 11);
        ctx.strokeStyle = warm ? "#4a2e12" : "#1e293b";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      });
      break;
    }

    /* ==================== PLAZA METRO (CITY) ==================== */
    case "cafe_corner": {
      const awningParts = parts.filter((p) => p.shape === "rect");
      const umbrellaPart = parts.find((p) => p.shape === "circle");
      const stripeCol = seed % 2 === 0 ? "#e11d48" : "#0284c7";

      for (const p of awningParts) {
        drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 7);
        ctx.fillStyle = "rgba(15, 23, 42, 0.46)";
        ctx.fill();
      }
      for (const p of awningParts) {
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 7);
        ctx.save();
        ctx.clip();
        const horiz = p.w >= p.h;
        const count = 6;
        for (let i = 0; i < count; i++) {
          ctx.fillStyle = i % 2 === 0 ? stripeCol : "#fffbeb";
          if (horiz) {
            ctx.fillRect(p.x + (i * p.w) / count, p.y, p.w / count + 1, p.h);
          } else {
            ctx.fillRect(p.x, p.y + (i * p.h) / count, p.w, p.h / count + 1);
          }
        }
        ctx.restore();
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 7);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      if (umbrellaPart) {
        drawUmbrella(
          ctx,
          umbrellaPart.x + umbrellaPart.w / 2,
          umbrellaPart.y + umbrellaPart.h / 2,
          umbrellaPart.w / 2,
          stripeCol,
          "#fffbeb",
        );
      }
      break;
    }

    case "bus_stop": {
      const p = parts[0]!;
      const horiz = p.w >= p.h;
      drawRoundedRect(ctx, p.x + 5, p.y + 8, p.w, p.h, 7);
      ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
      ctx.fill();

      // Translucent glass shelter roof with steel frame
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 7);
      const glassGrad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
      glassGrad.addColorStop(0, "#7dd3fc");
      glassGrad.addColorStop(0.5, "#38bdf8");
      glassGrad.addColorStop(1, "#0284c7");
      ctx.fillStyle = glassGrad;
      ctx.fill();

      // Inner bench visible under glass roof
      if (horiz) {
        drawRoundedRect(ctx, p.x + 12, p.y + 7, p.w - 24, p.h - 14, 3);
      } else {
        drawRoundedRect(ctx, p.x + 7, p.y + 12, p.w - 14, p.h - 24, 3);
      }
      ctx.fillStyle = "rgba(180, 108, 44, 0.72)";
      ctx.fill();

      // Roof ribs + yellow bus sign post
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2;
      if (horiz) {
        ctx.beginPath();
        ctx.moveTo(p.x + p.w * 0.33, p.y + 2);
        ctx.lineTo(p.x + p.w * 0.33, p.y + p.h - 2);
        ctx.moveTo(p.x + p.w * 0.67, p.y + 2);
        ctx.lineTo(p.x + p.w * 0.67, p.y + p.h - 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(p.x + 2, p.y + p.h * 0.33);
        ctx.lineTo(p.x + p.w - 2, p.y + p.h * 0.33);
        ctx.moveTo(p.x + 2, p.y + p.h * 0.67);
        ctx.lineTo(p.x + p.w - 2, p.y + p.h * 0.67);
        ctx.stroke();
      }

      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 7);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(p.x + 6, p.y + 6, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#facc15";
      ctx.fill();
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      break;
    }

    case "construction_l": {
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 5);
        ctx.fillStyle = "rgba(15, 23, 42, 0.46)";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 5);
        ctx.save();
        ctx.clip();
        ctx.fillStyle = "#f97316";
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = "#f8fafc";
        const horiz = p.w >= p.h;
        const step = 14;
        if (horiz) {
          for (let sx = p.x - 10; sx < p.x + p.w + 10; sx += step * 2) {
            ctx.beginPath();
            ctx.moveTo(sx, p.y);
            ctx.lineTo(sx + step, p.y);
            ctx.lineTo(sx + step - 7, p.y + p.h);
            ctx.lineTo(sx - 7, p.y + p.h);
            ctx.closePath();
            ctx.fill();
          }
        } else {
          for (let sy = p.y - 10; sy < p.y + p.h + 10; sy += step * 2) {
            ctx.beginPath();
            ctx.moveTo(p.x, sy);
            ctx.lineTo(p.x + p.w, sy - 7);
            ctx.lineTo(p.x + p.w, sy + step - 7);
            ctx.lineTo(p.x, sy + step);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 5);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // Flashing hazard beacon at corner junction
      const p0 = parts[0]!;
      const p1 = parts[1];
      if (p1) {
        const jx = p1.x + p1.w / 2;
        const jy = p0.y + p0.h / 2;
        const blink = Math.floor(nowPerf / 300 + seed) % 2 === 0;
        ctx.beginPath();
        ctx.arc(jx, jy, 5, 0, Math.PI * 2);
        ctx.fillStyle = blink ? "#fde047" : "#b45309";
        ctx.fill();
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      break;
    }

    case "food_truck": {
      const p = parts[0]!;
      const mainCol = seed % 2 === 0 ? "#10b981" : "#f59e0b";
      const darkCol = seed % 2 === 0 ? "#047857" : "#b45309";
      drawRotatedPart(ctx, p, (w, h) => {
        drawRoundedRect(ctx, -w / 2 + 4, -h / 2 + 7, w, h, 8);
        ctx.fillStyle = "rgba(15, 23, 42, 0.48)";
        ctx.fill();

        // Extended striped side awning
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = i % 2 === 0 ? "#ef4444" : "#ffffff";
          ctx.fillRect(-w / 2 + 6 + i * 9, h / 2 - 2, 9, 8);
        }
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-w / 2 + 6, h / 2 - 2, 45, 8);

        // Truck body
        drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 8);
        const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        grad.addColorStop(0, mainCol);
        grad.addColorStop(1, darkCol);
        ctx.fillStyle = grad;
        ctx.fill();

        // Cab windshield + roof vent
        drawRoundedRect(ctx, w / 2 - 15, -h / 2 + 4, 10, h - 8, 3);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        drawRoundedRect(ctx, -w / 2 + 8, -h / 2 + 6, w - 28, h - 12, 4);
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fill();

        drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 8);
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      });
      break;
    }

    case "parked_car": {
      const p = parts[0]!;
      const palettes = [
        ["#8b5cf6", "#5b21b6"],
        ["#ec4899", "#9d174d"],
        ["#64748b", "#334155"],
        ["#22c55e", "#15803d"],
      ];
      const [lightC, darkC] = palettes[seed % palettes.length]!;
      drawRotatedPart(ctx, p, (w, h) => {
        drawRoundedRect(ctx, -w / 2 + 4, -h / 2 + 7, w, h, 9);
        ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
        ctx.fill();

        ctx.fillStyle = "#111827";
        ctx.fillRect(-w / 2 + 8, -h / 2 - 2, 10, h + 4);
        ctx.fillRect(w / 2 - 18, -h / 2 - 2, 10, h + 4);

        drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 9);
        const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        grad.addColorStop(0, lightC!);
        grad.addColorStop(1, darkC!);
        ctx.fillStyle = grad;
        ctx.fill();

        drawRoundedRect(ctx, -w / 2 + 12, -h / 2 + 4, w - 24, h - 8, 5);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        drawRoundedRect(ctx, -w / 2 + 18, -h / 2 + 6, w - 36, h - 12, 3.5);
        ctx.fillStyle = lightC!;
        ctx.fill();

        drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 9);
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      });
      break;
    }

    case "plaza_planter": {
      // Twin-tree capsule concrete median island
      const circles = parts.filter((p) => p.shape === "circle");
      const bar = parts.find((p) => p.shape === "rect");

      // Shadow
      for (const p of parts) {
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(p.x + p.w / 2 + 4, p.y + p.h / 2 + 7, p.w / 2, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(15, 23, 42, 0.44)";
          ctx.fill();
        } else {
          ctx.fillStyle = "rgba(15, 23, 42, 0.44)";
          ctx.fillRect(p.x + 4, p.y + 7, p.w, p.h);
        }
      }
      // Concrete curb capsule base
      ctx.fillStyle = "#e2e8f0";
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2.4;
      if (bar) {
        ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
        ctx.strokeRect(bar.x, bar.y, bar.w, bar.h);
      }
      for (const c of circles) {
        const cx = c.x + c.w / 2;
        const cy = c.y + c.h / 2;
        const cr = c.w / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fillStyle = "#e2e8f0";
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, cr * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = "#5c3a21";
        ctx.fill();

        traceOrganicBlob(ctx, cx, cy - 1, cr * 0.68, cr * 0.68, 8, 0.1, seed + Math.round(cx));
        ctx.fillStyle = patterns.hedge ?? "#22c55e";
        ctx.fill();
        ctx.strokeStyle = "#14532d";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      break;
    }

    /* ==================== KUIL EMAS (TEMPLE LABYRINTH) ==================== */
    case "maze_wall": {
      const p = parts[0]!;
      const horiz = p.w >= p.h;
      // Heavy labyrinth shadow
      drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 4);
      ctx.fillStyle = "rgba(42, 24, 10, 0.54)";
      ctx.fill();

      // Extruded temple stone wall skirt
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 4);
      ctx.fillStyle = "#6b431c";
      ctx.fill();

      // Textured stone top face
      const topH = Math.max(6, p.h - 4);
      drawRoundedRect(ctx, p.x + 1, p.y + 1, p.w - 2, topH, 3);
      ctx.fillStyle = patterns.stone ?? "#c59656";
      ctx.fill();

      // Sunlit top bevel highlight
      const sheen = ctx.createLinearGradient(p.x, p.y, p.x, p.y + topH);
      sheen.addColorStop(0, "rgba(255, 244, 208, 0.52)");
      sheen.addColorStop(0.5, "rgba(255, 255, 255, 0)");
      sheen.addColorStop(1, "rgba(0, 0, 0, 0.22)");
      ctx.fillStyle = sheen;
      ctx.fill();

      // Crisp dark masonry border
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 4);
      ctx.strokeStyle = "#4a2c10";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Carved square corner capstones at both ends of each labyrinth wall
      const cap = 16;
      const ends = horiz
        ? [
            [p.x, p.y],
            [p.x + p.w - cap, p.y],
          ]
        : [
            [p.x, p.y],
            [p.x, p.y + p.h - cap],
          ];
      for (const [ex, ey] of ends) {
        drawRoundedRect(ctx, ex!, ey!, cap, cap, 3);
        ctx.fillStyle = "#ddb16c";
        ctx.fill();
        ctx.strokeStyle = "#4a2c10";
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Occasional warm flickering torch brazier or moss cluster along maze ends
      if (seed % 4 === 0) {
        drawMiniBrazier(ctx, ends[0]![0]! + cap / 2, ends[0]![1]! + cap / 2, 7.5, seed, nowPerf);
      } else if (seed % 3 === 0) {
        ctx.beginPath();
        ctx.arc(ends[1]![0]! + 4, ends[1]![1]! + 5, 4.5, 0, Math.PI * 2);
        ctx.arc(ends[1]![0]! + 10, ends[1]![1]! + 3, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(101, 163, 13, 0.82)";
        ctx.fill();
      }
      break;
    }

    case "ruin_l":
    case "ruin_t": {
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 6);
        ctx.fillStyle = "rgba(42, 24, 10, 0.52)";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 6);
        ctx.fillStyle = "#6e461e";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 1.5, p.y + 1.5, p.w - 3, Math.max(6, p.h - 5), 5);
        ctx.fillStyle = patterns.stone ?? "#c59656";
        ctx.fill();
      }
      // Corner carved cap + climbing moss accents
      const p0 = parts[0]!;
      const p1 = parts[1];
      if (p1) {
        const jx = p1.x + p1.w / 2;
        const jy = p0.y + p0.h / 2;
        drawRoundedRect(ctx, jx - 11, jy - 11, 22, 22, 4);
        ctx.fillStyle = "#d9ad6c";
        ctx.fill();
        ctx.strokeStyle = "#593918";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(jx - 6, jy - 5, 4.5, 0, Math.PI * 2);
        ctx.arc(jx - 1, jy - 8, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(101, 163, 13, 0.85)";
        ctx.fill();
      }
      break;
    }

    case "pillar_arch": {
      const circles = parts.filter((p) => p.shape === "circle");
      const lintel = parts.find((p) => p.shape === "rect");

      // Shadows
      for (const p of parts) {
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(p.x + p.w / 2 + 5, p.y + p.h / 2 + 8, p.w / 2, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(42, 24, 10, 0.5)";
          ctx.fill();
        } else {
          drawRoundedRect(ctx, p.x + 5, p.y + 8, p.w, p.h, 4);
          ctx.fillStyle = "rgba(42, 24, 10, 0.44)";
          ctx.fill();
        }
      }
      // Overhead stone arch beam connecting the 2 pillars
      if (lintel) {
        drawRoundedRect(ctx, lintel.x, lintel.y, lintel.w, lintel.h, 4);
        ctx.fillStyle = patterns.stone ?? "#c59656";
        ctx.fill();
        ctx.strokeStyle = "#4d2f12";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      // Twin circular carved temple columns
      for (const c of circles) {
        const cx = c.x + c.w / 2;
        const cy = c.y + c.h / 2;
        const cr = c.w / 2;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, cr, 0, Math.PI * 2);
        ctx.fillStyle = "#704820";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy - 1, cr * 0.94, 0, Math.PI * 2);
        ctx.fillStyle = patterns.stone ?? "#d4a76a";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy - 1, cr * 0.55, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(92, 56, 20, 0.68)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.strokeStyle = "#4d2f12";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      break;
    }

    case "shrine_altar": {
      const altar = parts.find((p) => p.shape === "rect")!;
      const braziers = parts.filter((p) => p.shape === "circle");

      drawRoundedRect(ctx, altar.x + 4, altar.y + 7, altar.w, altar.h, 6);
      ctx.fillStyle = "rgba(42, 24, 10, 0.52)";
      ctx.fill();

      drawRoundedRect(ctx, altar.x, altar.y, altar.w, altar.h, 6);
      ctx.fillStyle = "#704820";
      ctx.fill();
      drawRoundedRect(ctx, altar.x + 1.5, altar.y + 1.5, altar.w - 3, altar.h - 6, 5);
      ctx.fillStyle = patterns.stone ?? "#c59656";
      ctx.fill();
      drawRoundedRect(ctx, altar.x + 6, altar.y + 5, altar.w - 12, Math.max(6, altar.h - 14), 3);
      ctx.fillStyle = "rgba(217, 159, 64, 0.52)";
      ctx.fill();
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawRoundedRect(ctx, altar.x, altar.y, altar.w, altar.h, 6);
      ctx.strokeStyle = "#4d2f12";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      braziers.forEach((b, i) => {
        drawMiniBrazier(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w / 2, seed + i * 19, nowPerf);
      });
      break;
    }

    case "totem_plinth": {
      const plinth = parts[0]!;
      const statue = parts[1] ?? plinth;
      drawRotatedPart(ctx, plinth, (w, h) => {
        drawRoundedRect(ctx, -w / 2 + 4, -h / 2 + 7, w, h, 6);
        ctx.fillStyle = "rgba(42, 24, 10, 0.52)";
        ctx.fill();
        drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 6);
        ctx.fillStyle = patterns.stone ?? "#c59656";
        ctx.fill();
        ctx.strokeStyle = "#4d2f12";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      });

      const cx = statue.x + statue.w / 2;
      const cy = statue.y + statue.h / 2;
      const r = statue.w / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = "#b58140";
      ctx.fill();
      ctx.strokeStyle = "#4d2f12";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Glowing emerald totem eyes
      ctx.fillStyle = "#34d399";
      ctx.beginPath();
      ctx.arc(cx - r * 0.25, cy - 2, 3.3, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.25, cy - 2, 3.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    /* ==================== ORBIT NOVA (SPACE) ==================== */
    case "bulkhead_l":
    case "bulkhead_t": {
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 7);
        ctx.fillStyle = "rgba(4, 7, 18, 0.66)";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 7);
        ctx.fillStyle = "#1a2444";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 1.5, p.y + 1.5, p.w - 3, Math.max(6, p.h - 5), 6);
        ctx.fillStyle = patterns.cyber ?? "#304274";
        ctx.fill();
      }
      // Glowing cyan technical conduit line running along center of bulkhead arms
      ctx.strokeStyle = "#38e8ff";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      for (const p of parts) {
        const horiz = p.w >= p.h;
        ctx.beginPath();
        if (horiz) {
          ctx.moveTo(p.x + 8, p.y + p.h / 2 - 1);
          ctx.lineTo(p.x + p.w - 8, p.y + p.h / 2 - 1);
        } else {
          ctx.moveTo(p.x + p.w / 2, p.y + 8);
          ctx.lineTo(p.x + p.w / 2, p.y + p.h - 8);
        }
        ctx.stroke();
      }
      break;
    }

    case "twin_reactor": {
      // Heavy industrial twin fuel-cell silos joined by steel girder (static, solid — not portal-like!)
      const circles = parts.filter((p) => p.shape === "circle");
      const bridge = parts.find((p) => p.shape === "rect");

      if (bridge) {
        drawRoundedRect(ctx, bridge.x + 4, bridge.y + 7, bridge.w, bridge.h, 4);
        ctx.fillStyle = "rgba(4, 7, 20, 0.62)";
        ctx.fill();
        drawRoundedRect(ctx, bridge.x, bridge.y, bridge.w, bridge.h, 4);
        ctx.fillStyle = "#334155";
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        // Ribbed steel cross-braces on girder
        ctx.fillStyle = "#64748b";
        ctx.fillRect(bridge.x + 3, bridge.y + bridge.h / 2 - 2, bridge.w - 6, 4);
      }

      for (const c of circles) {
        const cx = c.x + c.w / 2;
        const cy = c.y + c.h / 2;
        const cr = c.w / 2;
        traceRegularPolygon(ctx, cx + 4, cy + 7, cr + 1, 8, Math.PI / 8);
        ctx.fillStyle = "rgba(4, 7, 20, 0.66)";
        ctx.fill();

        traceRegularPolygon(ctx, cx, cy, cr, 8, Math.PI / 8);
        const siloGrad = ctx.createLinearGradient(cx - cr, cy - cr, cx + cr, cy + cr);
        siloGrad.addColorStop(0, "#64748b");
        siloGrad.addColorStop(0.55, "#475569");
        siloGrad.addColorStop(1, "#1e293b");
        ctx.fillStyle = siloGrad;
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Recessed heavy bolted hatch cap
        ctx.beginPath();
        ctx.arc(cx, cy, cr * 0.56, 0, Math.PI * 2);
        ctx.fillStyle = "#334155";
        ctx.fill();
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Small static industrial amber pressure cap
        ctx.beginPath();
        ctx.arc(cx, cy, cr * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = "#d97706";
        ctx.fill();
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      break;
    }

    case "cargo_stack": {
      parts.forEach((p, idx) => {
        drawRotatedPart(ctx, p, (w, h) => {
          drawRoundedRect(ctx, -w / 2 + 4, -h / 2 + 7, w, h, 6);
          ctx.fillStyle = "rgba(4, 7, 20, 0.64)";
          ctx.fill();

          drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 6);
          ctx.fillStyle = idx === 0 ? "#2a3c6b" : "#3a4f85";
          ctx.fill();

          ctx.fillStyle = idx === 0 ? "#f59e0b" : "#38bdf8";
          ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, 4.5);

          drawRoundedRect(ctx, -w / 2 + 6, -h / 2 + 11, w - 12, Math.max(6, h - 17), 3);
          ctx.fillStyle = "#1b2646";
          ctx.fill();

          drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 6);
          ctx.strokeStyle = "#60a5fa";
          ctx.lineWidth = 2;
          ctx.stroke();
        });
      });
      break;
    }

    case "command_deck": {
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 6);
        ctx.fillStyle = "rgba(4, 7, 20, 0.65)";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 6);
        ctx.fillStyle = "#223059";
        ctx.fill();
        const horiz = p.w >= p.h;
        if (horiz) {
          drawRoundedRect(ctx, p.x + 6, p.y + 5, p.w * 0.44, p.h - 10, 3);
          ctx.fillStyle = "#0891b2";
          ctx.fill();
          drawRoundedRect(ctx, p.x + p.w * 0.56, p.y + 5, p.w * 0.34, p.h - 10, 3);
          ctx.fillStyle = "#be185d";
          ctx.fill();
        } else {
          drawRoundedRect(ctx, p.x + 5, p.y + 6, p.w - 10, p.h * 0.42, 3);
          ctx.fillStyle = "#0891b2";
          ctx.fill();
          drawRoundedRect(ctx, p.x + 5, p.y + p.h * 0.54, p.w - 10, p.h * 0.34, 3);
          ctx.fillStyle = "#be185d";
          ctx.fill();
        }
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 6);
        ctx.strokeStyle = "#38e8ff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      break;
    }

    case "radar_array":
    default: {
      // Heavy solid octagonal steel hull storage drums / thruster blocks
      // (zero sweeping radar beams or blinking lights so it unmistakably reads as a solid wall!)
      parts.forEach((part, idx) => {
        const px = part.x + part.w / 2;
        const py = part.y + part.h / 2;
        const pr = part.w / 2;

        // Cast heavy 3D shadow
        traceRegularPolygon(ctx, px + 4, py + 7, pr + 1, 6, Math.PI / 6);
        ctx.fillStyle = "rgba(4, 7, 18, 0.66)";
        ctx.fill();

        // Dark armored base skirt
        traceRegularPolygon(ctx, px, py + 2, pr, 6, Math.PI / 6);
        ctx.fillStyle = "#1e293b";
        ctx.fill();

        // Brushed titanium hexagonal armor block top
        traceRegularPolygon(ctx, px, py - 1, pr * 0.94, 6, Math.PI / 6);
        const steelGrad = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
        steelGrad.addColorStop(0, idx === 0 ? "#7c8ea8" : "#64748b");
        steelGrad.addColorStop(0.5, "#475569");
        steelGrad.addColorStop(1, "#273449");
        ctx.fillStyle = steelGrad;
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Inner armored hatch plate + muted industrial stripe
        traceRegularPolygon(ctx, px, py - 1, pr * 0.58, 6, Math.PI / 6);
        ctx.fillStyle = "#2b384d";
        ctx.fill();
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Cross-bolted reinforcement bar across steel drum
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(px - pr * 0.36, py - 1);
        ctx.lineTo(px + pr * 0.36, py - 1);
        ctx.stroke();
      });
      break;
    }

    /* ==================== DANAU BEKU (ICE) ==================== */
    case "igloo": {
      const dome = parts[0]!;
      const tunnel = parts[1];
      const cx = dome.x + dome.w / 2;
      const cy = dome.y + dome.h / 2;
      const r = dome.w / 2;

      // Cast cool blue shadow
      ctx.beginPath();
      ctx.ellipse(cx + 5, cy + 8, r * 1.06, r * 0.98, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(30, 58, 95, 0.34)";
      ctx.fill();

      // Entrance tunnel block
      if (tunnel) {
        drawRotatedPart(ctx, tunnel, (w, h) => {
          drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 5);
          ctx.fillStyle = "#e0f2fe";
          ctx.fill();
          ctx.strokeStyle = "#0369a1";
          ctx.lineWidth = 2;
          ctx.stroke();
          // Dark doorway recess at outer end
          drawRoundedRect(ctx, w / 2 - 7, -h * 0.32, 6, h * 0.64, 2);
          ctx.fillStyle = "#0c4a6e";
          ctx.fill();
        });
      }

      // Snow-brick igloo dome
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      const domeGrad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 3, cx, cy, r);
      domeGrad.addColorStop(0, "#ffffff");
      domeGrad.addColorStop(0.65, "#e0f2fe");
      domeGrad.addColorStop(1, "#7dd3fc");
      ctx.fillStyle = domeGrad;
      ctx.fill();
      ctx.strokeStyle = "#0369a1";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Concentric ice-block seams
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "ice_wall_l": {
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 7);
        ctx.fillStyle = "rgba(23, 55, 94, 0.36)";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 7);
        ctx.fillStyle = "#0284c7";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 1.5, p.y + 1.5, p.w - 3, Math.max(6, p.h - 5), 6);
        const iceGrad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
        iceGrad.addColorStop(0, "#e0f2fe");
        iceGrad.addColorStop(0.5, "#7dd3fc");
        iceGrad.addColorStop(1, "#38bdf8");
        ctx.fillStyle = iceGrad;
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      break;
    }

    case "pine_cluster": {
      for (const p of parts) {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        const pr = p.w / 2;
        ctx.beginPath();
        ctx.ellipse(px + 5, py + 8, pr * 1.1, pr * 0.98, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(23, 52, 82, 0.38)";
        ctx.fill();
      }
      parts.forEach((p, idx) => {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        const pr = p.w / 2;
        // Starry conifer branches (outer dark pine)
        traceOrganicBlob(ctx, px, py, pr * 1.05, pr * 1.05, 8, 0.16, seed + idx * 11);
        ctx.fillStyle = "#0f4c5c";
        ctx.fill();
        ctx.strokeStyle = "#082f49";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Mid frosty evergreen layer
        traceOrganicBlob(ctx, px, py - 1, pr * 0.78, pr * 0.78, 8, 0.15, seed + idx * 11 + 3);
        ctx.fillStyle = "#15803d";
        ctx.fill();

        // Crisp white snow cap dusting on top of pine
        traceOrganicBlob(ctx, px - pr * 0.1, py - pr * 0.12, pr * 0.5, pr * 0.5, 7, 0.14, seed + idx * 11 + 7);
        ctx.fillStyle = "#f0f9ff";
        ctx.fill();
      });
      break;
    }

    case "snow_fort": {
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 4, p.y + 7, p.w, p.h, 8);
        ctx.fillStyle = "rgba(23, 55, 94, 0.34)";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 8);
        ctx.fillStyle = "#93c5fd";
        ctx.fill();
      }
      for (const p of parts) {
        drawRoundedRect(ctx, p.x + 1.5, p.y + 1.5, p.w - 3, Math.max(6, p.h - 5), 7);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#60a5fa";
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      // Snowball stack at fort corner
      const p0 = parts[0]!;
      const p1 = parts[1];
      if (p1) {
        const jx = p1.x + p1.w / 2;
        const jy = p0.y + p0.h / 2;
        for (const [ox, oy] of [
          [-4, 2],
          [4, 2],
          [0, -4],
        ]) {
          ctx.beginPath();
          ctx.arc(jx + ox!, jy + oy!, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#93c5fd";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
      break;
    }

    case "ice_crystal": {
      parts.forEach((p, idx) => {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        const pr = p.w / 2;
        traceRegularPolygon(ctx, px + 4, py + 7, pr * 1.04, 6, seed + idx);
        ctx.fillStyle = "rgba(15, 42, 82, 0.38)";
        ctx.fill();

        traceRegularPolygon(ctx, px, py, pr, 6, seed + idx);
        const cryGrad = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
        cryGrad.addColorStop(0, "#ffffff");
        cryGrad.addColorStop(0.45, "#67e8f9");
        cryGrad.addColorStop(1, "#0284c7");
        ctx.fillStyle = cryGrad;
        ctx.fill();
        ctx.strokeStyle = "#075985";
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Inner faceted prism glint
        traceRegularPolygon(ctx, px - pr * 0.1, py - pr * 0.1, pr * 0.48, 6, seed + idx);
        ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
        ctx.fill();
      });
      break;
    }

    case "cabin_dock": {
      const p = parts[0]!;
      drawRotatedPart(ctx, p, (w, h) => {
        drawRoundedRect(ctx, -w / 2 + 5, -h / 2 + 8, w, h, 6);
        ctx.fillStyle = "rgba(23, 52, 82, 0.42)";
        ctx.fill();

        // Timber log base
        drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 6);
        ctx.fillStyle = "#7c3f1d";
        ctx.fill();

        // Snowy pitched roof halves
        drawRoundedRect(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h / 2 - 2, 4);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        drawRoundedRect(ctx, -w / 2 + 2, 1, w - 4, h / 2 - 3, 4);
        ctx.fillStyle = "#dbeafe";
        ctx.fill();

        // Center wooden roof ridge
        ctx.fillStyle = "#92400e";
        ctx.fillRect(-w / 2 + 2, -2, w - 4, 4);

        // Cozy stone chimney
        drawRoundedRect(ctx, w / 2 - 15, -h / 2 + 5, 9, 9, 2);
        ctx.fillStyle = "#64748b";
        ctx.fill();
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 6);
        ctx.strokeStyle = "#3f1d0b";
        ctx.lineWidth = 2.3;
        ctx.stroke();
      });
      break;
    }
  }

  ctx.restore();
}
