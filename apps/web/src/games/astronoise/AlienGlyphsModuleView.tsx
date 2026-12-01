import type {
  AlienGlyphsActorView,
  AlienGlyphsInstructorView,
} from "@gemoji/game-astronoise";
import { ArrowDownIcon } from "lucide-react";
import { AlienGlyphIcon } from "./AlienGlyphIcon";

interface AlienGlyphsModuleViewProps {
  puzzle: AlienGlyphsInstructorView | AlienGlyphsActorView;
  onPressGlyph: (glyphId: string) => void;
}

export function AlienGlyphsModuleView({
  puzzle,
  onPressGlyph,
}: AlienGlyphsModuleViewProps) {
  const { sequenceLength } = puzzle.modifiers;

  return (
    <div className="relative flex flex-col gap-3">

      {/* INSTRUCTOR VIEW: Clean Multi-Column Vertical Lists */}
      {puzzle.role === "INSTRUCTOR" ? (
        <div
          className="grid gap-2"
          style={{
            gridTemplateColumns: `repeat(${puzzle.columns.length}, minmax(0, 1fr))`,
          }}
        >
          {puzzle.columns.map((col, colIdx) => (
            <div
              key={`col-${colIdx}`}
              className="flex flex-col items-center gap-1.5 rounded-2xl border-2 border-[#2a4375] bg-[#0a1326] px-1.5 py-2 shadow-inner"
            >
              <ArrowDownIcon className="h-3.5 w-3.5 text-[#7dd3fc]/70" />
              <div className="flex w-full flex-col items-center gap-1.5">
                {col.map((glyphId, rowIdx) => (
                  <div
                    key={`${colIdx}-${rowIdx}-${glyphId}`}
                    className={[
                      "flex w-full items-center justify-center rounded-xl border border-[#1f345d] bg-[#122241] text-[#e0f2fe]",
                      sequenceLength === 8 ? "py-1.5" : "py-2",
                    ].join(" ")}
                  >
                    <AlienGlyphIcon
                      glyphId={glyphId}
                      className={sequenceLength === 8 ? "h-6 w-6" : "h-7 w-7"}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ACTOR VIEW: Clean Entry Slots (no text headers) + Glyph Buttons */
        <>
          <div className="rounded-2xl border-2 border-[#2e487a] bg-[#091224] p-2">
            <div
              className="grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${sequenceLength}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: sequenceLength }, (_, slotIdx) => {
                const enteredGlyph = puzzle.enteredSequence[slotIdx];
                return (
                  <div
                    key={`slot-${slotIdx}`}
                    className={[
                      "flex aspect-square items-center justify-center rounded-xl border-2 transition",
                      enteredGlyph
                        ? "border-[#38bdf8] bg-[#142a4f] text-[#f0f9ff]"
                        : "border-dashed border-[#263a63] bg-[#0d182f] text-[#475569]",
                    ].join(" ")}
                  >
                    {enteredGlyph ? (
                      <AlienGlyphIcon
                        glyphId={enteredGlyph}
                        className={sequenceLength === 8 ? "h-5 w-5" : "h-6 w-6"}
                      />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#334155]" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div
            className={[
              "grid gap-2.5",
              puzzle.myButtons.length === 3
                ? "grid-cols-3"
                : puzzle.myButtons.length === 4
                  ? "grid-cols-2"
                  : puzzle.myButtons.length === 6
                    ? "grid-cols-3"
                    : "grid-cols-4",
            ].join(" ")}
          >
            {puzzle.myButtons.map((btn, idx) => (
              <button
                key={`${btn.glyphId}-${idx}`}
                type="button"
                onClick={() => onPressGlyph(btn.glyphId)}
                className="flex min-h-[78px] cursor-pointer select-none items-center justify-center rounded-2xl border-[3px] border-[#38bdf8]/70 bg-gradient-to-b from-[#172c54] to-[#0f1f3d] p-2 text-[#e0f2fe] shadow-[0_4px_0_#071226] transition hover:border-[#7dd3fc] hover:from-[#1d3768] active:translate-y-0.5 active:shadow-none"
              >
                <AlienGlyphIcon
                  glyphId={btn.glyphId}
                  rotation={btn.rotation}
                  className="h-10 w-10"
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
