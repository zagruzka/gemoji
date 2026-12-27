import type { UnoPlayerView } from "@gemoji/game-uno";
import { ChevronRightIcon, CrownIcon, SparklesIcon, TrophyIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { AVATAR_MAP } from "../../components/game-ui";

interface UnoWinnerCelebrationProps {
  view: UnoPlayerView;
  durationMs: number;
  onContinue: () => void;
}

const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => {
  const colors = ["#ffe047", "#ff4d8d", "#38e8ff", "#a3ff12", "#fb923c", "#c084fc", "#ffffff"];
  const left = ((i * 37 + 11) % 94) + 3;
  const delay = ((i * 19) % 24) * 0.1;
  const duration = 2.0 + ((i * 13) % 10) * 0.14;
  const drift = (i % 2 === 0 ? 1 : -1) * (14 + ((i * 7) % 26));
  const size = i % 3 === 0 ? 10 : 8;
  return {
    id: i,
    left: `${left}%`,
    delay: `${delay.toFixed(2)}s`,
    duration: `${duration.toFixed(2)}s`,
    drift: `${drift}px`,
    color: colors[i % colors.length]!,
    width: size,
    height: i % 2 === 0 ? size * 0.55 : size,
    round: i % 4 === 0,
  };
});

export function UnoWinnerCelebration({
  view,
  durationMs,
  onContinue,
}: UnoWinnerCelebrationProps) {
  const sortedPlayers = [...view.players].sort((a, b) => a.cardCount - b.cardCount);
  const winnerId = view.winner?.winnerPlayerIds[0] ?? sortedPlayers[0]?.id ?? null;
  const winner = view.players.find((p) => p.id === winnerId) ?? sortedPlayers[0] ?? null;
  const isMeWinner = winner?.id === view.me.id;
  const headline = isMeWinner ? "KAMU MENANG!" : "PEMENANG!";
  const avatarMeta = winner ? (AVATAR_MAP[winner.avatar] ?? AVATAR_MAP.fox) : AVATAR_MAP.fox;

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="relative flex min-h-[430px] flex-col items-center justify-center overflow-hidden rounded-[28px] border-[4px] border-[#ffe047]/70 bg-gradient-to-b from-[#1b0f35] via-[#2d1245] to-[#120b26] px-5 py-7 text-center shadow-[0_18px_40px_rgba(12,10,30,0.52)]">
        {/* Falling Confetti */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {CONFETTI_PIECES.map((c) => (
            <span
              key={c.id}
              style={
                {
                  left: c.left,
                  top: "-14px",
                  width: `${c.width}px`,
                  height: `${c.height}px`,
                  backgroundColor: c.color,
                  borderRadius: c.round ? "9999px" : "2px",
                  animation: `tagdash-confetti-fall ${c.duration} linear ${c.delay} infinite`,
                  "--confetti-drift": c.drift,
                } as CSSProperties
              }
              className="absolute shadow-sm"
            />
          ))}
        </div>

        {/* Rotating Sunburst Rays behind the Winner */}
        <div
          aria-hidden="true"
          style={{
            background:
              "repeating-conic-gradient(from 0deg, rgba(255,224,71,0.24) 0deg 14deg, transparent 14deg 30deg)",
            animation: "tagdash-sunburst 12s linear infinite",
          }}
          className="pointer-events-none absolute h-[420px] w-[420px] rounded-full opacity-90 blur-[1px]"
        />

        {/* Animated Winner Showcase */}
        <div
          style={{ animation: "tagdash-winner-pop 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
          className="relative z-10 flex w-full max-w-[330px] flex-col items-center"
        >
          {/* Top Ribbon */}
          <div className="font-display mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-white bg-gradient-to-r from-[#e0326a] via-[#f97316] to-[#eab308] px-4 py-1 text-xs font-extrabold tracking-wider text-white shadow-lg">
            <SparklesIcon className="h-3.5 w-3.5" />
            <span>{headline}</span>
            <SparklesIcon className="h-3.5 w-3.5" />
          </div>

          {/* Winner Avatar + Floating Crown */}
          {winner && (
            <div className="relative my-2 flex flex-col items-center">
              <div
                style={{ animation: "tagdash-crown-float 1.6s ease-in-out infinite" }}
                className="mb-1 flex items-center justify-center text-[#ffe047] drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
              >
                <CrownIcon className="h-10 w-10 fill-[#ffe047] stroke-[#854d0e] stroke-[1.8]" />
              </div>

              <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-[4px] border-[#ffe047] bg-gradient-to-b from-[#fff3a1] via-[#ffd42e] to-[#f97316] shadow-[0_0_28px_rgba(255,212,46,0.65)]">
                <div
                  className={[
                    "flex h-[82px] w-[82px] items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-b text-5xl shadow-inner",
                    avatarMeta.bg,
                  ].join(" ")}
                >
                  <span className="leading-none">{avatarMeta.emoji}</span>
                </div>
                <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#e0326a] text-white shadow-md">
                  <TrophyIcon className="h-4 w-4" />
                </span>
              </div>

              <h3 className="font-display game-title-stroke mt-3 max-w-full truncate text-3xl font-extrabold tracking-wide text-[#ffe047]">
                {winner.nickname}
              </h3>
            </div>
          )}

          {/* Reason Banner */}
          {view.winner?.reason && (
            <p className="mt-2 rounded-2xl border border-white/20 bg-black/40 px-3.5 py-2 text-xs font-bold leading-snug text-[#f8f5ff] shadow-inner">
              {view.winner.reason}
            </p>
          )}

          {/* Progress Bar + Skip to Leaderboard Button */}
          <div className="mt-4 flex w-full flex-col items-center gap-2.5">
            <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/20">
              <div
                style={{
                  transformOrigin: "left center",
                  animation: `tagdash-bar-drain ${durationMs}ms linear forwards`,
                }}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#ffe047] via-[#fb923c] to-[#ff4d8d]"
              />
            </div>

            <button
              type="button"
              onClick={onContinue}
              className="font-display inline-flex cursor-pointer items-center gap-1 rounded-full border-2 border-[#fff08a] bg-gradient-to-b from-[#ffe047] to-[#f59e0b] px-4 py-1.5 text-xs font-extrabold text-[#5c1632] shadow-[0_3px_0_#9a3412] transition active:translate-y-0.5"
            >
              <span>Lihat Klasemen</span>
              <ChevronRightIcon className="h-4 w-4 stroke-[2.6]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
