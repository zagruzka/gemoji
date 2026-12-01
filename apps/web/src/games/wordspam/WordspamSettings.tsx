import {
  ANAGRAM_SHUFFLE_INTERVAL_MS,
  REVEAL_INTERVAL_MS,
  type WordspamConfig,
} from "@gemoji/game-wordspam";
import { EyeIcon, ShuffleIcon } from "lucide-react";

interface WordspamSettingsProps {
  config: WordspamConfig;
  isHost: boolean;
  onChange: (patch: Partial<WordspamConfig>) => void;
}

const TARGET_POINTS: Array<{ value: WordspamConfig["targetPoints"]; label: string }> = [
  { value: 80, label: "80 Poin" },
  { value: 100, label: "100 Poin" },
  { value: 150, label: "150 Poin" },
];

export function WordspamSettings({ config, isHost, onChange }: WordspamSettingsProps) {
  const pillBtn = (active: boolean) =>
    [
      "font-display rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition",
      active
        ? "border-[#e0326a] bg-[#ffe694] text-[#5c1632] shadow-[0_3px_0_#e0326a]"
        : "border-[#d8cfa3] bg-[#fffdf0] text-[#6a5d48]",
      isHost ? "cursor-pointer hover:bg-[#fff6cc]" : "cursor-default",
    ].join(" ");

  return (
    <div className="space-y-3 rounded-2xl border-2 border-[#d8cfa3] bg-[#ebe4be] p-2.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-sm font-bold uppercase tracking-wide text-[#5c1632]">
          Pengaturan Wordspam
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
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!isHost}
            onClick={() => onChange({ mode: "reveal" })}
            className={`${pillBtn(config.mode === "reveal")} flex items-center justify-center gap-1.5 py-2`}
          >
            <EyeIcon className="h-4 w-4" />
            Mode Reveal
          </button>
          <button
            type="button"
            disabled={!isHost}
            onClick={() => onChange({ mode: "anagram" })}
            className={`${pillBtn(config.mode === "anagram")} flex items-center justify-center gap-1.5 py-2`}
          >
            <ShuffleIcon className="h-4 w-4" />
            Mode Anagram
          </button>
        </div>
        <p className="mt-1 text-[11px] font-bold text-[#786b51]">
          {config.mode === "reveal"
            ? `1 huruf langsung terbuka di awal, lalu 1 huruf acak terbuka tiap ${REVEAL_INTERVAL_MS / 1000} detik.`
            : `Semua huruf langsung terbuka sejak awal dan diacak ulang otomatis oleh sistem tiap ${ANAGRAM_SHUFFLE_INTERVAL_MS / 1000} detik.`}
        </p>
      </div>

      {/* Target Menang */}
      <div>
        <div className="mb-1.5 text-xs font-extrabold text-[#6e6049]">Target Menang</div>
        <div className="grid grid-cols-3 gap-1.5">
          {TARGET_POINTS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => onChange({ targetPoints: opt.value })}
              className={pillBtn(config.targetPoints === opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
