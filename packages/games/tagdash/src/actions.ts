import { z } from "zod";

export const TagdashActionSchema = z.discriminatedUnion("actionType", [
  z.object({
    actionType: z.literal("SET_INPUT"),
    data: z.object({
      dx: z.number().min(-1).max(1),
      dy: z.number().min(-1).max(1),
    }),
  }),
  z.object({
    actionType: z.literal("DASH"),
    data: z
      .object({
        dx: z.number().min(-1).max(1).optional(),
        dy: z.number().min(-1).max(1).optional(),
      })
      .default({}),
  }),
]);

export type TagdashAction = z.infer<typeof TagdashActionSchema>;
