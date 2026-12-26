import type { AstronoisePlayerView } from "@gemoji/game-astronoise";
import type { TagdashPlayerView } from "@gemoji/game-tagdash";
import type { UndercoverPlayerView } from "@gemoji/game-undercover";
import type { UnoPlayerView } from "@gemoji/game-uno";
import {
  ANAGRAM_SHUFFLE_INTERVAL_MS,
  REVEAL_INTERVAL_MS,
  type WordspamPlayerView,
} from "@gemoji/game-wordspam";
import type {
  AvatarId,
  ChatChannel,
  ChatMessage,
  RoomPublicState,
  ServerMessage,
} from "@gemoji/shared";
import {
  ArrowLeftIcon,
  BookOpenIcon,
  ClockIcon,
  LogOutIcon,
  MessageCircleIcon,
  UsersIcon,
  WifiIcon,
  WifiOffIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AvatarBadge,
  AvatarPicker,
  GameButton,
  GameModal,
  GamePanel,
  HudPill,
  IconButton,
  LowPolyBackground,
  type ToastTone,
} from "../components/game-ui";
import { ChatDrawer } from "../features/chat/ChatDrawer";
import {
  loadGuestProfile,
  randomAvatar,
  saveGuestProfile,
  type GuestProfile,
} from "../features/connection/profile";
import { useCountdown } from "../features/connection/useCountdown";
import { useGameSocket } from "../features/connection/useGameSocket";
import { LobbyView } from "../features/lobby/LobbyView";
import { GAME_UI_CATALOG, saveSelectedGameId } from "../games/registry";
import { AstronoiseBoard } from "../games/astronoise/AstronoiseBoard";
import { TagdashBoard } from "../games/tagdash/TagdashBoard";
import { UndercoverBoard } from "../games/undercover/UndercoverBoard";
import { UnoBoard } from "../games/uno/UnoBoard";
import { WordspamBoard } from "../games/wordspam/WordspamBoard";

interface RoomPageProps {
  roomCode: string;
  onExitHome: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}

export function RoomPage({ roomCode, onExitHome, onNotify }: RoomPageProps) {
  const [profile, setProfile] = useState<GuestProfile | null>(() => loadGuestProfile());
  const [draftNickname, setDraftNickname] = useState("");
  const [draftAvatar, setDraftAvatar] = useState<AvatarId>(() => randomAvatar());

  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomPublicState | null>(null);
  const [gameView, setGameView] = useState<{ gameId: string; view: unknown } | null>(null);
  const [phaseEndsAt, setPhaseEndsAt] = useState<number | null>(null);
  const [allowedChannels, setAllowedChannels] = useState<ChatChannel[]>(["lobby"]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [chatOpen, setChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatBubble, setChatBubble] = useState<ChatMessage | null>(null);
  const [roomMissing, setRoomMissing] = useState(false);
  const [wordsLoaded, setWordsLoaded] = useState<number | null>(null);
  const [randomWordsLoaded, setRandomWordsLoaded] = useState<number | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showNetworkInfo, setShowNetworkInfo] = useState(false);
  const [editNickname, setEditNickname] = useState("");
  const [editAvatar, setEditAvatar] = useState<AvatarId>("fox");

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const networkMenuRef = useRef<HTMLDivElement | null>(null);

  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;
  const myPlayerIdRef = useRef(myPlayerId);
  myPlayerIdRef.current = myPlayerId;
  const chatBubbleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRoundResultKeyRef = useRef<string | null>(null);
  const lastMrBlankGuessKeyRef = useRef<string | null>(null);
  const lastUnoLogIdRef = useRef<string | null>(null);
  const prevRoomPlayersRef = useRef<Map<string, { nickname: string; isConnected: boolean }> | null>(null);
  const prevGameIdRef = useRef<string | null>(null);

  // Check if room exists on mount
  useEffect(() => {
    fetch(`/api/rooms/${roomCode}`)
      .then((res) => {
        if (!res.ok) setRoomMissing(true);
      })
      .catch(() => {
        // Let WebSocket handle reconnect errors
      });
  }, [roomCode]);

  // Fetch word library counts when inside Undercover or single-word games
  useEffect(() => {
    const usesRandomWordsLibrary = room?.gameId === "wordspam";
    if (
      (room?.gameId !== "undercover" && !usesRandomWordsLibrary) ||
      (room.gameId === "undercover" && wordsLoaded !== null) ||
      (usesRandomWordsLibrary && randomWordsLoaded !== null)
    ) {
      return;
    }
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { wordsLoaded?: number; randomWordsLoaded?: number } | null) => {
        if (typeof data?.wordsLoaded === "number") {
          setWordsLoaded(data.wordsLoaded);
        }
        if (typeof data?.randomWordsLoaded === "number") {
          setRandomWordsLoaded(data.randomWordsLoaded);
        }
      })
      .catch(() => { });
  }, [room?.gameId, wordsLoaded, randomWordsLoaded]);

  const handleServerMessage = useCallback((msg: ServerMessage) => {
    switch (msg.type) {
      case "SESSION_READY":
        setMyPlayerId(msg.payload.playerId);
        break;

      case "ROOM_STATE": {
        const nextPlayers = msg.payload.players;
        const prevMap = prevRoomPlayersRef.current;
        if (prevMap) {
          const nextIds = new Set(nextPlayers.map((p) => p.id));
          for (const [prevId, prevInfo] of prevMap.entries()) {
            if (prevId !== myPlayerIdRef.current && !nextIds.has(prevId)) {
              onNotify(`${prevInfo.nickname} keluar dari room.`, "info");
            }
          }
          for (const p of nextPlayers) {
            if (p.id === myPlayerIdRef.current) continue;
            const prevInfo = prevMap.get(p.id);
            if (prevInfo && prevInfo.nickname !== p.nickname) {
              onNotify(`${prevInfo.nickname} ganti nama jadi ${p.nickname}.`, "info");
            }
          }
        }
        prevRoomPlayersRef.current = new Map(
          nextPlayers.map((p) => [p.id, { nickname: p.nickname, isConnected: p.isConnected }]),
        );

        if (prevGameIdRef.current !== null && prevGameIdRef.current !== msg.payload.gameId) {
          const nextGame = GAME_UI_CATALOG.find((g) => g.id === msg.payload.gameId);
          onNotify(`Game diganti ke ${nextGame?.name ?? msg.payload.gameId}!`, "info");
        }
        prevGameIdRef.current = msg.payload.gameId;

        setRoom(msg.payload);
        saveSelectedGameId(msg.payload.gameId);
        if (msg.payload.status === "LOBBY") {
          setGameView(null);
          setPhaseEndsAt(null);
          setAllowedChannels(["lobby"]);
          lastUnoLogIdRef.current = null;
        }
        break;
      }

      case "GAME_STATE_VIEW": {
        const gameId = msg.payload.gameId;
        setGameView({ gameId, view: msg.payload.view });
        setPhaseEndsAt(msg.payload.phaseEndsAt);
        setAllowedChannels(msg.payload.allowedChatChannels);

        if (gameId === "uno") {
          const unoView = msg.payload.view as UnoPlayerView;
          const latestLog = unoView.logs[unoView.logs.length - 1];
          if (latestLog && latestLog.id !== lastUnoLogIdRef.current) {
            lastUnoLogIdRef.current = latestLog.id;
            if (latestLog.type === "uno") {
              onNotify(latestLog.message, "info");
            } else if (latestLog.type === "catch") {
              onNotify(latestLog.message, "error");
            }
          }
          break;
        }

        if (gameId === "astronoise" || gameId === "wordspam" || gameId === "tagdash") {
          break;
        }

        const nextView = msg.payload.view as UndercoverPlayerView;

        // Reset round result tracker when starting fresh round 1 without elimination
        if (!nextView.lastElimination) {
          lastRoundResultKeyRef.current = null;
          lastMrBlankGuessKeyRef.current = null;
        } else {
          const elim = nextView.lastElimination;
          const elimKey = `${elim.round}:${elim.reason}:${elim.eliminatedPlayerId ?? "none"}`;
          if (lastRoundResultKeyRef.current !== elimKey) {
            lastRoundResultKeyRef.current = elimKey;
            if (elim.reason === "skipped") {
              onNotify(`Ronde ${elim.round}: Voting memilih Skip, tidak ada yang tereliminasi.`, "info");
            } else if (elim.reason === "tie") {
              onNotify(`Ronde ${elim.round}: Hasil voting seri, tidak ada yang tereliminasi.`, "info");
            } else if (elim.reason === "no_votes") {
              onNotify(`Ronde ${elim.round}: Tidak ada suara masuk, lanjut ke ronde berikutnya.`, "info");
            } else if (elim.reason === "voted" && elim.eliminatedPlayerId) {
              const target = nextView.players.find((p) => p.id === elim.eliminatedPlayerId);
              const name = target?.nickname ?? "Pemain";
              const roleLabel =
                elim.eliminatedRole === "undercover"
                  ? "Undercover"
                  : elim.eliminatedRole === "mr_blank"
                    ? "Mr. Blank"
                    : "Citizen";
              if (elim.eliminatedRole === "mr_blank" && nextView.phase === "MR_BLANK_GUESS") {
                onNotify(`${name} tereliminasi & ternyata Mr. Blank! Kesempatan menebak kata Citizen.`, "info");
              } else {
                onNotify(`Ronde ${elim.round}: ${name} tereliminasi (${roleLabel})!`, "error");
              }
            }
          }
        }

        if (nextView.mrBlankLastGuess && nextView.phase !== "MR_BLANK_GUESS") {
          const guessKey = `${nextView.round}:${nextView.mrBlankLastGuess}:${nextView.phase}`;
          if (lastMrBlankGuessKeyRef.current !== guessKey) {
            lastMrBlankGuessKeyRef.current = guessKey;
            if (nextView.winner?.winnerTeam === "mr_blank") {
              onNotify(nextView.winner.reason, "success");
            } else {
              onNotify(`Tebakan Mr. Blank ("${nextView.mrBlankLastGuess}") salah!`, "info");
            }
          }
        }
        break;
      }

      case "CHAT_HISTORY":
        setMessages(msg.payload.messages);
        break;

      case "CHAT_MESSAGE":
        setMessages((prev) => [...prev.slice(-99), msg.payload]);
        if (
          !chatOpenRef.current &&
          !msg.payload.isSystem &&
          msg.payload.senderId !== myPlayerIdRef.current
        ) {
          setUnreadCount((c) => c + 1);
          setChatBubble(msg.payload);
          if (chatBubbleTimerRef.current) {
            clearTimeout(chatBubbleTimerRef.current);
          }
          chatBubbleTimerRef.current = setTimeout(() => {
            setChatBubble(null);
          }, 4500);
        }
        break;

      case "ERROR":
        if (msg.payload.code === "KICKED") {
          onNotify(msg.payload.message, "error");
          onExitHome();
          return;
        }
        if (msg.payload.code === "JOIN_FAILED" && msg.payload.message.includes("tidak ditemukan")) {
          setRoomMissing(true);
        }
        onNotify(msg.payload.message, "error");
        break;
    }
  }, [onExitHome, onNotify]);

  const { status: wsStatus, latencyMs, send, pingNow } = useGameSocket(handleServerMessage);

  // Tutup popover status jaringan saat klik di luar
  useEffect(() => {
    if (!showNetworkInfo) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (networkMenuRef.current && !networkMenuRef.current.contains(e.target as Node)) {
        setShowNetworkInfo(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [showNetworkInfo]);

  // Auto-join (and auto-rejoin on reconnect) whenever WS is connected + profile exists
  const hasProfile = Boolean(profile);
  useEffect(() => {
    const activeProfile = profileRef.current;
    if (wsStatus === "connected" && hasProfile && activeProfile && !roomMissing) {
      send({
        type: "ROOM_JOIN",
        payload: {
          roomCode,
          nickname: activeProfile.nickname,
          avatar: activeProfile.avatar,
        },
      });
    }
  }, [wsStatus, hasProfile, roomCode, roomMissing, send]);

  const remainingSec = useCountdown(phaseEndsAt);

  const handleConfirmProfile = () => {
    const clean = draftNickname.trim();
    if (clean.length < 2) {
      onNotify("Nickname minimal 2 karakter ya!", "error");
      return;
    }
    const nextProfile: GuestProfile = { nickname: clean, avatar: draftAvatar };
    saveGuestProfile(nextProfile);
    setProfile(nextProfile);
  };

  const handleOpenProfileModal = () => {
    const meInRoom = room?.players.find((p) => p.id === myPlayerId);
    setEditNickname(meInRoom?.nickname ?? profile?.nickname ?? "");
    setEditAvatar(meInRoom?.avatar ?? profile?.avatar ?? "fox");
    setShowProfileModal(true);
  };

  const handleSaveProfile = () => {
    const clean = editNickname.trim();
    if (clean.length < 2) {
      onNotify("Nickname minimal 2 karakter ya!", "error");
      return;
    }
    if (clean.length > 16) {
      onNotify("Nickname maksimal 16 karakter.", "error");
      return;
    }
    const nextProfile: GuestProfile = { nickname: clean, avatar: editAvatar };
    saveGuestProfile(nextProfile);
    setProfile(nextProfile);
    send({
      type: "ROOM_UPDATE_PROFILE",
      payload: {
        nickname: clean,
        avatar: editAvatar,
      },
    });
    setShowProfileModal(false);
    onNotify("Profil berhasil diperbarui!", "success");
  };

  useEffect(() => {
    return () => {
      if (chatBubbleTimerRef.current) {
        clearTimeout(chatBubbleTimerRef.current);
      }
    };
  }, []);

  if (roomMissing) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center px-4">
        <LowPolyBackground theme="arcade" />
        <GamePanel title="Room Tidak Ada" ribbonColor="pink" className="w-full max-w-sm">
          <p className="mb-5 text-center text-sm font-bold text-[#6e6049]">
            Kode room <strong>{roomCode}</strong> tidak ditemukan atau sudah ditutup.
          </p>
          <GameButton variant="yellow" size="md" fullWidth onClick={onExitHome}>
            <ArrowLeftIcon className="h-5 w-5" />
            Kembali ke Beranda
          </GameButton>
        </GamePanel>
      </div>
    );
  }

  // Prompt direct-link visitor for nickname + avatar first
  if (!profile) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center px-4 py-6">
        <LowPolyBackground theme="arcade" />
        <GamePanel title={`Gabung · ${roomCode}`} ribbonColor="cyan" className="w-full max-w-md">
          <p className="mb-4 text-center text-sm font-bold text-[#6e6049]">
            Isi nickname dan pilih avatarmu untuk langsung masuk room!
          </p>

          <div className="mb-4 rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] p-3.5">
            <div className="mb-3 flex items-center gap-3">
              <AvatarBadge avatar={draftAvatar} size="lg" />
              <input
                type="text"
                maxLength={16}
                autoFocus
                placeholder="Nama kamu..."
                value={draftNickname}
                onChange={(e) => setDraftNickname(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleConfirmProfile();
                }}
                className="flex-1 rounded-xl border-2 border-[#cfc595] bg-[#fffdf0] px-3 py-2.5 text-base font-extrabold text-[#3d2940] outline-none focus:border-[#17a3db]"
              />
            </div>
            <AvatarPicker value={draftAvatar} onChange={setDraftAvatar} />
          </div>

          <div className="flex flex-col gap-2.5">
            <GameButton variant="yellow" size="lg" fullWidth onClick={handleConfirmProfile}>
              Masuk Room!
            </GameButton>
            <GameButton variant="white" size="sm" fullWidth onClick={onExitHome}>
              Batal
            </GameButton>
          </div>
        </GamePanel>
      </div>
    );
  }

  const isHost = Boolean(room && myPlayerId && room.hostId === myPlayerId);
  const currentGameMeta = GAME_UI_CATALOG.find((g) => g.id === room?.gameId);
  const maxPlayers = currentGameMeta?.maxPlayers ?? 12;
  const onlineById: Record<string, boolean> = {};
  if (room) {
    for (const p of room.players) {
      onlineById[p.id] = p.isConnected;
    }
  }

  const handleLeaveRoom = () => {
    send({ type: "ROOM_LEAVE", payload: {} });
    setTimeout(() => {
      onExitHome();
    }, 60);
  };

  return (
    <div className="relative flex min-h-dvh flex-col px-2 py-2.5 sm:px-4 sm:py-4">
      <LowPolyBackground
        theme={
          room?.gameId === "uno"
            ? "uno"
            : room?.gameId === "astronoise"
              ? "space"
              : "arcade"
        }
      />

      {/* Persistent Top HUD Bar */}
      <header className="relative mx-auto mb-2.5 flex w-full max-w-2xl flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {room && room.status !== "PLAYING" && (
            <HudPill
              accent={room.players.length > maxPlayers ? "pink" : "cyan"}
              icon={<UsersIcon className="h-3.5 w-3.5" />}
              label="Pemain"
              value={`${room.players.length}/${maxPlayers}`}
            />
          )}

          {room?.status !== "PLAYING" && room?.gameId === "undercover" && (
            <HudPill
              accent="gold"
              icon={<BookOpenIcon className="h-3.5 w-3.5" />}
              label="Library"
              value={wordsLoaded !== null ? `${wordsLoaded} kata` : "1000 kata"}
            />
          )}

          {room?.status !== "PLAYING" && room?.gameId === "wordspam" && (
            <HudPill
              accent="gold"
              icon={<BookOpenIcon className="h-3.5 w-3.5" />}
              label="Library"
              value={randomWordsLoaded !== null ? `${randomWordsLoaded} kata` : "200+ kata"}
            />
          )}

          {room?.status === "PLAYING" &&
            room?.gameId !== "astronoise" &&
            room?.gameId !== "tagdash" && (
            <HudPill
              accent={remainingSec !== null && remainingSec <= 10 ? "pink" : "green"}
              icon={<ClockIcon className="h-3.5 w-3.5" />}
              label="Waktu"
              value={remainingSec === null ? "∞" : `${remainingSec}d`}
            />
          )}
        </div>

        <div className="relative flex items-center gap-1.5">
          {gameView?.gameId === "tagdash" &&
            (() => {
              const td = gameView.view as TagdashPlayerView;
              if (td.phase !== "PLAYING") return null;
              const bombSec =
                td.bombRemainingMs !== null ? Math.ceil(td.bombRemainingMs / 1000) : null;
              const matchSec =
                td.matchRemainingMs !== null ? Math.ceil(td.matchRemainingMs / 1000) : null;
              const flagLeader =
                td.mode === "flag"
                  ? [...td.players].sort((a, b) => b.score - a.score)[0]
                  : null;

              if (td.mode === "bomb") {
                return (
                  <HudPill
                    accent={bombSec !== null && bombSec <= 5 ? "pink" : "gold"}
                    icon={<span className="text-xs leading-none">💣</span>}
                    label="Bom"
                    value={bombSec !== null ? `${bombSec}d` : "..."}
                  />
                );
              }
              if (td.mode === "flag") {
                return (
                  <HudPill
                    accent="cyan"
                    icon={<ClockIcon className="h-3.5 w-3.5" />}
                    label={`${flagLeader ? Math.floor(flagLeader.score) : 0}/${td.flagTargetScore}`}
                    value={`${matchSec ?? 0}d`}
                  />
                );
              }
              return (
                <HudPill
                  accent="pink"
                  icon={<ClockIcon className="h-3.5 w-3.5" />}
                  label="Waktu"
                  value={`${matchSec ?? 0}d`}
                />
              );
            })()}

          {room && room.status !== "LOBBY" && (
            <IconButton
              tone="red"
              title="Keluar dari Game"
              onClick={() => setShowLeaveModal(true)}
            >
              <LogOutIcon className="h-4 w-4" />
            </IconButton>
          )}

          <div ref={networkMenuRef} className="relative">
            <IconButton
              tone={
                wsStatus === "connected"
                  ? "green"
                  : wsStatus === "connecting"
                    ? "gold"
                    : "red"
              }
              title={
                wsStatus === "connected"
                  ? "Status Jaringan: Terhubung"
                  : wsStatus === "connecting"
                    ? "Status Jaringan: Menyambungkan..."
                    : "Status Jaringan: Terputus"
              }
              onClick={() => {
                setShowNetworkInfo((prev) => {
                  const next = !prev;
                  if (next) pingNow();
                  return next;
                });
              }}
            >
              {wsStatus === "connected" ? (
                <WifiIcon className="h-4 w-4" />
              ) : (
                <WifiOffIcon className="h-4 w-4" />
              )}
            </IconButton>

            {/* Network Status Popover */}
            <AnimatePresence>
              {showNetworkInfo && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.94, transition: { duration: 0.14 } }}
                  transition={{ type: "spring", stiffness: 460, damping: 26 }}
                  className="absolute right-0 top-11 z-40 w-60 max-w-[78vw] rounded-2xl border-[3px] border-[#c8bf94] bg-[#fffef4] p-3 text-left shadow-[0_6px_0_rgba(120,107,81,0.28),0_12px_20px_rgba(32,12,24,0.22)]"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 right-2.5 h-3.5 w-3.5 rotate-45 border-l-[3px] border-t-[3px] border-[#c8bf94] bg-[#fffef4]"
                  />
                  <div className="relative z-10 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold uppercase tracking-wide text-[#5c1632]">
                        Status Jaringan
                      </span>
                      <span
                        className={[
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                          wsStatus === "connected"
                            ? "bg-[#dff9d8] text-[#14532d]"
                            : wsStatus === "connecting"
                              ? "bg-[#fff3bf] text-[#8a5300]"
                              : "bg-[#ffe0eb] text-[#9e1744]",
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "h-1.5 w-1.5 rounded-full",
                            wsStatus === "connected"
                              ? "bg-[#249a3f]"
                              : wsStatus === "connecting"
                                ? "bg-[#e69500]"
                                : "bg-[#e0326a]",
                          ].join(" ")}
                        />
                        {wsStatus === "connected"
                          ? "Terhubung"
                          : wsStatus === "connecting"
                            ? "Menyambung..."
                            : "Terputus"}
                      </span>
                    </div>

                    <div className="space-y-1 rounded-xl border border-[#e3dbb5] bg-[#f8f3da] px-2.5 py-2 text-[11px] font-bold text-[#5c4e3d]">
                      <div className="flex items-center justify-between">
                        <span>Ping Server</span>
                        <span
                          className={
                            wsStatus !== "connected"
                              ? "text-[#9e1744]"
                              : latencyMs === null
                                ? "text-[#786b51]"
                                : latencyMs <= 80
                                  ? "text-[#146627]"
                                  : latencyMs <= 180
                                    ? "text-[#9a5c00]"
                                    : "text-[#c72258]"
                          }
                        >
                          {wsStatus !== "connected"
                            ? "-"
                            : latencyMs === null
                              ? "Mengukur..."
                              : `${latencyMs} ms (${latencyMs <= 80
                                ? "Stabil"
                                : latencyMs <= 180
                                  ? "Cukup"
                                  : "Lambat"
                              })`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Internet Perangkat</span>
                        <span
                          className={
                            typeof navigator !== "undefined" && navigator.onLine === false
                              ? "text-[#c72258]"
                              : "text-[#146627]"
                          }
                        >
                          {typeof navigator !== "undefined" && navigator.onLine === false
                            ? "Offline"
                            : "Online"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Koneksi</span>
                        <span className="text-[#3d2940]">
                          {window.location.protocol === "https:" ? "WSS (Aman)" : "WS"}
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <IconButton
            tone="pink"
            badge={unreadCount}
            title="Buka Obrolan Room"
            className="w-auto px-3"
            onClick={() => {
              setShowNetworkInfo(false);
              setChatOpen(true);
              setUnreadCount(0);
              setChatBubble(null);
            }}
          >
            <span className="flex items-center gap-1">
              <MessageCircleIcon className="size-4" />
              <span className="font-display text-xs font-bold leading-none">Chat</span>
            </span>
          </IconButton>

          {/* Floating Incoming Chat Bubble (Top-Right) */}
          <AnimatePresence>
            {chatBubble && !chatOpen && (
              <motion.button
                key={chatBubble.id}
                type="button"
                initial={{ opacity: 0, y: -12, scale: 0.85 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.9, transition: { duration: 0.16 } }}
                transition={{ type: "spring", stiffness: 480, damping: 22 }}
                onClick={() => {
                  setChatOpen(true);
                  setUnreadCount(0);
                  setChatBubble(null);
                }}
                className="absolute right-0 top-11 z-40 w-60 max-w-[75vw] cursor-pointer rounded-2xl border-[3px] border-[#e0326a] bg-[#fffef4] px-3 py-2 text-left shadow-[0_6px_0_rgba(199,34,88,0.28),0_12px_20px_rgba(32,12,24,0.24)]"
              >
                {/* Speech bubble tail pointing up toward chat icon */}
                <span
                  aria-hidden="true"
                  className="absolute -top-2 right-5 h-3.5 w-3.5 rotate-45 border-l-[3px] border-t-[3px] border-[#e0326a] bg-[#fffef4]"
                />
                <div className="relative z-10">
                  <div className="truncate text-[11px] font-extrabold text-[#c72258]">
                    {chatBubble.senderName}
                  </div>
                  <div className="line-clamp-2 break-words text-xs font-extrabold text-[#3d2940]">
                    {chatBubble.content}
                  </div>
                </div>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Connection Status Banner (Self) */}
      {room && wsStatus !== "connected" && (
        <div className="relative z-20 mx-auto mb-3 flex w-full max-w-xl items-center justify-center gap-2 rounded-2xl border-2 border-[#e0326a] bg-[#fff0f5] px-3.5 py-2 text-xs font-extrabold text-[#8a123b] shadow-sm">
          <WifiOffIcon className="h-4 w-4 shrink-0" />
          <span>Koneksimu terputus, sedang mencoba menyambung ulang...</span>
        </div>
      )}

      {/* Room Content: Loading / Lobby / Active Undercover Board */}
      <main className="flex-1">
        {!room || !myPlayerId ? (
          <div className="mx-auto max-w-sm">
            <GamePanel title="Menyambungkan..." ribbonColor="cyan">
              <p className="py-6 text-center text-sm font-extrabold text-[#6e6049]">
                Memasuki room <strong>{roomCode}</strong>...
              </p>
            </GamePanel>
          </div>
        ) : room.status === "LOBBY" || !gameView ? (
          <LobbyView
            room={room}
            myPlayerId={myPlayerId}
            onChangeGame={(gameId) =>
              send({ type: "ROOM_UPDATE_CONFIG", payload: { gameId } })
            }
            onEditProfile={handleOpenProfileModal}
            onUpdateConfig={(patch: Record<string, unknown>) =>
              send({ type: "ROOM_UPDATE_CONFIG", payload: { config: patch } })
            }
            onKickPlayer={(targetPlayerId) =>
              send({ type: "ROOM_KICK_PLAYER", payload: { targetPlayerId } })
            }
            onStartGame={() => send({ type: "ROOM_START_GAME", payload: {} })}
            onOpenRules={() => setShowRulesModal(true)}
            onLeave={() => setShowLeaveModal(true)}
          />
        ) : gameView.gameId === "wordspam" ? (
          <WordspamBoard
            view={gameView.view as WordspamPlayerView}
            isHost={isHost}
            remainingSec={remainingSec}
            onlineById={onlineById}
            onAction={(actionType, data) =>
              send({ type: "GAME_ACTION", payload: { actionType, data } })
            }
            onPlayAgain={() => send({ type: "ROOM_START_GAME", payload: {} })}
            onReturnLobby={() => send({ type: "ROOM_RETURN_LOBBY", payload: {} })}
          />
        ) : gameView.gameId === "uno" ? (
          <UnoBoard
            view={gameView.view as UnoPlayerView}
            isHost={isHost}
            remainingSec={remainingSec}
            onlineById={onlineById}
            onAction={(actionType, data) =>
              send({ type: "GAME_ACTION", payload: { actionType, data } })
            }
            onPlayAgain={() => send({ type: "ROOM_START_GAME", payload: {} })}
            onReturnLobby={() => send({ type: "ROOM_RETURN_LOBBY", payload: {} })}
          />
        ) : gameView.gameId === "astronoise" ? (
          <AstronoiseBoard
            view={gameView.view as AstronoisePlayerView}
            isHost={isHost}
            onlineById={onlineById}
            onAction={(actionType, data) =>
              send({ type: "GAME_ACTION", payload: { actionType, data } })
            }
            onPlayAgain={() => send({ type: "ROOM_START_GAME", payload: {} })}
            onReturnLobby={() => send({ type: "ROOM_RETURN_LOBBY", payload: {} })}
          />
        ) : gameView.gameId === "tagdash" ? (
          <TagdashBoard
            view={gameView.view as TagdashPlayerView}
            isHost={isHost}
            onlineById={onlineById}
            onAction={(actionType, data) =>
              send({ type: "GAME_ACTION", payload: { actionType, data } })
            }
            onPlayAgain={() => send({ type: "ROOM_START_GAME", payload: {} })}
            onReturnLobby={() => send({ type: "ROOM_RETURN_LOBBY", payload: {} })}
          />
        ) : (
          <UndercoverBoard
            view={gameView.view as UndercoverPlayerView}
            isHost={isHost}
            remainingSec={remainingSec}
            onlineById={onlineById}
            onAction={(actionType, data) =>
              send({ type: "GAME_ACTION", payload: { actionType, data } })
            }
            onPlayAgain={() => send({ type: "ROOM_START_GAME", payload: {} })}
            onReturnLobby={() => send({ type: "ROOM_RETURN_LOBBY", payload: {} })}
          />
        )}
      </main>

      {/* Multi-Channel Chat Drawer */}
      <ChatDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        messages={messages}
        allowedChannels={allowedChannels}
        myPlayerId={myPlayerId}
        onSend={(channel, content) =>
          send({ type: "CHAT_SEND", payload: { channel, content } })
        }
      />

      {/* Undercover How-to-Play Modal */}
      <GameModal
        open={showRulesModal && room?.gameId === "undercover"}
        onClose={() => setShowRulesModal(false)}
      >
        <GamePanel
          title="Cara Bermain Undercover"
          ribbonColor="pink"
          onClose={() => setShowRulesModal(false)}
          className="w-full max-w-md"
        >
          <div className="space-y-3 overflow-y-auto pr-1 text-sm font-bold text-[#4e3e4d]">
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#1b6d34]">1. Citizen</div>
              <p>
                Mendapat kata utama yang sama. Beri clue singkat, lalu cari &amp; eliminasi semua
                Undercover dan Mr. Blank!
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#c72258]">2. Undercover</div>
              <p>
                Mendapat kata yang mirip tapi berbeda. Berbaurlah dengan clue yang masuk akal dan
                bertahan hidup sampai akhir!
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#6540bb]">3. Mr. Blank</div>
              <p>
                Tidak mendapat kata sama sekali! Jika tereliminasi, Mr. Blank punya 1 kesempatan
                menebak kata Citizen untuk <strong>langsung menang</strong>.
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] p-3 text-xs leading-relaxed">
              <strong>Pengaturan Game:</strong> Host bisa memilih <em>Library (Acak)</em> atau{" "}
              <em>Custom Word</em> (tiap pemain menyumbang 1 pasang kata), mengatur{" "}
              <strong>Timer Clue</strong> (atau <em>Skip</em> untuk main tatap muka),{" "}
              <strong>Waktu Vote</strong> (Unlimited / 30s / 60s / 120s), serta{" "}
              <strong>Mode Vote</strong> (Terbuka / Rahasia, bisa Skip).
            </div>
          </div>
        </GamePanel>
      </GameModal>

      {/* UNO How-to-Play Modal */}
      <GameModal
        open={showRulesModal && room?.gameId === "uno"}
        onClose={() => setShowRulesModal(false)}
      >
        <GamePanel
          title="Cara Bermain UNO"
          ribbonColor="pink"
          onClose={() => setShowRulesModal(false)}
          className="w-full max-w-md"
        >
          <div className="space-y-3 overflow-y-auto pr-1 text-sm font-bold text-[#4e3e4d]">
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#1b6d34]">1. Cocokkan Warna atau Simbol</div>
              <p>
                Tiap pemain mendapat 5 atau 7 kartu awal. Pada giliranmu, mainkan kartu yang
                cocok <strong>warna</strong>, <strong>angka/simbol</strong>, atau kartu{" "}
                <strong>Wild</strong>. Jika tidak ada, klik <strong>Deck</strong> untuk ambil 1
                kartu (jika valid, boleh langsung dimainkan atau klik Lewati).
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#c72258]">2. Kartu Aksi &amp; Stacking +2/+4</div>
              <p>
                <strong>Skip</strong> melewati lawan, <strong>Reverse</strong> membalik arah
                (berfungsi sebagai Skip saat 2 pemain), dan <strong>Wild</strong> mengganti warna
                aktif. Jika <strong>Stacking ON</strong>, +2 bisa ditumpuk +2/+4 dan +4 bisa
                ditumpuk +4!
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#6540bb]">3. Teriak UNO! &amp; Tangkap!</div>
              <p>
                Saat menyisakan 1 kartu, tekan tombol <strong>TERIAK UNO!</strong> Jika lupa
                sebelum pemain berikutnya jalan, lawan bisa menekan <strong>Tangkap!</strong>{" "}
                untuk memberi penalti <strong>+2 kartu</strong>. Pemain pertama yang kartunya
                habis langsung menang!
              </p>
            </div>
          </div>
        </GamePanel>
      </GameModal>

      {/* Wordspam How-to-Play Modal */}
      <GameModal
        open={showRulesModal && room?.gameId === "wordspam"}
        onClose={() => setShowRulesModal(false)}
      >
        <GamePanel
          title="Cara Bermain Wordspam"
          ribbonColor="cyan"
          onClose={() => setShowRulesModal(false)}
          className="w-full max-w-md"
        >
          <div className="space-y-3 overflow-y-auto pr-1 text-sm font-bold text-[#4e3e4d]">
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#1b6d34]">1. Spam Tebakan Tanpa Giliran</div>
              <p>
                Setiap ronde dipilih 1 kata rahasia acak. Semua pemain langsung berlomba mengetik
                dan mengirim tebakan sebanyak mungkin sampai ada yang benar!
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#c72258]">2. Dua Mode: Reveal &amp; Anagram</div>
              <p>
                Di <strong>Mode Reveal</strong>, 1 huruf terbuka di awal lalu bertambah 1 huruf acak
                setiap <strong>{REVEAL_INTERVAL_MS / 1000} detik</strong>. Di{" "}
                <strong>Mode Anagram</strong>, semua huruf langsung terbuka sejak awal dan diacak
                ulang otomatis oleh sistem setiap{" "}
                <strong>{ANAGRAM_SHUFFLE_INTERVAL_MS / 1000} detik</strong>.
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#6540bb]">3. Skor +10 &amp; Penalti -3</div>
              <p>
                Berhasil menebak kata rahasia mendapat <strong>+10 poin</strong>. Hati-hati,
                menebak kata yang <strong>sudah ditulis pemain lain</strong> di ronde itu langsung
                mengurangi <strong>-3 poin</strong>! Pemain pertama yang mencapai target poin
                (80/100/150) menang.
              </p>
            </div>
          </div>
        </GamePanel>
      </GameModal>

      {/* Astronoise How-to-Play Modal */}
      <GameModal
        open={showRulesModal && room?.gameId === "astronoise"}
        onClose={() => setShowRulesModal(false)}
      >
        <GamePanel
          title="Cara Bermain Astronoise"
          ribbonColor="cyan"
          onClose={() => setShowRulesModal(false)}
          className="w-full max-w-md"
        >
          <div className="space-y-3 overflow-y-auto pr-1 text-sm font-bold text-[#4e3e4d]">
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#1b6d34]">1. Cari Pasangan Lewat Nama Skuad Unik</div>
              <p>
                Pemain dibagi menjadi skuad <strong>1 Instruktor + 1 Aktor</strong> (atau{" "}
                <strong>1+2</strong> jika ganjil) dengan <strong>nama fantasi unik</strong>{" "}
                (seperti <em>Zorvath</em> atau <em>Morgulon</em>). Nama rekan disembunyikan—sebutkan
                nama skuadmu untuk menemukan pasangan! Semua skuad berbagi <strong>1 timer global</strong> (atau{" "}
                <strong>Mode Latihan ∞</strong> tanpa waktu).
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#c72258]">2. Maze Navigation (-5s)</div>
              <p>
                Instruktor melihat tembok &amp; titik finish pada grid polos, sementara Aktor hanya
                melihat posisi bidaknya. Nabrak tembok memotong <strong>-5 detik</strong>. Pada
                pengulangan sektor, grid naik jadi <strong>6×6</strong>, seluruh peta berputar{" "}
                <strong>90° tiap 5 langkah</strong>, hingga <strong>kontrol terbalik</strong>!
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#6540bb]">3. Alien Glyphs (-3s)</div>
              <p>
                Aktor mendeskripsikan simbol alien agar Instruktor menemukan kolom yang tepat lalu
                memandu urutan dari atas ke bawah. Urutan divalidasi sekaligus setelah semua slot
                terisi; jika salah, timer dipotong <strong>-3 detik</strong> dan urutan di-reset.
                Pengulangan menambah <strong>4 kolom × 8 simbol</strong>,{" "}
                <strong>simbol terputar</strong>, dan <strong>tombol teracak</strong>!
              </p>
            </div>
          </div>
        </GamePanel>
      </GameModal>

      {/* Tagdash How-to-Play Modal */}
      <GameModal
        open={showRulesModal && room?.gameId === "tagdash"}
        onClose={() => setShowRulesModal(false)}
      >
        <GamePanel
          title="Cara Bermain Tagdash"
          ribbonColor="pink"
          onClose={() => setShowRulesModal(false)}
          className="w-full max-w-md"
        >
          <div className="space-y-3 overflow-y-auto pr-1 text-sm font-bold text-[#4e3e4d]">
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#1b6d34]">1. Gerak &amp; Dash</div>
              <p>
                Gerakkan avatarmu di arena portrait memakai <strong>Joystick</strong> (HP) atau{" "}
                <strong>WASD / Panah</strong> (desktop). Tekan <strong>DASH</strong> atau{" "}
                <strong>Spasi</strong> untuk melesat cepat mengejar atau kabur!
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#c72258]">2. Tiga Mode Seru</div>
              <p>
                <strong>Jangan Meledak:</strong> oper bom sebelum meledak hingga tersisa 1 pemenang.{" "}
                <strong>Rebutan Bendera:</strong> pegang bendera (+1 poin/detik) sampai 30 poin.{" "}
                <strong>Penyakit Menular:</strong> hindari pemain terinfeksi sampai waktu habis!
              </p>
            </div>
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3">
              <div className="font-display text-base text-[#6540bb]">3. Lima Peta Unik</div>
              <p>
                <strong>Taman Rimbun:</strong> kubangan lumpur besar &amp; trampolin yang memantul balik.{" "}
                <strong>Plaza Metro:</strong> jalanan ramai mobil melaju yang bikin stun.{" "}
                <strong>Kuil Emas:</strong> labirin batu &amp; pasir hisap yang menarik ke tengah.{" "}
                <strong>Orbit Nova:</strong> portal teleportasi &amp; jalur speed up.{" "}
                <strong>Danau Beku:</strong> seluruh permukaan licin dengan es tipis yang retak, bolong, lalu beku lagi!
              </p>
            </div>
          </div>
        </GamePanel>
      </GameModal>

      {/* Edit Profile Modal (Change Nickname & Avatar in Room) */}
      <GameModal open={showProfileModal} onClose={() => setShowProfileModal(false)}>
        <GamePanel
          title="Ubah Profil"
          ribbonColor="cyan"
          onClose={() => setShowProfileModal(false)}
          className="w-full max-w-md"
        >
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] p-3.5">
              <div className="mb-3 flex items-center gap-3">
                <AvatarBadge avatar={editAvatar} size="lg" />
                <div className="flex-1">
                  <label
                    htmlFor="edit-room-nickname"
                    className="mb-1 block text-xs font-extrabold uppercase tracking-wider text-[#726449]"
                  >
                    Nickname Kamu
                  </label>
                  <input
                    id="edit-room-nickname"
                    type="text"
                    maxLength={16}
                    autoFocus
                    placeholder="Nama kamu..."
                    value={editNickname}
                    onChange={(e) => setEditNickname(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveProfile();
                    }}
                    className="w-full rounded-xl border-2 border-[#cfc595] bg-[#fffdf0] px-3 py-2 text-base font-extrabold text-[#3d2940] outline-none focus:border-[#17a3db]"
                  />
                </div>
              </div>
              <AvatarPicker value={editAvatar} onChange={setEditAvatar} />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <GameButton
                variant="white"
                size="sm"
                fullWidth
                onClick={() => setShowProfileModal(false)}
              >
                Batal
              </GameButton>
              <GameButton
                variant="yellow"
                size="sm"
                fullWidth
                disabled={editNickname.trim().length < 2}
                onClick={handleSaveProfile}
              >
                Simpan
              </GameButton>
            </div>
          </div>
        </GamePanel>
      </GameModal>

      {/* Confirm Leave Room / Game Modal */}
      <GameModal open={showLeaveModal} onClose={() => setShowLeaveModal(false)}>
        <GamePanel
          title={room?.status === "LOBBY" ? "Keluar dari Room?" : "Keluar dari Game?"}
          ribbonColor="pink"
          onClose={() => setShowLeaveModal(false)}
          className="w-full max-w-sm"
        >
          <div className="space-y-4">
            <p className="text-center text-sm font-extrabold text-[#4e3e4d]">
              {room?.status === "LOBBY"
                ? "Kamu yakin ingin keluar dari room ini?"
                : "Kamu yakin ingin keluar dari permainan sekarang?"}
            </p>

            <div className="rounded-2xl border-2 border-[#d8cfa3] bg-[#fffbe6] p-3 text-center text-xs font-bold leading-relaxed text-[#6e6049]">
              Kamu tetap bisa <strong>kembali masuk ke room ini</strong> kapan saja dengan kode{" "}
              <strong className="font-display text-[#c72258]">{roomCode}</strong> atau link yang
              sama selama room masih aktif.
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <GameButton
                variant="white"
                size="sm"
                fullWidth
                onClick={() => setShowLeaveModal(false)}
              >
                Batal
              </GameButton>
              <GameButton
                variant="pink"
                size="sm"
                fullWidth
                onClick={() => {
                  setShowLeaveModal(false);
                  handleLeaveRoom();
                }}
              >
                <LogOutIcon className="h-4 w-4" />
                Keluar
              </GameButton>
            </div>
          </div>
        </GamePanel>
      </GameModal>
    </div>
  );
}
