import { z } from "zod";
import superjson from "superjson";

export const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("entry"), kind: z.enum(["دخل", "مصروف"]), title: z.string().trim().min(1).max(200), amount: z.number().positive().max(999999999999), currency: z.string().trim().min(1).max(8).default("SAR") }),
  z.object({ type: z.literal("debt"), person: z.string().trim().min(1).max(160), amount: z.number().positive().max(999999999999), direction: z.enum(["لي", "عليّ"]), note: z.string().max(500).default(""), currency: z.string().trim().min(1).max(8).default("SAR") }),
  z.object({ type: z.literal("doc"), name: z.string().trim().min(1).max(240), category: z.string().trim().max(80).default("عام") }),
]);
export type InputType = z.infer<typeof schema>;
export type OutputType = { ok: true; id: string };
export const postData = async (body: InputType): Promise<OutputType> => {
  const checked = schema.parse(body);
  const result = await fetch("/_api/data", { method: "POST", body: superjson.stringify(checked), headers: { "Content-Type": "application/json" } });
  if (!result.ok) { const error = superjson.parse<{ error: string }>(await result.text()); throw new Error(error.error); }
  return superjson.parse<OutputType>(await result.text());
};
