import { describe, expect, test } from "bun:test";
import { createSeededRng } from "@gemoji/game-core";
import type { Player } from "@gemoji/shared";
import {
  ANAGRAM_SHUFFLE_INTERVAL_MS,
  CORRECT_GUESS_POINTS,
  DUPLICATE_GUESS_PENALTY,
  REVEAL_INTERVAL_MS,
  wordspamGameModule,
} from "../src/index";
import { onWordspamTimeout, reduceWordspam } from "../src/engine";

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    nickname: `Pemain${i + 1}`,
    avatar: "fox",
    isHost: i === 0,
    isConnected: true,
    joinedAt: i,
  }));
}

describe("wordspam game engine", () => {
  test("Mode Reveal: reveals 1 random letter at start and +1 every 10s", () => {
    const rng = createSeededRng(42);
    const config = wordspamGameModule.parseConfig({ mode: "reveal", targetPoints: 100 });
    let state = wordspamGameModule.init(makePlayers(2), config, {
      now: 1000,
      rng,
      libraryWords: ["PELANGI"],
    });

    expect(state.phase).toBe("PLAYING");
    expect(state.revealedCount).toBe(1);
    expect(state.phaseEndsAt).toBe(1000 + REVEAL_INTERVAL_MS);

    const view1 = wordspamGameModule.getPlayerView(state, "p1");
    expect(view1.slots.filter((c) => c !== null).length).toBe(1);
    expect(view1.revealedSecretWord).toBeNull();

    // Setelah 10 detik -> 2 huruf terbuka
    state = onWordspamTimeout(state, 1000 + REVEAL_INTERVAL_MS, rng).state;
    expect(state.revealedCount).toBe(2);
    const view2 = wordspamGameModule.getPlayerView(state, "p1");
    expect(view2.slots.filter((c) => c !== null).length).toBe(2);

    // Pastikan urutan revealOrder mencakup semua indeks unik 0..6
    expect(new Set(state.revealOrder).size).toBe(7);
  });

  test("Mode Anagram: reveals all letters immediately and auto-shuffles every 5s", () => {
    const rng = createSeededRng(7);
    const config = wordspamGameModule.parseConfig({ mode: "anagram", targetPoints: 80 });
    let state = wordspamGameModule.init(makePlayers(3), config, {
      now: 1000,
      rng,
      libraryWords: ["RENDANG"],
    });

    expect(state.phase).toBe("PLAYING");
    expect(state.phaseEndsAt).toBe(1000 + ANAGRAM_SHUFFLE_INTERVAL_MS);
    expect(state.scrambledLetters.length).toBe(7);
    expect(state.scrambledLetters.join("")).not.toBe("RENDANG");
    expect([...state.scrambledLetters].sort().join("")).toBe("RENDANG".split("").sort().join(""));

    const firstOrder = state.scrambledLetters.join("");
    state = onWordspamTimeout(state, 1000 + ANAGRAM_SHUFFLE_INTERVAL_MS, rng).state;
    expect(state.phase).toBe("PLAYING");
    expect(state.phaseEndsAt).toBe(1000 + ANAGRAM_SHUFFLE_INTERVAL_MS * 2);
    expect(state.scrambledLetters.join("")).not.toBe("RENDANG");
    expect(state.scrambledLetters.join("")).not.toBe(firstOrder);
    expect([...state.scrambledLetters].sort().join("")).toBe("RENDANG".split("").sort().join(""));
  });

  test("correct guess awards +10 points, duplicate guess from another player deducts -3 points, self-repeat has no penalty", () => {
    const rng = createSeededRng(11);
    const config = wordspamGameModule.parseConfig({ mode: "reveal", targetPoints: 80 });
    let state = wordspamGameModule.init(makePlayers(2), config, {
      now: 1000,
      rng,
      libraryWords: ["KOMPUTER", "HARIMAU"],
    });

    // p1 menulis tebakan salah "KUCING" -> 0 poin, tercatat di submittedWords
    state = reduceWordspam(
      state,
      "p1",
      { actionType: "SUBMIT_GUESS", data: { word: "kucing" } },
      2000,
      rng,
    ).state;
    expect(state.players.find((p) => p.id === "p1")?.score).toBe(0);
    expect(state.submittedWords["KUCING"]).toBe("p1");

    // p1 menulis "KUCING" lagi sendiri -> tidak kena penalti -3
    state = reduceWordspam(
      state,
      "p1",
      { actionType: "SUBMIT_GUESS", data: { word: "KUCING" } },
      2200,
      rng,
    ).state;
    expect(state.players.find((p) => p.id === "p1")?.score).toBe(0);
    expect(state.players.find((p) => p.id === "p1")?.lastSelfRepeatAt).toBe(2200);

    // p2 menulis "KUCING" yang sudah ditulis p1 -> dikurangi 3 poin!
    state = reduceWordspam(
      state,
      "p2",
      { actionType: "SUBMIT_GUESS", data: { word: "kucing" } },
      2500,
      rng,
    ).state;
    expect(state.players.find((p) => p.id === "p2")?.score).toBe(-DUPLICATE_GUESS_PENALTY);
    expect(state.players.find((p) => p.id === "p2")?.penaltyCount).toBe(1);
    expect(state.guesses.at(-1)?.kind).toBe("duplicate_penalty");

    // p2 menebak benar kata rahasia (case-insensitive) -> +10 poin (dari -3 jadi 7), ronde selesai
    state = reduceWordspam(
      state,
      "p2",
      { actionType: "SUBMIT_GUESS", data: { word: state.secretWord.toLowerCase() } },
      3000,
      rng,
    ).state;
    expect(state.phase).toBe("ROUND_END");
    expect(state.players.find((p) => p.id === "p2")?.score).toBe(
      CORRECT_GUESS_POINTS - DUPLICATE_GUESS_PENALTY,
    );
    expect(state.lastRoundResult?.winnerPlayerId).toBe("p2");
  });

  test("reaching targetPoints (80/100/150) triggers GAME_OVER immediately", () => {
    const rng = createSeededRng(15);
    const config = wordspamGameModule.parseConfig({ mode: "anagram", targetPoints: 80 });
    let state = wordspamGameModule.init(makePlayers(2), config, {
      now: 1000,
      rng,
      libraryWords: ["PESAWAT"],
    });

    // Set skor p1 ke 70 -> 1 tebakan benar (+10) langsung mencapai 80 dan menang!
    state = {
      ...state,
      players: state.players.map((p) => (p.id === "p1" ? { ...p, score: 70 } : p)),
    };

    state = reduceWordspam(
      state,
      "p1",
      { actionType: "SUBMIT_GUESS", data: { word: "PESAWAT" } },
      4000,
      rng,
    ).state;

    expect(state.phase).toBe("GAME_OVER");
    expect(state.players.find((p) => p.id === "p1")?.score).toBe(80);
    expect(state.winner?.winnerPlayerIds).toEqual(["p1"]);
  });
});
