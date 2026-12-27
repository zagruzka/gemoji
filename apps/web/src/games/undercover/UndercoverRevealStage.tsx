import {
  ELIMINATION_REVEAL_DURATION_MS,
  NO_ELIMINATION_REVEAL_DURATION_MS,
  type UndercoverPlayerView,
  type UndercoverRole,
} from "@gemoji/game-undercover";
import {
  CheckCircle2Icon,
  ClockIcon,
  SkipForwardIcon,
  SkullIcon,
  SparklesIcon,
  XCircleIcon,
} from "lucide-react";
import { useState, type CSSProperties } from "react";
import { AVATAR_MAP, GameButton } from "../../components/game-ui";

interface UndercoverRevealStageProps {
  view: UndercoverPlayerView;
  remainingSec: number | null;
  onSubmitMrBlankGuess: (guess: string) => void;
}

const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => {
  const colors = ["#ffe047", "#ff4d8d", "#38e8ff", "#a3ff12", "#fb923c", "#c084fc", "#ffffff"];
  const left = ((i * 37 + 11) % 94) + 3;
  const delay = ((i * 19) % 24) * 0.08;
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

interface RoleVisualTheme {
  label: string;
  stageBg: string;
  stageBorder: string;
  rayColor: string;
  ribbonGrad: string;
  ringGrad: string;
  ringBorder: string;
  ringGlow: string;
  badgeBg: string;
  barGrad: string;
  nameColor: string;
}

const ROLE_THEMES: Record<UndercoverRole, RoleVisualTheme> = {
  citizen: {
    label: "CITIZEN",
    stageBg: "from-[#0b2729] via-[#12403b] to-[#081b21]",
    stageBorder: "border-[#5eead4]/60",
    rayColor: "rgba(74, 222, 128, 0.22)",
    ribbonGrad: "from-[#16a34a] via-[#10b981] to-[#06b6d4]",
    ringGrad: "from-[#bbf7d0] via-[#4ade80] to-[#0d9488]",
    ringBorder: "border-[#86efac]",
    ringGlow: "shadow-[0_0_30px_rgba(74,222,128,0.55)]",
    badgeBg: "border-[#86efac] bg-gradient-to-r from-[#16a34a] to-[#0d9488] text-white",
    barGrad: "from-[#86efac] via-[#34d399] to-[#22d3ee]",
    nameColor: "text-[#bbf7d0]",
  },
  undercover: {
    label: "UNDERCOVER",
    stageBg: "from-[#2d0a20] via-[#4c1130] to-[#1a0716]",
    stageBorder: "border-[#fb7185]/65",
    rayColor: "rgba(255, 77, 141, 0.24)",
    ribbonGrad: "from-[#e0326a] via-[#f43f5e] to-[#f97316]",
    ringGrad: "from-[#fecdd3] via-[#fb7185] to-[#be123c]",
    ringBorder: "border-[#fda4af]",
    ringGlow: "shadow-[0_0_32px_rgba(244,63,94,0.65)]",
    badgeBg: "border-[#fda4af] bg-gradient-to-r from-[#e11d48] to-[#f97316] text-white",
    barGrad: "from-[#ffe047] via-[#fb7185] to-[#e11d48]",
    nameColor: "text-[#ffe4e6]",
  },
  mr_blank: {
    label: "MR. BLANK",
    stageBg: "from-[#1b0f35] via-[#2f1557] to-[#120926]",
    stageBorder: "border-[#c084fc]/65",
    rayColor: "rgba(192, 132, 252, 0.25)",
    ribbonGrad: "from-[#7c3aed] via-[#a855f7] to-[#e0326a]",
    ringGrad: "from-[#f5d0fe] via-[#c084fc] to-[#6d28d9]",
    ringBorder: "border-[#e9d5ff]",
    ringGlow: "shadow-[0_0_32px_rgba(192,132,252,0.65)]",
    badgeBg: "border-[#e9d5ff] bg-gradient-to-r from-[#7c3aed] to-[#a855f7] text-white",
    barGrad: "from-[#e9d5ff] via-[#c084fc] to-[#f472b6]",
    nameColor: "text-[#f3e8ff]",
  },
};

export function UndercoverRevealStage({
  view,
  remainingSec,
  onSubmitMrBlankGuess,
}: UndercoverRevealStageProps) {
  const [mrBlankGuess, setMrBlankGuess] = useState("");

  const isMrBlankGuess = view.phase === "MR_BLANK_GUESS";
  const isMrBlankResult = view.phase === "ELIMINATION_REVEAL" && view.mrBlankLastGuess !== null;
  const isMrBlankStage = isMrBlankGuess || isMrBlankResult;
  const isMrBlankWin = isMrBlankResult && view.mrBlankLastGuessCorrect === true;

  const elim = view.lastElimination;
  const targetId = isMrBlankGuess
    ? view.mrBlankGuessPlayerId
    : (elim?.eliminatedPlayerId ?? null);
  const targetPlayer = targetId ? view.players.find((p) => p.id === targetId) ?? null : null;
  const revealedRole: UndercoverRole | null = isMrBlankStage
    ? "mr_blank"
    : (elim?.eliminatedRole ?? null);

  const isMeMrBlank = isMrBlankGuess && view.mrBlankGuessPlayerId === view.me.id;

  const handleSubmit = () => {
    const clean = mrBlankGuess.trim();
    if (!clean) return;
    onSubmitMrBlankGuess(clean);
    setMrBlankGuess("");
  };

  // Case 1: Tie / Skip / No votes (nobody eliminated)
  if (!isMrBlankStage && (!targetPlayer || elim?.reason !== "voted" || !revealedRole)) {
    const headline =
      elim?.reason === "skipped"
        ? "VOTING DI-SKIP!"
        : elim?.reason === "tie"
          ? "HASIL SERI!"
          : "TIDAK ADA SUARA!";

    return (
      <div className="mx-auto w-full max-w-md">
        <div className="relative flex min-h-[400px] flex-col items-center justify-center overflow-hidden rounded-[28px] border-[4px] border-[#7dd3fc]/60 bg-gradient-to-b from-[#0f1d3a] via-[#1a2e55] to-[#0b1429] px-5 py-8 text-center shadow-[0_18px_38px_rgba(10,16,38,0.5)]">
          <div
            aria-hidden="true"
            style={{
              background:
                "repeating-conic-gradient(from 0deg, rgba(56,232,255,0.18) 0deg 14deg, transparent 14deg 30deg)",
              animation: "tagdash-sunburst 14s linear infinite",
            }}
            className="pointer-events-none absolute h-[420px] w-[420px] rounded-full opacity-90 blur-[1px]"
          />

          <div
            style={{ animation: "tagdash-winner-pop 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
            className="relative z-10 flex w-full max-w-[330px] flex-col items-center"
          >
            <div className="font-display mb-4 inline-flex items-center gap-1.5 rounded-full border-2 border-white/90 bg-gradient-to-r from-[#0284c7] via-[#0ea5e9] to-[#22d3ee] px-4 py-1 text-xs font-extrabold tracking-wider text-white shadow-lg">
              <SparklesIcon className="h-3.5 w-3.5" />
              <span>HASIL VOTING · RONDE {elim?.round ?? view.round}</span>
              <SparklesIcon className="h-3.5 w-3.5" />
            </div>

            <div
              style={{ animation: "tagdash-crown-float 1.8s ease-in-out infinite" }}
              className="mb-3 flex h-24 w-24 items-center justify-center rounded-full border-[4px] border-[#bae6fd] bg-gradient-to-b from-[#53ecff] to-[#0284c7] text-white shadow-[0_0_28px_rgba(56,232,255,0.55)]"
            >
              <SkipForwardIcon className="h-11 w-11 stroke-[2.4]" />
            </div>

            <h3 className="font-display game-title-stroke text-3xl font-extrabold tracking-wide text-[#e0f2fe]">
              {headline}
            </h3>

            <p className="mt-3 rounded-2xl border border-white/20 bg-black/35 px-4 py-2.5 text-xs font-bold leading-snug text-[#e0f2fe]">
              Tidak ada pemain yang tereliminasi di ronde ini. Lanjut ke ronde berikutnya...
            </p>

            <div className="mt-5 h-1.5 w-48 overflow-hidden rounded-full bg-white/20">
              <div
                key={`skip-bar-${elim?.round}-${elim?.reason}`}
                style={{
                  transformOrigin: "left center",
                  animation: `tagdash-bar-drain ${NO_ELIMINATION_REVEAL_DURATION_MS}ms linear forwards`,
                }}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#bae6fd] via-[#38bdf8] to-[#22d3ee]"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Player Voted Out (Citizen / Undercover) OR Unified Mr. Blank Reveal + Guess + Answer Result
  const roleTheme = ROLE_THEMES[revealedRole!];
  const avatarMeta = AVATAR_MAP[targetPlayer!.avatar] ?? AVATAR_MAP.fox;

  const topHeadline = isMrBlankWin
    ? "TEBAKAN BENAR!"
    : isMrBlankResult
      ? "TEBAKAN MR. BLANK!"
      : isMrBlankGuess
        ? "KESEMPATAN MR. BLANK!"
        : `TERELIMINASI · RONDE ${elim?.round ?? view.round}`;

  return (
    <div className="mx-auto w-full max-w-md">
      <div
        className={[
          "relative flex min-h-[430px] flex-col items-center justify-center overflow-hidden rounded-[28px] border-[4px] bg-gradient-to-b px-5 py-7 text-center shadow-[0_18px_40px_rgba(12,10,30,0.52)]",
          isMrBlankWin
            ? "border-[#ffe047]/80 from-[#231042] via-[#3d1666] to-[#140a29]"
            : `${roleTheme.stageBorder} ${roleTheme.stageBg}`,
        ].join(" ")}
      >
        {/* Falling Confetti Burst when Mr. Blank guesses correctly! */}
        {isMrBlankWin && (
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
        )}

        {/* Rotating Sunburst Rays behind the Revealed Player */}
        <div
          aria-hidden="true"
          style={{
            background: isMrBlankWin
              ? "repeating-conic-gradient(from 0deg, rgba(255,224,71,0.26) 0deg 14deg, transparent 14deg 30deg)"
              : `repeating-conic-gradient(from 0deg, ${roleTheme.rayColor} 0deg 14deg, transparent 14deg 30deg)`,
            animation: "tagdash-sunburst 12s linear infinite",
          }}
          className="pointer-events-none absolute h-[440px] w-[440px] rounded-full opacity-90 blur-[1px]"
        />

        {/* Animated Reveal Showcase Content */}
        <div
          style={{ animation: "tagdash-winner-pop 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
          className="relative z-10 flex w-full max-w-[340px] flex-col items-center"
        >
          {/* Top Ribbon Pill */}
          <div
            className={[
              "font-display mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-white px-4 py-1 text-xs font-extrabold tracking-wider text-white shadow-lg bg-gradient-to-r",
              isMrBlankWin
                ? "from-[#e0326a] via-[#f97316] to-[#eab308]"
                : roleTheme.ribbonGrad,
            ].join(" ")}
          >
            <SparklesIcon className="h-3.5 w-3.5" />
            <span>{topHeadline}</span>
            <SparklesIcon className="h-3.5 w-3.5" />
          </div>

          {/* Giant Glowing Avatar */}
          <div className="relative my-2 flex flex-col items-center">
            <div
              className={[
                "relative flex h-24 w-24 items-center justify-center rounded-full border-[4px] bg-gradient-to-b",
                isMrBlankWin
                  ? "border-[#ffe047] from-[#fff3a1] via-[#ffd42e] to-[#f97316] shadow-[0_0_32px_rgba(255,212,46,0.7)]"
                  : `${roleTheme.ringBorder} ${roleTheme.ringGrad} ${roleTheme.ringGlow}`,
              ].join(" ")}
            >
              <div
                className={[
                  "flex h-[82px] w-[82px] items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-b text-5xl shadow-inner",
                  avatarMeta.bg,
                ].join(" ")}
              >
                <span className="leading-none">{avatarMeta.emoji}</span>
              </div>
              <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#e0326a] text-white shadow-md">
                <SkullIcon className="h-4 w-4" />
              </span>
            </div>

            <h3
              className={[
                "font-display game-title-stroke mt-2.5 max-w-full truncate text-3xl font-extrabold tracking-wide",
                isMrBlankWin ? "text-[#ffe047]" : roleTheme.nameColor,
              ].join(" ")}
            >
              {targetPlayer!.nickname}
            </h3>
          </div>

          {/* Revealed Role Pill */}
          <div className="mt-2 flex flex-col items-center">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-white/70">
              Ternyata Role-nya
            </span>
            <span
              className={`font-display mt-1 inline-block rounded-full border-2 px-5 py-1 text-lg font-extrabold tracking-wide shadow-lg ${roleTheme.badgeBg}`}
            >
              {roleTheme.label}
            </span>
          </div>

          {/* Stage-specific Bottom Section */}
          {isMrBlankGuess ? (
            <div className="mt-4 w-full space-y-3">
              <div className="rounded-2xl border border-white/20 bg-black/35 px-3.5 py-2.5 text-xs font-bold leading-snug text-[#f5f0ff]">
                <div>
                  Jika berhasil menebak <strong className="text-[#ffe047]">kata Citizen</strong>,
                  Mr. Blank langsung menang!
                </div>
                {remainingSec !== null && (
                  <div className="font-display mt-2 inline-flex items-center gap-1 rounded-full bg-[#e0326a] px-3 py-0.5 text-xs font-bold text-white shadow">
                    <ClockIcon className="h-3.5 w-3.5" /> Sisa {remainingSec} detik
                  </div>
                )}
              </div>

              {isMeMrBlank ? (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    maxLength={60}
                    autoFocus
                    placeholder="Ketik tebakan kata Citizen..."
                    value={mrBlankGuess}
                    onChange={(e) => setMrBlankGuess(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSubmit();
                    }}
                    className="w-full rounded-2xl border-[3px] border-[#c084fc] bg-[#fffdf4] px-4 py-3 text-center text-lg font-extrabold text-[#3d2940] shadow-lg outline-none focus:border-[#ffe047]"
                  />
                  <GameButton
                    variant="yellow"
                    size="lg"
                    fullWidth
                    disabled={!mrBlankGuess.trim()}
                    onClick={handleSubmit}
                  >
                    <SparklesIcon className="h-5 w-5" />
                    Tebak Kata!
                  </GameButton>
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-[#c084fc]/60 bg-[#2a144e]/75 px-4 py-3.5 text-sm font-extrabold text-[#e9d5ff]">
                  Menunggu {targetPlayer!.nickname} mengetik tebakannya...
                </div>
              )}
            </div>
          ) : isMrBlankResult ? (
            <div className="mt-4 w-full space-y-3">
              <div
                className={[
                  "rounded-2xl border-2 px-4 py-3.5 shadow-inner",
                  isMrBlankWin
                    ? "border-[#86efac]/80 bg-[#0d331d]/75"
                    : "border-[#fda4af]/70 bg-[#3d0e22]/75",
                ].join(" ")}
              >
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-white/75">
                  Jawaban Mr. Blank
                </div>
                <div className="font-display mt-1 text-2xl font-extrabold text-white">
                  {view.mrBlankLastGuess === "-" ? "Waktu Habis" : `“${view.mrBlankLastGuess}”`}
                </div>
                <div
                  className={[
                    "font-display mt-2 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold text-white shadow",
                    isMrBlankWin ? "bg-[#16a34a]" : "bg-[#e11d48]",
                  ].join(" ")}
                >
                  {isMrBlankWin ? (
                    <>
                      <CheckCircle2Icon className="h-4 w-4" />
                      <span>Benar! Mr. Blank Menang!</span>
                    </>
                  ) : (
                    <>
                      <XCircleIcon className="h-4 w-4" />
                      <span>Tebakan Salah!</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <p className="text-xs font-bold text-white/80">
                  {isMrBlankWin ? "Menuju hasil akhir..." : "Melanjutkan permainan..."}
                </p>
                <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/20">
                  <div
                    key={`mrblank-drain-${view.mrBlankLastGuessSeq}`}
                    style={{
                      transformOrigin: "left center",
                      animation: `tagdash-bar-drain ${ELIMINATION_REVEAL_DURATION_MS}ms linear forwards`,
                    }}
                    className={[
                      "h-full w-full rounded-full bg-gradient-to-r",
                      isMrBlankWin
                        ? "from-[#ffe047] via-[#4ade80] to-[#22c55e]"
                        : "from-[#e9d5ff] via-[#fb7185] to-[#e11d48]",
                    ].join(" ")}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex w-full flex-col items-center gap-2.5">
              <p className="rounded-2xl border border-white/20 bg-black/35 px-4 py-2 text-xs font-bold text-white/90">
                Melanjutkan permainan...
              </p>
              <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/20">
                <div
                  key={`elim-drain-${elim?.round}-${targetPlayer!.id}`}
                  style={{
                    transformOrigin: "left center",
                    animation: `tagdash-bar-drain ${ELIMINATION_REVEAL_DURATION_MS}ms linear forwards`,
                  }}
                  className={`h-full w-full rounded-full bg-gradient-to-r ${roleTheme.barGrad}`}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
