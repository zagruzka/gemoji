import {
  pickRandom,
  shuffle,
  type GameActionResult,
  type GameInitContext,
  type GameResult,
} from "@gemoji/game-core";
import type { ChatChannel, Player } from "@gemoji/shared";
import { DEFAULT_RANDOM_WORDS } from "@gemoji/shared/words";
import type { WordspamAction } from "./actions";
import type {
  WordspamConfig,
  WordspamGuessEntry,
  WordspamPlayerInternal,
  WordspamPlayerView,
  WordspamSessionData,
  WordspamState,
} from "./state";

export const CORRECT_GUESS_POINTS = 10;
export const DUPLICATE_GUESS_PENALTY = 3;
export const REVEAL_INTERVAL_MS = 15_000;
export const ANAGRAM_SHUFFLE_INTERVAL_MS = 5_000;
export const ROUND_END_DURATION_MS = 30_000;
const MAX_GUESS_FEED = 40;

const FALLBACK_WORDS: readonly string[] = DEFAULT_RANDOM_WORDS;

function normalizeWord(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

function parseSessionData(raw: unknown): WordspamSessionData {
  if (raw && typeof raw === "object") {
    const data = raw as Partial<WordspamSessionData>;
    return {
      usedWords: Array.isArray(data.usedWords)
        ? data.usedWords.filter((w): w is string => typeof w === "string")
        : [],
    };
  }
  return { usedWords: [] };
}

function pickNextSecretWord(
  wordPool: string[],
  usedWords: string[],
  rng: () => number,
): { secretWord: string; nextUsedWords: string[] } {
  const pool = wordPool.length > 0 ? wordPool : [...FALLBACK_WORDS];
  const usedSet = new Set(usedWords);
  const unused = pool.filter((w) => !usedSet.has(w));
  if (unused.length > 0) {
    const picked = pickRandom(unused, rng);
    return { secretWord: picked, nextUsedWords: [...usedWords, picked] };
  }
  const picked = pickRandom(pool, rng);
  return { secretWord: picked, nextUsedWords: [picked] };
}

function buildScrambledLetters(
  word: string,
  rng: () => number,
  prevLetters?: string[],
): string[] {
  const letters = word.split("");
  const uniqueChars = new Set(letters);
  if (uniqueChars.size <= 1) return letters;

  const prevStr = prevLetters?.join("");
  for (let attempt = 0; attempt < 16; attempt++) {
    const candidate = shuffle(letters, rng);
    const joined = candidate.join("");
    if (joined !== word && joined !== prevStr) return candidate;
  }
  // Fallback rotasi agar berbeda dari kata asli dan urutan sebelumnya
  const base = prevLetters ? [...prevLetters] : letters;
  for (let shift = 1; shift < base.length; shift++) {
    const rotated = [...base.slice(shift), ...base.slice(0, shift)];
    const joined = rotated.join("");
    if (joined !== word && joined !== prevStr) return rotated;
  }
  // Fallback terakhir: rotasi 1 huruf agar dijamin berbeda dari kata asli
  return [...letters.slice(1), letters[0]!];
}

function buildRevealOrder(length: number, rng: () => number): number[] {
  return shuffle(
    Array.from({ length }, (_, idx) => idx),
    rng,
  );
}

function getPlayerNickname(players: WordspamPlayerInternal[], playerId: string): string {
  return players.find((p) => p.id === playerId)?.nickname ?? "Pemain";
}

function appendGuess(existing: WordspamGuessEntry[], entry: WordspamGuessEntry): WordspamGuessEntry[] {
  const next = [...existing, entry];
  return next.length > MAX_GUESS_FEED ? next.slice(next.length - MAX_GUESS_FEED) : next;
}

function startNewRoundState(
  prevState: WordspamState,
  nextRound: number,
  now: number,
  rng: () => number,
): WordspamState {
  const { secretWord, nextUsedWords } = pickNextSecretWord(
    prevState.wordPool,
    prevState.sessionData.usedWords,
    rng,
  );
  const revealOrder = buildRevealOrder(secretWord.length, rng);
  const scrambledLetters = buildScrambledLetters(secretWord, rng);

  return {
    ...prevState,
    phase: "PLAYING",
    phaseEndsAt:
      prevState.config.mode === "reveal"
        ? now + REVEAL_INTERVAL_MS
        : now + ANAGRAM_SHUFFLE_INTERVAL_MS,
    round: nextRound,
    secretWord,
    revealOrder,
    revealedCount: prevState.config.mode === "reveal" ? 1 : secretWord.length,
    scrambledLetters,
    submittedWords: {},
    guesses: [],
    players: prevState.players.map((p) => ({
      ...p,
      lastPenaltyAt: null,
      lastPenaltyWord: null,
      lastPenaltyOwnerName: null,
      lastSelfRepeatAt: null,
    })),
    lastRoundResult: null,
    sessionData: { usedWords: nextUsedWords },
  };
}

export function initWordspam(
  players: Player[],
  config: WordspamConfig,
  context: GameInitContext,
): WordspamState {
  const rng = context.rng ?? Math.random;
  const sessionData = parseSessionData(context.previousSessionData);

  const sanitizedPool = (context.libraryWords ?? [...FALLBACK_WORDS])
    .map(normalizeWord)
    .filter((w) => w.length >= 4 && w.length <= 12);
  const wordPool = sanitizedPool.length > 0 ? sanitizedPool : [...FALLBACK_WORDS];

  const { secretWord, nextUsedWords } = pickNextSecretWord(wordPool, sessionData.usedWords, rng);
  const revealOrder = buildRevealOrder(secretWord.length, rng);
  const scrambledLetters = buildScrambledLetters(secretWord, rng);

  const internalPlayers: WordspamPlayerInternal[] = players.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    avatar: p.avatar,
    score: 0,
    correctCount: 0,
    penaltyCount: 0,
    lastPenaltyAt: null,
    lastPenaltyWord: null,
    lastPenaltyOwnerName: null,
    lastSelfRepeatAt: null,
  }));

  return {
    phase: "PLAYING",
    phaseEndsAt:
      config.mode === "reveal"
        ? context.now + REVEAL_INTERVAL_MS
        : context.now + ANAGRAM_SHUFFLE_INTERVAL_MS,
    config,
    round: 1,
    secretWord,
    wordPool,
    revealOrder,
    revealedCount: config.mode === "reveal" ? 1 : secretWord.length,
    scrambledLetters,
    submittedWords: {},
    guesses: [],
    players: internalPlayers,
    lastRoundResult: null,
    winner: null,
    sessionData: { usedWords: nextUsedWords },
    guessSeq: 0,
  };
}

export function validateWordspamAction(
  state: WordspamState,
  playerId: string,
  action: WordspamAction,
): string | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return "Pemain tidak ditemukan di game ini";

  switch (action.actionType) {
    case "SUBMIT_GUESS": {
      if (state.phase !== "PLAYING") return "Ronde saat ini sudah selesai";
      const clean = normalizeWord(action.data.word);
      if (clean.length === 0) return "Masukkan huruf A-Z untuk menebak";
      return null;
    }

    case "SKIP_WORD": {
      if (state.phase !== "PLAYING") return "Kata hanya bisa dilewati saat ronde berjalan";
      return null;
    }

    case "NEXT_ROUND": {
      if (state.phase !== "ROUND_END") return "Ronde saat ini belum selesai";
      return null;
    }
  }
}

export function reduceWordspam(
  state: WordspamState,
  playerId: string,
  action: WordspamAction,
  now: number,
  rng: () => number = Math.random,
): GameActionResult<WordspamState> {
  const actorName = getPlayerNickname(state.players, playerId);

  switch (action.actionType) {
    case "SUBMIT_GUESS": {
      if (state.phase !== "PLAYING") return { state };
      const clean = normalizeWord(action.data.word);
      if (!clean) return { state };

      const nextSeq = state.guessSeq + 1;
      const guessId = `ws_${state.round}_${nextSeq}`;

      // 1. TEBAKAN BENAR -> +10 poin!
      if (clean === state.secretWord) {
        const updatedPlayers = state.players.map((p) =>
          p.id === playerId
            ? { ...p, score: p.score + CORRECT_GUESS_POINTS, correctCount: p.correctCount + 1 }
            : p,
        );
        const winnerPlayer = updatedPlayers.find((p) => p.id === playerId)!;
        const entry: WordspamGuessEntry = {
          id: guessId,
          playerId,
          nickname: actorName,
          word: clean,
          kind: "correct",
          pointsDelta: CORRECT_GUESS_POINTS,
          originalOwnerName: null,
          timestamp: now,
        };
        const nextGuesses = appendGuess(state.guesses, entry);
        const roundResult = {
          round: state.round,
          secretWord: state.secretWord,
          winnerPlayerId: playerId,
          reason: "guessed" as const,
        };

        const winMsg = `${actorName} berhasil menebak "${state.secretWord}"! (+${CORRECT_GUESS_POINTS} poin)`;

        if (winnerPlayer.score >= state.config.targetPoints) {
          const winner: GameResult = {
            winnerTeam: playerId,
            winnerPlayerIds: [playerId],
            reason: `${actorName} mencapai ${winnerPlayer.score} poin dan memenangkan Wordspam!`,
          };
          return {
            state: {
              ...state,
              phase: "GAME_OVER",
              phaseEndsAt: null,
              revealedCount: state.secretWord.length,
              players: updatedPlayers,
              guesses: nextGuesses,
              lastRoundResult: roundResult,
              winner,
              guessSeq: nextSeq,
            },
            systemMessages: [
              { channel: "public", content: winMsg },
              { channel: "public", content: winner.reason },
            ],
          };
        }

        return {
          state: {
            ...state,
            phase: "ROUND_END",
            phaseEndsAt: now + ROUND_END_DURATION_MS,
            revealedCount: state.secretWord.length,
            players: updatedPlayers,
            guesses: nextGuesses,
            lastRoundResult: roundResult,
            guessSeq: nextSeq,
          },
          systemMessages: [{ channel: "public", content: winMsg }],
        };
      }

      // 2. CEK DUPLIKAT KATA DI RONDE INI
      const existingOwnerId = state.submittedWords[clean];
      if (existingOwnerId !== undefined) {
        if (existingOwnerId === playerId) {
          // Ditulis ulang oleh diri sendiri: tidak kena penalti -3, cukup beri penanda lokal
          return {
            state: {
              ...state,
              players: state.players.map((p) =>
                p.id === playerId ? { ...p, lastSelfRepeatAt: now } : p,
              ),
            },
          };
        }

        // Sudah ditulis pemain LAIN di ronde ini -> -3 poin!
        const ownerName = getPlayerNickname(state.players, existingOwnerId);
        const updatedPlayers = state.players.map((p) =>
          p.id === playerId
            ? {
              ...p,
              score: p.score - DUPLICATE_GUESS_PENALTY,
              penaltyCount: p.penaltyCount + 1,
              lastPenaltyAt: now,
              lastPenaltyWord: clean,
              lastPenaltyOwnerName: ownerName,
            }
            : p,
        );
        const entry: WordspamGuessEntry = {
          id: guessId,
          playerId,
          nickname: actorName,
          word: clean,
          kind: "duplicate_penalty",
          pointsDelta: -DUPLICATE_GUESS_PENALTY,
          originalOwnerName: ownerName,
          timestamp: now,
        };
        return {
          state: {
            ...state,
            players: updatedPlayers,
            guesses: appendGuess(state.guesses, entry),
            guessSeq: nextSeq,
          },
        };
      }

      // 3. TEBAKAN SALAH BARU (catat agar pemain lain tidak boleh mengulang kata ini)
      const entry: WordspamGuessEntry = {
        id: guessId,
        playerId,
        nickname: actorName,
        word: clean,
        kind: "wrong",
        pointsDelta: 0,
        originalOwnerName: null,
        timestamp: now,
      };

      return {
        state: {
          ...state,
          submittedWords: {
            ...state.submittedWords,
            [clean]: playerId,
          },
          guesses: appendGuess(state.guesses, entry),
          guessSeq: nextSeq,
        },
      };
    }

    case "SKIP_WORD": {
      if (state.phase !== "PLAYING") return { state };
      const msg = `Kata dilewati! Jawabannya adalah "${state.secretWord}".`;
      return {
        state: {
          ...state,
          phase: "ROUND_END",
          phaseEndsAt: now + ROUND_END_DURATION_MS,
          revealedCount: state.secretWord.length,
          lastRoundResult: {
            round: state.round,
            secretWord: state.secretWord,
            winnerPlayerId: null,
            reason: "skipped",
          },
        },
        systemMessages: [{ channel: "public", content: msg }],
      };
    }

    case "NEXT_ROUND": {
      if (state.phase !== "ROUND_END") return { state };
      const nextState = startNewRoundState(state, state.round + 1, now, rng);
      return { state: nextState };
    }
  }
}

export function onWordspamTimeout(
  state: WordspamState,
  now: number,
  rng: () => number = Math.random,
): GameActionResult<WordspamState> {
  if (state.phase === "ROUND_END") {
    return { state: startNewRoundState(state, state.round + 1, now, rng) };
  }

  if (state.phase === "PLAYING" && state.config.mode === "reveal") {
    if (state.revealedCount < state.secretWord.length) {
      return {
        state: {
          ...state,
          revealedCount: state.revealedCount + 1,
          phaseEndsAt: now + REVEAL_INTERVAL_MS,
        },
      };
    }

    // Semua huruf sudah terbuka & lewat 10 detik terakhir tanpa ada penebak -> akhiri ronde
    const msg = `Waktu habis! Kata rahasianya adalah "${state.secretWord}".`;
    return {
      state: {
        ...state,
        phase: "ROUND_END",
        phaseEndsAt: now + ROUND_END_DURATION_MS,
        lastRoundResult: {
          round: state.round,
          secretWord: state.secretWord,
          winnerPlayerId: null,
          reason: "timeout",
        },
      },
      systemMessages: [{ channel: "public", content: msg }],
    };
  }

  if (state.phase === "PLAYING" && state.config.mode === "anagram") {
    return {
      state: {
        ...state,
        scrambledLetters: buildScrambledLetters(state.secretWord, rng, state.scrambledLetters),
        phaseEndsAt: now + ANAGRAM_SHUFFLE_INTERVAL_MS,
      },
    };
  }

  return { state };
}

export function getWordspamPlayerView(
  state: WordspamState,
  playerId: string,
): WordspamPlayerView {
  const me = state.players.find((p) => p.id === playerId);
  const revealAll = state.phase === "ROUND_END" || state.phase === "GAME_OVER";

  const revealedIndexSet = new Set(state.revealOrder.slice(0, state.revealedCount));
  const slots: Array<string | null> = Array.from({ length: state.secretWord.length }, (_, idx) => {
    if (revealAll) return state.secretWord[idx]!;
    if (state.config.mode === "reveal") {
      return revealedIndexSet.has(idx) ? state.secretWord[idx]! : null;
    }
    return null;
  });

  return {
    phase: state.phase,
    round: state.round,
    config: state.config,
    wordLength: state.secretWord.length,
    slots,
    scrambledLetters: state.scrambledLetters,
    revealedCount: state.revealedCount,
    guesses: state.guesses,
    me: {
      id: playerId,
      score: me?.score ?? 0,
      correctCount: me?.correctCount ?? 0,
      penaltyCount: me?.penaltyCount ?? 0,
      lastPenaltyAt: me?.lastPenaltyAt ?? null,
      lastPenaltyWord: me?.lastPenaltyWord ?? null,
      lastPenaltyOwnerName: me?.lastPenaltyOwnerName ?? null,
      lastSelfRepeatAt: me?.lastSelfRepeatAt ?? null,
    },
    players: state.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatar: p.avatar,
      score: p.score,
      correctCount: p.correctCount,
      penaltyCount: p.penaltyCount,
    })),
    lastRoundResult: state.lastRoundResult,
    winner: state.winner,
    revealedSecretWord: revealAll ? state.secretWord : null,
  };
}

export function getWordspamChatChannels(
  state: WordspamState,
  playerId: string,
): ChatChannel[] {
  if (state.phase === "GAME_OVER") return ["public", "lobby"];
  const exists = state.players.some((p) => p.id === playerId);
  return exists ? ["public"] : [];
}
