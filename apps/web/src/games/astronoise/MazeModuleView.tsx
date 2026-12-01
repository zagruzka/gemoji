import type {
  MazeActorView,
  MazeDirection,
  MazeInstructorView,
} from "@gemoji/game-astronoise";
import {
  AlertTriangleIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  FlagIcon,
  NavigationIcon,
  RotateCwIcon,
} from "lucide-react";
import { motion } from "motion/react";

interface MazeModuleViewProps {
  puzzle: MazeInstructorView | MazeActorView;
  onMove: (direction: MazeDirection) => void;
}

const DIRECTION_LABEL: Record<MazeDirection, string> = {
  UP: "ATAS",
  DOWN: "BAWAH",
  LEFT: "KIRI",
  RIGHT: "KANAN",
};

export function MazeModuleView({ puzzle, onMove }: MazeModuleViewProps) {
  const size = puzzle.modifiers.gridSize;
  const stepsUntilRotate = puzzle.modifiers.rotateEvery5
    ? 5 - (puzzle.stepCount % 5)
    : null;

  return (
    <div className="relative flex flex-col items-center gap-3">

      {/* Active Twist Indicators (only rendered when twist is active) */}
      {(puzzle.modifiers.rotateEvery5 ||
        (puzzle.role === "ACTOR" && puzzle.modifiers.invertedControls)) && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {puzzle.modifiers.rotateEvery5 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#f59e0b]/60 bg-[#451a03] px-2.5 py-0.5 text-[11px] font-extrabold text-[#fde68a]">
              <RotateCwIcon className="h-3 w-3" />
              {stepsUntilRotate}
            </span>
          )}
          {puzzle.role === "ACTOR" && puzzle.modifiers.invertedControls && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#fb7185] bg-[#4c0519] px-2.5 py-0.5 text-[11px] font-extrabold text-[#fecdd3]">
              <AlertTriangleIcon className="h-3.5 w-3.5" />
              KONTROL TERBALIK
            </span>
          )}
        </div>
      )}

      {/* INSTRUCTOR VIEW: Full Maze Walls + Finish (plain grid, no coordinate labels) */}
      {puzzle.role === "INSTRUCTOR" ? (
        <div
          className="grid aspect-square w-full max-w-[330px] overflow-hidden rounded-2xl border-[3px] border-[#38bdf8] bg-[#081021] p-2 shadow-[0_0_24px_rgba(56,189,248,0.18)]"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {puzzle.cells.map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const isFinish =
                puzzle.finish.row === rIdx && puzzle.finish.col === cIdx;
              return (
                <div
                  key={`${rIdx}-${cIdx}`}
                  className={[
                    "relative flex items-center justify-center transition-colors",
                    isFinish ? "bg-[#14532d]/70" : "bg-[#0d182e]/70",
                  ].join(" ")}
                  style={{
                    borderTop: cell.top
                      ? "3px solid #38bdf8"
                      : "1px dashed rgba(148,163,184,0.18)",
                    borderRight: cell.right
                      ? "3px solid #38bdf8"
                      : "1px dashed rgba(148,163,184,0.18)",
                    borderBottom: cell.bottom
                      ? "3px solid #38bdf8"
                      : "1px dashed rgba(148,163,184,0.18)",
                    borderLeft: cell.left
                      ? "3px solid #38bdf8"
                      : "1px dashed rgba(148,163,184,0.18)",
                  }}
                >
                  {isFinish && (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#22c55e] text-[#052e16] shadow-[0_0_14px_rgba(34,197,94,0.8)]">
                      <FlagIcon className="h-4 w-4 fill-current" />
                    </div>
                  )}
                </div>
              );
            }),
          )}
        </div>
      ) : (
        /* ACTOR VIEW: Piece on Plain Grid (no walls, no finish) + Direction Buttons */
        <>
          <div
            className="grid aspect-square w-full max-w-[235px] gap-1 rounded-2xl border-[3px] border-[#334f82] bg-[#081021] p-2 shadow-inner"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: size }, (_, rIdx) =>
              Array.from({ length: size }, (__, cIdx) => {
                const isPiece =
                  puzzle.piece.row === rIdx && puzzle.piece.col === cIdx;
                return (
                  <div
                    key={`${rIdx}-${cIdx}`}
                    className={[
                      "relative flex items-center justify-center rounded-md border",
                      isPiece
                        ? "border-[#fde047] bg-[#facc15]/20"
                        : "border-[#1f3358] bg-[#101c35]",
                    ].join(" ")}
                  >
                    {isPiece && (
                      <motion.div
                        layoutId="astronoise-maze-piece"
                        transition={{ type: "spring", stiffness: 520, damping: 28 }}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-b from-[#fef08a] to-[#eab308] text-[#422006] shadow-[0_0_12px_rgba(250,204,21,0.85)]"
                      >
                        <NavigationIcon className="h-3.5 w-3.5 fill-current" />
                      </motion.div>
                    )}
                  </div>
                );
              }),
            )}
          </div>

          <MazeControls
            allowedDirections={puzzle.allowedDirections}
            inverted={puzzle.modifiers.invertedControls}
            onMove={onMove}
          />
        </>
      )}
    </div>
  );
}

interface MazeControlsProps {
  allowedDirections: MazeDirection[];
  inverted: boolean;
  onMove: (direction: MazeDirection) => void;
}

function MazeControls({ allowedDirections, inverted, onMove }: MazeControlsProps) {
  const isSplit = allowedDirections.length === 2;
  const isVerticalSplit =
    isSplit &&
    allowedDirections.includes("UP") &&
    allowedDirections.includes("DOWN");

  const renderDirButton = (dir: MazeDirection, extraClass = "") => {
    const icon =
      dir === "UP" ? (
        <ArrowUpIcon className="h-8 w-8 stroke-[3]" />
      ) : dir === "DOWN" ? (
        <ArrowDownIcon className="h-8 w-8 stroke-[3]" />
      ) : dir === "LEFT" ? (
        <ArrowLeftIcon className="h-8 w-8 stroke-[3]" />
      ) : (
        <ArrowRightIcon className="h-8 w-8 stroke-[3]" />
      );

    return (
      <button
        key={dir}
        type="button"
        aria-label={DIRECTION_LABEL[dir]}
        onClick={() => onMove(dir)}
        className={[
          "flex cursor-pointer select-none items-center justify-center rounded-2xl border-[3px] transition active:translate-y-0.5",
          inverted
            ? "border-[#fb7185] bg-gradient-to-b from-[#be123c] to-[#881337] text-[#fff1f2] shadow-[0_4px_0_#4c0519] active:shadow-none"
            : "border-[#7dd3fc] bg-gradient-to-b from-[#0284c7] to-[#0369a1] text-white shadow-[0_4px_0_#0c4a6e] active:shadow-none",
          extraClass,
        ].join(" ")}
      >
        {icon}
      </button>
    );
  };

  if (isSplit) {
    return (
      <div className="w-full max-w-[260px]">
        {isVerticalSplit ? (
          <div className="flex flex-col gap-2.5">
            {renderDirButton("UP", "h-16 w-full")}
            {renderDirButton("DOWN", "h-16 w-full")}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {renderDirButton("LEFT", "h-20 w-full")}
            {renderDirButton("RIGHT", "h-20 w-full")}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid w-full max-w-[245px] grid-cols-3 grid-rows-3 gap-2">
      <div />
      {renderDirButton("UP", "h-14")}
      <div />
      {renderDirButton("LEFT", "h-14")}
      <div />
      {renderDirButton("RIGHT", "h-14")}
      <div />
      {renderDirButton("DOWN", "h-14")}
      <div />
    </div>
  );
}
