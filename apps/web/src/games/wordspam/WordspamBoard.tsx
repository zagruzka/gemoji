import type { WordspamPlayerView } from "@gemoji/game-wordspam";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ClockIcon,
  EyeIcon,
  PlayIcon,
  RotateCcwIcon,
  SendIcon,
  ShuffleIcon,
  SkipForwardIcon,
  TrophyIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AvatarBadge, GameButton, GamePanel } from "../../components/game-ui";

interface WordspamBoardProps {
  view: WordspamPlayerView;
  isHost: boolean;
  remainingSec: number | null;
  onlineById?: Record<string, boolean>;
  onAction: (actionType: string, data: unknown) => void;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

export function WordspamBoard({
  view,
  isHost,
  remainingSec,
  onlineById,
  onAction,
  onPlayAgain,
  onReturnLobby,
}: WordspamBoardProps) {
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState<{
    key: number;
    tone: "penalty" | "repeat";
    text: string;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const seenPenaltyAtRef = useRef<number | null>(view.me.lastPenaltyAt);
  const seenSelfRepeatAtRef = useRef<number | null>(view.me.lastSelfRepeatAt);

  // Bersihkan input & fokuskan ulang saat masuk fase PLAYING atau ganti ronde
  useEffect(() => {
    setDraft("");
    setFeedback(null);
    if (view.phase === "PLAYING") {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [view.phase, view.round]);

  // Tampilkan umpan balik penalti -3 poin jika meniru tebakan lawan
  useEffect(() => {
    const ts = view.me.lastPenaltyAt;
    if (ts !== null && ts !== seenPenaltyAtRef.current) {
      seenPenaltyAtRef.current = ts;
      const wordLabel = view.me.lastPenaltyWord ?? "Kata itu";
      const ownerLabel = view.me.lastPenaltyOwnerName ?? "pemain lain";
      setFeedback({
        key: ts,
        tone: "penalty",
        text: `"${wordLabel}" sudah ditulis ${ownerLabel}! (-3 poin)`,
      });
    }
  }, [view.me.lastPenaltyAt, view.me.lastPenaltyWord, view.me.lastPenaltyOwnerName]);

  // Tampilkan info ringan jika mengulang tebakan sendiri
  useEffect(() => {
    const ts = view.me.lastSelfRepeatAt;
    if (ts !== null && ts !== seenSelfRepeatAtRef.current) {
      seenSelfRepeatAtRef.current = ts;
      setFeedback({
        key: ts,
        tone: "repeat",
        text: "Kamu sudah menulis kata itu di ronde ini.",
      });
    }
  }, [view.me.lastSelfRepeatAt]);

  // Hilangkan banner umpan balik otomatis setelah 2.6 detik
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => {
      setFeedback((prev) => (prev?.key === feedback.key ? null : prev));
    }, 2600);
    return () => clearTimeout(timer);
  }, [feedback]);

  const playerById = new Map(view.players.map((p) => [p.id, p]));
  const sortedByScore = [...view.players].sort(
    (a, b) => b.score - a.score || b.correctCount - a.correctCount || a.nickname.localeCompare(b.nickname),
  );

  const handleSubmitGuess = (e: FormEvent) => {
    e.preventDefault();
    if (view.phase !== "PLAYING") return;
    const cleaned = draft.trim();
    if (!cleaned) {
      inputRef.current?.focus();
      return;
    }
    onAction("SUBMIT_GUESS", { word: cleaned });
    setDraft("");
    inputRef.current?.focus();
  };

  /* 1. FASE GAME OVER */
  if (view.phase === "GAME_OVER") {
    const winnerPlayer = view.winner?.winnerPlayerIds[0]
      ? playerById.get(view.winner.winnerPlayerIds[0])
      : sortedByScore[0];

    return (
      <div className="mx-auto w-full max-w-xl">
        <GamePanel title={`${winnerPlayer?.nickname ?? "Pemain"} Menang!`} ribbonColor="pink">
          <div className="mb-4 text-center">
            <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-gradient-to-b from-[#ffe259] to-[#f4900c] text-white shadow-lg">
              <TrophyIcon className="h-9 w-9" />
            </div>
            <p className="text-sm font-extrabold text-[#5c1632]">{view.winner?.reason}</p>
          </div>

          {view.revealedSecretWord && (
            <div className="mb-4 rounded-2xl border-2 border-[#78d465] bg-[#ecffd9] p-3 text-center">
              <div className="text-[11px] font-extrabold uppercase text-[#1a662b]">
                Kata Ronde Terakhir
              </div>
              <div className="font-display text-2xl font-bold tracking-[0.18em] text-[#144a1f]">
                {view.revealedSecretWord}
              </div>
            </div>
          )}

          <div className="mb-5 space-y-2">
            {sortedByScore.map((p, idx) => {
              const isOffline = onlineById?.[p.id] === false;
              const isFirst = idx === 0;
              return (
                <div
                  key={p.id}
                  className={[
                    "flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2",
                    isOffline
                      ? "border-dashed border-[#e0326a] bg-[#fff0f5] opacity-80"
                      : isFirst
                        ? "border-[#e2a336] bg-gradient-to-r from-[#fff1b8] via-[#ffe694] to-[#ffd972] shadow-[0_2px_0_rgba(217,145,28,0.22)]"
                        : "border-[#d8cfa3] bg-[#fffef7]",
                  ].join(" ")}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={[
                        "font-display w-5 shrink-0 text-center text-sm font-extrabold",
                        isFirst && !isOffline ? "text-[#9a5508]" : "text-[#786b51]",
                      ].join(" ")}
                    >
                      #{idx + 1}
                    </span>
                    <AvatarBadge avatar={p.avatar} size="sm" offline={isOffline} />
                    <div className="min-w-0">
                      <div
                        className={[
                          "flex items-center gap-1.5 truncate text-sm font-extrabold",
                          isFirst && !isOffline ? "text-[#4a2638]" : "text-[#3d2940]",
                        ].join(" ")}
                      >
                        <span className="truncate">{p.nickname}</span>
                        {isOffline && (
                          <span className="shrink-0 rounded-md bg-[#ffd4e2] px-1.5 py-0.5 text-[10px] font-extrabold text-[#b82052]">
                            Offline
                          </span>
                        )}
                      </div>
                      <div
                        className={[
                          "text-[11px] font-bold",
                          isFirst && !isOffline ? "text-[#9a5508]/85" : "text-[#786b51]",
                        ].join(" ")}
                      >
                        {p.correctCount} benar · {p.penaltyCount} penalti
                      </div>
                    </div>
                  </div>
                  <span
                    className={[
                      "font-display shrink-0 rounded-full border px-3 py-0.5 text-xs font-bold text-[#5c1632]",
                      isFirst && !isOffline
                        ? "border-[#e2a336]/55 bg-[#fff9e2]"
                        : "border-[#d8cfa3] bg-[#ebe4be]",
                    ].join(" ")}
                  >
                    {p.score} / {view.config.targetPoints}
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
              Menunggu Host memulai permainan baru atau kembali ke Lobby...
            </div>
          )}
        </GamePanel>
      </div>
    );
  }

  /* 2. FASE ROUND END */
  if (view.phase === "ROUND_END") {
    const roundWinner = view.lastRoundResult?.winnerPlayerId
      ? playerById.get(view.lastRoundResult.winnerPlayerId)
      : null;

    return (
      <div className="mx-auto w-full max-w-xl">
        <GamePanel title={`Ronde ${view.round} Selesai!`} ribbonColor="purple">
          <div className="mb-4 text-center">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#786b51]">
              Kata Rahasianya Adalah
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {(view.revealedSecretWord ?? "").split("").map((ch, i) => (
                <span
                  key={i}
                  className="font-display flex h-11 w-10 items-center justify-center rounded-xl border-2 border-[#4fc924] bg-[#dff9d8] text-2xl font-bold text-[#144a1f] shadow-[0_3px_0_#3ba618]"
                >
                  {ch}
                </span>
              ))}
            </div>
            <p className="mt-3 text-sm font-extrabold text-[#5c1632]">
              {roundWinner
                ? `🎉 ${roundWinner.nickname} menebak dengan benar dan mendapat +10 poin!`
                : view.lastRoundResult?.reason === "skipped"
                  ? "Kata dilewati oleh Host, tidak ada poin di ronde ini."
                  : "Semua huruf sudah terbuka, tidak ada yang menebak di ronde ini."}
            </p>
          </div>

          <div className="mb-4 space-y-1.5">
            {sortedByScore.map((p) => {
              const isOffline = onlineById?.[p.id] === false;
              const isRoundWinner = p.id === view.lastRoundResult?.winnerPlayerId;
              return (
                <div
                  key={p.id}
                  className={[
                    "flex items-center justify-between rounded-2xl border-2 px-3 py-2",
                    isOffline
                      ? "border-dashed border-[#e0326a] bg-[#fff0f5] opacity-80"
                      : isRoundWinner
                        ? "border-[#4fc924] bg-[#ecffd9]"
                        : "border-[#d8cfa3] bg-[#fffdf0]",
                  ].join(" ")}
                >
                  <div className="flex items-center gap-2">
                    <AvatarBadge avatar={p.avatar} size="sm" offline={isOffline} />
                    <span className="text-sm font-extrabold text-[#3d2940]">{p.nickname}</span>
                    {isOffline && (
                      <span className="rounded-md bg-[#ffd4e2] px-1.5 py-0.5 text-[10px] font-extrabold text-[#b82052]">
                        Offline
                      </span>
                    )}
                  </div>
                  <span className="font-display rounded-full bg-[#ffe694] px-2.5 py-0.5 text-xs font-bold text-[#5c1632]">
                    {p.score} / {view.config.targetPoints}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2">
            {remainingSec !== null && (
              <span className="text-xs font-extrabold text-[#6e6049]">
                Ronde berikutnya otomatis dalam {remainingSec} detik...
              </span>
            )}
            {isHost && (
              <GameButton
                variant="yellow"
                size="md"
                fullWidth
                onClick={() => onAction("NEXT_ROUND", {})}
              >
                <ArrowRightIcon className="h-5 w-5" />
                Lanjut Ronde {view.round + 1} Sekarang
              </GameButton>
            )}
          </div>
        </GamePanel>
      </div>
    );
  }

  /* 3. FASE PLAYING */
  const recentGuesses = [...view.guesses].reverse();

  return (
    <div className="mx-auto w-full max-w-xl space-y-3">
      <GamePanel title={`Ronde ${view.round} · Wordspam`} ribbonColor="cyan">
        {/* Mode & Target Info Strip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] px-3 py-1.5 text-xs font-extrabold text-[#5c1632]">
          <span className="inline-flex items-center gap-1">
            {view.config.mode === "reveal" ? (
              <EyeIcon className="h-3.5 w-3.5" />
            ) : (
              <ShuffleIcon className="h-3.5 w-3.5" />
            )}
            Mode {view.config.mode === "reveal" ? "Reveal" : "Anagram"}
          </span>
          <span className="inline-flex items-center gap-1">
            <TrophyIcon className="h-3.5 w-3.5 text-[#d47a00]" />
            Target {view.config.targetPoints} Poin
          </span>
          <span>{view.wordLength} Huruf</span>
        </div>

        {/* Scoreboard Chips */}
        <div className="mb-3.5 flex flex-wrap justify-center gap-1.5">
          {sortedByScore.map((p) => {
            const isOffline = onlineById?.[p.id] === false;
            const isMe = p.id === view.me.id;
            return (
              <div
                key={p.id}
                title={isOffline ? `${p.nickname} sedang offline` : undefined}
                className={[
                  "inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-extrabold transition",
                  isOffline
                    ? "border-dashed border-[#e0326a] bg-[#fff0f5] text-[#9b1342] opacity-80"
                    : isMe
                      ? "border-[#e0326a] bg-[#ffe694] text-[#5c1632] shadow-sm"
                      : "border-[#d8cfa3] bg-[#fffdf0] text-[#4e3e4d]",
                ].join(" ")}
              >
                <AvatarBadge avatar={p.avatar} size="xs" offline={isOffline} />
                <span>{p.nickname}</span>
                {isOffline && (
                  <span className="rounded-full bg-[#ffd4e2] px-1.5 py-0.2 text-[9px] font-extrabold text-[#b82052]">
                    Offline
                  </span>
                )}
                <span
                  className={[
                    "rounded-full px-1.5 py-0.2 text-[10px]",
                    p.score < 0 ? "bg-[#ffd4e2] text-[#b82052]" : "bg-black/10 text-inherit",
                  ].join(" ")}
                >
                  {p.score}
                </span>
              </div>
            );
          })}
        </div>

        {/* Word Clue Display */}
        <div className="mb-3.5 rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] px-2.5 py-4">
          {view.config.mode === "reveal" ? (
            <>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {view.slots.map((ch, idx) => (
                  <motion.span
                    key={`${view.round}-${idx}-${ch ?? "blank"}`}
                    initial={ch ? { scale: 0.65, rotate: -6 } : false}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 460, damping: 20 }}
                    className={[
                      "font-display flex h-11 w-9 items-center justify-center rounded-xl border-2 text-2xl font-bold sm:h-12 sm:w-11 sm:text-3xl",
                      ch
                        ? "border-[#4fc924] bg-[#dff9d8] text-[#144a1f] shadow-[0_3px_0_#3ba618]"
                        : "border-[#cfc595] bg-[#fffdf0] text-[#b4a77d]",
                    ].join(" ")}
                  >
                    {ch ?? "_"}
                  </motion.span>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs font-extrabold text-[#6e6049]">
                <span>
                  Terbuka: {view.revealedCount}/{view.wordLength} huruf
                </span>
                {remainingSec !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ebe4be] px-2.5 py-0.5 text-[#5c1632]">
                    <ClockIcon className="h-3.5 w-3.5" />
                    {view.revealedCount < view.wordLength
                      ? `Huruf berikut: ${remainingSec}d`
                      : `Waktu sisa: ${remainingSec}d`}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {view.scrambledLetters.map((ch, idx) => (
                  <motion.span
                    key={`${view.round}-${view.scrambledLetters.join("")}-${idx}-${ch}`}
                    initial={{ scale: 0.78, y: -5 }}
                    animate={{ scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 460, damping: 22 }}
                    className="font-display flex h-11 w-9 items-center justify-center rounded-xl border-2 border-[#e0a214] bg-[#ffe694] text-2xl font-bold text-[#5c1632] shadow-[0_3px_0_#c78800] sm:h-12 sm:w-11 sm:text-3xl"
                  >
                    {ch}
                  </motion.span>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Feedback Banner (Duplicate Penalty / Self Repeat) */}
        <AnimatePresence mode="wait">
          {feedback && (
            <motion.div
              key={feedback.key}
              initial={{ opacity: 0, y: -6, x: feedback.tone === "penalty" ? -6 : 0 }}
              animate={{
                opacity: 1,
                y: 0,
                x: feedback.tone === "penalty" ? [0, -6, 6, -4, 4, 0] : 0,
              }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              className={[
                "mb-3 flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2 text-center text-xs font-extrabold",
                feedback.tone === "penalty"
                  ? "border-[#e0326a] bg-[#ffe0eb] text-[#8a123b]"
                  : "border-[#e0a214] bg-[#fff4cc] text-[#6b4700]",
              ].join(" ")}
            >
              <AlertTriangleIcon className="h-4 w-4 shrink-0" />
              <span>{feedback.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Rapid Spam Guess Input */}
        <form onSubmit={handleSubmitGuess} className="mb-3 flex gap-2">
          <input
            ref={inputRef}
            type="text"
            maxLength={32}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Spam tebakan kata di sini..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="min-w-0 flex-1 rounded-2xl border-2 border-[#cfc595] bg-[#fffdf0] px-3.5 py-2.5 text-base font-extrabold uppercase tracking-wider text-[#3d2940] outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-[#9c8e6e] focus:border-[#17a3db]"
          />
          <GameButton type="submit" variant="yellow" size="md" className="shrink-0 px-4">
            <SendIcon className="h-4 w-4" />
            Kirim
          </GameButton>
        </form>

        {/* Scoring Reminder + Host Skip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-[#6e6049]">
          <span>
            Benar <strong className="text-[#1a662b]">+10 poin</strong> · Sama dengan tebakan lawan{" "}
            <strong className="text-[#c72258]">-3 poin</strong>
          </span>
          {isHost && (
            <button
              type="button"
              onClick={() => onAction("SKIP_WORD", {})}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#d8cfa3] bg-[#ebe4be] px-2 py-0.5 text-[11px] font-extrabold text-[#5c1632] transition hover:bg-[#e1d8aa]"
            >
              <SkipForwardIcon className="h-3 w-3" />
              Lewati Kata
            </button>
          )}
        </div>

        {/* Live Round Guess Feed */}
        <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wide text-[#6e6049]">
            <span>Tebakan Ronde Ini</span>
            <span>{view.guesses.length} kata</span>
          </div>

          {recentGuesses.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#c8bf94] bg-[#f7f2d7] py-4 text-center text-xs font-bold text-[#8a7d63]">
              Belum ada tebakan. Langsung ketik dan spam kata sebanyak mungkin!
            </div>
          ) : (
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-0.5">
              {recentGuesses.map((g) => {
                const isPenalty = g.kind === "duplicate_penalty";
                const isCorrect = g.kind === "correct";
                const isMeGuess = g.playerId === view.me.id;
                return (
                  <div
                    key={g.id}
                    className={[
                      "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold",
                      isPenalty
                        ? "border-[#f09bb7] bg-[#ffe8f0] text-[#8a123b]"
                        : isCorrect
                          ? "border-[#78d465] bg-[#ecffd9] text-[#144a1f]"
                          : "border-[#d8cfa3] bg-[#fffdf0] text-[#3d2940]",
                    ].join(" ")}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-display truncate text-sm tracking-wider">
                        {g.word}
                      </span>
                      <span className="truncate text-[11px] font-bold opacity-75">
                        oleh {g.nickname}
                        {isMeGuess ? " (Kamu)" : ""}
                      </span>
                    </div>

                    {isPenalty ? (
                      <span className="shrink-0 rounded-full bg-[#e0326a] px-2 py-0.5 text-[10px] font-extrabold text-white">
                        -3 · milik {g.originalOwnerName}
                      </span>
                    ) : isCorrect ? (
                      <span className="shrink-0 rounded-full bg-[#4fc924] px-2 py-0.5 text-[10px] font-extrabold text-white">
                        +10
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </GamePanel>
    </div>
  );
}
