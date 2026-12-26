import type { TagdashPlayerPublic, TagdashPlayerView } from "@gemoji/game-tagdash";
import { PlayIcon, RotateCcwIcon, ShieldCheckIcon, ZapIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AVATAR_MAP, AvatarBadge, GameButton, GamePanel } from "../../components/game-ui";
import { TagdashWinnerCelebration } from "./TagdashWinnerCelebration";
import {
  ASSET_URLS,
  MAP_FLOOR_ASSET,
  MAP_THEMES,
  createExplosionEffect,
  drawExplosionEffect,
  drawFallingRockBoulder,
  drawFallingRockShadow,
  drawIceZone,
  drawMovingCar,
  drawRoundedRect,
  drawSlowZone,
  drawSpeedPad,
  drawThemedObstacle,
  drawTrampoline,
  type AssetKey,
  type ExplosionEffect,
} from "./tagdashRenderer";

interface TagdashBoardProps {
  view: TagdashPlayerView;
  isHost: boolean;
  onlineById?: Record<string, boolean>;
  onAction: (actionType: string, data: unknown) => void;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

interface RenderPlayerState {
  x: number;
  y: number;
  trail: Array<{ x: number; y: number; alpha: number }>;
}

interface BurstParticle {
  id: number;
  x: number;
  y: number;
  color: string;
  label?: string;
  startedAt: number;
  durationMs: number;
  maxRadius: number;
}

type GameOverStage = "NONE" | "EXPLODING" | "CELEBRATION" | "LEADERBOARD";

const JOYSTICK_RADIUS = 44;
const CELEBRATION_DURATION_MS = 3800;

const MODE_LABEL: Record<TagdashPlayerView["mode"], string> = {
  bomb: "Jangan Meledak",
  flag: "Rebutan Bendera",
  infection: "Penyakit Menular",
};

const loadedImages: Partial<Record<AssetKey, HTMLImageElement>> = {};
const scaledTileCanvases: Partial<Record<AssetKey, HTMLCanvasElement>> = {};
let assetsStartedLoading = false;

function ensureTagdashAssetsLoaded() {
  if (assetsStartedLoading || typeof Image === "undefined") return;
  assetsStartedLoading = true;

  for (const key of Object.keys(ASSET_URLS) as AssetKey[]) {
    const img = new Image();
    img.decoding = "async";
    img.src = ASSET_URLS[key];
    img.onload = () => {
      loadedImages[key] = img;
      if (key.startsWith("wall-") && typeof document !== "undefined") {
        const tile = document.createElement("canvas");
        tile.width = 160;
        tile.height = 160;
        const tctx = tile.getContext("2d");
        if (tctx) {
          tctx.drawImage(img, 0, 0, 160, 160);
          scaledTileCanvases[key] = tile;
        }
      }
    };
  }
}

function drawIllustratedBomb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  nowPerf: number,
  urgent: boolean,
) {
  ctx.save();
  const grad = ctx.createRadialGradient(
    cx - radius * 0.32,
    cy - radius * 0.32,
    radius * 0.15,
    cx,
    cy,
    radius,
  );
  grad.addColorStop(0, "#525266");
  grad.addColorStop(0.45, "#1f202c");
  grad.addColorStop(1, "#090a12");

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = urgent ? "#ff6b81" : "#f8fafc";
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(cx - radius * 0.28, cy - radius * 1.18, radius * 0.56, radius * 0.34);

  ctx.beginPath();
  ctx.moveTo(cx, cy - radius * 1.15);
  ctx.quadraticCurveTo(
    cx + radius * 0.55,
    cy - radius * 1.6,
    cx + radius * 0.92,
    cy - radius * 1.15,
  );
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.stroke();

  const sparkX = cx + radius * 0.92;
  const sparkY = cy - radius * 1.15;
  const sparkScale = 1 + Math.sin(nowPerf / (urgent ? 45 : 85)) * 0.35;
  ctx.beginPath();
  ctx.arc(sparkX, sparkY, radius * 0.42 * sparkScale, 0, Math.PI * 2);
  ctx.fillStyle = urgent ? "#ff3b5c" : "#fb923c";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sparkX, sparkY, radius * 0.22 * sparkScale, 0, Math.PI * 2);
  ctx.fillStyle = "#fef08a";
  ctx.fill();
  ctx.restore();
}

function drawIllustratedFlag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  nowPerf: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const wave = Math.sin(nowPerf / 150) * 2.5;

  ctx.beginPath();
  ctx.ellipse(0, 12, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
  ctx.fill();

  ctx.strokeStyle = "#fef08a";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6, 11);
  ctx.lineTo(-6, -15);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-6, -16, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#facc15";
  ctx.fill();
  ctx.strokeStyle = "#92400e";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-4.5, -14);
  ctx.quadraticCurveTo(4, -15 + wave, 14, -10 - wave * 0.6);
  ctx.lineTo(10, -4 - wave * 0.3);
  ctx.lineTo(14, 1 + wave * 0.5);
  ctx.quadraticCurveTo(4, -1 + wave, -4.5, 0);
  ctx.closePath();
  const flagGrad = ctx.createLinearGradient(-5, -14, 14, 1);
  flagGrad.addColorStop(0, "#facc15");
  flagGrad.addColorStop(0.55, "#f97316");
  flagGrad.addColorStop(1, "#e11d48");
  ctx.fillStyle = flagGrad;
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

export function TagdashBoard({
  view,
  isHost,
  onlineById,
  onAction,
  onPlayAgain,
  onReturnLobby,
}: TagdashBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<TagdashPlayerView>(view);
  viewRef.current = view;

  const renderPlayersRef = useRef<Map<string, RenderPlayerState>>(new Map());
  const renderCarsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const seenEventIdsRef = useRef<Set<number>>(new Set());
  const burstsRef = useRef<BurstParticle[]>([]);
  const explosionsRef = useRef<ExplosionEffect[]>([]);
  const shakeUntilRef = useRef<number>(0);
  const screenFlashUntilRef = useRef<number>(0);

  const [gameOverStage, setGameOverStage] = useState<GameOverStage>(() =>
    view.phase === "GAME_OVER" ? "CELEBRATION" : "NONE",
  );

  // Input state (joystick + keyboard combined)
  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyVecRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const keyVecRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const lastSentVecRef = useRef<{ dx: number; dy: number; at: number }>({ dx: 0, dy: 0, at: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  useEffect(() => {
    ensureTagdashAssetsLoaded();
  }, []);

  // Staged end-of-match sequence: Explosion -> Winner Celebration -> Leaderboard
  useEffect(() => {
    if (view.phase !== "GAME_OVER") {
      setGameOverStage("NONE");
      return;
    }

    const introDelayMs = view.mode === "bomb" ? 950 : 320;
    setGameOverStage("EXPLODING");

    const toCelebrationTimer = window.setTimeout(() => {
      setGameOverStage("CELEBRATION");
    }, introDelayMs);

    const toLeaderboardTimer = window.setTimeout(() => {
      setGameOverStage("LEADERBOARD");
    }, introDelayMs + CELEBRATION_DURATION_MS);

    return () => {
      window.clearTimeout(toCelebrationTimer);
      window.clearTimeout(toLeaderboardTimer);
    };
  }, [view.phase, view.mode]);

  const emitInput = useCallback((dx: number, dy: number, force = false) => {
    const cur = viewRef.current;
    if (cur.phase === "GAME_OVER") return;
    const now = performance.now();
    const prev = lastSentVecRef.current;
    const diff = Math.hypot(dx - prev.dx, dy - prev.dy);
    const stopped = dx === 0 && dy === 0 && (prev.dx !== 0 || prev.dy !== 0);
    if (!force && !stopped && diff < 0.06 && now - prev.at < 80) return;
    if (!force && !stopped && now - prev.at < 35) return;

    lastSentVecRef.current = { dx, dy, at: now };
    onActionRef.current("SET_INPUT", {
      dx: Math.round(dx * 100) / 100,
      dy: Math.round(dy * 100) / 100,
    });
  }, []);

  const triggerDash = useCallback(() => {
    const cur = viewRef.current;
    if (cur.phase !== "PLAYING") return;
    const activeVec =
      Math.hypot(joyVecRef.current.dx, joyVecRef.current.dy) > 0.1
        ? joyVecRef.current
        : keyVecRef.current;
    onActionRef.current("DASH", {
      dx: Math.round(activeVec.dx * 100) / 100,
      dy: Math.round(activeVec.dy * 100) / 100,
    });
  }, []);

  // Capture visual events from server snapshots
  useEffect(() => {
    const nowPerf = performance.now();
    for (const ev of view.events) {
      if (seenEventIdsRef.current.has(ev.id)) continue;
      seenEventIdsRef.current.add(ev.id);
      if (seenEventIdsRef.current.size > 120) {
        const first = seenEventIdsRef.current.values().next().value;
        if (first !== undefined) seenEventIdsRef.current.delete(first);
      }

      if (ev.kind === "bomb_explode") {
        shakeUntilRef.current = nowPerf + 480;
        screenFlashUntilRef.current = nowPerf + 320;
        explosionsRef.current.push(createExplosionEffect(ev.id, ev.x, ev.y, nowPerf));
        continue;
      }

      if (ev.kind === "rock_impact") {
        shakeUntilRef.current = Math.max(shakeUntilRef.current, nowPerf + 290);
        continue;
      }

      burstsRef.current.push({
        id: ev.id,
        x: ev.x,
        y: ev.y,
        color:
          ev.color ??
          (ev.kind === "dash"
            ? "#55f5ff"
            : ev.kind === "infect"
              ? "#a3ff12"
              : "#ffd42e"),
        label: ev.label,
        startedAt: nowPerf,
        durationMs: ev.kind === "dash" ? 280 : 600,
        maxRadius: ev.kind === "dash" ? 34 : 58,
      });
    }
  }, [view.events]);

  useEffect(() => {
    if (view.phase === "COUNTDOWN") {
      renderPlayersRef.current.clear();
      renderCarsRef.current.clear();
      burstsRef.current = [];
      explosionsRef.current = [];
      seenEventIdsRef.current.clear();
    }
  }, [view.phase]);

  // Keyboard controls (WASD / Arrows + Space / Shift)
  useEffect(() => {
    const pressed = new Set<string>();

    const syncKeys = () => {
      let dx = 0;
      let dy = 0;
      if (pressed.has("KeyA") || pressed.has("ArrowLeft")) dx -= 1;
      if (pressed.has("KeyD") || pressed.has("ArrowRight")) dx += 1;
      if (pressed.has("KeyW") || pressed.has("ArrowUp")) dy -= 1;
      if (pressed.has("KeyS") || pressed.has("ArrowDown")) dy += 1;
      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        dx /= mag;
        dy /= mag;
      }
      keyVecRef.current = { dx, dy };
      if (joyPointerIdRef.current === null) {
        setKnobOffset({ x: dx * JOYSTICK_RADIUS, y: dy * JOYSTICK_RADIUS });
        emitInput(dx, dy, true);
      }
    };

    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (
        e.code === "ArrowUp" ||
        e.code === "ArrowDown" ||
        e.code === "ArrowLeft" ||
        e.code === "ArrowRight" ||
        e.code === "Space"
      ) {
        e.preventDefault();
      }
      if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
        if (!e.repeat) triggerDash();
        return;
      }
      if (
        e.code === "KeyW" ||
        e.code === "KeyA" ||
        e.code === "KeyS" ||
        e.code === "KeyD" ||
        e.code === "ArrowUp" ||
        e.code === "ArrowDown" ||
        e.code === "ArrowLeft" ||
        e.code === "ArrowRight"
      ) {
        if (!pressed.has(e.code)) {
          pressed.add(e.code);
          syncKeys();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (pressed.delete(e.code)) {
        syncKeys();
      }
    };

    const onBlur = () => {
      if (pressed.size > 0) {
        pressed.clear();
        syncKeys();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [emitInput, triggerDash]);

  // 60 FPS Canvas Renderer
  useEffect(() => {
    if (gameOverStage === "LEADERBOARD") return;

    let rafId = 0;
    let lastFrameAt = performance.now();
    const patternCache = new Map<AssetKey, CanvasPattern | null>();

    const getPattern = (ctx: CanvasRenderingContext2D, key: AssetKey): CanvasPattern | null => {
      let pat = patternCache.get(key);
      if (pat === undefined && scaledTileCanvases[key]) {
        pat = ctx.createPattern(scaledTileCanvases[key]!, "repeat");
        patternCache.set(key, pat);
      }
      return pat ?? null;
    };

    const draw = (nowPerf: number) => {
      const canvas = canvasRef.current;
      const curView = viewRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const dtSec = Math.min(0.05, Math.max(0.001, (nowPerf - lastFrameAt) / 1000));
      lastFrameAt = nowPerf;

      const W = curView.arenaWidth;
      const H = curView.arenaHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(W * dpr);
      const targetH = Math.round(H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const mapId = curView.mapId;
      const theme = MAP_THEMES[mapId] ?? MAP_THEMES.garden;
      const floorImg = loadedImages[MAP_FLOOR_ASSET[mapId]];

      ctx.save();
      ctx.scale(dpr, dpr);

      if (nowPerf < shakeUntilRef.current) {
        const ratio = (shakeUntilRef.current - nowPerf) / 480;
        const mag = ratio * ratio * 11;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // 1. Arena Floor
      if (floorImg && floorImg.complete && floorImg.naturalWidth > 0) {
        ctx.drawImage(floorImg, 0, 0, W, H);
      } else {
        ctx.fillStyle = theme.floorFallback;
        ctx.fillRect(0, 0, W, H);
      }

      const vig = ctx.createRadialGradient(
        W / 2,
        H / 2,
        Math.min(W, H) * 0.34,
        W / 2,
        H / 2,
        Math.max(W, H) * 0.72,
      );
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, theme.vignette);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      // 2. Walkable Attribute Zones (Flat on Floor: Ice Sheets, Slow Zones, Trampolines, Speed Pads, Portals)
      for (const iz of curView.iceZones ?? []) {
        drawIceZone(ctx, iz, nowPerf);
      }

      for (const sz of curView.slowZones ?? []) {
        drawSlowZone(ctx, sz, nowPerf);
      }

      for (const tr of curView.trampolines ?? []) {
        drawTrampoline(ctx, tr, nowPerf);
      }

      for (const pad of curView.speedPads) {
        drawSpeedPad(ctx, pad, nowPerf);
      }

      // 2b. Temple Falling Rock Shadows (2s floor warning under players)
      for (const rock of curView.fallingRocks ?? []) {
        drawFallingRockShadow(ctx, rock, nowPerf);
      }

      for (const portal of curView.portals) {
        const primary = portal.color === "cyan" ? "#38e8ff" : "#ff5ca8";
        const secondary = portal.color === "cyan" ? "#0284c7" : "#be185d";
        const spin = (nowPerf / 480) * (portal.color === "cyan" ? 1 : -1);
        const pulse = 1 + Math.sin(nowPerf / 220) * 0.08;

        ctx.save();
        const halo = ctx.createRadialGradient(
          portal.x,
          portal.y,
          portal.radius * 0.3,
          portal.x,
          portal.y,
          portal.radius * 1.5 * pulse,
        );
        halo.addColorStop(0, primary);
        halo.addColorStop(
          0.55,
          portal.color === "cyan" ? "rgba(56,232,255,0.28)" : "rgba(255,92,168,0.28)",
        );
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.beginPath();
        ctx.arc(portal.x, portal.y, portal.radius * 1.5 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(portal.x, portal.y, portal.radius * 0.86, 0, Math.PI * 2);
        ctx.fillStyle = "#0b1024";
        ctx.fill();
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.strokeStyle = primary;
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(portal.x, portal.y, portal.radius * 0.96, spin, spin + Math.PI * 1.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(
          portal.x,
          portal.y,
          portal.radius * 0.96,
          spin + Math.PI,
          spin + Math.PI * 1.45,
        );
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(
          portal.x,
          portal.y,
          portal.radius * 0.48,
          -spin * 1.5,
          -spin * 1.5 + Math.PI * 1.1,
        );
        ctx.stroke();
        ctx.restore();
      }

      // 3. Solid 3D Wall Obstacles (Clearly elevated above floor zones)
      const patterns = {
        hedge: getPattern(ctx, "wall-hedge"),
        stone: getPattern(ctx, "wall-stone"),
        cyber: getPattern(ctx, "wall-cyber"),
      };
      for (const wall of curView.walls) {
        drawThemedObstacle(ctx, wall, patterns, nowPerf);
      }

      // 3b. City Moving Cars (smooth 60 FPS interpolation + snap on edge wrap-around)
      const carLerp = 1 - Math.exp(-20 * dtSec);
      for (const car of curView.movingCars ?? []) {
        let rc = renderCarsRef.current.get(car.id);
        if (!rc || Math.hypot(car.x - rc.x, car.y - rc.y) > 160) {
          rc = { x: car.x, y: car.y };
          renderCarsRef.current.set(car.id, rc);
        } else {
          rc.x += (car.x - rc.x) * carLerp;
          rc.y += (car.y - rc.y) * carLerp;
        }
        drawMovingCar(ctx, { ...car, x: rc.x, y: rc.y }, nowPerf);
      }

      // 4. Dropped Flag
      if (curView.mode === "flag" && !curView.flagHolderId) {
        const pulse = 1 + Math.sin(nowPerf / 170) * 0.14;
        ctx.save();
        ctx.beginPath();
        ctx.arc(curView.flagX, curView.flagY, 28 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(250, 204, 21, 0.28)";
        ctx.fill();
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(curView.flagX, curView.flagY, 18, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(15, 23, 42, 0.6)";
        ctx.fill();

        drawIllustratedFlag(ctx, curView.flagX + 2, curView.flagY + 2, 1.25, nowPerf);
        ctx.restore();
      }

      // 5. Standard Burst Particles / Callouts
      const activeBursts: BurstParticle[] = [];
      for (const b of burstsRef.current) {
        const elapsed = nowPerf - b.startedAt;
        if (elapsed >= b.durationMs) continue;
        activeBursts.push(b);
        const t = elapsed / b.durationMs;
        const radius = 12 + t * b.maxRadius;
        const alpha = 1 - t;

        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 5 * (1 - t * 0.55);
        ctx.beginPath();
        ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        if (b.label) {
          ctx.globalAlpha = alpha;
          ctx.font = "900 16px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 4.5;
          ctx.lineJoin = "round";
          ctx.strokeText(b.label, b.x, b.y - 22 - t * 28);
          ctx.fillStyle = "#ffffff";
          ctx.fillText(b.label, b.x, b.y - 22 - t * 28);
        }
        ctx.restore();
      }
      burstsRef.current = activeBursts;

      // 6. Players
      const lerpAlpha = 1 - Math.exp(-18 * dtSec);
      const sortedPlayers = [...curView.players].sort((a, b) => {
        if (a.alive !== b.alive) return a.alive ? 1 : -1;
        const aSpec =
          (curView.mode === "bomb" && curView.bombHolderId === a.id) ||
          (curView.mode === "infection" && a.isChaser);
        const bSpec =
          (curView.mode === "bomb" && curView.bombHolderId === b.id) ||
          (curView.mode === "infection" && b.isChaser);
        if (aSpec !== bSpec) return aSpec ? 1 : -1;
        if (a.id === curView.myPlayerId) return 1;
        if (b.id === curView.myPlayerId) return -1;
        return 0;
      });

      const R = curView.playerRadius;

      for (const p of sortedPlayers) {
        let rp = renderPlayersRef.current.get(p.id);
        if (!rp) {
          rp = { x: p.x, y: p.y, trail: [] };
          renderPlayersRef.current.set(p.id, rp);
        } else {
        // Jump snap on portal teleport or ice-hole respawn back to safe entry (> 70px)
        const jumpDist = Math.hypot(p.x - rp.x, p.y - rp.y);
        if (jumpDist > 70) {
            rp.x = p.x;
            rp.y = p.y;
            rp.trail = [];
          } else {
            rp.x += (p.x - rp.x) * lerpAlpha;
            rp.y += (p.y - rp.y) * lerpAlpha;
          }
        }

        if (
          p.alive &&
          (p.isDashing ||
            p.isBoosted ||
            p.isBouncing ||
            (p.onIce && Math.hypot(p.vx, p.vy) > 95))
        ) {
          rp.trail.push({ x: rp.x, y: rp.y, alpha: p.onIce && !p.isDashing ? 0.34 : 0.58 });
          if (rp.trail.length > 7) rp.trail.shift();
        }
        rp.trail = rp.trail
          .map((t) => ({ ...t, alpha: t.alpha - dtSec * 2.5 }))
          .filter((t) => t.alpha > 0.03);

        if (!p.alive) {
          ctx.save();
          ctx.globalAlpha = 0.36;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, R * 0.85, 0, Math.PI * 2);
          ctx.fillStyle = "#334155";
          ctx.fill();
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.font = "18px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("💀", rp.x, rp.y + 1);
          ctx.restore();
          continue;
        }

        const isMe = p.id === curView.myPlayerId;
        const hasBomb = curView.mode === "bomb" && curView.bombHolderId === p.id;
        const hasFlag = curView.mode === "flag" && curView.flagHolderId === p.id;
        const isInfected = curView.mode === "infection" && p.isChaser;

        for (const tr of rp.trail) {
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, R * 0.84, 0, Math.PI * 2);
          ctx.fillStyle = hasBomb
            ? `rgba(255, 59, 92, ${tr.alpha})`
            : isInfected
              ? `rgba(163, 255, 18, ${tr.alpha})`
              : p.isBouncing
                ? `rgba(74, 222, 128, ${tr.alpha})`
                : p.isBoosted
                  ? `rgba(253, 224, 71, ${tr.alpha})`
                  : p.onIce
                    ? `rgba(186, 230, 253, ${tr.alpha})`
                    : `rgba(85, 245, 255, ${tr.alpha})`;
          ctx.fill();
        }

        // Trampoline airborne arc height & scale
        const bounceArc = p.isBouncing ? Math.sin(Math.PI * p.bounceProgress) : 0;
        const drawY = rp.y - bounceArc * 22;
        const bodyScale = 1 + bounceArc * 0.28;

        // Natural terrain drag ripple under feet when slowed (mud / quicksand — no emoji icons)
        if (p.isSlowed && !p.isBouncing) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, R + 5 + Math.sin(nowPerf / 120) * 2, 0, Math.PI * 2);
          ctx.strokeStyle =
            p.slowKind === "mud" ? "rgba(120, 66, 24, 0.9)" : "rgba(217, 152, 54, 0.9)";
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Ground shadow stays planted on the ground while player leaps high!
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y + R * 0.72,
          R * (0.92 - bounceArc * 0.28),
          R * (0.42 - bounceArc * 0.12),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = `rgba(0, 0, 0, ${0.36 - bounceArc * 0.14})`;
        ctx.fill();

        if (hasBomb) {
          const urgent = curView.bombRemainingMs !== null && curView.bombRemainingMs <= 5000;
          const pulse = 1 + Math.sin(nowPerf / (urgent ? 70 : 150)) * 0.16;
          ctx.save();
          ctx.beginPath();
          ctx.arc(rp.x, drawY, (R * bodyScale + 12) * pulse, 0, Math.PI * 2);
          ctx.fillStyle = urgent ? "rgba(255, 30, 66, 0.42)" : "rgba(249, 115, 22, 0.34)";
          ctx.fill();
          ctx.strokeStyle = urgent ? "#ff1e42" : "#ff8c1a";
          ctx.lineWidth = 3.5;
          ctx.stroke();
          ctx.restore();
        } else if (hasFlag) {
          const pulse = 1 + Math.sin(nowPerf / 180) * 0.1;
          ctx.save();
          ctx.beginPath();
          ctx.arc(rp.x, drawY, (R * bodyScale + 10) * pulse, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(250, 204, 21, 0.32)";
          ctx.fill();
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        } else if (isInfected) {
          const pulse = 1 + Math.sin(nowPerf / 130) * 0.11;
          ctx.save();
          ctx.beginPath();
          ctx.arc(rp.x, drawY, (R * bodyScale + 12) * pulse, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(124, 58, 237, 0.38)";
          ctx.fill();

          ctx.translate(rp.x, drawY);
          ctx.rotate(nowPerf / 420);
          ctx.beginPath();
          ctx.setLineDash([8, 6]);
          ctx.arc(0, 0, R * bodyScale + 9, 0, Math.PI * 2);
          ctx.strokeStyle = "#a3ff12";
          ctx.lineWidth = 3.5;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        ctx.save();
        if (p.isImmune && Math.floor(nowPerf / 85) % 2 === 0) {
          ctx.globalAlpha = 0.55;
        }

        const drawnR = R * bodyScale;
        const bodyGrad = ctx.createRadialGradient(
          rp.x - drawnR * 0.3,
          drawY - drawnR * 0.35,
          drawnR * 0.12,
          rp.x,
          drawY,
          drawnR,
        );
        if (hasBomb) {
          bodyGrad.addColorStop(0, "#ff5c7c");
          bodyGrad.addColorStop(1, "#be123c");
        } else if (isInfected) {
          bodyGrad.addColorStop(0, "#9333ea");
          bodyGrad.addColorStop(0.7, "#581c87");
          bodyGrad.addColorStop(1, "#3b0764");
        } else if (hasFlag) {
          bodyGrad.addColorStop(0, "#fde047");
          bodyGrad.addColorStop(1, "#ca8a04");
        } else if (isMe) {
          bodyGrad.addColorStop(0, "#38bdf8");
          bodyGrad.addColorStop(1, "#0369a1");
        } else {
          bodyGrad.addColorStop(0, "#64748b");
          bodyGrad.addColorStop(1, "#1e293b");
        }

        ctx.beginPath();
        ctx.arc(rp.x, drawY, drawnR, 0, Math.PI * 2);
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.lineWidth = isInfected ? 3.5 : isMe ? 3.5 : 2.5;
        ctx.strokeStyle = isInfected ? "#a3ff12" : isMe ? "#fff05a" : "#ffffff";
        ctx.stroke();

        const emoji = AVATAR_MAP[p.avatar]?.emoji ?? "🦊";
        ctx.font = `${Math.round(23 * bodyScale)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(emoji, rp.x, drawY + 1);

        // Orbiting golden dizzy stars when stunned (e.g., hit by City moving car)
        if (p.isStunned) {
          ctx.save();
          for (let si = 0; si < 3; si++) {
            const ang = nowPerf / 180 + (si * Math.PI * 2) / 3;
            const sx = rp.x + Math.cos(ang) * (drawnR * 0.9);
            const sy = drawY - drawnR * 0.55 + Math.sin(ang) * 5;
            ctx.font = "bold 13px sans-serif";
            ctx.fillStyle = "#fde047";
            ctx.strokeStyle = "#78350f";
            ctx.lineWidth = 2.5;
            ctx.strokeText("★", sx, sy);
            ctx.fillText("★", sx, sy);
          }
          ctx.restore();
        }

        if (isMe && p.dashCooldownRatio > 0) {
          ctx.beginPath();
          ctx.arc(
            rp.x,
            drawY,
            drawnR + 5,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * (1 - p.dashCooldownRatio),
          );
          ctx.strokeStyle = "#55f5ff";
          ctx.lineWidth = 3;
          ctx.lineCap = "round";
          ctx.stroke();
        }

        if (hasBomb) {
          const urgent = curView.bombRemainingMs !== null && curView.bombRemainingMs <= 5000;
          const sec =
            curView.bombRemainingMs !== null ? Math.ceil(curView.bombRemainingMs / 1000) : 0;
          const text = `${sec}d`;
          ctx.font = "900 17px sans-serif";
          const textW = ctx.measureText(text).width;
          const badgeW = Math.max(66, textW + 38);
          const badgeH = 30;
          const bx = Math.max(4, Math.min(W - badgeW - 4, rp.x - badgeW / 2));
          const by = Math.max(4, drawY - drawnR - badgeH - 12);

          drawRoundedRect(ctx, bx, by + 2, badgeW, badgeH, 15);
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.fill();

          drawRoundedRect(ctx, bx, by, badgeW, badgeH, 15);
          ctx.fillStyle = urgent
            ? Math.floor(nowPerf / 120) % 2 === 0
              ? "#ff1e42"
              : "#991b1b"
            : "#dc2626";
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2.4;
          ctx.stroke();

          drawIllustratedBomb(ctx, bx + 16, by + badgeH / 2 + 2, 8.5, nowPerf, urgent);

          ctx.font = "900 17px sans-serif";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fef08a";
          ctx.fillText(text, bx + 31, by + badgeH / 2 + 1);
        } else if (hasFlag) {
          // Flag countdown counter right above flag holder's head (clean number, no "d")
          const flagLeft = Math.max(0, Math.ceil(curView.flagTargetScore - p.score));
          const urgent = flagLeft <= 5;
          const text = `${flagLeft}`;
          ctx.font = "900 17px sans-serif";
          const textW = ctx.measureText(text).width;
          const badgeW = Math.max(58, textW + 40);
          const badgeH = 30;
          const bx = Math.max(4, Math.min(W - badgeW - 4, rp.x - badgeW / 2));
          const by = Math.max(4, drawY - drawnR - badgeH - 12);

          drawRoundedRect(ctx, bx, by + 2, badgeW, badgeH, 15);
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.fill();

          drawRoundedRect(ctx, bx, by, badgeW, badgeH, 15);
          ctx.fillStyle = urgent
            ? Math.floor(nowPerf / 120) % 2 === 0
              ? "#ea580c"
              : "#b45309"
            : "#92400e";
          ctx.fill();
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 2.4;
          ctx.stroke();

          drawIllustratedFlag(ctx, bx + 17, by + badgeH / 2 + 2, 0.78, nowPerf);

          ctx.font = "900 17px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fef08a";
          ctx.fillText(text, bx + 28 + (badgeW - 32) / 2, by + badgeH / 2 + 1);
        } else if (isInfected) {
          const label = "☣ INFECTED";
          ctx.font = "900 12px sans-serif";
          const textW = ctx.measureText(label).width;
          const badgeW = textW + 16;
          const badgeH = 24;
          const bx = Math.max(4, Math.min(W - badgeW - 4, rp.x - badgeW / 2));
          const by = Math.max(4, drawY - drawnR - badgeH - 12);

          drawRoundedRect(ctx, bx, by + 2, badgeW, badgeH, 12);
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.fill();

          drawRoundedRect(ctx, bx, by, badgeW, badgeH, 12);
          ctx.fillStyle = "#3b0764";
          ctx.fill();
          ctx.strokeStyle = "#a3ff12";
          ctx.lineWidth = 2.2;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#d9ff4d";
          ctx.fillText(label, bx + badgeW / 2, by + badgeH / 2 + 0.5);
        } else if (isMe) {
          ctx.fillStyle = "#fff05a";
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(rp.x, drawY - drawnR - 7);
          ctx.lineTo(rp.x - 7, drawY - drawnR - 17);
          ctx.lineTo(rp.x + 7, drawY - drawnR - 17);
          ctx.closePath();
          ctx.stroke();
          ctx.fill();
        }

        const shortName = p.nickname.length > 11 ? `${p.nickname.slice(0, 10)}…` : p.nickname;
        ctx.font = "800 13px sans-serif";
        const nameW = ctx.measureText(shortName).width;
        const pillW = nameW + 14;
        const pillH = 21;
        const px = Math.max(4, Math.min(W - pillW - 4, rp.x - pillW / 2));
        const py = Math.min(H - pillH - 3, rp.y + R + 5);

        drawRoundedRect(ctx, px, py, pillW, pillH, 10);
        ctx.fillStyle = isInfected
          ? "rgba(59, 7, 100, 0.88)"
          : hasBomb
            ? "rgba(127, 29, 29, 0.9)"
            : "rgba(15, 23, 42, 0.84)";
        ctx.fill();
        ctx.strokeStyle = isMe
          ? "rgba(255, 240, 90, 0.85)"
          : isInfected
            ? "rgba(163, 255, 18, 0.75)"
            : "rgba(255, 255, 255, 0.25)";
        ctx.lineWidth = 1.3;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isMe ? "#fff05a" : isInfected ? "#e4ff7a" : "#ffffff";
        ctx.fillText(shortName, px + pillW / 2, py + pillH / 2 + 0.5);

        ctx.restore();
      }

      // 6b. Temple Falling Boulders (plummeting & smashing ABOVE players!)
      for (const rock of curView.fallingRocks ?? []) {
        drawFallingRockBoulder(ctx, rock);
      }

      // 7. Bomb Explosions
      const activeExplosions: ExplosionEffect[] = [];
      for (const ex of explosionsRef.current) {
        if (drawExplosionEffect(ctx, ex, nowPerf)) {
          activeExplosions.push(ex);
        }
      }
      explosionsRef.current = activeExplosions;

      if (nowPerf < screenFlashUntilRef.current) {
        const ft = (screenFlashUntilRef.current - nowPerf) / 320;
        const flashGrad = ctx.createRadialGradient(
          W / 2,
          H / 2,
          Math.min(W, H) * 0.2,
          W / 2,
          H / 2,
          Math.max(W, H) * 0.72,
        );
        flashGrad.addColorStop(0, `rgba(255, 240, 170, ${ft * 0.22})`);
        flashGrad.addColorStop(1, `rgba(255, 40, 70, ${ft * 0.52})`);
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, W, H);
      }

      // 8. Start Countdown Overlay directly on Canvas
      if (curView.phase === "COUNTDOWN") {
        ctx.fillStyle = "rgba(10, 14, 28, 0.52)";
        ctx.fillRect(0, 0, W, H);
        const sec = Math.max(1, Math.ceil((curView.countdownRemainingMs ?? 3000) / 1000));
        ctx.font = "900 84px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeStyle = "#c72258";
        ctx.lineWidth = 9;
        ctx.lineJoin = "round";
        ctx.strokeText(String(sec), W / 2, H / 2 - 14);
        ctx.fillStyle = "#ffe047";
        ctx.fillText(String(sec), W / 2, H / 2 - 14);

        const hint =
          curView.mode === "bomb"
            ? "Siap-siap oper bom!"
            : curView.mode === "flag"
              ? "Rebut bendera di tengah!"
              : "Lari dari pemain INFECTED!";
        ctx.font = "800 18px sans-serif";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 4;
        ctx.strokeText(hint, W / 2, H / 2 + 48);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(hint, W / 2, H / 2 + 48);
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [gameOverStage]);

  // Virtual Joystick pointer handlers
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoystickFromClient(e.clientX, e.clientY, true);
  };

  const updateJoystickFromClient = (clientX: number, clientY: number, force = false) => {
    const rawX = clientX - joyOriginRef.current.x;
    const rawY = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(rawX, rawY);
    const clampedDist = Math.min(JOYSTICK_RADIUS, dist);
    const angle = Math.atan2(rawY, rawX);
    const offsetX = dist > 2 ? Math.cos(angle) * clampedDist : 0;
    const offsetY = dist > 2 ? Math.sin(angle) * clampedDist : 0;
    setKnobOffset({ x: offsetX, y: offsetY });

    const dx = clampedDist > 5 ? offsetX / JOYSTICK_RADIUS : 0;
    const dy = clampedDist > 5 ? offsetY / JOYSTICK_RADIUS : 0;
    joyVecRef.current = { dx, dy };
    emitInput(dx, dy, force);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    updateJoystickFromClient(e.clientX, e.clientY, false);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    joyPointerIdRef.current = null;
    joyVecRef.current = { dx: 0, dy: 0 };
    setKnobOffset({ x: 0, y: 0 });
    emitInput(keyVecRef.current.dx, keyVecRef.current.dy, true);
  };

  const me: TagdashPlayerPublic | undefined = view.players.find((p) => p.id === view.myPlayerId);

  /* 1. CLEAN MINIMALIST LEADERBOARD (after winner celebration) */
  if (view.phase === "GAME_OVER" && gameOverStage === "LEADERBOARD") {
    const ranked = [...view.players].sort((a, b) => {
      if (view.mode === "bomb") {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        return b.tagsCount - a.tagsCount;
      }
      if (view.mode === "flag") {
        return b.score - a.score;
      }
      if (a.isChaser !== b.isChaser) return a.isChaser ? 1 : -1;
      if (b.tagsCount !== a.tagsCount) return b.tagsCount - a.tagsCount;
      return b.score - a.score;
    });

    return (
      <div className="mx-auto w-full max-w-md">
        <GamePanel title="Klasemen" ribbonColor="pink">
          <div className="mb-3.5 text-center">
            <div className="font-display text-base font-extrabold text-[#5c1632]">Tagdash</div>
            <p className="mt-0.5 text-xs font-bold text-[#786b51]">
              {view.winner?.reason ?? `${MODE_LABEL[view.mode]} · ${view.mapName}`}
            </p>
          </div>

          <div className="mb-4 space-y-2">
            {ranked.map((p, idx) => {
              const isOffline = onlineById?.[p.id] === false;
              const isWinner = view.winner?.winnerPlayerIds.includes(p.id);
              const isChampionRow = idx === 0 || Boolean(isWinner);

              return (
                <div
                  key={p.id}
                  className={[
                    "flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2",
                    isOffline
                      ? "border-dashed border-[#e0326a] bg-[#fff0f5] opacity-80"
                      : isChampionRow
                        ? "border-[#d97706] bg-gradient-to-r from-[#ffe66d] via-[#ffd42e] to-[#ffbe2e] shadow-[0_3px_0_rgba(180,83,9,0.28)]"
                        : "border-[#d8cfa3] bg-[#fffef7]",
                  ].join(" ")}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={[
                        "font-display w-5 text-center text-sm font-extrabold",
                        isChampionRow && !isOffline ? "text-[#7c2d12]" : "text-[#786b51]",
                      ].join(" ")}
                    >
                      #{idx + 1}
                    </span>
                    <AvatarBadge avatar={p.avatar} size="sm" offline={isOffline} />
                    <span
                      className={[
                        "truncate text-sm font-extrabold",
                        isChampionRow && !isOffline ? "text-[#4a1129]" : "text-[#3d2940]",
                      ].join(" ")}
                    >
                      {p.nickname}
                    </span>
                  </div>

                  <span
                    className={[
                      "font-display inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold text-[#5c1632]",
                      isChampionRow && !isOffline
                        ? "border-[#b45309]/40 bg-[#fff9db]"
                        : "border-[#d8cfa3] bg-[#ebe4be]",
                    ].join(" ")}
                  >
                    {view.mode === "bomb" ? (
                      <>
                        {isWinner ? "🏆 Bertahan" : "💀 Gugur"}
                        {p.tagsCount > 0 ? ` · ${p.tagsCount} oper` : ""}
                      </>
                    ) : view.mode === "flag" ? (
                      <>
                        {Math.floor(p.score)} pt
                        {p.tagsCount > 0 ? ` · ${p.tagsCount} rebut` : ""}
                      </>
                    ) : !p.isChaser ? (
                      <>
                        <ShieldCheckIcon className="h-3.5 w-3.5 text-[#15803d]" />
                        <span>Selamat</span>
                      </>
                    ) : p.tagsCount > 0 ? (
                      <>☣ {p.tagsCount} tangkap</>
                    ) : (
                      <>☣ Terinfeksi</>
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          {isHost ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <GameButton variant="yellow" size="md" fullWidth onClick={onPlayAgain}>
                <PlayIcon className="h-5 w-5 fill-current" />
                Main Lagi!
              </GameButton>
              <GameButton variant="cyan" size="md" fullWidth onClick={onReturnLobby}>
                <RotateCcwIcon className="h-5 w-5" />
                Lobby
              </GameButton>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-dashed border-[#c8bf94] bg-[#ebe4be] py-3 text-center text-sm font-extrabold text-[#6e6049]">
              Menunggu Host...
            </div>
          )}
        </GamePanel>
      </div>
    );
  }

  /* 2. TALL PORTRAIT ARENA + FLOATING CONTROLS (BELOW ON MOBILE, SIDE-BY-SIDE ON TABLET/DESKTOP) */
  const dashReady = Boolean(me?.alive && me.dashCooldownRatio <= 0 && view.phase === "PLAYING");
  const dashRemSec = me ? Math.max(0, me.dashCooldownRemainingMs / 1000) : 0;
  const dashRingCircumference = 2 * Math.PI * 44;
  const dashRingOffset = me ? dashRingCircumference * me.dashCooldownRatio : 0;

  return (
    <div className="mx-auto grid w-full max-w-md select-none grid-cols-2 items-center gap-x-4 gap-y-2.5 md:max-w-4xl md:grid-cols-[auto_minmax(0,auto)_auto] md:items-end md:justify-center md:gap-x-6">
      {/* Taller Portrait Arena Canvas (Mobile: full top row; Tablet/Desktop: center column) */}
      <div className="col-span-2 flex min-w-0 justify-center md:col-span-1 md:col-start-2 md:row-start-1">
        <div className="relative flex w-fit max-w-full justify-center overflow-hidden rounded-[22px] border-[4px] border-[#c8bf94] bg-[#182038] shadow-[0_10px_24px_rgba(12,18,40,0.45)]">
          <canvas
            ref={canvasRef}
            width={view.arenaWidth}
            height={view.arenaHeight}
            className="block aspect-[9/14] h-auto max-h-[72dvh] w-auto max-w-full md:max-h-[85dvh]"
          />

          {view.phase === "GAME_OVER" && gameOverStage === "CELEBRATION" && (
            <TagdashWinnerCelebration
              view={view}
              durationMs={CELEBRATION_DURATION_MS}
              onContinue={() => setGameOverStage("LEADERBOARD")}
            />
          )}

          {view.phase !== "GAME_OVER" && me && !me.alive && (
            <div className="pointer-events-none absolute inset-x-4 bottom-3 rounded-xl border-2 border-[#e0326a] bg-[#1c1028]/90 px-3 py-1.5 text-center text-xs font-extrabold text-[#ffd0df]">
              Kamu tereliminasi — menonton sisa pertandingan...
            </div>
          )}
        </div>
      </div>

      {/* Left Control: Standalone Virtual Joystick (no connecting bar) */}
      <div className="col-start-1 row-start-2 justify-self-start pl-2 md:col-start-1 md:row-start-1 md:justify-self-end md:pb-8 md:pl-0">
        <div
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          className="relative flex h-26 w-26 shrink-0 touch-none items-center justify-center rounded-full border-[4px] border-[#c8bf94] bg-[#f4eecb]/92 shadow-[0_6px_0_rgba(120,107,81,0.36),0_10px_20px_rgba(12,18,40,0.32),inset_0_3px_6px_rgba(120,107,81,0.22)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-14 w-0.5 rounded-full bg-[#cfc595]/75"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-0.5 w-14 rounded-full bg-[#cfc595]/75"
          />
          <div
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
            className="pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-b from-[#55f5ff] to-[#17a3db] shadow-[0_4px_0_#1175a1,0_6px_12px_rgba(17,117,161,0.35)]"
          >
            <span className="h-3 w-3 rounded-full bg-white/70" />
          </div>
        </div>
      </div>

      {/* Right Control: Standalone 3D Dash Button (no connecting bar) */}
      <div className="col-start-2 row-start-2 justify-self-end pr-2 md:col-start-3 md:row-start-1 md:justify-self-start md:pb-8 md:pr-0">
        <div className="relative flex h-[102px] w-[102px] shrink-0 items-center justify-center">
          {!dashReady && me?.alive && (
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              viewBox="0 0 100 100"
              aria-hidden="true"
            >
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="rgba(244, 238, 203, 0.78)"
                strokeWidth="6"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="#17a3db"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={dashRingCircumference}
                strokeDashoffset={dashRingOffset}
              />
            </svg>
          )}
          <button
            type="button"
            disabled={!dashReady}
            onPointerDown={(e) => {
              e.preventDefault();
              triggerDash();
            }}
            className={[
              "font-display relative flex h-[86px] w-[86px] shrink-0 touch-none select-none flex-col items-center justify-center rounded-full border-t-[3px] font-bold tracking-wide transition-transform",
              dashReady
                ? "cursor-pointer border-[#fff8a6] bg-gradient-to-b from-[#fff05a] via-[#ffd42e] to-[#ffae19] text-[#5c1632] shadow-[0_6px_0_#c9386b,0_10px_20px_rgba(12,18,40,0.38)] active:translate-y-1 active:shadow-[0_2px_0_#c9386b]"
                : "cursor-default border-[#d8cfa3] bg-[#ddd5ad] text-[#70624a] shadow-[0_4px_0_#b5aa7f,0_8px_16px_rgba(12,18,40,0.28)]",
            ].join(" ")}
          >
            <ZapIcon className={`h-6 w-6 ${dashReady ? "fill-current" : "opacity-60"}`} />
            <span className="text-sm leading-none">
              {dashReady ? "DASH" : `${dashRemSec.toFixed(1)}d`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
