import {
  DicesIcon,
  FlameIcon,
  HatGlassesIcon,
  MoonIcon,
  PlayingCardsFanIcon,
  RadioIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";

export type GamePlayStyle = "team" | "ffa";

export const GAME_PLAY_STYLE_LABEL: Record<GamePlayStyle, string> = {
  team: "Tim",
  ffa: "Lawan Semua",
};

export interface GameUiDescriptor {
  id: string;
  name: string;
  description: string;
  playStyle: GamePlayStyle;
  minPlayers: number;
  maxPlayers: number;
  icon: LucideIcon;
  status: "available" | "coming_soon";
  accent: "yellow" | "cyan" | "green";
}

export const GAME_UI_CATALOG: readonly GameUiDescriptor[] = [
  {
    id: "undercover",
    name: "Undercover",
    description:
      "Cari tahu siapa penyusup di antara temanmu lewat petunjuk singkat. Bisa pakai kata acak atau buat kata sendiri!",
    playStyle: "team",
    minPlayers: 3,
    maxPlayers: 12,
    icon: HatGlassesIcon,
    status: "available",
    accent: "yellow",
  },
  {
    id: "wordspam",
    name: "Wordspam",
    description:
      "Adu cepat spam tebakan kata rahasia di mode Reveal atau Anagram. Hati-hati, meniru tebakan lawan kena penalti -3 poin!",
    playStyle: "ffa",
    minPlayers: 2,
    maxPlayers: 12,
    icon: ZapIcon,
    status: "available",
    accent: "cyan",
  },
  {
    id: "uno",
    name: "UNO",
    description:
      "Adu cepat menghabiskan kartu dengan kombinasi warna, aksi Skip dan Reverse, serta tumpuk +2/+4.",
    playStyle: "ffa",
    minPlayers: 2,
    maxPlayers: 8,
    icon: PlayingCardsFanIcon,
    status: "available",
    accent: "green",
  },
  {
    id: "astronoise",
    name: "Astronoise",
    description:
      "Teka-teki co-op asimetris berpasangan di bawah 1 timer global, koordinasikan suara di tengah keributan antar-skuad!",
    playStyle: "team",
    minPlayers: 2,
    maxPlayers: 8,
    icon: RadioIcon,
    status: "available",
    accent: "cyan",
  },
  {
    id: "tagdash",
    name: "Tagdash",
    description:
      "Kejar-kejaran top-down + dash di arena portrait! Pilih mode Jangan Meledak, Rebutan Bendera, atau Penyakit Menular.",
    playStyle: "ffa",
    minPlayers: 2,
    maxPlayers: 8,
    icon: FlameIcon,
    status: "available",
    accent: "yellow",
  },
  {
    id: "ludo",
    name: "Ludo",
    description:
      "Lempar dadu dan balap 4 pion sampai garis akhir, lalu singkirkan pion lawan di sepanjang jalur.",
    playStyle: "ffa",
    minPlayers: 2,
    maxPlayers: 4,
    icon: DicesIcon,
    status: "coming_soon",
    accent: "cyan",
  },
  {
    id: "werewolf",
    name: "Werewolf",
    description:
      "Bertahan hidup dari Serigala lewat aksi rahasia di malam hari dan diskusi penuh curiga saat siang.",
    playStyle: "team",
    minPlayers: 5,
    maxPlayers: 16,
    icon: MoonIcon,
    status: "coming_soon",
    accent: "cyan",
  },
];

const SELECTED_GAME_STORAGE_KEY = "gemoji:selected_game_id";

export function loadSelectedGameId(): string {
  try {
    const saved = localStorage.getItem(SELECTED_GAME_STORAGE_KEY);
    if (saved && GAME_UI_CATALOG.some((g) => g.id === saved && g.status === "available")) {
      return saved;
    }
  } catch {
    // Ignore storage access issues
  }
  return "undercover";
}

export function saveSelectedGameId(gameId: string): void {
  if (!GAME_UI_CATALOG.some((g) => g.id === gameId && g.status === "available")) return;
  try {
    localStorage.setItem(SELECTED_GAME_STORAGE_KEY, gameId);
  } catch {
    // Ignore storage access issues
  }
}
