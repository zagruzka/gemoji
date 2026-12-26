import type {
  TagdashBombDuration,
  TagdashConfig,
  TagdashDuration,
  TagdashMapChoice,
  TagdashMode,
} from "@gemoji/game-tagdash";
import { BombIcon, ClockIcon, FlagIcon, MapIcon, SkullIcon } from "lucide-react";

interface TagdashSettingsProps {
  config: TagdashConfig;
  isHost: boolean;
  onChange: (patch: Partial<TagdashConfig>) => void;
}

const MODE_OPTIONS: Array<{
  value: TagdashMode;
  label: string;
  desc: string;
  icon: typeof BombIcon;
}> = [
  {
    value: "bomb",
    label: "Jangan Meledak",
    desc: "Oper bom sebelum meledak! Pemain terakhir yang bertahan hidup menang.",
    icon: BombIcon,
  },
  {
    value: "flag",
    label: "Rebutan Bendera",
    desc: "Pegang bendera untuk mengumpulkan 30 poin (+1/detik) sambil dikejar lawan!",
    icon: FlagIcon,
  },
  {
    value: "infection",
    label: "Penyakit Menular",
    desc: "1 pembawa penyakit awal menulari pemain lain saat tersentuh. Bertahan hingga waktu habis!",
    icon: SkullIcon,
  },
];

const MAP_OPTIONS: Array<{ value: TagdashMapChoice; label: string }> = [
  { value: "random", label: "Acak" },
  { value: "garden", label: "Taman" },
  { value: "city", label: "Kota" },
  { value: "temple", label: "Kuil" },
  { value: "space", label: "Angkasa" },
  { value: "ice", label: "Danau Es" },
];

const DURATION_OPTIONS: Array<{ value: TagdashDuration; label: string }> = [
  { value: 60, label: "60d" },
  { value: 90, label: "90d" },
  { value: 120, label: "120d" },
];

const BOMB_DURATION_OPTIONS: Array<{ value: TagdashBombDuration; label: string }> = [
  { value: 15, label: "15d" },
  { value: 20, label: "20d" },
  { value: 30, label: "30d" },
];

export function TagdashSettings({ config, isHost, onChange }: TagdashSettingsProps) {
  const pillBtn = (active: boolean) =>
    [
      "font-display rounded-xl border-2 px-2.5 py-1.5 text-xs font-bold transition",
      active
        ? "border-[#e0326a] bg-[#ffe694] text-[#5c1632] shadow-[0_3px_0_#e0326a]"
        : "border-[#d8cfa3] bg-[#fffdf0] text-[#6a5d48]",
      isHost ? "cursor-pointer hover:bg-[#fff6cc]" : "cursor-default",
    ].join(" ");

  const activeModeMeta = MODE_OPTIONS.find((m) => m.value === config.mode) ?? MODE_OPTIONS[0]!;

  return (
    <div className="space-y-3 rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] p-2.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-sm font-bold uppercase tracking-wide text-[#5c1632]">
          Pengaturan Tagdash
        </span>
        {!isHost && (
          <span className="rounded-full bg-[#dcd3a6] px-2.5 py-0.5 text-[11px] font-extrabold text-[#6b5d44]">
            Diatur Host
          </span>
        )}
      </div>

      {/* Mode Permainan */}
      <div>
        <div className="mb-1.5 text-xs font-extrabold text-[#6e6049]">Mode Permainan</div>
        <div className="grid grid-cols-3 gap-1.5">
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={!isHost}
                onClick={() => onChange({ mode: opt.value })}
                className={`${pillBtn(config.mode === opt.value)} flex flex-col items-center justify-center gap-1 py-2 text-center leading-tight`}
              >
                <Icon className="h-4 w-4" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] font-bold text-[#786b51]">{activeModeMeta.desc}</p>
      </div>

      {/* Peta Arena */}
      <div>
        <div className="mb-1.5 flex items-center gap-1 text-xs font-extrabold text-[#6e6049]">
          <MapIcon className="h-3.5 w-3.5" />
          Peta Arena (Portrait)
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {MAP_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ mapId: opt.value })}
              className={pillBtn(config.mapId === opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Waktu Bom (untuk Jangan Meledak) atau Durasi Ronde (Bendera & Penyakit Menular) */}
      {config.mode === "bomb" ? (
        <div>
          <div className="mb-1.5 flex items-center gap-1 text-xs font-extrabold text-[#6e6049]">
            <ClockIcon className="h-3.5 w-3.5" />
            Waktu Bom Awal
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {BOMB_DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={!isHost}
                onClick={() => onChange({ bombDurationSec: opt.value })}
                className={pillBtn(config.bombDurationSec === opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-1.5 flex items-center gap-1 text-xs font-extrabold text-[#6e6049]">
            <ClockIcon className="h-3.5 w-3.5" />
            Durasi Ronde
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={!isHost}
                onClick={() => onChange({ matchDurationSec: opt.value })}
                className={pillBtn(config.matchDurationSec === opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
