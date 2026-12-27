import { pickRandom, shuffle, type GameActionResult, type GameInitContext, type GameResult } from "@gemoji/game-core";
import type { ChatChannel, Player } from "@gemoji/shared";
import type { UndercoverAction } from "./actions";
import {
  SKIP_VOTE_TARGET,
  type CustomWordPoolItem,
  type UndercoverConfig,
  type UndercoverPlayerInternal,
  type UndercoverPlayerView,
  type UndercoverRole,
  type UndercoverSessionData,
  type UndercoverState,
} from "./state";
import { DEFAULT_UNDERCOVER_WORDS } from "./words";

export const MR_BLANK_GUESS_DURATION_MS = 60_000;
export const ELIMINATION_REVEAL_DURATION_MS = 6_000;
export const NO_ELIMINATION_REVEAL_DURATION_MS = 4_000;
export const LAST_VOTER_GRACE_DURATION_MS = 30_000;

const WINNER_TEAM_POINTS: Record<string, number> = {
  citizen: 2,
  undercover: 10,
  mr_blank: 6,
};

function normalizeWord(word: string): string {
  return word.trim().toLowerCase().replace(/\s+/g, " ");
}

function makeLibraryKey(wordA: string, wordB: string): string {
  return `${normalizeWord(wordA)}::${normalizeWord(wordB)}`;
}

function parseSessionData(raw: unknown): UndercoverSessionData {
  if (raw && typeof raw === "object") {
    const data = raw as Partial<UndercoverSessionData>;
    const scores: Record<string, number> = {};
    if (data.scores && typeof data.scores === "object") {
      for (const [k, v] of Object.entries(data.scores)) {
        if (typeof v === "number" && Number.isFinite(v)) {
          scores[k] = v;
        }
      }
    }
    return {
      usedLibraryKeys: Array.isArray(data.usedLibraryKeys) ? [...data.usedLibraryKeys] : [],
      customPool: Array.isArray(data.customPool) ? [...data.customPool] : [],
      matchRound:
        typeof data.matchRound === "number" && data.matchRound >= 0 ? data.matchRound : 0,
      scores,
    };
  }
  return { usedLibraryKeys: [], customPool: [], matchRound: 0, scores: {} };
}

function finalizeGameOver(
  state: UndercoverState,
  winner: GameResult,
  systemContent: string = winner.reason,
): GameActionResult<UndercoverState> {
  const pts = WINNER_TEAM_POINTS[winner.winnerTeam] ?? 2;
  const winnerSet = new Set(winner.winnerPlayerIds);
  const nextScores = { ...state.sessionData.scores };
  const roundScoreDelta: Record<string, number> = {};

  for (const p of state.players) {
    const prev = nextScores[p.id] ?? 0;
    const earned = winnerSet.has(p.id) ? pts : 0;
    nextScores[p.id] = prev + earned;
    roundScoreDelta[p.id] = earned;
  }

  return {
    state: {
      ...state,
      phase: "GAME_OVER",
      phaseEndsAt: null,
      winner,
      roundScoreDelta,
      sessionData: {
        ...state.sessionData,
        scores: nextScores,
      },
    },
    systemMessages: [{ channel: "public", content: systemContent }],
  };
}

function clampRoleCounts(playerCount: number, config: UndercoverConfig) {
  let undercoverCount = config.undercoverCount;
  let mrBlankCount = config.mrBlankCount;

  // Ensure at least 1 infiltrator and strictly more citizens than infiltrators
  if (undercoverCount + mrBlankCount === 0) {
    undercoverCount = 1;
  }
  const maxInfiltrators = Math.max(1, Math.floor((playerCount - 1) / 2));
  while (undercoverCount + mrBlankCount > maxInfiltrators) {
    if (mrBlankCount > 0) {
      mrBlankCount--;
    } else if (undercoverCount > 1) {
      undercoverCount--;
    } else {
      break;
    }
  }
  return { undercoverCount, mrBlankCount };
}

function pickFromDefaultWords(
  usedKeys: Set<string>,
  rng: () => number,
): { wordA: string; wordB: string; resetUsed: boolean } {
  const unused = DEFAULT_UNDERCOVER_WORDS.filter((p) => !usedKeys.has(makeLibraryKey(p.wordA, p.wordB)));
  if (unused.length > 0) {
    const picked = pickRandom(unused, rng);
    return { ...picked, resetUsed: false };
  }
  const picked = pickRandom(DEFAULT_UNDERCOVER_WORDS, rng);
  return { ...picked, resetUsed: true };
}

function assignWordsAndRoles(
  players: UndercoverPlayerInternal[],
  config: UndercoverConfig,
  pair: { wordA: string; wordB: string; authorId: string | null },
  rng: () => number,
): {
  players: UndercoverPlayerInternal[];
  citizenWord: string;
  undercoverWord: string;
} {
  // 50/50 swap so even custom word authors don't automatically know which word belongs to Citizen
  const swap = rng() < 0.5;
  const citizenWord = swap ? pair.wordB : pair.wordA;
  const undercoverWord = swap ? pair.wordA : pair.wordB;

  const { undercoverCount, mrBlankCount } = clampRoleCounts(players.length, config);

  const playerIds = shuffle(
    players.map((p) => p.id),
    rng,
  );

  // Prevent custom word author from becoming Mr. Blank when other players exist
  const mrBlankIds = new Set<string>();
  const nonAuthorIds = pair.authorId ? playerIds.filter((id) => id !== pair.authorId) : playerIds;
  const mrBlankCandidates = nonAuthorIds.length >= mrBlankCount ? nonAuthorIds : playerIds;
  for (let i = 0; i < mrBlankCount; i++) {
    const id = mrBlankCandidates[i];
    if (id) mrBlankIds.add(id);
  }

  const remainingForUndercover = playerIds.filter((id) => !mrBlankIds.has(id));
  const undercoverIds = new Set<string>(remainingForUndercover.slice(0, undercoverCount));

  const assigned = players.map((player): UndercoverPlayerInternal => {
    if (mrBlankIds.has(player.id)) {
      return { ...player, role: "mr_blank", word: null, alive: true, ready: false };
    }
    if (undercoverIds.has(player.id)) {
      return { ...player, role: "undercover", word: undercoverWord, alive: true, ready: false };
    }
    return { ...player, role: "citizen", word: citizenWord, alive: true, ready: false };
  });

  return { players: assigned, citizenWord, undercoverWord };
}

function buildClueTurnOrder(
  players: UndercoverPlayerInternal[],
  round: number,
  rng: () => number,
): string[] {
  const alive = players.filter((p) => p.alive);
  const shuffled = shuffle(alive, rng);

  // In Round 1, Mr. Blank must never go first
  if (round === 1 && shuffled[0]?.role === "mr_blank") {
    const nonBlankIdx = shuffled.findIndex((p) => p.role !== "mr_blank");
    if (nonBlankIdx > 0) {
      const tmp = shuffled[0]!;
      shuffled[0] = shuffled[nonBlankIdx]!;
      shuffled[nonBlankIdx] = tmp;
    }
  }
  return shuffled.map((p) => p.id);
}

function computeVoteEndsAt(config: UndercoverConfig, now: number): number | null {
  if (config.voteDuration === 0) return null;
  return now + config.voteDuration * 1000;
}

function checkWinner(state: UndercoverState): GameResult | null {
  if (state.winner) return state.winner;

  const alive = state.players.filter((p) => p.alive);
  const aliveCitizens = alive.filter((p) => p.role === "citizen");
  const aliveUndercovers = alive.filter((p) => p.role === "undercover");
  const aliveMrBlanks = alive.filter((p) => p.role === "mr_blank");
  const aliveInfiltrators = [...aliveUndercovers, ...aliveMrBlanks];

  if (aliveInfiltrators.length === 0) {
    return {
      winnerTeam: "citizen",
      winnerPlayerIds: state.players.filter((p) => p.role === "citizen").map((p) => p.id),
      reason: "Semua Undercover dan Mr. Blank berhasil dieliminasi!",
    };
  }

  if (aliveInfiltrators.length >= aliveCitizens.length || alive.length <= 2) {
    const team = aliveUndercovers.length > 0 ? "undercover" : "mr_blank";
    return {
      winnerTeam: team,
      winnerPlayerIds: state.players
        .filter((p) => p.role === "undercover" || p.role === "mr_blank")
        .map((p) => p.id),
      reason:
        team === "undercover"
          ? "Tim Undercover berhasil bertahan hingga akhir!"
          : "Mr. Blank berhasil bertahan hingga akhir!",
    };
  }

  return null;
}

function startNextRound(state: UndercoverState, nextRound: number, now: number): UndercoverState {
  const turnOrder = buildClueTurnOrder(state.players, nextRound, Math.random);

  // Jika Timer Clue = 0 (Tatap Muka / Tanpa Timer), lewati fase clue dan langsung ke VOTING
  if (state.config.clueDurationSec === 0) {
    return {
      ...state,
      phase: "VOTING",
      round: nextRound,
      turnOrder,
      currentTurnIndex: 0,
      votes: {},
      mrBlankLastGuess: null,
      mrBlankLastGuessCorrect: null,
      phaseEndsAt: computeVoteEndsAt(state.config, now),
    };
  }

  return {
    ...state,
    phase: "CLUE_ROUND",
    round: nextRound,
    turnOrder,
    currentTurnIndex: 0,
    votes: {},
    mrBlankLastGuess: null,
    mrBlankLastGuessCorrect: null,
    phaseEndsAt: now + state.config.clueDurationSec * 1000,
  };
}

function resolveVoting(state: UndercoverState, now: number): GameActionResult<UndercoverState> {
  const tally = new Map<string, number>();
  for (const targetId of Object.values(state.votes)) {
    tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
  }

  if (tally.size === 0) {
    return {
      state: {
        ...state,
        phase: "ELIMINATION_REVEAL",
        phaseEndsAt: now + NO_ELIMINATION_REVEAL_DURATION_MS,
        mrBlankLastGuess: null,
        mrBlankLastGuessCorrect: null,
        lastElimination: {
          round: state.round,
          eliminatedPlayerId: null,
          eliminatedRole: null,
          votes: { ...state.votes },
          reason: "no_votes",
        },
      },
      systemMessages: [{ channel: "public", content: "Tidak ada suara masuk. Ronde baru dimulai!" }],
    };
  }

  let topVotes = 0;
  let topCandidates: string[] = [];
  for (const [targetId, count] of tally.entries()) {
    if (count > topVotes) {
      topVotes = count;
      topCandidates = [targetId];
    } else if (count === topVotes) {
      topCandidates.push(targetId);
    }
  }

  if (topCandidates.length > 1) {
    return {
      state: {
        ...state,
        phase: "ELIMINATION_REVEAL",
        phaseEndsAt: now + NO_ELIMINATION_REVEAL_DURATION_MS,
        mrBlankLastGuess: null,
        mrBlankLastGuessCorrect: null,
        lastElimination: {
          round: state.round,
          eliminatedPlayerId: null,
          eliminatedRole: null,
          votes: { ...state.votes },
          reason: "tie",
        },
      },
      systemMessages: [
        { channel: "public", content: "Hasil voting seri! Tidak ada pemain yang tereliminasi." },
      ],
    };
  }

  const eliminatedId = topCandidates[0]!;
  if (eliminatedId === SKIP_VOTE_TARGET) {
    return {
      state: {
        ...state,
        phase: "ELIMINATION_REVEAL",
        phaseEndsAt: now + NO_ELIMINATION_REVEAL_DURATION_MS,
        mrBlankLastGuess: null,
        mrBlankLastGuessCorrect: null,
        lastElimination: {
          round: state.round,
          eliminatedPlayerId: null,
          eliminatedRole: null,
          votes: { ...state.votes },
          reason: "skipped",
        },
      },
      systemMessages: [
        { channel: "public", content: "Voting memilih Skip! Tidak ada pemain yang tereliminasi." },
      ],
    };
  }

  const target = state.players.find((p) => p.id === eliminatedId)!;

  const updatedPlayers = state.players.map((p) =>
    p.id === eliminatedId ? { ...p, alive: false } : p,
  );

  const eliminationRecord = {
    round: state.round,
    eliminatedPlayerId: eliminatedId,
    eliminatedRole: target.role,
    votes: { ...state.votes },
    reason: "voted" as const,
  };

  // If Mr. Blank is voted out, enter MR_BLANK_GUESS directly so role reveal & last-chance guess happen in one unified modal!
  if (target.role === "mr_blank") {
    return {
      state: {
        ...state,
        players: updatedPlayers,
        phase: "MR_BLANK_GUESS",
        phaseEndsAt: now + MR_BLANK_GUESS_DURATION_MS,
        lastElimination: eliminationRecord,
        mrBlankGuessPlayerId: eliminatedId,
        mrBlankLastGuess: null,
        mrBlankLastGuessCorrect: null,
      },
      systemMessages: [
        {
          channel: "public",
          content: `${target.nickname} tereliminasi dan ternyata adalah Mr. Blank! Ia punya 1 menit untuk menebak kata Citizen.`,
        },
      ],
    };
  }

  const roleLabel = target.role === "undercover" ? "Undercover" : "Citizen";

  // Show elimination reveal modal for a few seconds before advancing to GAME_OVER or next round
  return {
    state: {
      ...state,
      players: updatedPlayers,
      phase: "ELIMINATION_REVEAL",
      phaseEndsAt: now + ELIMINATION_REVEAL_DURATION_MS,
      lastElimination: eliminationRecord,
      mrBlankLastGuess: null,
      mrBlankLastGuessCorrect: null,
    },
    systemMessages: [
      {
        channel: "public",
        content: `${target.nickname} tereliminasi (${roleLabel}).`,
      },
    ],
  };
}

export function initUndercover(
  players: Player[],
  config: UndercoverConfig,
  context: GameInitContext,
): UndercoverState {
  const rng = context.rng ?? Math.random;
  const prevSession = parseSessionData(context.previousSessionData);
  const initialScores: Record<string, number> = { ...prevSession.scores };
  for (const p of players) {
    if (initialScores[p.id] === undefined) {
      initialScores[p.id] = 0;
    }
  }
  const sessionData: UndercoverSessionData = {
    ...prevSession,
    matchRound: prevSession.matchRound + 1,
    scores: initialScores,
  };

  const internalPlayers: UndercoverPlayerInternal[] = players.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    avatar: p.avatar,
    role: null,
    word: null,
    alive: true,
    ready: false,
  }));

  // Mode Custom Word: if pool is empty, collect 2 word pairs from every player first
  if (config.wordMode === "custom" && sessionData.customPool.length === 0) {
    return {
      phase: "SUBMIT_CUSTOM_WORDS",
      phaseEndsAt: null,
      config,
      round: 1,
      players: internalPlayers,
      citizenWord: null,
      undercoverWord: null,
      wordAuthorId: null,
      submittedCustomWords: {},
      turnOrder: [],
      currentTurnIndex: 0,
      clues: [],
      votes: {},
      lastElimination: null,
      mrBlankGuessPlayerId: null,
      mrBlankLastGuess: null,
      mrBlankLastGuessCorrect: null,
      mrBlankLastGuessSeq: 0,
      winner: null,
      roundScoreDelta: {},
      sessionData,
    };
  }

  let selectedPair: { wordA: string; wordB: string; authorId: string | null };
  let nextSessionData = sessionData;

  if (config.wordMode === "custom") {
    const [nextItem, ...rest] = sessionData.customPool;
    selectedPair = {
      wordA: nextItem!.wordA,
      wordB: nextItem!.wordB,
      authorId: nextItem!.authorId,
    };
    nextSessionData = {
      ...sessionData,
      customPool: rest,
    };
  } else {
    const usedSet = new Set(sessionData.usedLibraryKeys);
    const externalPick = context.pickLibraryWordPair?.(usedSet) ?? null;
    if (externalPick) {
      selectedPair = { ...externalPick, authorId: null };
      nextSessionData = {
        ...sessionData,
        usedLibraryKeys: [...sessionData.usedLibraryKeys, makeLibraryKey(externalPick.wordA, externalPick.wordB)],
      };
    } else {
      const picked = pickFromDefaultWords(usedSet, rng);
      selectedPair = { wordA: picked.wordA, wordB: picked.wordB, authorId: null };
      nextSessionData = {
        ...sessionData,
        usedLibraryKeys: picked.resetUsed
          ? [makeLibraryKey(picked.wordA, picked.wordB)]
          : [...sessionData.usedLibraryKeys, makeLibraryKey(picked.wordA, picked.wordB)],
      };
    }
  }

  const assigned = assignWordsAndRoles(internalPlayers, config, selectedPair, rng);

  return {
    phase: "REVEAL_WORD",
    phaseEndsAt: null,
    config,
    round: 1,
    players: assigned.players,
    citizenWord: assigned.citizenWord,
    undercoverWord: assigned.undercoverWord,
    wordAuthorId: selectedPair.authorId,
    submittedCustomWords: {},
    turnOrder: [],
    currentTurnIndex: 0,
    clues: [],
    votes: {},
    lastElimination: null,
    mrBlankGuessPlayerId: null,
    mrBlankLastGuess: null,
    mrBlankLastGuessCorrect: null,
    mrBlankLastGuessSeq: 0,
    winner: null,
    roundScoreDelta: {},
    sessionData: nextSessionData,
  };
}

export function validateUndercoverAction(
  state: UndercoverState,
  playerId: string,
  action: UndercoverAction,
): string | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return "Pemain tidak ditemukan di game ini";

  switch (action.actionType) {
    case "SUBMIT_CUSTOM_WORDS":
      if (state.phase !== "SUBMIT_CUSTOM_WORDS") return "Bukan fase pengisian kata custom";
      if (state.submittedCustomWords[playerId]) return "Kamu sudah mengirim 1 pasang kata";
      return null;

    case "MARK_READY":
      if (state.phase !== "REVEAL_WORD") return "Bukan fase melihat kata";
      return null;

    case "SUBMIT_CLUE": {
      if (state.phase !== "CLUE_ROUND") return "Bukan fase memberi clue";
      if (!player.alive) return "Pemain yang tereliminasi tidak bisa memberi clue";
      const currentPlayerId = state.turnOrder[state.currentTurnIndex];
      if (currentPlayerId !== playerId) return "Belum giliranmu memberi clue";
      return null;
    }

    case "CAST_VOTE": {
      if (state.phase !== "VOTING") return "Bukan fase voting";
      if (!player.alive) return "Pemain yang tereliminasi tidak bisa voting";
      if (action.data.targetPlayerId === SKIP_VOTE_TARGET) return null;
      const target = state.players.find((p) => p.id === action.data.targetPlayerId && p.alive);
      if (!target) return "Target vote tidak valid atau sudah tereliminasi";
      return null;
    }

    case "SUBMIT_MR_BLANK_GUESS":
      if (state.phase !== "MR_BLANK_GUESS") return "Bukan fase tebakan Mr. Blank";
      if (state.mrBlankGuessPlayerId !== playerId) return "Hanya Mr. Blank yang bisa menebak";
      return null;
  }
}

export function reduceUndercover(
  state: UndercoverState,
  playerId: string,
  action: UndercoverAction,
  now: number,
  rng: () => number = Math.random,
): GameActionResult<UndercoverState> {
  switch (action.actionType) {
    case "SUBMIT_CUSTOM_WORDS": {
      const nextSubmitted = {
        ...state.submittedCustomWords,
        [playerId]: [...action.data.pairs],
      };

      const allSubmitted = state.players.every((p) => Boolean(nextSubmitted[p.id]));
      if (!allSubmitted) {
        return {
          state: { ...state, submittedCustomWords: nextSubmitted },
        };
      }

      const pool: CustomWordPoolItem[] = [];
      let idx = 0;
      for (const [authorId, pairs] of Object.entries(nextSubmitted)) {
        for (const pair of pairs) {
          pool.push({
            id: `cw_${now}_${idx++}`,
            wordA: pair.wordA,
            wordB: pair.wordB,
            authorId,
          });
        }
      }

      const shuffledPool = shuffle(pool, rng);
      const [firstPair, ...remainingPool] = shuffledPool;
      const assigned = assignWordsAndRoles(
        state.players,
        state.config,
        { wordA: firstPair!.wordA, wordB: firstPair!.wordB, authorId: firstPair!.authorId },
        rng,
      );

      return {
        state: {
          ...state,
          phase: "REVEAL_WORD",
          players: assigned.players,
          citizenWord: assigned.citizenWord,
          undercoverWord: assigned.undercoverWord,
          wordAuthorId: firstPair!.authorId,
          submittedCustomWords: nextSubmitted,
          sessionData: {
            ...state.sessionData,
            customPool: remainingPool,
          },
        },
        systemMessages: [
          {
            channel: "public",
            content: `Semua pemain selesai mengirim kata! Total ${shuffledPool.length} pasang kata siap dimainkan.`,
          },
        ],
      };
    }

    case "MARK_READY": {
      const updatedPlayers = state.players.map((p) =>
        p.id === playerId ? { ...p, ready: true } : p,
      );
      const allReady = updatedPlayers.every((p) => p.ready);
      if (!allReady) {
        return { state: { ...state, players: updatedPlayers } };
      }
      const nextState = startNextRound({ ...state, players: updatedPlayers }, 1, now);
      return {
        state: nextState,
        systemMessages: [
          {
            channel: "public",
            content:
              state.config.clueDurationSec === 0
                ? "Semua siap! Silakan ucapkan clue tatap muka lalu langsung voting."
                : "Semua siap! Ronde 1 memberi clue dimulai.",
          },
        ],
      };
    }

    case "SUBMIT_CLUE": {
      const nextClues = [
        ...state.clues,
        { round: state.round, playerId, clue: action.data.clue },
      ];
      const nextIndex = state.currentTurnIndex + 1;

      if (nextIndex >= state.turnOrder.length) {
        return {
          state: {
            ...state,
            clues: nextClues,
            phase: "VOTING",
            votes: {},
            phaseEndsAt: computeVoteEndsAt(state.config, now),
          },
          systemMessages: [
            {
              channel: "public",
              content:
                state.config.voteDuration === 0
                  ? "Semua clue sudah terkumpul! Saatnya berdiskusi & voting (tanpa batas waktu)."
                  : `Semua clue sudah terkumpul! Voting dibuka selama ${state.config.voteDuration} detik.`,
            },
          ],
        };
      }

      return {
        state: {
          ...state,
          clues: nextClues,
          currentTurnIndex: nextIndex,
          phaseEndsAt: now + state.config.clueDurationSec * 1000,
        },
      };
    }

    case "CAST_VOTE": {
      const nextVotes = { ...state.votes };
      if (nextVotes[playerId] === action.data.targetPlayerId) {
        delete nextVotes[playerId];
      } else {
        nextVotes[playerId] = action.data.targetPlayerId;
      }
      const alivePlayers = state.players.filter((p) => p.alive);
      const unvotedPlayers = alivePlayers.filter((p) => !nextVotes[p.id]);

      if (unvotedPlayers.length === 0) {
        return resolveVoting({ ...state, votes: nextVotes }, now);
      }

      let nextPhaseEndsAt = state.phaseEndsAt;
      const systemMessages: Array<{ channel: ChatChannel; content: string }> = [];

      // Mode tanpa timer (voteDuration === 0): jika tinggal 1 orang belum vote, beri waktu 30 detik
      if (state.config.voteDuration === 0) {
        if (unvotedPlayers.length === 1 && alivePlayers.length >= 2) {
          if (nextPhaseEndsAt === null) {
            nextPhaseEndsAt = now + LAST_VOTER_GRACE_DURATION_MS;
            const lastVoter = unvotedPlayers[0]!;
            systemMessages.push({
              channel: "public",
              content: `Tinggal ${lastVoter.nickname} yang belum vote! Waktu voting 30 detik dimulai.`,
            });
          }
        } else {
          nextPhaseEndsAt = null;
        }
      }

      return {
        state: { ...state, votes: nextVotes, phaseEndsAt: nextPhaseEndsAt },
        systemMessages: systemMessages.length > 0 ? systemMessages : undefined,
      };
    }

    case "SUBMIT_MR_BLANK_GUESS": {
      const nextGuessSeq = state.mrBlankLastGuessSeq + 1;
      const isCorrect =
        state.citizenWord !== null &&
        normalizeWord(action.data.guess) === normalizeWord(state.citizenWord);

      // Keep the Mr. Blank modal open for ELIMINATION_REVEAL_DURATION_MS showing their guess & result before continuing
      return {
        state: {
          ...state,
          phase: "ELIMINATION_REVEAL",
          phaseEndsAt: now + ELIMINATION_REVEAL_DURATION_MS,
          mrBlankGuessPlayerId: null,
          mrBlankLastGuess: action.data.guess,
          mrBlankLastGuessCorrect: isCorrect,
          mrBlankLastGuessSeq: nextGuessSeq,
        },
        systemMessages: [
          {
            channel: "public",
            content: isCorrect
              ? `Mr. Blank berhasil menebak kata Citizen ("${state.citizenWord}")!`
              : action.data.guess === "-"
                ? "Waktu tebakan Mr. Blank habis!"
                : `Tebakan Mr. Blank ("${action.data.guess}") salah!`,
          },
        ],
      };
    }
  }
}

export function onUndercoverTimeout(
  state: UndercoverState,
  now: number,
): GameActionResult<UndercoverState> {
  if (state.phase === "CLUE_ROUND") {
    const currentPlayerId = state.turnOrder[state.currentTurnIndex];
    if (!currentPlayerId) return { state };
    return reduceUndercover(
      state,
      currentPlayerId,
      { actionType: "SUBMIT_CLUE", data: { clue: "(Waktu habis)" } },
      now,
    );
  }

  if (state.phase === "VOTING") {
    return resolveVoting(state, now);
  }

  if (state.phase === "ELIMINATION_REVEAL") {
    if (state.mrBlankLastGuessCorrect === true) {
      const mrBlankId = state.lastElimination?.eliminatedPlayerId ?? null;
      const winner: GameResult = {
        winnerTeam: "mr_blank",
        winnerPlayerIds: mrBlankId ? [mrBlankId] : [],
        reason: `Mr. Blank berhasil menebak kata Citizen ("${state.citizenWord}") dan langsung menang!`,
      };
      return finalizeGameOver(state, winner);
    }

    const winner = checkWinner(state);
    if (winner) {
      return finalizeGameOver(state, winner);
    }

    return {
      state: startNextRound(state, state.round + 1, now),
    };
  }

  if (state.phase === "MR_BLANK_GUESS" && state.mrBlankGuessPlayerId) {
    return reduceUndercover(
      state,
      state.mrBlankGuessPlayerId,
      { actionType: "SUBMIT_MR_BLANK_GUESS", data: { guess: "-" } },
      now,
    );
  }

  return { state };
}

export function getUndercoverPlayerView(
  state: UndercoverState,
  playerId: string,
): UndercoverPlayerView {
  const me = state.players.find((p) => p.id === playerId);
  const isGameOver = state.phase === "GAME_OVER";

  let knownRole: UndercoverRole | null = null;
  if (me?.role) {
    if (isGameOver || !me.alive || me.role === "mr_blank" || !state.config.blindRole) {
      knownRole = me.role;
    }
  }

  const hasAssignedRoles = state.players.some((p) => p.role !== null);
  const roleSummary = hasAssignedRoles
    ? {
      citizen: state.players.filter((p) => p.role === "citizen").length,
      undercover: state.players.filter((p) => p.role === "undercover").length,
      mrBlank: state.players.filter((p) => p.role === "mr_blank").length,
    }
    : (() => {
      const clamped = clampRoleCounts(state.players.length, state.config);
      return {
        citizen: Math.max(0, state.players.length - clamped.undercoverCount - clamped.mrBlankCount),
        undercover: clamped.undercoverCount,
        mrBlank: clamped.mrBlankCount,
      };
    })();

  return {
    phase: state.phase,
    matchRound: state.sessionData.matchRound,
    round: state.round,
    config: state.config,
    me: {
      id: playerId,
      alive: me?.alive ?? false,
      ready: me?.ready ?? false,
      word: me?.word ?? null,
      knownRole,
      hasSubmittedCustomWords: Boolean(state.submittedCustomWords[playerId]),
      myVote: state.votes[playerId] ?? null,
    },
    players: state.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatar: p.avatar,
      alive: p.alive,
      ready: p.ready,
      score: state.sessionData.scores[p.id] ?? 0,
      roundDelta: isGameOver ? (state.roundScoreDelta[p.id] ?? 0) : 0,
      revealedRole: isGameOver || !p.alive ? p.role : null,
      revealedWord: isGameOver ? p.word : null,
    })),
    roleSummary,
    submittedCustomWordPlayerIds: Object.keys(state.submittedCustomWords),
    customPoolRemaining: state.sessionData.customPool.length,
    turnOrder: state.turnOrder,
    currentTurnPlayerId:
      state.phase === "CLUE_ROUND" ? (state.turnOrder[state.currentTurnIndex] ?? null) : null,
    clues: state.clues,
    liveVotes:
      (state.phase === "VOTING" ||
        state.phase === "ELIMINATION_REVEAL" ||
        state.phase === "MR_BLANK_GUESS") &&
        state.config.voteMode === "open"
        ? { ...state.votes }
        : null,
    votedPlayerIds: Object.keys(state.votes),
    lastElimination: state.lastElimination,
    mrBlankGuessPlayerId: state.mrBlankGuessPlayerId,
    mrBlankLastGuess: state.mrBlankLastGuess,
    mrBlankLastGuessCorrect: state.mrBlankLastGuessCorrect,
    mrBlankLastGuessSeq: state.mrBlankLastGuessSeq,
    winner: state.winner,
    revealSummary: isGameOver
      ? {
        citizenWord: state.citizenWord,
        undercoverWord: roleSummary.undercover > 0 ? state.undercoverWord : null,
      }
      : null,
  };
}

export function getUndercoverChatChannels(state: UndercoverState, playerId: string): ChatChannel[] {
  if (state.phase === "GAME_OVER") return ["public", "lobby"];
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return [];
  if (!player.alive) return ["dead"];
  return ["public"];
}
