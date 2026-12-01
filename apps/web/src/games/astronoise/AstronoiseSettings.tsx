import type { AstronoiseConfig } from "@gemoji/game-astronoise";

interface AstronoiseSettingsProps {
  config: AstronoiseConfig;
  isHost: boolean;
  onChange: (patch: Partial<AstronoiseConfig>) => void;
}

const MODULE_FILTERS: Array<{
  value: AstronoiseConfig["moduleFilter"];
  label: string;
  desc: string;
}> = [
  {
    value: "all",
    label: "Campuran",
    desc: "Maze Navigation & Alien Glyphs bergantian tiap sektor dengan kesulitan bertahap.",
  },
  {
    value: "maze",
    label: "Maze Saja",
    desc: "Khusus modul Maze Navigation (cocok untuk uji coba 5×5 → 6×6 → Rotate → Inverted).",
  },
  {
    value: "alien_glyphs",
    label: "Glyphs Saja",
    desc: "Khusus modul Alien Glyphs (uji coba 3×6 → 4×8 → Rotated → Simbol Teracak).",
  },
];

const DURATION_PRESETS: Array<{
  value: AstronoiseConfig["durationPreset"];
  label: string;
  desc: string;
}> = [
  {
    value: "practice",
    label: "Latihan",
    desc: "Tanpa batas waktu (∞) — cocok untuk latihan mekanik dan komunikasi kru.",
  },
  {
    value: "relaxed",
    label: "Santai",
    desc: "Timer +30% lebih longgar: Maze 65d, Alien Glyphs 59d.",
  },
  {
    value: "normal",
    label: "Normal",
    desc: "Timer standar: Maze 50d (-5d salah), Alien Glyphs 45d (-3d salah).",
  },
  {
    value: "panic",
    label: "Panik",
    desc: "Timer -25% lebih ketat untuk kekacauan maksimal: Maze 38d, Alien Glyphs 34d!",
  },
];

const SECTOR_OPTIONS: Array<{ value: AstronoiseConfig["totalSectors"]; label: string }> = [
  { value: 3, label: "3 Sektor" },
  { value: 5, label: "5 Sektor" },
  { value: 7, label: "7 Sektor" },
];

export function AstronoiseSettings({ config, isHost, onChange }: AstronoiseSettingsProps) {
  const pillBtn = (active: boolean) =>
    [
      "font-display rounded-xl border-2 px-2.5 py-1.5 text-xs font-bold transition",
      active
        ? "border-[#e0326a] bg-[#ffe694] text-[#5c1632] shadow-[0_3px_0_#e0326a]"
        : "border-[#d8cfa3] bg-[#fffdf0] text-[#6a5d48]",
      isHost ? "cursor-pointer hover:bg-[#fff6cc]" : "cursor-default",
    ].join(" ");

  const activeModule =
    MODULE_FILTERS.find((m) => m.value === config.moduleFilter) ?? MODULE_FILTERS[0]!;
  const activePreset =
    DURATION_PRESETS.find((d) => d.value === config.durationPreset) ?? DURATION_PRESETS[1]!;

  return (
    <div className="space-y-3 rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] p-2.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-sm font-bold uppercase tracking-wide text-[#5c1632]">
          Pengaturan Astronoise
        </span>
        {!isHost && (
          <span className="rounded-full bg-[#dcd3a6] px-2.5 py-0.5 text-[11px] font-extrabold text-[#6b5d44]">
            Diatur Host
          </span>
        )}
      </div>

      {/* Filter Modul */}
      <div>
        <div className="mb-1.5 text-xs font-extrabold text-[#6e6049]">Filter Modul</div>
        <div className="grid grid-cols-3 gap-1.5">
          {MODULE_FILTERS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ moduleFilter: opt.value })}
              className={pillBtn(config.moduleFilter === opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] font-bold text-[#786b51]">{activeModule.desc}</p>
      </div>

      {/* Preset Durasi */}
      <div>
        <div className="mb-1.5 text-xs font-extrabold text-[#6e6049]">Preset Durasi Timer</div>
        <div className="grid grid-cols-4 gap-1.5">
          {DURATION_PRESETS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ durationPreset: opt.value })}
              className={`${pillBtn(config.durationPreset === opt.value)} px-1.5`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] font-bold text-[#786b51]">{activePreset.desc}</p>
      </div>

      {/* Jumlah Sektor */}
      <div>
        <div className="mb-1.5 text-xs font-extrabold text-[#6e6049]">Jumlah Sektor</div>
        <div className="grid grid-cols-3 gap-1.5">
          {SECTOR_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ totalSectors: opt.value })}
              className={pillBtn(config.totalSectors === opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
