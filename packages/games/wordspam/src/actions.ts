import { z } from "zod";

export const WordspamActionSchema = z.discriminatedUnion("actionType", [
  z.object({
    actionType: z.literal("SUBMIT_GUESS"),
    data: z.object({
      word: z.string().trim().min(1).max(40),
    }),
  }),
  z.object({
    actionType: z.literal("SKIP_WORD"),
    data: z.object({}).default({}),
  }),
  z.object({
    actionType: z.literal("NEXT_ROUND"),
    data: z.object({}).default({}),
  }),
]);

export type WordspamAction = z.infer<typeof WordspamActionSchema>;
