import type { TagdashPlayerPublic, TagdashPlayerView } from "@gemoji/game-tagdash";
import { ChevronRightIcon, CrownIcon, SparklesIcon, TrophyIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { AVATAR_MAP, AvatarBadge } from "../../components/game-ui";

interface TagdashWinnerCelebrationProps {
  view: TagdashPlayerView;
  durationMs: number;
  onContinue: () => void;
}

const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => {
  const colors = ["#ffe047", "#ff4d8d", "#38e8ff", "#a3ff12", "#fb923c", "#c084fc", "#ffffff"];
  const left = ((i * 37 + 11) % 94) + 3;
  const delay = ((i * 19) % 24) * 0.1;
  const duration = 2.0 + ((i * 13) % 10) * 0.14;
  const drift = ((i % 2 === 0 ? 1 : -1) * (14 + ((i * 7) % 26)));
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

export function TagdashWinnerCelebration({
  view,
  durationMs,
  onContinue,
}: TagdashWinnerCelebrationProps) {
  const winnerIds = view.winner?.winnerPlayerIds ?? [];
  const winners: TagdashPlayerPublic[] = view.players.filter((p) => winnerIds.includes(p.id));
  const singleWinner = winners.length === 1 ? winners[0] : null;
  const isMeWinner = winnerIds.includes(view.myPlayerId);

  const headline =
    view.mode === "infection" && view.winner?.winnerTeam === "chasers"
      ? "TIM INFECTED MENANG!"
      : view.mode === "infection" && view.winner?.winnerTeam === "runners"
        ? "TIM PELARI SELAMAT!"
        : winners.length > 1
          ? "PARA PEMENANG!"
          : isMeWinner
            ? "KAMU MENANG!"
            : "PEMENANG!";

  const isInfectedWin = view.mode === "infection" && view.winner?.winnerTeam === "chasers";

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden rounded-[18px] bg-gradient-to-b from-[#1b0f35]/90 via-[#2d1245]/92 to-[#120b26]/95 px-4 py-5 text-center backdrop-blur-[3px]">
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
          background: isInfectedWin
            ? "repeating-conic-gradient(from 0deg, rgba(163,255,18,0.22) 0deg 14deg, transparent 14deg 30deg)"
            : "repeating-conic-gradient(from 0deg, rgba(255,224,71,0.24) 0deg 14deg, transparent 14deg 30deg)",
          animation: "tagdash-sunburst 12s linear infinite",
        }}
        className="pointer-events-none absolute h-[380px] w-[380px] rounded-full opacity-90 blur-[1px]"
      />

      {/* Animated Winner Showcase Card */}
      <div
        style={{ animation: "tagdash-winner-pop 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
        className="relative z-10 flex w-full max-w-[330px] flex-col items-center"
      >
        {/* Top Trophy / Crown Ribbon */}
        <div
          className={[
            "font-display mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-white px-4 py-1 text-xs font-extrabold tracking-wider text-white shadow-lg",
            isInfectedWin
              ? "bg-gradient-to-r from-[#6d28d9] via-[#7c3aed] to-[#65a30d]"
              : "bg-gradient-to-r from-[#e0326a] via-[#f97316] to-[#eab308]",
          ].join(" ")}
        >
          <SparklesIcon className="h-3.5 w-3.5" />
          <span>{headline}</span>
          <SparklesIcon className="h-3.5 w-3.5" />
        </div>

        {/* Winner Avatar(s) */}
        {singleWinner ? (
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
                  AVATAR_MAP[singleWinner.avatar]?.bg ?? AVATAR_MAP.fox.bg,
                ].join(" ")}
              >
                <span className="leading-none">
                  {AVATAR_MAP[singleWinner.avatar]?.emoji ?? "🦊"}
                </span>
              </div>
              <span className="absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#e0326a] text-white shadow-md">
                <TrophyIcon className="h-4 w-4" />
              </span>
            </div>

            <h3 className="font-display game-title-stroke mt-3 max-w-full truncate text-3xl font-extrabold tracking-wide text-[#ffe047]">
              {singleWinner.nickname}
            </h3>
          </div>
        ) : (
          <div className="my-2 flex flex-col items-center">
            <div
              style={{ animation: "tagdash-crown-float 1.6s ease-in-out infinite" }}
              className="mb-2 text-[#ffe047] drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
            >
              <CrownIcon className="h-9 w-9 fill-[#ffe047] stroke-[#854d0e] stroke-[1.8]" />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {winners.slice(0, 6).map((w) => (
                <div key={w.id} className="flex flex-col items-center gap-1">
                  <div
                    className={[
                      "rounded-full p-0.5 shadow-lg",
                      isInfectedWin
                        ? "bg-gradient-to-b from-[#a3ff12] to-[#7c3aed]"
                        : "bg-gradient-to-b from-[#ffe047] to-[#f97316]",
                    ].join(" ")}
                  >
                    <AvatarBadge avatar={w.avatar} size="md" />
                  </div>
                  <span className="max-w-[78px] truncate rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-extrabold text-[#fff7c2]">
                    {w.nickname}
                  </span>
                </div>
              ))}
            </div>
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
  );
}
