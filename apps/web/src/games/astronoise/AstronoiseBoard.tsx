import {
  SECTOR_PREP_DURATION_MS,
  type AstronoiseLogEntry,
  type AstronoisePlayerPublic,
  type AstronoisePlayerView,
  type MazeDirection,
  type SectorLeaderboardEntry,
  type SquadAccent,
} from "@gemoji/game-astronoise";
import {
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  CrownIcon,
  PlayIcon,
  RotateCcwIcon,
  ScrollTextIcon,
  TrophyIcon,
  UsersIcon,
} from "lucide-react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { AvatarBadge, GameButton, GamePanel } from "../../components/game-ui";
import { AlienGlyphsModuleView } from "./AlienGlyphsModuleView";
import { MazeModuleView } from "./MazeModuleView";

interface AstronoiseBoardProps {
  view: AstronoisePlayerView;
  isHost: boolean;
  onlineById?: Record<string, boolean>;
  onAction: (actionType: string, data: unknown) => void;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

const SQUAD_ACCENT_STYLES: Record<
  SquadAccent,
  { banner: string; text: string; bar: string }
> = {
  cyan: {
    banner: "border-[#38bdf8] bg-[#082f49]/90 shadow-[0_0_20px_rgba(56,189,248,0.28)]",
    text: "text-[#bae6fd]",
    bar: "bg-[#38bdf8]",
  },
  amber: {
    banner: "border-[#fbbf24] bg-[#451a03]/90 shadow-[0_0_20px_rgba(251,191,36,0.28)]",
    text: "text-[#fef08a]",
    bar: "bg-[#f59e0b]",
  },
  violet: {
    banner: "border-[#c084fc] bg-[#2e1065]/90 shadow-[0_0_20px_rgba(192,132,252,0.28)]",
    text: "text-[#f3e8ff]",
    bar: "bg-[#a78bfa]",
  },
  emerald: {
    banner: "border-[#34d399] bg-[#064e3b]/90 shadow-[0_0_20px_rgba(52,211,153,0.28)]",
    text: "text-[#a7f3d0]",
    bar: "bg-[#34d399]",
  },
};

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatDurationSec(ms: number | null): string {
  if (ms === null) return "—";
  return `${(ms / 1000).toFixed(1)}d`;
}

interface SectorDotsProps {
  currentSector: number;
  totalSectors: number;
  clearedCount?: number;
  dark?: boolean;
}

function SectorDots({
  currentSector,
  totalSectors,
  clearedCount,
  dark = true,
}: SectorDotsProps) {
  const completed = clearedCount ?? Math.max(0, currentSector - 1);
  return (
    <div
      className="flex items-center gap-1.5"
      aria-label={`Sektor ${currentSector} dari ${totalSectors}`}
    >
      {Array.from({ length: totalSectors }, (_, idx) => {
        const num = idx + 1;
        const isDone = num <= completed;
        const isCurrent = num === currentSector && !isDone;
        return (
          <span
            key={`sector-dot-${num}`}
            className={[
              "inline-block rounded-full border-2 transition-all",
              isDone
                ? "h-3 w-3 border-[#86efac] bg-[#22c55e] shadow-[0_0_8px_rgba(34,197,94,0.6)]"
                : isCurrent
                  ? "h-3.5 w-3.5 border-white bg-[#fde047] shadow-[0_0_10px_rgba(253,224,71,0.85)]"
                  : dark
                    ? "h-3 w-3 border-[#334f82] bg-[#0d182f]"
                    : "h-3 w-3 border-[#cfc595] bg-[#f5efd3]",
            ].join(" ")}
          />
        );
      })}
    </div>
  );
}

export function AstronoiseBoard({
  view,
  isHost,
  onlineById,
  onAction,
  onPlayAgain,
  onReturnLobby,
}: AstronoiseBoardProps) {
  const clockOffsetRef = useRef<number>(Date.now() - view.serverNow);
  useEffect(() => {
    clockOffsetRef.current = Date.now() - view.serverNow;
  }, [view.serverNow]);

  const [remainingMs, setRemainingMs] = useState<number>(view.sectorDurationMs);
  const [timerRatio, setTimerRatio] = useState<number>(1);
  const [prepSec, setPrepSec] = useState<number>(3);
  const [penaltyFlash, setPenaltyFlash] = useState<boolean>(false);
  const [floatingPenalty, setFloatingPenalty] = useState<{
    id: number;
    label: string;
  } | null>(null);

  const [cockpitScope, animateCockpit] = useAnimate();
  const lastPenaltyIdRef = useRef<number | null>(view.lastPenalty?.id ?? null);

  // Global red flash, screen shake, and -5/-3 detik drop from timer bar (events are recorded in Log)
  useEffect(() => {
    const p = view.lastPenalty;
    if (p && p.id !== lastPenaltyIdRef.current) {
      lastPenaltyIdRef.current = p.id;
      setPenaltyFlash(true);
      setFloatingPenalty({
        id: p.id,
        label: p.amountMs > 0 ? `-${Math.round(p.amountMs / 1000)} detik` : "SALAH!",
      });

      if (cockpitScope.current) {
        animateCockpit(
          cockpitScope.current,
          { x: [0, -8, 8, -6, 6, -3, 3, 0], y: [0, 3, -3, 2, -2, 0] },
          { duration: 0.36, ease: "easeOut" },
        );
      }

      const flashTimer = setTimeout(() => setPenaltyFlash(false), 380);
      const floatTimer = setTimeout(() => setFloatingPenalty(null), 1650);
      return () => {
        clearTimeout(flashTimer);
        clearTimeout(floatTimer);
      };
    }
  }, [view.lastPenalty, animateCockpit, cockpitScope]);

  // Smooth 60fps timer loop
  useEffect(() => {
    let rafId = 0;

    const tick = () => {
      const approxServerNow = Date.now() - clockOffsetRef.current;

      if (view.phase === "PLAYING" && view.sectorEndsAt !== null) {
        const rem = Math.max(0, view.sectorEndsAt - approxServerNow);
        setRemainingMs(rem);
        setTimerRatio(
          view.sectorDurationMs > 0 ? Math.min(1, rem / view.sectorDurationMs) : 0,
        );
      } else if (view.phase === "SECTOR_PREP" && view.phaseTransitionEndsAt !== null) {
        const rem = Math.max(0, view.phaseTransitionEndsAt - approxServerNow);
        setPrepSec(Math.max(1, Math.ceil(rem / 1000)));
        setTimerRatio(Math.min(1, rem / SECTOR_PREP_DURATION_MS));
      } else {
        setRemainingMs(view.sectorDurationMs);
        setTimerRatio(1);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    view.phase,
    view.sectorEndsAt,
    view.sectorDurationMs,
    view.phaseTransitionEndsAt,
  ]);

  const playerById = new Map(view.players.map((p) => [p.id, p]));
  const mySquad = view.squads.find((s) => s.id === view.me.squadId) ?? null;
  const isPractice = view.config.durationPreset === "practice" || view.sectorDurationMs <= 0;

  /* -------------------------------------------------------------------------- */
  /* 1. GAME OVER PHASE                                                         */
  /* -------------------------------------------------------------------------- */
  if (view.phase === "GAME_OVER" && view.summary) {
    const summary = view.summary;

    return (
      <div className="mx-auto w-full max-w-xl">
        <GamePanel
          title={summary.victory ? "Misi Selesai!" : "Waktu Habis!"}
          ribbonColor={summary.victory ? "cyan" : "pink"}
        >
          <div className="mb-4 flex flex-col items-center gap-2 text-center">
            <div
              className={[
                "flex h-14 w-14 items-center justify-center rounded-full border-4 border-white text-white shadow-lg",
                summary.victory
                  ? "bg-gradient-to-b from-[#ffe259] to-[#f4900c]"
                  : "bg-gradient-to-b from-[#ff6b8b] to-[#c72258]",
              ].join(" ")}
            >
              {summary.victory ? (
                <TrophyIcon className="h-8 w-8" />
              ) : (
                <ClockIcon className="h-8 w-8" />
              )}
            </div>
            <SectorDots
              currentSector={summary.sectorsCleared}
              totalSectors={summary.totalSectors}
              clearedCount={summary.sectorsCleared}
              dark={false}
            />
          </div>

          {/* Final Sector Leaderboard */}
          {view.lastCompletedSector && (
            <div className="mb-4 rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-extrabold uppercase text-[#5c1632]">
                <span>Leaderboard Terakhir</span>
                <span>{summary.totalMistakes}× salah</span>
              </div>
              <SectorLeaderboardList
                entries={view.lastCompletedSector.leaderboard}
                playerById={playerById}
                mySquadId={view.me.squadId}
              />
            </div>
          )}

          {/* Full Game Log */}
          {view.logs.length > 0 && (
            <div className="mb-4">
              <AstronoiseLogPanel
                logs={view.logs}
                title="Log Permainan"
                showSectorTag
                theme="light"
                maxHeightClass="max-h-44"
              />
            </div>
          )}

          {/* Host Controls */}
          {isHost ? (
            <div className="grid grid-cols-2 gap-2.5">
              <GameButton variant="yellow" size="md" fullWidth onClick={onPlayAgain}>
                <RotateCcwIcon className="h-4 w-4" />
                Main Lagi
              </GameButton>
              <GameButton variant="cyan" size="md" fullWidth onClick={onReturnLobby}>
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

  /* -------------------------------------------------------------------------- */
  /* 2. READY CHECK PHASE (Squad name hidden until PLAYING!)                    */
  /* -------------------------------------------------------------------------- */
  if (view.phase === "READY_CHECK") {
    const readyCount = view.players.filter((p) => p.isReady).length;
    const isTransition = view.lastCompletedSector !== null;

    return (
      <div className="mx-auto w-full max-w-xl">
        <GamePanel
          title={isTransition ? "Sektor Selesai!" : "Persiapan Kru"}
          ribbonColor={isTransition ? "cyan" : "pink"}
        >
          {/* Circular Sector Progress */}
          <div className="mb-4 flex justify-center">
            <SectorDots
              currentSector={view.sector}
              totalSectors={view.totalSectors}
              dark={false}
            />
          </div>

          {/* Between-Sector Leaderboard + Completed Sector Log */}
          {view.lastCompletedSector && (
            <>
              <div className="mb-3 rounded-2xl border-2 border-[#93c5fd] bg-[#eff6ff] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#1e3a8a]">
                    <TrophyIcon className="h-4 w-4 text-[#d97706]" />
                    Leaderboard
                  </div>
                  {view.lastCompletedSector.durationMs > 0 && (
                    <span className="rounded-full bg-[#dbeafe] px-2 py-0.5 text-[11px] font-extrabold text-[#1d4ed8]">
                      Sisa {formatDurationSec(view.lastCompletedSector.remainingMs)}
                    </span>
                  )}
                </div>
                <SectorLeaderboardList
                  entries={view.lastCompletedSector.leaderboard}
                  playerById={playerById}
                  mySquadId={null}
                />
              </div>

              {(() => {
                const prevSectorLogs = view.logs.filter(
                  (l) => l.sector === view.lastCompletedSector!.sector,
                );
                if (prevSectorLogs.length === 0) return null;
                return (
                  <div className="mb-4">
                    <AstronoiseLogPanel
                      logs={prevSectorLogs}
                      title={`Log Sektor ${view.lastCompletedSector!.sector}`}
                      theme="light"
                      maxHeightClass="max-h-36"
                    />
                  </div>
                );
              })()}
            </>
          )}

          {/* Player Ready Status */}
          <div className="mb-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-[#6e6049]">
              <span>Kesiapan Kru</span>
              <span>
                {readyCount}/{view.players.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {view.players.map((p) => {
                const online = onlineById?.[p.id] ?? true;
                return (
                  <div
                    key={p.id}
                    className={[
                      "flex items-center justify-between gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-xs font-extrabold",
                      !online
                        ? "border-dashed border-[#e0326a] bg-[#fff0f5] text-[#9b1342] opacity-85"
                        : p.isReady
                          ? "border-[#22c55e] bg-[#f0fdf4] text-[#166534]"
                          : "border-[#d8cfa3] bg-[#fffdf0] text-[#6e6049]",
                    ].join(" ")}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <AvatarBadge avatar={p.avatar} size="sm" offline={!online} />
                      <span className="truncate">{p.nickname}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {!online && (
                        <span className="rounded-full bg-[#ffd4e2] px-1.5 py-0.5 text-[10px] font-extrabold text-[#b82052]">
                          Offline
                        </span>
                      )}
                      {p.isReady && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#22c55e] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                          <CheckIcon className="h-3 w-3 stroke-[3]" />
                          Siap
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ready Button */}
          {view.me.isReady ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-[#22c55e] bg-[#dcfce7] py-3 text-sm font-extrabold text-[#166534]">
              <CheckCircle2Icon className="h-5 w-5" />
              Menunggu kru lain...
            </div>
          ) : (
            <GameButton
              variant="yellow"
              size="lg"
              fullWidth
              onClick={() => onAction("PLAYER_READY", {})}
            >
              <PlayIcon className="h-5 w-5 fill-current" />
              Siap!
            </GameButton>
          )}
        </GamePanel>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* 3. SECTOR PREP COUNTDOWN (Squad name revealed ONLY when PLAYING starts!)   */
  /* -------------------------------------------------------------------------- */
  if (view.phase === "SECTOR_PREP") {
    return (
      <div className="mx-auto w-full max-w-md">
        <div className="flex flex-col items-center rounded-3xl border-[3px] border-[#38bdf8] bg-[#0b152a]/95 p-8 text-center text-white shadow-[0_12px_40px_rgba(8,20,45,0.6)]">
          <SectorDots
            currentSector={view.sector}
            totalSectors={view.totalSectors}
          />

          <motion.div
            key={prepSec}
            initial={{ scale: 0.65, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 450, damping: 20 }}
            className="my-6 font-display text-8xl font-black text-[#fde047] drop-shadow-[0_4px_18px_rgba(250,204,21,0.5)]"
          >
            {prepSec}
          </motion.div>

          <p className="text-xs font-extrabold uppercase tracking-widest text-[#93c5fd]">
            Bersiap...
          </p>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* 4. PLAYING PHASE (Minimalist Mobile-First Cockpit + Huge Squad Name)       */
  /* -------------------------------------------------------------------------- */
  const isCriticalTime = !isPractice && remainingMs <= 8_000;
  const isWarningTime = !isPractice && remainingMs <= 16_000;
  const globalProgressRatio =
    view.totalSquadCount > 0
      ? view.completedSquadCount / view.totalSquadCount
      : 0;
  const myAccent = view.me.squadAccent
    ? SQUAD_ACCENT_STYLES[view.me.squadAccent]
    : SQUAD_ACCENT_STYLES.cyan;

  return (
    <div ref={cockpitScope} className="relative mx-auto w-full max-w-lg">
      {/* Global Red Flash Overlay on Penalty */}
      <AnimatePresence>
        {penaltyFlash && (
          <motion.div
            initial={{ opacity: 0.65 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.36 }}
            className="pointer-events-none fixed inset-0 z-50 bg-[#ef4444]"
          />
        )}
      </AnimatePresence>

      {/* TOP BAR: Sector Dots, Timer Bar, & Compact Squad Row */}
      <div className="relative mb-3 rounded-3xl border-[3px] border-[#2d487a] bg-[#0b152a]/95 p-3 text-white shadow-[0_8px_24px_rgba(6,14,32,0.5)]">
        {/* Row 1: Sector Progress Dots + Clock */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <SectorDots
            currentSector={view.sector}
            totalSectors={view.totalSectors}
          />
          <span
            className={[
              "font-display text-lg font-bold tabular-nums leading-none",
              isPractice
                ? "text-[#7dd3fc]"
                : isCriticalTime
                  ? "animate-pulse text-[#fb7185]"
                  : isWarningTime
                    ? "text-[#fcd34d]"
                    : "text-[#4ade80]",
            ].join(" ")}
          >
            {isPractice ? "∞" : formatClock(remainingMs)}
          </span>
        </div>

        {/* Row 2: Timer Bar + Floating -5s/-3s drop */}
        <div className="relative mb-2">
          <div className="h-3 w-full overflow-hidden rounded-full border border-[#243b66] bg-[#060d1c] p-0.5">
            <div
              className={[
                "h-full rounded-full transition-[background-color] duration-200",
                isPractice
                  ? "bg-gradient-to-r from-[#38bdf8] to-[#818cf8]"
                  : isCriticalTime
                    ? "bg-gradient-to-r from-[#dc2626] to-[#fb7185]"
                    : isWarningTime
                      ? "bg-gradient-to-r from-[#d97706] to-[#fde047]"
                      : "bg-gradient-to-r from-[#0284c7] to-[#34d399]",
              ].join(" ")}
              style={{
                width: isPractice
                  ? "100%"
                  : `${Math.max(0, Math.min(100, timerRatio * 100))}%`,
              }}
            />
          </div>

          <AnimatePresence>
            {floatingPenalty && (
              <motion.div
                key={`drop-${floatingPenalty.id}`}
                initial={{ opacity: 1, y: 0, scale: 1.15 }}
                animate={{ opacity: 0, y: 40, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.6, ease: "easeOut" }}
                className="pointer-events-none absolute right-0 top-1 z-30 rounded-xl border-2 border-white bg-[#dc2626] px-2.5 py-1 font-display text-base font-black text-white shadow-[0_6px_18px_rgba(220,38,38,0.7)]"
              >
                {floatingPenalty.label}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Row 3: Compact Squad Name (Left) & Squad Progress (Right) */}
        <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 font-bold text-[#94a3b8]">Squad:</span>
            <span className={`truncate font-extrabold ${myAccent.text}`}>
              {mySquad?.name ?? "—"}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1 rounded-lg bg-[#162749] px-2 py-0.5 font-extrabold text-[#7dd3fc]">
            <UsersIcon className="h-3.5 w-3.5" />
            <span>
              {view.completedSquadCount}/{view.totalSquadCount}
            </span>
          </div>
        </div>
      </div>

      {/* MAIN AREA: Finished Squad View OR Clean Asymmetric Module */}
      <div className="rounded-3xl border-[3px] border-[#263e6b] bg-[#0b152a]/92 p-3.5 text-white shadow-[0_10px_28px_rgba(6,14,32,0.5)]">
        {view.me.squadCompleted ? (
          /* SQUAD FINISHED EARLY: Own completion time + global progress bar */
          <div className="flex flex-col gap-3.5 py-1">
            <div className="rounded-2xl border-2 border-[#34d399] bg-[#064e3b]/60 p-4 text-center">
              <div className="mx-auto mb-1.5 flex h-12 w-12 items-center justify-center rounded-full bg-[#22c55e] text-[#052e16] shadow-[0_0_16px_rgba(34,197,94,0.6)]">
                <CheckCircle2Icon className="h-7 w-7" />
              </div>
              <div className="font-display text-lg font-bold text-[#a7f3d0]">
                {view.me.squadName}
              </div>
              <div className="mt-1 font-display text-3xl font-black text-white">
                {formatDurationSec(view.me.squadCompletionTimeMs)}
              </div>
            </div>

            {/* Global Progress Bar */}
            <div className="rounded-2xl border border-[#27406e] bg-[#091224] p-3">
              <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold">
                <span className="text-[#93c5fd]">Progres Global</span>
                <span className="text-[#4ade80]">
                  {view.completedSquadCount}/{view.totalSquadCount}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#132240]">
                <motion.div
                  initial={false}
                  animate={{ width: `${Math.round(globalProgressRatio * 100)}%` }}
                  transition={{ type: "spring", stiffness: 260, damping: 24 }}
                  className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#34d399]"
                />
              </div>
            </div>

            {/* Squad Progress Bars */}
            <div className="space-y-2">
              {view.squads.map((sq) => {
                const style = SQUAD_ACCENT_STYLES[sq.accent];
                return (
                  <div
                    key={sq.id}
                    className={[
                      "rounded-2xl border-2 p-2.5",
                      sq.completed
                        ? "border-[#22c55e]/60 bg-[#052e16]/50"
                        : "border-[#263f6d] bg-[#0f1d38]",
                    ].join(" ")}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-extrabold">
                      <span className="truncate text-white">{sq.name}</span>
                      <span
                        className={
                          sq.completed ? "shrink-0 text-[#4ade80]" : "shrink-0 text-[#fde047]"
                        }
                      >
                        {sq.completed ? formatDurationSec(sq.completionTimeMs) : "..."}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#091224]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${sq.completed ? "bg-[#22c55e]" : style.bar
                          }`}
                        style={{ width: `${Math.max(8, Math.round(sq.progressRatio * 100))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : view.me.puzzle?.kind === "MAZE" ? (
          <MazeModuleView
            puzzle={view.me.puzzle}
            onMove={(direction: MazeDirection) =>
              onAction("MAZE_MOVE", { direction })
            }
          />
        ) : view.me.puzzle?.kind === "ALIEN_GLYPHS" ? (
          <AlienGlyphsModuleView
            puzzle={view.me.puzzle}
            onPressGlyph={(glyphId: string) =>
              onAction("GLYPH_PRESS", { glyphId })
            }
          />
        ) : (
          <div className="py-8 text-center text-sm font-bold text-[#93c5fd]">
            Memuat...
          </div>
        )}
      </div>

      {/* Fixed-Height Live Event Log (zero layout shift during PLAYING) */}
      <div className="mt-2.5">
        <AstronoiseLogPanel
          logs={view.logs.filter((l) => l.sector === view.sector)}
          title="Log"
          newestFirst
          theme="dark"
          fixedHeightClass="h-24"
        />
      </div>
    </div>
  );
}

/* ---------- Shared Event Log Panel ---------- */

interface AstronoiseLogPanelProps {
  logs: AstronoiseLogEntry[];
  title: string;
  newestFirst?: boolean;
  showSectorTag?: boolean;
  theme: "dark" | "light";
  fixedHeightClass?: string;
  maxHeightClass?: string;
}

function AstronoiseLogPanel({
  logs,
  title,
  newestFirst = false,
  showSectorTag = false,
  theme,
  fixedHeightClass,
  maxHeightClass = "max-h-40",
}: AstronoiseLogPanelProps) {
  const ordered = newestFirst ? [...logs].reverse() : logs;
  const isDark = theme === "dark";

  const kindStyle = (kind: AstronoiseLogEntry["kind"]) => {
    switch (kind) {
      case "penalty":
        return isDark ? "text-[#fda4af]" : "text-[#be123c]";
      case "squad_clear":
      case "sector_clear":
        return isDark ? "text-[#86efac]" : "text-[#15803d]";
      case "rotate":
        return isDark ? "text-[#fde68a]" : "text-[#b45309]";
      case "shuffle":
        return isDark ? "text-[#e9d5ff]" : "text-[#7e22ce]";
    }
  };

  return (
    <div
      className={[
        "rounded-2xl border-2 px-3 py-2",
        isDark
          ? "border-[#1f345d] bg-[#081021]/90 text-[#cbd5e1]"
          : "border-[#d8cfa3] bg-[#fffdf0] text-[#4e3e4d]",
      ].join(" ")}
    >
      <div
        className={[
          "mb-1 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider",
          isDark ? "text-[#7dd3fc]" : "text-[#6e6049]",
        ].join(" ")}
      >
        <span className="inline-flex items-center gap-1">
          <ScrollTextIcon className="h-3.5 w-3.5" />
          {title}
        </span>
        <span>{logs.length}</span>
      </div>

      <div
        className={[
          "space-y-1 overflow-y-auto pr-1 text-[11px] font-bold leading-snug",
          fixedHeightClass ?? maxHeightClass,
        ].join(" ")}
      >
        {ordered.length === 0 ? (
          <div className={isDark ? "text-[#475569]" : "text-[#9a8d73]"}>
            Belum ada kejadian...
          </div>
        ) : (
          ordered.map((entry) => (
            <div key={entry.id} className="flex items-start gap-1.5">
              <span
                className={[
                  "shrink-0 tabular-nums opacity-75",
                  isDark ? "text-[#94a3b8]" : "text-[#786b51]",
                ].join(" ")}
              >
                {showSectorTag ? `S${entry.sector} · ` : ""}
                {(entry.elapsedMs / 1000).toFixed(1)}d
              </span>
              <span className={kindStyle(entry.kind)}>{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------- Shared Leaderboard List Component ---------- */

interface SectorLeaderboardListProps {
  entries: SectorLeaderboardEntry[];
  playerById: Map<string, AstronoisePlayerPublic>;
  mySquadId: string | null;
}

function SectorLeaderboardList({
  entries,
  playerById,
  mySquadId,
}: SectorLeaderboardListProps) {
  return (
    <div className="space-y-2">
      {entries.map((entry) => {
        const isFirst = entry.rank === 1 && entry.completed;
        const isMine = mySquadId !== null && entry.squadId === mySquadId;
        const memberIds = [entry.instructorId, ...entry.actorIds];

        return (
          <div
            key={entry.squadId}
            className={[
              "rounded-2xl border-2 p-2.5",
              isFirst
                ? "border-[#e2a336] bg-gradient-to-r from-[#fff1b8] via-[#ffe694] to-[#ffd972] text-[#4a2638] shadow-[0_2px_0_rgba(217,145,28,0.22)]"
                : isMine
                  ? "border-[#e0326a] bg-[#fff0f5] text-[#3d2940]"
                  : "border-[#d8cfa3] bg-[#fffef7] text-[#3d2940]",
            ].join(" ")}
          >
            {/* Header Row: Rank + Bold Squad Name (Left) | Completion Time + Mistake Count (Right) */}
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={[
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black",
                    isFirst
                      ? "bg-[#f59e0b] text-white"
                      : "bg-[#e2e8f0] text-[#334155]",
                  ].join(" ")}
                >
                  {isFirst ? (
                    <CrownIcon className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    `#${entry.rank}`
                  )}
                </span>
                <span className="truncate font-display text-sm font-black">
                  Squad {entry.squadName}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={[
                    "rounded-full px-2 py-0.5 text-[11px] font-extrabold",
                    entry.mistakes === 0
                      ? "bg-[#dcfce7] text-[#15803d]"
                      : "bg-[#ffe4e6] text-[#be123c]",
                  ].join(" ")}
                >
                  {entry.mistakes} salah
                </span>
                <span
                  className={[
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-display text-xs font-semibold tabular-nums",
                    entry.completed
                      ? "bg-[#dcfce7] text-[#15803d]"
                      : "bg-[#e2e8f0] text-[#64748b]",
                  ].join(" ")}
                >
                  <ClockIcon className="h-3 w-3" />
                  {entry.completed
                    ? formatDurationSec(entry.completionTimeMs)
                    : "Belum"}
                </span>
              </div>
            </div>

            {/* Crew Members with Avatars */}
            <div className="flex flex-wrap gap-1.5">
              {memberIds.map((pid) => {
                const member = playerById.get(pid);
                return (
                  <div
                    key={pid}
                    className="flex items-center gap-1.5 rounded-xl border border-black/10 bg-white/80 px-2 py-1 text-xs font-extrabold text-[#3d2940]"
                  >
                    <AvatarBadge
                      avatar={member?.avatar ?? "cat"}
                      size="sm"
                    />
                    <span className="max-w-[110px] truncate">
                      {member?.nickname ?? "Pemain"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
