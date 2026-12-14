import { PlusIcon } from "lucide-react";
import type { ReactNode } from "react";

interface HudPillProps {
  icon: ReactNode;
  value: string | number;
  label?: string;
  accent?: "gold" | "pink" | "cyan" | "green";
  onAction?: () => void;
  actionLabel?: string;
}

const ICON_BG = {
  gold: "from-[#ffe152] to-[#f4900c] border-[#fff6b8]",
  pink: "from-[#ff6b8b] to-[#db1f48] border-[#ffc2d1]",
  cyan: "from-[#53ecff] to-[#1199e8] border-[#bdf7ff]",
  green: "from-[#b2f538] to-[#39b516] border-[#e2ffab]",
};

export function HudPill({
  icon,
  value,
  label,
  accent = "gold",
  onAction,
  actionLabel = "Tambah",
}: HudPillProps) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#d3c99b] bg-[#f4eecb] py-0.5 pl-1 pr-2.5 shadow-[0_3px_0_rgba(40,68,72,0.26)]">
      <div
        className={[
          "flex size-6 items-center justify-center rounded-full border-2 bg-gradient-to-b text-white shadow-sm",
          ICON_BG[accent],
        ].join(" ")}
      >
        {icon}
      </div>

      <div className="flex flex-col leading-none">
        {label && (
          <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#7c7155]">
            {label}
          </span>
        )}
        <span className="font-display text-xs font-bold leading-tight text-[#3f2c40] sm:text-sm">
          {value}
        </span>
      </div>

      {onAction && (
        <button
          type="button"
          onClick={onAction}
          aria-label={actionLabel}
          className="ml-0.5 flex size-5 cursor-pointer items-center justify-center rounded-full border border-white/80 bg-gradient-to-b from-[#a8f532] to-[#38b816] text-white shadow-[0_2px_0_#1e7513] active:translate-y-0.5"
        >
          <PlusIcon className="h-3.5 w-3.5 stroke-[3]" />
        </button>
      )}
    </div>
  );
}
