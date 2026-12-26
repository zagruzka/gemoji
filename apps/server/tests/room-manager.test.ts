import { describe, expect, test } from "bun:test";
import { astronoiseGameModule, type AstronoisePlayerView } from "@gemoji/game-astronoise";
import { GameRegistry } from "@gemoji/game-core";
import { tagdashGameModule, type TagdashPlayerView } from "@gemoji/game-tagdash";
import { undercoverGameModule, type UndercoverPlayerView } from "@gemoji/game-undercover";
import { unoGameModule, type UnoPlayerView } from "@gemoji/game-uno";
import { wordspamGameModule, type WordspamPlayerView } from "@gemoji/game-wordspam";
import type { ServerMessage } from "@gemoji/shared";
import { RoomManager, type ClientSocketSink } from "../src/rooms/manager";
import { InMemoryRoomStore } from "../src/rooms/store";

function createMockSink() {
  const sent: ServerMessage[] = [];
  const sink: ClientSocketSink = {
    send(msg) {
      sent.push(msg);
    },
  };
  return { sink, sent };
}

function getLatestView(sent: ServerMessage[]): UndercoverPlayerView | undefined {
  for (let i = sent.length - 1; i >= 0; i--) {
    const msg = sent[i];
    if (msg?.type === "GAME_STATE_VIEW") {
      return msg.payload.view as UndercoverPlayerView;
    }
  }
  return undefined;
}

describe("RoomManager integration (Lobby + Chat + Undercover)", () => {
  test("full flow: join, chat rate-limit, custom word pool exhaustion, reconnect", () => {
    const registry = new GameRegistry();
    registry.register(undercoverGameModule);
    const manager = new RoomManager(new InMemoryRoomStore(), registry);

    const room = manager.createRoom("undercover");
    const s1 = createMockSink();
    const s2 = createMockSink();
    const s3 = createMockSink();

    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1.sink)).toEqual({
      ok: true,
      isHost: true,
    });
    expect(manager.joinRoom(room.roomCode, "p2", "Ani", "cat", s2.sink)).toEqual({
      ok: true,
      isHost: false,
    });
    expect(manager.joinRoom(room.roomCode, "p3", "Cici", "panda", s3.sink)).toEqual({
      ok: true,
      isHost: false,
    });

    // Host configures custom word mode + open voting + unlimited timer
    expect(
      manager.updateConfig(room.roomCode, "p1", {
        config: {
          wordMode: "custom",
          voteDuration: 0,
          voteMode: "open",
          undercoverCount: 1,
          mrBlankCount: 0,
        },
      }),
    ).toBeNull();

    // Non-host cannot update config
    expect(manager.updateConfig(room.roomCode, "p2", { config: { voteMode: "secret" } })).not.toBeNull();

    // Chat works & enforces 5 msgs / 5s rate limit
    for (let i = 0; i < 5; i++) {
      expect(manager.handleChat(room.roomCode, "p1", "lobby", `Halo ${i}`)).toBeNull();
    }
    expect(manager.handleChat(room.roomCode, "p1", "lobby", "Spam!")).not.toBeNull();

    // Start game -> enters SUBMIT_CUSTOM_WORDS
    expect(manager.startGame(room.roomCode, "p1")).toBeNull();
    expect(getLatestView(s1.sent)?.phase).toBe("SUBMIT_CUSTOM_WORDS");

    // Each of the 3 players submits 1 pair (= 3 pairs total in pool)
    for (const pid of ["p1", "p2", "p3"]) {
      expect(
        manager.handleGameAction(room.roomCode, pid, {
          actionType: "SUBMIT_CUSTOM_WORDS",
          data: {
            pairs: [{ wordA: `A1_${pid}`, wordB: `B1_${pid}` }],
          },
        }),
      ).toBeNull();
    }

    // Now in REVEAL_WORD with 2 pairs left in pool
    const v1 = getLatestView(s1.sent)!;
    expect(v1.phase).toBe("REVEAL_WORD");
    expect(v1.customPoolRemaining).toBe(2);

    // Reconnect p2 receives CHAT_HISTORY + current personal GAME_STATE_VIEW
    const s2Reconnect = createMockSink();
    expect(manager.joinRoom(room.roomCode, "p2", "Ani", "cat", s2Reconnect.sink)).toEqual({
      ok: true,
      isHost: false,
    });
    expect(s2Reconnect.sent.some((m) => m.type === "CHAT_HISTORY")).toBe(true);
    const v2Reconnect = getLatestView(s2Reconnect.sent)!;
    expect(v2Reconnect.phase).toBe("REVEAL_WORD");
    expect(v2Reconnect.me.word).not.toBeNull();

    // Play 2 more starts to drain all 2 remaining pairs from pool
    for (let round = 0; round < 2; round++) {
      expect(manager.startGame(room.roomCode, "p1")).toBeNull();
      expect(getLatestView(s1.sent)?.phase).toBe("REVEAL_WORD");
    }
    expect(getLatestView(s1.sent)?.customPoolRemaining).toBe(0);

    // Next start after pool exhausted automatically asks players for 1 new word pair!
    expect(manager.startGame(room.roomCode, "p1")).toBeNull();
    expect(getLatestView(s1.sent)?.phase).toBe("SUBMIT_CUSTOM_WORDS");
  });

  test("auto-shuts down room after emptyRoomTtlMs when all players offline/left, and cancels if someone rejoins", async () => {
    const registry = new GameRegistry();
    registry.register(undercoverGameModule);
    const manager = new RoomManager(new InMemoryRoomStore(), registry, {
      emptyRoomTtlMs: 60,
      disconnectGraceMs: 0,
    });

    const room = manager.createRoom("undercover");
    const s1 = createMockSink();
    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1.sink)).toEqual({
      ok: true,
      isHost: true,
    });

    // Disconnect -> starts 60ms shutdown timer, then reconnect at 25ms -> cancels shutdown!
    manager.handleDisconnect(room.roomCode, "p1");
    await Bun.sleep(25);
    expect(manager.getRoom(room.roomCode)).toBeDefined();

    const s1Re = createMockSink();
    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1Re.sink)).toEqual({
      ok: true,
      isHost: true,
    });
    await Bun.sleep(60);
    expect(manager.getRoom(room.roomCode)).toBeDefined(); // Still alive!

    // Now leave room permanently -> after 60ms room is deleted
    manager.leaveRoom(room.roomCode, "p1");
    await Bun.sleep(85);
    expect(manager.getRoom(room.roomCode)).toBeUndefined();
  });

  test("UNO room flow: create, start 2-player match, and draw card", () => {
    const registry = new GameRegistry();
    registry.register(unoGameModule);
    const manager = new RoomManager(new InMemoryRoomStore(), registry);

    const room = manager.createRoom("uno");
    const s1 = createMockSink();
    const s2 = createMockSink();
    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1.sink)).toEqual({
      ok: true,
      isHost: true,
    });
    expect(manager.joinRoom(room.roomCode, "p2", "Ani", "cat", s2.sink)).toEqual({
      ok: true,
      isHost: false,
    });
    expect(
      manager.updateConfig(room.roomCode, "p1", {
        config: { stacking: true, turnDurationSec: 20, startingHandSize: 7 },
      }),
    ).toBeNull();
    expect(manager.startGame(room.roomCode, "p1")).toBeNull();

    const getLatestUno = (sent: ServerMessage[]): UnoPlayerView | undefined => {
      for (let i = sent.length - 1; i >= 0; i--) {
        const msg = sent[i];
        if (msg?.type === "GAME_STATE_VIEW" && msg.payload.gameId === "uno") {
          return msg.payload.view as UnoPlayerView;
        }
      }
      return undefined;
    };

    const v1 = getLatestUno(s1.sent)!;
    expect(v1.phase).toBe("PLAYING");
    expect(v1.me.hand.length).toBe(7);
    const activeId = v1.currentTurnPlayerId!;
    expect(
      manager.handleGameAction(room.roomCode, activeId, {
        actionType: "DRAW_CARD",
        data: {},
      }),
    ).toBeNull();
    const vAfter = getLatestUno(activeId === "p1" ? s1.sent : s2.sent)!;
    expect(vAfter.me.hand.length).toBe(8);
  });

  test("page refresh within disconnectGraceMs does NOT mark player offline, migrate host, or spam offline/online chat", async () => {
    const registry = new GameRegistry();
    registry.register(undercoverGameModule);
    const manager = new RoomManager(new InMemoryRoomStore(), registry, {
      disconnectGraceMs: 60,
    });

    const room = manager.createRoom("undercover");
    const s1 = createMockSink();
    const s2 = createMockSink();
    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1.sink)).toEqual({
      ok: true,
      isHost: true,
    });
    expect(manager.joinRoom(room.roomCode, "p2", "Ani", "cat", s2.sink)).toEqual({
      ok: true,
      isHost: false,
    });

    // Simulasi Host (p1) refresh halaman: disconnect lalu join lagi dalam 20ms (< 60ms grace)
    manager.handleDisconnect(room.roomCode, "p1", s1.sink);
    expect(room.players.find((p) => p.id === "p1")?.isConnected).toBe(true);
    expect(room.hostId).toBe("p1");

    await Bun.sleep(20);
    const s1Refreshed = createMockSink();
    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1Refreshed.sink)).toEqual({
      ok: true,
      isHost: true,
    });

    // Stale close dari socket lama setelah socket baru terpasang harus diabaikan
    manager.handleDisconnect(room.roomCode, "p1", s1.sink);

    await Bun.sleep(75);
    expect(room.players.find((p) => p.id === "p1")?.isConnected).toBe(true);
    expect(room.hostId).toBe("p1");
    expect(
      room.chatHistory.some(
        (m) => m.content.includes("sedang offline") || m.content.includes("kembali online"),
      ),
    ).toBe(false);

    // Jika benar-benar putus > 60ms, barulah ditandai offline & host berpindah ke p2
    manager.handleDisconnect(room.roomCode, "p1", s1Refreshed.sink);
    await Bun.sleep(75);
    expect(room.players.find((p) => p.id === "p1")?.isConnected).toBe(false);
    expect(room.hostId).toBe("p2");
    expect(room.chatHistory.some((m) => m.content.includes("sedang offline"))).toBe(true);
  });

  test("switching games in lobby: host-only, resets config, notifies lobby chat, and enforces maxPlayers on start", () => {
    const registry = new GameRegistry();
    registry.register(undercoverGameModule);
    registry.register(unoGameModule);
    registry.register(astronoiseGameModule);
    const manager = new RoomManager(new InMemoryRoomStore(), registry);

    const room = manager.createRoom("undercover");
    const sinks = Array.from({ length: 9 }, () => createMockSink());
    for (let i = 0; i < 9; i++) {
      const res = manager.joinRoom(room.roomCode, `p${i + 1}`, `Pemain${i + 1}`, "fox", sinks[i]!.sink);
      expect(res.ok).toBe(true);
    }

    // Non-host tidak bisa mengganti game
    expect(manager.updateConfig(room.roomCode, "p2", { gameId: "uno" })).not.toBeNull();
    expect(room.gameId).toBe("undercover");

    // Host mengganti game dari Undercover -> UNO (kapasitas maks 8, saat ini 9 pemain)
    expect(manager.updateConfig(room.roomCode, "p1", { gameId: "uno" })).toBeNull();
    expect(room.gameId).toBe("uno");
    expect(room.config).toEqual(unoGameModule.defaultConfig);
    expect(
      room.chatHistory.some(
        (m) => m.isSystem && m.channel === "lobby" && m.content.includes("mengganti game ke UNO"),
      ),
    ).toBe(true);

    // Start UNO ditolak karena melebihi batas maksimal 8 pemain
    const tooManyUnoErr = manager.startGame(room.roomCode, "p1");
    expect(tooManyUnoErr).not.toBeNull();
    expect(tooManyUnoErr).toContain("Maksimal 8 pemain");

    // Setelah Host mengeluarkan 1 pemain (menjadi 8), UNO bisa dimulai
    expect(manager.kickPlayer(room.roomCode, "p1", "p9")).toBeNull();
    expect(room.players.length).toBe(8);
    expect(manager.startGame(room.roomCode, "p1")).toBeNull();
    expect(room.status).toBe("PLAYING");

    // Tidak bisa ganti game saat PLAYING
    expect(manager.updateConfig(room.roomCode, "p1", { gameId: "astronoise" })).not.toBeNull();

    // Kembali ke lobby, lalu ganti ke Astronoise (maks 8 pemain) dan langsung bisa mulai
    expect(manager.returnToLobby(room.roomCode, "p1")).toBeNull();
    expect(manager.updateConfig(room.roomCode, "p1", { gameId: "astronoise" })).toBeNull();
    expect(room.gameId).toBe("astronoise");
    expect(manager.startGame(room.roomCode, "p1")).toBeNull();
    expect(room.status).toBe("PLAYING");
  });

  test("Wordspam room flow: create, configure Anagram mode, submit guesses & duplicate penalty", () => {
    const registry = new GameRegistry();
    registry.register(wordspamGameModule);
    const manager = new RoomManager(new InMemoryRoomStore(), registry);

    const room = manager.createRoom("wordspam");
    const s1 = createMockSink();
    const s2 = createMockSink();
    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1.sink)).toEqual({
      ok: true,
      isHost: true,
    });
    expect(manager.joinRoom(room.roomCode, "p2", "Ani", "cat", s2.sink)).toEqual({
      ok: true,
      isHost: false,
    });
    expect(
      manager.updateConfig(room.roomCode, "p1", {
        config: { mode: "anagram", targetPoints: 80 },
      }),
    ).toBeNull();
    expect(manager.startGame(room.roomCode, "p1")).toBeNull();

    const getLatestWs = (sent: ServerMessage[]): WordspamPlayerView | undefined => {
      for (let i = sent.length - 1; i >= 0; i--) {
        const msg = sent[i];
        if (msg?.type === "GAME_STATE_VIEW" && msg.payload.gameId === "wordspam") {
          return msg.payload.view as WordspamPlayerView;
        }
      }
      return undefined;
    };

    const v1 = getLatestWs(s1.sent)!;
    expect(v1.phase).toBe("PLAYING");
    expect(v1.config.mode).toBe("anagram");
    expect(v1.config.targetPoints).toBe(80);
    expect(v1.scrambledLetters.length).toBe(v1.wordLength);

    // p1 menebak kata salah, lalu p2 meniru kata yang sama -> p2 kena penalti -3
    expect(
      manager.handleGameAction(room.roomCode, "p1", {
        actionType: "SUBMIT_GUESS",
        data: { word: "ZZZZZ" },
      }),
    ).toBeNull();
    expect(
      manager.handleGameAction(room.roomCode, "p2", {
        actionType: "SUBMIT_GUESS",
        data: { word: "zzzzz" },
      }),
    ).toBeNull();

    const v2 = getLatestWs(s2.sent)!;
    expect(v2.me.score).toBe(-3);
    expect(v2.me.penaltyCount).toBe(1);
    expect(v2.me.lastPenaltyOwnerName).toBe("Budi");
  });

  test("Astronoise room flow: create, configure filter & preset, start 3-player 1+2 squad, ready check -> prep", () => {
    const registry = new GameRegistry();
    registry.register(astronoiseGameModule);
    const manager = new RoomManager(new InMemoryRoomStore(), registry);

    const room = manager.createRoom("astronoise");
    const s1 = createMockSink();
    const s2 = createMockSink();
    const s3 = createMockSink();

    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1.sink)).toEqual({
      ok: true,
      isHost: true,
    });
    expect(manager.joinRoom(room.roomCode, "p2", "Ani", "cat", s2.sink)).toEqual({
      ok: true,
      isHost: false,
    });
    expect(manager.joinRoom(room.roomCode, "p3", "Cici", "owl", s3.sink)).toEqual({
      ok: true,
      isHost: false,
    });

    expect(
      manager.updateConfig(room.roomCode, "p1", {
        config: { totalSectors: 5, moduleFilter: "alien_glyphs", durationPreset: "panic" },
      }),
    ).toBeNull();

    expect(manager.startGame(room.roomCode, "p1")).toBeNull();
    expect(room.status).toBe("PLAYING");

    const getLatestAstro = (sent: ServerMessage[]): AstronoisePlayerView | undefined => {
      for (let i = sent.length - 1; i >= 0; i--) {
        const msg = sent[i];
        if (msg?.type === "GAME_STATE_VIEW" && msg.payload.gameId === "astronoise") {
          return msg.payload.view as AstronoisePlayerView;
        }
      }
      return undefined;
    };

    const v1 = getLatestAstro(s1.sent)!;
    expect(v1.phase).toBe("READY_CHECK");
    expect(v1.totalSectors).toBe(5);
    expect(v1.moduleType).toBe("ALIEN_GLYPHS");
    expect(v1.squads.length).toBe(1);
    expect(v1.squads[0]!.actorCount).toBe(2);
    expect(v1.squads[0]!.compositionLabel).toBe("1+2");
    expect("actorIds" in v1.squads[0]!).toBe(false);

    // All 3 players mark READY -> transitions to SECTOR_PREP with countdown
    expect(manager.handleGameAction(room.roomCode, "p1", { actionType: "PLAYER_READY", data: {} })).toBeNull();
    expect(manager.handleGameAction(room.roomCode, "p2", { actionType: "PLAYER_READY", data: {} })).toBeNull();
    expect(manager.handleGameAction(room.roomCode, "p3", { actionType: "PLAYER_READY", data: {} })).toBeNull();

    const vPrep = getLatestAstro(s1.sent)!;
    expect(vPrep.phase).toBe("SECTOR_PREP");
    expect(vPrep.phaseTransitionEndsAt).not.toBeNull();
  });

  test("updateProfile updates nickname and avatar in lobby and syncs active gameState while playing", () => {
    const registry = new GameRegistry();
    registry.register(unoGameModule);
    const manager = new RoomManager(new InMemoryRoomStore(), registry);

    const room = manager.createRoom("uno");
    const s1 = createMockSink();
    const s2 = createMockSink();
    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1.sink)).toEqual({
      ok: true,
      isHost: true,
    });
    expect(manager.joinRoom(room.roomCode, "p2", "Ani", "cat", s2.sink)).toEqual({
      ok: true,
      isHost: false,
    });

    // Update profile di Lobby
    expect(manager.updateProfile(room.roomCode, "p2", "Rina", "owl")).toBeNull();
    expect(room.players.find((p) => p.id === "p2")?.nickname).toBe("Rina");
    expect(room.players.find((p) => p.id === "p2")?.avatar).toBe("owl");
    expect(
      room.chatHistory.some(
        (m) => m.isSystem && m.channel === "lobby" && m.content.includes("Ani mengganti nama menjadi Rina"),
      ),
    ).toBe(true);

    // Mulai game, lalu ganti profil saat PLAYING -> gameState & GAME_STATE_VIEW ikut tersinkron
    expect(manager.startGame(room.roomCode, "p1")).toBeNull();
    expect(manager.updateProfile(room.roomCode, "p1", "BudiPro", "tiger")).toBeNull();

    const latestUno = [...s2.sent]
      .reverse()
      .find((m) => m.type === "GAME_STATE_VIEW" && m.payload.gameId === "uno");
    expect(latestUno).toBeDefined();
    if (latestUno?.type === "GAME_STATE_VIEW") {
      const view = latestUno.payload.view as UnoPlayerView;
      const p1InGame = view.players.find((p) => p.id === "p1");
      expect(p1InGame?.nickname).toBe("BudiPro");
      expect(p1InGame?.avatar).toBe("tiger");
    }
  });

  test("Tagdash room flow: create, configure mode/map, start real-time match, send input & dash", async () => {
    const registry = new GameRegistry();
    registry.register(tagdashGameModule);
    const manager = new RoomManager(new InMemoryRoomStore(), registry);

    const room = manager.createRoom("tagdash");
    const s1 = createMockSink();
    const s2 = createMockSink();
    expect(manager.joinRoom(room.roomCode, "p1", "Budi", "fox", s1.sink)).toEqual({
      ok: true,
      isHost: true,
    });
    expect(manager.joinRoom(room.roomCode, "p2", "Ani", "cat", s2.sink)).toEqual({
      ok: true,
      isHost: false,
    });
    expect(
      manager.updateConfig(room.roomCode, "p1", {
        config: { mode: "flag", mapId: "space", matchDurationSec: 60 },
      }),
    ).toBeNull();
    expect(manager.startGame(room.roomCode, "p1")).toBeNull();

    expect(
      manager.handleGameAction(room.roomCode, "p1", {
        actionType: "SET_INPUT",
        data: { dx: 1, dy: 0 },
      }),
    ).toBeNull();

    const latestTagdash = [...s1.sent]
      .reverse()
      .find((m) => m.type === "GAME_STATE_VIEW" && m.payload.gameId === "tagdash");
    expect(latestTagdash).toBeDefined();
    if (latestTagdash?.type === "GAME_STATE_VIEW") {
      const view = latestTagdash.payload.view as TagdashPlayerView;
      expect(view.phase).toBe("COUNTDOWN");
      expect(view.mode).toBe("flag");
      expect(view.mapId).toBe("space");
      expect(view.players.length).toBe(2);
    }

    // Stop tick loop cleanly by returning to lobby
    expect(manager.returnToLobby(room.roomCode, "p1")).toBeNull();
  });
});
