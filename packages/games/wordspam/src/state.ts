import type { BaseGameState, GameResult } from "@gemoji/game-core";
import type { AvatarId } from "@gemoji/shared";
import { z } from "zod";

export type WordspamMode = "reveal" | "anagram";
export type WordspamPhase = "PLAYING" | "ROUND_END" | "GAME_OVER";

export const WordspamConfigSchema = z.object({
  /** Mode Reveal: 1 huruf terbuka di awal lalu +1 huruf acak tiap 10 detik. Mode Anagram: semua huruf terbuka acak. */
  mode: z.enum(["reveal", "anagram"]).default("reveal"),
  /** Target poin untuk memenangkan pertandingan */
  targetPoints: z.union([z.literal(80), z.literal(100), z.literal(150)]).default(100),
});

export type WordspamConfig = z.infer<typeof WordspamConfigSchema>;

export interface WordspamPlayerInternal {
  id: string;
  nickname: string;
  avatar: AvatarId;
  score: number;
  correctCount: number;
  penaltyCount: number;
  lastPenaltyAt: number | null;
  lastPenaltyWord: string | null;
  lastPenaltyOwnerName: string | null;
  lastSelfRepeatAt: number | null;
}

export interface WordspamGuessEntry {
  id: string;
  playerId: string;
  nickname: string;
  word: string;
  kind: "wrong" | "duplicate_penalty" | "correct";
  pointsDelta: number;
  originalOwnerName: string | null;
  timestamp: number;
}

export interface WordspamRoundResult {
  round: number;
  secretWord: string;
  winnerPlayerId: string | null;
  reason: "guessed" | "timeout" | "skipped";
}

export interface WordspamSessionData {
  usedWords: string[];
}

export interface WordspamState extends BaseGameState {
  phase: WordspamPhase;
  config: WordspamConfig;
  round: number;
  secretWord: string;
  wordPool: string[];
  /** Urutan indeks huruf yang dibuka secara acak di mode Reveal */
  revealOrder: number[];
  /** Jumlah huruf yang sudah terbuka saat ini di mode Reveal */
  revealedCount: number;
  /** Huruf teracak untuk mode Anagram */
  scrambledLetters: string[];
  /** Map kata ternormalisasi -> playerId pertama yang menulis kata itu di ronde ini */
  submittedWords: Record<string, string>;
  /** Riwayat spam tebakan di ronde berjalan (maks 40 terakhir) */
  guesses: WordspamGuessEntry[];
  players: WordspamPlayerInternal[];
  lastRoundResult: WordspamRoundResult | null;
  winner: GameResult | null;
  sessionData: WordspamSessionData;
  guessSeq: number;
}

export interface WordspamPublicPlayer {
  id: string;
  nickname: string;
  avatar: AvatarId;
  score: number;
  correctCount: number;
  penaltyCount: number;
}

export interface WordspamPlayerView {
  phase: WordspamPhase;
  round: number;
  config: WordspamConfig;
  wordLength: number;
  /** Di mode Reveal: array panjang wordLength berisi huruf terbuka atau null. Di ROUND_END/GAME_OVER: semua huruf terbuka. */
  slots: Array<string | null>;
  /** Di mode Anagram: semua huruf dalam urutan acak. */
  scrambledLetters: string[];
  revealedCount: number;
  guesses: WordspamGuessEntry[];
  me: {
    id: string;
    score: number;
    correctCount: number;
    penaltyCount: number;
    lastPenaltyAt: number | null;
    lastPenaltyWord: string | null;
    lastPenaltyOwnerName: string | null;
    lastSelfRepeatAt: number | null;
  };
  players: WordspamPublicPlayer[];
  lastRoundResult: WordspamRoundResult | null;
  winner: GameResult | null;
  revealedSecretWord: string | null;
}
