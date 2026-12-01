import { z } from "zod";

export const MazeDirectionSchema = z.enum(["UP", "DOWN", "LEFT", "RIGHT"]);
export type MazeDirection = z.infer<typeof MazeDirectionSchema>;

export const AstronoiseActionSchema = z.discriminatedUnion("actionType", [
  z.object({
    actionType: z.literal("PLAYER_READY"),
    data: z.object({}).optional().default({}),
  }),
  z.object({
    actionType: z.literal("MAZE_MOVE"),
    data: z.object({
      direction: MazeDirectionSchema,
    }),
  }),
  z.object({
    actionType: z.literal("GLYPH_PRESS"),
    data: z.object({
      glyphId: z.string().min(1).max(32),
    }),
  }),
]);

export type AstronoiseAction = z.infer<typeof AstronoiseActionSchema>;
