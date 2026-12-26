import {
  ELIMINATION_REVEAL_DURATION_MS,
  NO_ELIMINATION_REVEAL_DURATION_MS,
  SKIP_VOTE_TARGET,
  type UndercoverPlayerView,
  type UndercoverRole,
} from "@gemoji/game-undercover";
import {
  CheckIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  MessageSquareTextIcon,
  PenLineIcon,
  PlayIcon,
  RotateCcwIcon,
  SendIcon,
  SkipForwardIcon,
  SkullIcon,
  SparklesIcon,
  TrophyIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { AvatarBadge, GameButton, GameModal, GamePanel } from "../../components/game-ui";

interface UndercoverBoardProps {
  view: UndercoverPlayerView;
  isHost: boolean;
  remainingSec: number | null;
  onlineById?: Record<string, boolean>;
  onAction: (actionType: string, data: unknown) => void;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

const ROLE_BADGE: Record<UndercoverRole, { label: string; cls: string }> = {
  citizen: { label: "Citizen", cls: "bg-[#dff9d8] text-[#1a662b] border-[#78d465]" },
  undercover: { label: "Undercover", cls: "bg-[#ffe0eb] text-[#b81d52] border-[#f26b99]" },
  mr_blank: { label: "Mr. Blank", cls: "bg-[#ebe0ff] text-[#5828b5] border-[#a982f5]" },
};

export function UndercoverBoard({
  view,
  isHost,
  remainingSec,
  onlineById,
  onAction,
  onPlayAgain,
  onReturnLobby,
}: UndercoverBoardProps) {
  const [peekWord, setPeekWord] = useState(false);
  const activePeekPointerIdRef = useRef<number | null>(null);
  const [clueInput, setClueInput] = useState("");
  const [mrBlankGuess, setMrBlankGuess] = useState("");

  // Custom word form state (1 pair per player)
  const [pairA, setPairA] = useState("");
  const [pairB, setPairB] = useState("");
  const [customErr, setCustomErr] = useState<string | null>(null);

  const playerById = new Map(view.players.map((p) => [p.id, p]));
  const alivePlayers = view.players.filter((p) => p.alive);

  const releasePeek = useCallback(() => {
    activePeekPointerIdRef.current = null;
    setPeekWord(false);
  }, []);

  // Always close peek overlay on any phase / round transition so unmounting the hold button never leaves it stuck open
  useEffect(() => {
    releasePeek();
  }, [view.phase, view.round, view.matchRound, releasePeek]);

  // Global safety-net listeners while holding peek so missed button pointerup/touchend on mobile/desktop can never lock it open
  useEffect(() => {
    if (!peekWord) return;
    const onWindowPointerEnd = (e: globalThis.PointerEvent) => {
      if (activePeekPointerIdRef.current === null || e.pointerId === activePeekPointerIdRef.current) {
        releasePeek();
      }
    };
    const onWindowTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) releasePeek();
    };
    const onVisibilityChange = () => {
      if (document.hidden) releasePeek();
    };
    window.addEventListener("pointerup", onWindowPointerEnd, true);
    window.addEventListener("pointercancel", onWindowPointerEnd, true);
    window.addEventListener("mouseup", releasePeek, true);
    window.addEventListener("touchend", onWindowTouchEnd, true);
    window.addEventListener("touchcancel", releasePeek, true);
    window.addEventListener("blur", releasePeek);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pointerup", onWindowPointerEnd, true);
      window.removeEventListener("pointercancel", onWindowPointerEnd, true);
      window.removeEventListener("mouseup", releasePeek, true);
      window.removeEventListener("touchend", onWindowTouchEnd, true);
      window.removeEventListener("touchcancel", releasePeek, true);
      window.removeEventListener("blur", releasePeek);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [peekWord, releasePeek]);

  const holdPeekHandlers = {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      activePeekPointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture isn't available for this input event
      }
      setPeekWord(true);
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      if (activePeekPointerIdRef.current === null || e.pointerId === activePeekPointerIdRef.current) {
        releasePeek();
      }
    },
    onPointerCancel: releasePeek,
    onLostPointerCapture: releasePeek,
    onBlur: releasePeek,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      releasePeek();
    },
    style: { WebkitTouchCallout: "none", WebkitUserSelect: "none" } as const,
  };

  const eliminatedCitizen = view.players.filter(
    (p) => !p.alive && p.revealedRole === "citizen",
  ).length;
  const eliminatedUndercover = view.players.filter(
    (p) => !p.alive && p.revealedRole === "undercover",
  ).length;
  const eliminatedMrBlank = view.players.filter(
    (p) => !p.alive && p.revealedRole === "mr_blank",
  ).length;

  const remainingCitizen = Math.max(0, view.roleSummary.citizen - eliminatedCitizen);
  const remainingUndercover = Math.max(0, view.roleSummary.undercover - eliminatedUndercover);
  const remainingMrBlank = Math.max(0, view.roleSummary.mrBlank - eliminatedMrBlank);

  const roleSummaryStrip = (
    <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5">
      <span
        className={[
          "font-display rounded-full border-2 border-[#78d465] bg-[#dff9d8] px-2.5 py-0.5 text-xs font-bold text-[#1a662b]",
          remainingCitizen === 0 ? "opacity-55 line-through" : "",
        ].join(" ")}
      >
        {remainingCitizen}/{view.roleSummary.citizen} Citizen
      </span>
      {view.roleSummary.undercover > 0 && (
        <span
          className={[
            "font-display rounded-full border-2 border-[#f26b99] bg-[#ffe0eb] px-2.5 py-0.5 text-xs font-bold text-[#b81d52]",
            remainingUndercover === 0 ? "opacity-55 line-through" : "",
          ].join(" ")}
        >
          {remainingUndercover}/{view.roleSummary.undercover} Undercover
        </span>
      )}
      {view.roleSummary.mrBlank > 0 && (
        <span
          className={[
            "font-display rounded-full border-2 border-[#a982f5] bg-[#ebe0ff] px-2.5 py-0.5 text-xs font-bold text-[#5828b5]",
            remainingMrBlank === 0 ? "opacity-55 line-through" : "",
          ].join(" ")}
        >
          {remainingMrBlank}/{view.roleSummary.mrBlank} Mr. Blank
        </span>
      )}
    </div>
  );

  const handleSubmitCustomWords = () => {
    const wordA = pairA.trim();
    const wordB = pairB.trim();

    if (!wordA || !wordB) {
      setCustomErr("Kedua kolom pasangan kata wajib diisi.");
      return;
    }
    if (wordA.toLowerCase() === wordB.toLowerCase()) {
      setCustomErr("Kedua kata dalam satu pasangan tidak boleh sama.");
      return;
    }

    setCustomErr(null);
    onAction("SUBMIT_CUSTOM_WORDS", {
      pairs: [{ wordA, wordB }],
    });
  };

  const handleSendClue = () => {
    const clean = clueInput.trim();
    if (!clean) return;
    onAction("SUBMIT_CLUE", { clue: clean });
    setClueInput("");
  };

  const handleMrBlankGuess = () => {
    const clean = mrBlankGuess.trim();
    if (!clean) return;
    onAction("SUBMIT_MR_BLANK_GUESS", { guess: clean });
    setMrBlankGuess("");
  };

  /* 1. FASE SUBMIT CUSTOM WORDS (1 pasang/pemain) */
  if (view.phase === "SUBMIT_CUSTOM_WORDS") {
    const submittedCount = view.submittedCustomWordPlayerIds.length;
    return (
      <div className="mx-auto w-full max-w-xl">
        <GamePanel title="Tulis 1 Pasang Kata" ribbonColor="purple">
          <p className="mb-4 text-center text-sm font-bold text-[#6e6049]">
            Tiap pemain menyumbang <strong>1 pasang kata mirip</strong>. Semua pasangan akan diacak
            dan dipakai bergantian sampai habis!
          </p>

          {view.me.hasSubmittedCustomWords ? (
            <div className="mb-4 rounded-2xl border-2 border-[#64cf36] bg-[#ebffd9] p-4 text-center">
              <div className="font-display text-lg font-bold text-[#1d6321]">
                Pasangan Katamu Sudah Masuk!
              </div>
              <p className="mt-1 text-xs font-bold text-[#357a3a]">
                Menunggu pemain lain selesai mengisi ({submittedCount}/{view.players.length})...
              </p>
            </div>
          ) : (
            <div className="mb-4 space-y-3">
              <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] p-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5c1632]">
                  <PenLineIcon className="h-3.5 w-3.5" /> Pasangan Kata Mirip
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    autoFocus
                    placeholder="Kata 1 (mis. Kopi)"
                    value={pairA}
                    onChange={(e) => setPairA(e.target.value)}
                    className="rounded-xl border-2 border-[#cfc595] bg-[#fffdf0] px-3 py-2.5 text-sm font-bold text-[#3d2940] outline-none focus:border-[#7442e8]"
                  />
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Kata 2 (mis. Teh)"
                    value={pairB}
                    onChange={(e) => setPairB(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSubmitCustomWords();
                    }}
                    className="rounded-xl border-2 border-[#cfc595] bg-[#fffdf0] px-3 py-2.5 text-sm font-bold text-[#3d2940] outline-none focus:border-[#7442e8]"
                  />
                </div>
              </div>

              {customErr && (
                <div className="rounded-xl border-2 border-[#e0326a] bg-[#ffe3ec] px-3 py-2 text-center text-xs font-extrabold text-[#9b1342]">
                  {customErr}
                </div>
              )}

              <GameButton variant="yellow" size="md" fullWidth onClick={handleSubmitCustomWords}>
                <SendIcon className="h-5 w-5" />
                Kirim Pasangan Kata!
              </GameButton>
            </div>
          )}

          {/* Progress Chips */}
          <div className="flex flex-wrap justify-center gap-2">
            {view.players.map((p) => {
              const done = view.submittedCustomWordPlayerIds.includes(p.id);
              const isOffline = onlineById?.[p.id] === false;
              return (
                <div
                  key={p.id}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-extrabold",
                    isOffline
                      ? "border-dashed border-[#e0326a] bg-[#fff0f5] text-[#9b1342] opacity-80"
                      : done
                        ? "border-[#64cf36] bg-[#ebffd9] text-[#1d6321]"
                        : "border-[#d8cfa3] bg-[#fffdf0] text-[#7a6d54]",
                  ].join(" ")}
                >
                  <AvatarBadge avatar={p.avatar} size="xs" offline={isOffline} />
                  <span>{p.nickname}</span>
                  {done && <CheckIcon className="h-3.5 w-3.5 stroke-[3]" />}
                </div>
              );
            })}
          </div>
        </GamePanel>
      </div>
    );
  }

  /* 2. FASE REVEAL WORD */
  if (view.phase === "REVEAL_WORD") {
    const readyCount = view.players.filter((p) => p.ready).length;
    const isMrBlank = view.me.knownRole === "mr_blank";

    return (
      <div className="mx-auto w-full max-w-md">
        <GamePanel title="Kartu Rahasiamu" ribbonColor="pink">
          {roleSummaryStrip}
          {view.config.wordMode === "custom" && (
            <div className="mb-3 text-center text-xs font-extrabold text-[#6540bb]">
              Mode Custom Word · Sisa pool setelah ronde ini: {view.customPoolRemaining} pasang
            </div>
          )}

          {/* Hold-to-Peek Secret Card */}
          <button
            type="button"
            {...holdPeekHandlers}
            className={[
              "mb-5 flex h-52 w-full cursor-pointer select-none touch-none flex-col items-center justify-center rounded-3xl border-4 p-5 text-center transition-colors duration-150",
              peekWord
                ? "border-[#e0326a] bg-[#fffef4] shadow-[0_8px_0_#e0326a]"
                : "border-[#6540bb] bg-gradient-to-b from-[#8b5cf6] to-[#6540bb] text-white shadow-[0_8px_0_#43258c]",
            ].join(" ")}
          >
            {!peekWord ? (
              <>
                <EyeIcon className="mb-2 h-10 w-10" />
                <div className="font-display text-2xl font-bold">Tahan untuk Intip Kata</div>
                <p className="mt-1 text-xs font-bold text-white/85">
                  Pastikan layar tidak terlihat oleh teman di sebelahmu!
                </p>
              </>
            ) : (
              <>
                {view.me.knownRole && (
                  <span
                    className={`font-display mb-2 rounded-full border-2 px-3 py-0.5 text-xs font-bold ${ROLE_BADGE[view.me.knownRole].cls}`}
                  >
                    {ROLE_BADGE[view.me.knownRole].label}
                  </span>
                )}

                {isMrBlank ? (
                  <>
                    <div className="font-display text-2xl font-bold text-[#5828b5]">
                      Kamu adalah Mr. Blank!
                    </div>
                    <p className="mt-1 text-xs font-bold text-[#6e6049]">
                      Kamu tidak mendapat kata.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#8a7d63]">
                      Kata Rahasiamu
                    </div>
                    <div className="font-display mt-1 text-4xl font-bold text-[#3d2940]">
                      {view.me.word}
                    </div>
                  </>
                )}
              </>
            )}
          </button>

          <GameButton
            variant={view.me.ready ? "white" : "green"}
            size="lg"
            fullWidth
            disabled={view.me.ready}
            onClick={() => onAction("MARK_READY", {})}
          >
            <CheckIcon className="h-6 w-6 stroke-[3]" />
            {view.me.ready ? `Menunggu (${readyCount}/${view.players.length})` : "Saya Siap!"}
          </GameButton>

          {/* Ready status chips */}
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {view.players.map((p) => {
              const isOffline = onlineById?.[p.id] === false;
              return (
                <span
                  key={p.id}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-extrabold",
                    isOffline
                      ? "border-dashed border-[#e0326a] bg-[#fff0f5] text-[#9b1342] opacity-80"
                      : p.ready
                        ? "border-[#5ac92e] bg-[#ebffd9] text-[#1c6622]"
                        : "border-[#d8cfa3] bg-[#ebe4be] text-[#7a6d54]",
                  ].join(" ")}
                >
                  <AvatarBadge avatar={p.avatar} size="xs" offline={isOffline} />
                  <span>
                    {p.nickname} {p.ready ? "✓" : "..."}
                  </span>
                </span>
              );
            })}
          </div>
        </GamePanel>
      </div>
    );
  }

  /* 3. FASE CLUE ROUND */
  if (view.phase === "CLUE_ROUND") {
    const isMyTurn = view.currentTurnPlayerId === view.me.id;
    const activeTurnPlayer = view.currentTurnPlayerId
      ? playerById.get(view.currentTurnPlayerId)
      : null;
    const roundClues = view.clues.filter((c) => c.round === view.round);
    const pastClues = view.clues.filter((c) => c.round < view.round);

    return (
      <div className="mx-auto w-full max-w-xl space-y-4">
        <GamePanel title={`Ronde ${view.round} · Beri Clue`} ribbonColor="cyan">
          {roleSummaryStrip}
          {/* Quick Peek My Word Bar */}
          <div className="relative mb-3 flex items-center justify-between overflow-hidden rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] px-3 py-2">
            <div className="text-xs font-extrabold text-[#6e6049]">
              Lupa kata rahasiamu?
            </div>
            <button
              type="button"
              {...holdPeekHandlers}
              className="font-display inline-flex cursor-pointer select-none touch-none items-center gap-1 rounded-xl bg-[#fffdf0] px-2.5 py-1 text-xs font-bold text-[#5c1632] shadow-sm"
            >
              {peekWord ? <EyeOffIcon className="h-3.5 w-3.5" /> : <EyeIcon className="h-3.5 w-3.5" />}
              Tahan Intip
            </button>

            {peekWord && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-[#fffdf0] px-3 text-center">
                {view.me.knownRole === "mr_blank" ? (
                  <span className="font-display text-lg font-bold text-[#5828b5]">
                    Mr. Blank (Tanpa Kata)
                  </span>
                ) : (
                  <span className="font-display text-xl font-bold text-[#3d2940]">
                    {view.me.word}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Turn Order Strip */}
          <div className="mb-4 flex flex-wrap gap-1.5">
            {view.turnOrder.map((pid, idx) => {
              const p = playerById.get(pid);
              if (!p) return null;
              const isOffline = onlineById?.[pid] === false;
              const isCurrent = pid === view.currentTurnPlayerId;
              const hasClue = roundClues.some((c) => c.playerId === pid);
              return (
                <div
                  key={pid}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-extrabold transition",
                    isOffline
                      ? "border-dashed border-[#e0326a] bg-[#fff0f5] text-[#9b1342] opacity-80"
                      : isCurrent
                        ? "scale-105 border-[#e0326a] bg-[#ffe694] text-[#5c1632] shadow"
                        : hasClue
                          ? "border-[#64cf36] bg-[#ebffd9] text-[#1d6321]"
                          : "border-[#d8cfa3] bg-[#fffdf0] text-[#7a6d54]",
                  ].join(" ")}
                >
                  <AvatarBadge avatar={p.avatar} size="xs" offline={isOffline} />
                  <span className="opacity-65">{idx + 1}.</span>
                  <span>{p.nickname}</span>
                  {hasClue && <CheckIcon className="h-3.5 w-3.5 stroke-[3]" />}
                </div>
              );
            })}
          </div>

          {/* Active Turn Box */}
          {isMyTurn ? (
            <div className="mb-4 rounded-2xl border-3 border-[#e0326a] bg-[#fff7d6] p-3.5">
              <div className="font-display mb-2 flex items-center justify-between text-base font-bold text-[#5c1632]">
                <span>Giliranmu Memberi Clue!</span>
                {remainingSec !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#e0326a] px-2.5 py-0.5 text-xs text-white">
                    <ClockIcon className="h-3.5 w-3.5" /> {remainingSec}d
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={120}
                  autoFocus
                  placeholder="Ketik 1 clue singkat tanpa sebut kata aslinya..."
                  value={clueInput}
                  onChange={(e) => setClueInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSendClue();
                  }}
                  className="flex-1 rounded-xl border-2 border-[#cfc595] bg-[#fffdf0] px-3 py-2 text-sm font-bold text-[#3d2940] outline-none focus:border-[#e0326a]"
                />
                <GameButton
                  variant="yellow"
                  size="sm"
                  disabled={!clueInput.trim()}
                  onClick={handleSendClue}
                >
                  <SendIcon className="h-4 w-4" />
                  Kirim
                </GameButton>
              </div>
            </div>
          ) : (
            <div className="mb-4 rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] px-4 py-3 text-center text-sm font-extrabold text-[#5c4e3d]">
              Menunggu <strong>{activeTurnPlayer?.nickname ?? "..."}</strong> mengetik clue
              {remainingSec !== null ? ` (${remainingSec}d)` : ""}...
            </div>
          )}

          {/* Clues Submitted This Round */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#786b51]">
              <MessageSquareTextIcon className="h-3.5 w-3.5" /> Clue Ronde {view.round}
            </div>
            {roundClues.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[#d8cfa3] py-4 text-center text-xs font-bold text-[#8a7d63]">
                Belum ada clue di ronde ini.
              </div>
            ) : (
              <div className="space-y-1.5">
                {roundClues.map((entry, i) => {
                  const p = playerById.get(entry.playerId);
                  return (
                    <div
                      key={`${entry.round}-${entry.playerId}-${i}`}
                      className="flex items-center gap-2.5 rounded-2xl border-2 border-[#d8cfa3] bg-[#fffdf0] px-3 py-2"
                    >
                      {p && <AvatarBadge avatar={p.avatar} size="sm" />}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-[#786b51]">
                          {p?.nickname ?? "Pemain"}
                        </div>
                        <div className="text-sm font-extrabold text-[#3d2940]">“{entry.clue}”</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {pastClues.length > 0 && (
              <details className="pt-2">
                <summary className="cursor-pointer text-xs font-extrabold text-[#6540bb]">
                  Lihat clue ronde sebelumnya ({pastClues.length})
                </summary>
                <div className="mt-2 space-y-1">
                  {pastClues.map((entry, i) => {
                    const p = playerById.get(entry.playerId);
                    return (
                      <div
                        key={`past-${i}`}
                        className="rounded-xl bg-[#ebe4be] px-3 py-1.5 text-xs font-bold text-[#5c4e3d]"
                      >
                        <span className="opacity-70">R{entry.round} · </span>
                        <strong>{p?.nickname}:</strong> “{entry.clue}”
                      </div>
                    );
                  })}
                </div>
              </details>
            )}
          </div>
        </GamePanel>
      </div>
    );
  }

  /* 4. FASE VOTING & ELIMINATION REVEAL MODAL */
  if (view.phase === "VOTING" || view.phase === "ELIMINATION_REVEAL") {
    const isReveal = view.phase === "ELIMINATION_REVEAL";
    const isOpen = view.config.voteMode === "open";
    const isFaceToFace = view.config.clueDurationSec === 0;
    const roundClues = view.clues.filter((c) => c.round === view.round);
    const isSkipSelected = view.me.myVote === SKIP_VOTE_TARGET;
    const skipVoters =
      isOpen && view.liveVotes
        ? Object.entries(view.liveVotes)
          .filter(([, target]) => target === SKIP_VOTE_TARGET)
          .map(([voterId]) => playerById.get(voterId))
          .filter(Boolean)
        : [];
    const unvotedAlivePlayers = alivePlayers.filter((p) => !view.votedPlayerIds.includes(p.id));
    const isLastVoterCountdown =
      !isReveal &&
      view.config.voteDuration === 0 &&
      remainingSec !== null &&
      unvotedAlivePlayers.length === 1;

    const elim = view.lastElimination;
    const eliminatedPlayer =
      elim?.eliminatedPlayerId ? playerById.get(elim.eliminatedPlayerId) ?? null : null;
    const eliminatedRoleMeta = elim?.eliminatedRole ? ROLE_BADGE[elim.eliminatedRole] : null;
    const revealRibbonColor =
      elim?.reason === "voted"
        ? elim.eliminatedRole === "undercover"
          ? "pink"
          : elim.eliminatedRole === "mr_blank"
            ? "purple"
            : "cyan"
        : "cyan";
    const revealDurationSec =
      elim?.reason === "voted"
        ? ELIMINATION_REVEAL_DURATION_MS / 1000
        : NO_ELIMINATION_REVEAL_DURATION_MS / 1000;

    return (
      <div className="mx-auto w-full max-w-xl">
        <GamePanel title={`Ronde ${view.round} · Voting`} ribbonColor="pink">
          {roleSummaryStrip}

          {/* 30-second countdown alert when unlimited timer waits on 1 last voter */}
          {isLastVoterCountdown && (
            <div
              className={[
                "mb-3 flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2 text-center text-xs font-extrabold shadow-sm",
                remainingSec <= 10
                  ? "animate-pulse border-[#e0326a] bg-[#ffe3ec] text-[#9b1342]"
                  : "border-[#f0932b] bg-[#fff3cc] text-[#7c3f00]",
              ].join(" ")}
            >
              <ClockIcon className="h-4 w-4 shrink-0" />
              <span>
                Tinggal <strong>{unvotedAlivePlayers[0]!.nickname}</strong> belum vote · Sisa{" "}
                <strong>{remainingSec} detik</strong>
              </span>
            </div>
          )}

          {/* Quick Peek & Speaking Order when playing face-to-face (clueDurationSec = 0) */}
          {isFaceToFace && (
            <div className="relative mb-3 overflow-hidden rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-[#6e6049]">
                    Lupa kata rahasiamu?
                  </div>
                  <button
                    type="button"
                    {...holdPeekHandlers}
                    className="font-display inline-flex cursor-pointer select-none touch-none items-center gap-1 rounded-xl border border-[#d8cfa3] bg-[#fffdf0] px-2.5 py-1 text-xs font-bold text-[#5c1632]"
                  >
                    {peekWord ? <EyeOffIcon className="h-3.5 w-3.5" /> : <EyeIcon className="h-3.5 w-3.5" />}
                    Intip
                  </button>
                </div>
                {view.turnOrder.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 text-[11px] font-extrabold text-[#786b51]">
                    <span>Urutan bicara:</span>
                    {view.turnOrder.map((pid) => {
                      const p = playerById.get(pid);
                      if (!p) return null;
                      return (
                        <span
                          key={pid}
                          className="rounded-full bg-[#ebe4be] px-2 py-0.5 text-[#3d2940]"
                        >
                          {p.nickname}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {peekWord && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center rounded-2xl bg-[#fffdf0] px-4 text-center">
                  {view.me.knownRole === "mr_blank" ? (
                    <div className="font-display text-2xl font-bold text-[#5828b5]">
                      Mr. Blank (Tanpa Kata)
                    </div>
                  ) : (
                    <>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8a7d63]">
                        Kata Rahasiamu
                      </div>
                      <div className="font-display text-2xl font-bold text-[#3d2940]">
                        {view.me.word}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Candidate Cards */}
          <div className="space-y-1">
            {alivePlayers.map((p) => {
              const isMe = p.id === view.me.id;
              const isSelected = view.me.myVote === p.id;
              const clue = roundClues.find((c) => c.playerId === p.id)?.clue;
              const hasVoted = view.votedPlayerIds.includes(p.id);
              const votersForCandidate =
                isOpen && view.liveVotes
                  ? Object.entries(view.liveVotes)
                    .filter(([, target]) => target === p.id)
                    .map(([voterId]) => playerById.get(voterId))
                    .filter(Boolean)
                  : [];

              const isOffline = onlineById?.[p.id] === false;

              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!view.me.alive || isReveal}
                  onClick={() => onAction("CAST_VOTE", { targetPlayerId: p.id })}
                  className={[
                    "flex w-full flex-col gap-2 rounded-2xl border-3 p-2 text-left transition",
                    isSelected
                      ? "border-[#e0326a] bg-[#ffe3ec] shadow-[0_4px_0_#e0326a]"
                      : isOffline
                        ? "border-dashed border-[#e0326a] bg-[#fff0f5] opacity-80"
                        : "border-[#d8cfa3] bg-[#fffdf0] hover:border-[#f0932b]",
                    !view.me.alive || isReveal ? "cursor-default opacity-80" : "cursor-pointer",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AvatarBadge avatar={p.avatar} size="md" offline={onlineById?.[p.id] === false} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-base font-extrabold text-[#3d2940]">
                          <span className="truncate">{p.nickname}</span>
                          {isMe && (
                            <span className="shrink-0 rounded-md bg-[#ebe4be] px-1.5 py-0.5 text-[10px] text-[#786b51]">
                              Kamu
                            </span>
                          )}
                          {isOffline && (
                            <span className="shrink-0 rounded-md bg-[#ffd4e2] px-1.5 py-0.5 text-[10px] font-extrabold text-[#b82052]">
                              Offline
                            </span>
                          )}
                        </div>
                        {clue && (
                          <div className="truncate text-xs font-bold text-[#786b51]">
                            Clue: “{clue}”
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {hasVoted && (
                        <span className="rounded-full bg-[#dff9d8] px-2 py-0.5 text-[10px] font-extrabold text-[#1c6622]">
                          Sudah vote
                        </span>
                      )}
                      {isSelected && (
                        <span className="font-display rounded-full bg-[#e0326a] px-2.5 py-1 text-xs font-bold text-white">
                          Dipilih ✓
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Open Vote Mode: show live voters under candidate */}
                  {isOpen && votersForCandidate.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 border-t border-[#e8dfb6] pt-2">
                      <span className="text-[11px] font-extrabold text-[#b82052]">
                        Voter ({votersForCandidate.length}):
                      </span>
                      {votersForCandidate.map((voter) => (
                        <span
                          key={voter!.id}
                          className="rounded-full bg-[#fff2cc] px-2 py-0.5 text-[11px] font-extrabold text-[#5c1632]"
                        >
                          {voter!.nickname}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}

            {/* Skip Vote Option */}
            <button
              type="button"
              disabled={!view.me.alive || isReveal}
              onClick={() => onAction("CAST_VOTE", { targetPlayerId: SKIP_VOTE_TARGET })}
              className={[
                "flex w-full flex-col gap-2 rounded-2xl border-3 border-dashed p-2 text-left transition",
                isSkipSelected
                  ? "border-[#17a3db] bg-[#e6f9ff] shadow-[0_4px_0_#17a3db]"
                  : "border-[#c8bf94] bg-[#ebe4be] hover:border-[#17a3db] hover:bg-[#f2f9fc]",
                !view.me.alive || isReveal ? "cursor-default opacity-70" : "cursor-pointer",
              ].join(" ")}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-gradient-to-b from-[#53ecff] to-[#1199e8] text-white shadow-sm">
                    <SkipForwardIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="font-display text-base font-bold text-[#1c3554]">
                      Skip Voting
                    </div>
                  </div>
                </div>

                {isSkipSelected && (
                  <span className="font-display shrink-0 rounded-full bg-[#17a3db] px-2.5 py-1 text-xs font-bold text-white">
                    Dipilih ✓
                  </span>
                )}
              </div>

              {isOpen && skipVoters.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 border-t border-[#d6e7f0] pt-2">
                  <span className="text-[11px] font-extrabold text-[#126996]">
                    Voter ({skipVoters.length}):
                  </span>
                  {skipVoters.map((voter) => (
                    <span
                      key={voter!.id}
                      className="rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#1c3554]"
                    >
                      {voter!.nickname}
                    </span>
                  ))}
                </div>
              )}
            </button>
          </div>

          {/* Eliminated Players Section (Separated at Bottom) */}
          {(() => {
            const eliminatedPlayers = view.players.filter((p) => !p.alive);
            if (eliminatedPlayers.length === 0) return null;
            return (
              <div className="mt-4">
                <div className="mb-2 flex items-center gap-2">
                  <div className="h-px flex-1 bg-[#cfc595]" />
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#8a7d63]">
                    <SkullIcon className="h-3.5 w-3.5" />
                    Tereliminasi ({eliminatedPlayers.length})
                  </span>
                  <div className="h-px flex-1 bg-[#cfc595]" />
                </div>

                <div className="space-y-1.5">
                  {eliminatedPlayers.map((p) => {
                    const roleMeta = p.revealedRole ? ROLE_BADGE[p.revealedRole] : null;
                    const isOffline = onlineById?.[p.id] === false;
                    return (
                      <div
                        key={p.id}
                        className={[
                          "flex items-center justify-between gap-2 rounded-2xl border-2 px-2.5 py-2 opacity-70",
                          isOffline
                            ? "border-dashed border-[#e0326a] bg-[#fff0f5]"
                            : "border-[#d8cfa3] bg-[#ebe4be]",
                        ].join(" ")}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <AvatarBadge avatar={p.avatar} size="sm" dimmed offline={isOffline} />
                          <div className="flex min-w-0 items-center gap-1.5 text-sm font-extrabold text-[#5c4e3d]">
                            <span className="truncate">{p.nickname}</span>
                            {p.id === view.me.id && (
                              <span className="shrink-0 rounded-md bg-[#dcd3a6] px-1.5 py-0.5 text-[10px] text-[#6e6049]">
                                Kamu
                              </span>
                            )}
                            {isOffline && (
                              <span className="shrink-0 rounded-md bg-[#ffd4e2] px-1.5 py-0.5 text-[10px] font-extrabold text-[#b82052]">
                                Offline
                              </span>
                            )}
                          </div>
                        </div>

                        {roleMeta && (
                          <span
                            className={`font-display shrink-0 rounded-full border-2 px-2 py-0.5 text-[11px] font-bold ${roleMeta.cls}`}
                          >
                            {roleMeta.label}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </GamePanel>

        {/* Vote Result / Role Reveal Modal before continuing */}
        <GameModal open={isReveal && Boolean(elim)}>
          <GamePanel
            title="Hasil Voting"
            ribbonColor={revealRibbonColor}
            className="w-full max-w-sm"
          >
            {elim?.reason === "voted" && eliminatedPlayer ? (
              <div className="space-y-4 text-center">
                <div className="flex flex-col items-center">
                  <div className="relative mb-2">
                    <AvatarBadge avatar={eliminatedPlayer.avatar} size="lg" />
                    <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#e0326a] text-white shadow">
                      <SkullIcon className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="font-display text-2xl font-bold text-[#3d2940]">
                    {eliminatedPlayer.nickname}
                  </div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#8a7d63]">
                    Tereliminasi di Ronde {elim.round}
                  </p>
                </div>

                {eliminatedRoleMeta && (
                  <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffdf0] px-4 py-3.5">
                    <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#786b51]">
                      Ternyata Role-nya Adalah
                    </div>
                    <span
                      className={`font-display inline-block rounded-full border-2 px-5 py-1.5 text-xl font-bold shadow-sm ${eliminatedRoleMeta.cls}`}
                    >
                      {eliminatedRoleMeta.label}
                    </span>
                  </div>
                )}

                <p className="text-xs font-extrabold text-[#6e6049]">
                  {elim.eliminatedRole === "mr_blank"
                    ? "Bersiap! Mr. Blank mendapat kesempatan menebak kata Citizen..."
                    : "Melanjutkan permainan..."}
                </p>

                <div className="h-2 overflow-hidden rounded-full bg-[#dcd3a6]">
                  <motion.div
                    key={`reveal-bar-${elim.round}-${elim.eliminatedPlayerId}`}
                    initial={{ scaleX: 1 }}
                    animate={{ scaleX: 0 }}
                    transition={{ duration: revealDurationSec, ease: "linear" }}
                    className="h-full origin-left rounded-full bg-gradient-to-r from-[#f65287] to-[#ffd42e]"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3.5 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-3 border-white bg-gradient-to-b from-[#53ecff] to-[#1199e8] text-white shadow">
                  <SkipForwardIcon className="h-7 w-7" />
                </div>
                <div>
                  <div className="font-display text-xl font-bold text-[#3d2940]">
                    {elim?.reason === "skipped"
                      ? "Voting Di-Skip!"
                      : elim?.reason === "tie"
                        ? "Hasil Voting Seri!"
                        : "Tidak Ada Suara Masuk"}
                  </div>
                  <p className="mt-1 text-xs font-bold text-[#6e6049]">
                    Tidak ada pemain yang tereliminasi. Lanjut ke ronde berikutnya...
                  </p>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-[#dcd3a6]">
                  <motion.div
                    key={`reveal-bar-${elim?.round}-${elim?.reason}`}
                    initial={{ scaleX: 1 }}
                    animate={{ scaleX: 0 }}
                    transition={{ duration: revealDurationSec, ease: "linear" }}
                    className="h-full origin-left rounded-full bg-gradient-to-r from-[#35d9f7] to-[#17a3db]"
                  />
                </div>
              </div>
            )}
          </GamePanel>
        </GameModal>
      </div>
    );
  }

  /* 5. FASE MR. BLANK GUESS */
  if (view.phase === "MR_BLANK_GUESS") {
    const isMeMrBlank = view.mrBlankGuessPlayerId === view.me.id;
    const mrBlankPlayer = view.mrBlankGuessPlayerId
      ? playerById.get(view.mrBlankGuessPlayerId)
      : null;

    return (
      <div className="mx-auto w-full max-w-md">
        <GamePanel title="Kesempatan Mr. Blank!" ribbonColor="purple">
          <div className="mb-4 text-center">
            <div className="mb-2 flex justify-center">
              {mrBlankPlayer && <AvatarBadge avatar={mrBlankPlayer.avatar} size="lg" />}
            </div>
            <div className="font-display text-xl font-bold text-[#5828b5]">
              {mrBlankPlayer?.nickname ?? "Pemain"} adalah Mr. Blank!
            </div>
            <p className="mt-1 text-sm font-bold text-[#6e6049]">
              Jika berhasil menebak <strong>kata Citizen</strong>, Mr. Blank langsung menang!
            </p>
            {remainingSec !== null && (
              <div className="font-display mt-2 inline-flex items-center gap-1 rounded-full bg-[#e0326a] px-3 py-1 text-sm font-bold text-white">
                <ClockIcon className="h-4 w-4" /> Sisa {remainingSec} detik
              </div>
            )}
          </div>

          {isMeMrBlank ? (
            <div className="space-y-3">
              <input
                type="text"
                maxLength={60}
                autoFocus
                placeholder="Ketik tebakan kata Citizen..."
                value={mrBlankGuess}
                onChange={(e) => setMrBlankGuess(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleMrBlankGuess();
                }}
                className="w-full rounded-2xl border-3 border-[#7442e8] bg-[#fffdf0] px-4 py-3 text-center text-lg font-extrabold text-[#3d2940] outline-none"
              />
              <GameButton
                variant="yellow"
                size="lg"
                fullWidth
                disabled={!mrBlankGuess.trim()}
                onClick={handleMrBlankGuess}
              >
                <SparklesIcon className="h-5 w-5" />
                Kunci Tebakan!
              </GameButton>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-dashed border-[#a982f5] bg-[#f4ecff] py-4 text-center text-sm font-extrabold text-[#5828b5]">
              Menunggu {mrBlankPlayer?.nickname ?? "Mr. Blank"} mengetik tebakannya...
            </div>
          )}
        </GamePanel>
      </div>
    );
  }

  /* 6. FASE GAME OVER */
  const winnerTeam = view.winner?.winnerTeam ?? "citizen";
  const winnerTitle =
    winnerTeam === "citizen"
      ? "Tim Citizen Menang!"
      : winnerTeam === "undercover"
        ? "Tim Undercover Menang!"
        : "Mr. Blank Menang!";

  return (
    <div className="mx-auto w-full max-w-xl">
      <GamePanel title={winnerTitle} ribbonColor="pink">
        <div className="mb-4 text-center">
          <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-gradient-to-b from-[#ffe259] to-[#f4900c] text-white shadow-lg">
            <TrophyIcon className="h-9 w-9" />
          </div>
          <p className="text-sm font-extrabold text-[#5c1632]">{view.winner?.reason}</p>
        </div>

        {/* Word Reveal Cards */}
        {view.revealSummary && (
          <div
            className={`mb-4 grid gap-2.5 ${view.revealSummary.undercoverWord ? "grid-cols-2" : "grid-cols-1"}`}
          >
            <div className="rounded-2xl border-2 border-[#78d465] bg-[#ecffd9] p-3 text-center">
              <div className="text-[11px] font-extrabold uppercase text-[#1a662b]">
                Kata Citizen
              </div>
              <div className="font-display text-xl font-bold text-[#144a1f]">
                {view.revealSummary.citizenWord ?? "-"}
              </div>
            </div>
            {view.revealSummary.undercoverWord && (
              <div className="rounded-2xl border-2 border-[#f26b99] bg-[#ffe3ec] p-3 text-center">
                <div className="text-[11px] font-extrabold uppercase text-[#b81d52]">
                  Kata Undercover
                </div>
                <div className="font-display text-xl font-bold text-[#7d1137]">
                  {view.revealSummary.undercoverWord}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Custom Word Pool Status */}
        {view.config.wordMode === "custom" && (
          <div className="mb-4 rounded-2xl border-2 border-[#a982f5] bg-[#f4ecff] px-3 py-2 text-center text-xs font-extrabold text-[#5828b5]">
            {view.customPoolRemaining > 0
              ? `Pool Custom Word masih tersisa ${view.customPoolRemaining} pasang kata untuk ronde berikutnya!`
              : "Semua pasangan Custom Word sudah terpakai. Ronde berikutnya, semua pemain mengisi 1 pasang kata baru!"}
          </div>
        )}

        {/* All Players Reveal & Scoreboard */}
        <div className="mb-5 space-y-2">
          {[...view.players]
            .sort((a, b) => b.score - a.score || b.roundDelta - a.roundDelta)
            .map((p, idx) => {
              const roleMeta = p.revealedRole ? ROLE_BADGE[p.revealedRole] : null;
              const isOffline = onlineById?.[p.id] === false;
              return (
                <div
                  key={p.id}
                  className={[
                    "flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2",
                    isOffline
                      ? "border-dashed border-[#e0326a] bg-[#fff0f5] opacity-80"
                      : idx === 0 && p.score > 0
                        ? "border-[#f0932b] bg-[#fff9dc]"
                        : "border-[#d8cfa3] bg-[#fffdf0]",
                  ].join(" ")}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-display w-5 shrink-0 text-center text-xs font-bold text-[#786b51]">
                      #{idx + 1}
                    </span>
                    <AvatarBadge avatar={p.avatar} size="sm" dimmed={!p.alive} offline={isOffline} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#3d2940]">
                        <span className="truncate">{p.nickname}</span>
                        {!p.alive && <SkullIcon className="h-3.5 w-3.5 shrink-0 text-[#8a7d63]" />}
                        {isOffline && (
                          <span className="shrink-0 rounded-md bg-[#ffd4e2] px-1.5 py-0.5 text-[10px] font-extrabold text-[#b82052]">
                            Offline
                          </span>
                        )}
                      </div>
                      <div className="flex">
                        {roleMeta && (
                          <span
                            className={`font-display rounded-full border px-2 py-0.2 text-[10px] font-bold ${roleMeta.cls}`}
                          >
                            {roleMeta.label}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {p.roundDelta > 0 && (
                      <span className="rounded-full bg-[#dff9d8] px-2 py-0.5 text-[11px] font-extrabold text-[#1c6622]">
                        +{p.roundDelta}
                      </span>
                    )}
                    <span className="font-display rounded-full border-2 border-[#d8cfa3] bg-[#ebe4be] px-2.5 py-0.5 text-xs font-bold text-[#5c1632]">
                      {p.score} pts
                    </span>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Post-game actions */}
        {isHost ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <GameButton variant="yellow" size="md" fullWidth onClick={onPlayAgain}>
              <PlayIcon className="h-5 w-5 fill-current" />
              Lanjut Ronde {view.matchRound + 1}
            </GameButton>
            <GameButton variant="cyan" size="md" fullWidth onClick={onReturnLobby}>
              <RotateCcwIcon className="h-5 w-5" />
              Lobby
            </GameButton>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-[#c8bf94] bg-[#ebe4be] py-3 text-center text-sm font-extrabold text-[#6e6049]">
            Menunggu Host melanjutkan ke Ronde {view.matchRound + 1} atau kembali ke Lobby...
          </div>
        )}
      </GamePanel>
    </div>
  );
}
