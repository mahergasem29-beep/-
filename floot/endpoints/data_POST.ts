import { db } from "../helpers/db";
import { schema, type OutputType } from "./data_POST.schema";
import superjson from "superjson";
import { nanoid } from "nanoid";
import { requireViewer } from "@floot/viewer";

export async function handle(request: Request) {
  const viewer = requireViewer();
  try {
    const input = schema.parse(superjson.parse(await request.text()));
    const id = nanoid();
    if (input.type === "entry") {
      await db.insertInto("financeEntries").values({ id, userId: viewer.userId, kind: input.kind, title: input.title, amount: String(input.amount), currency: input.currency }).execute();
    } else if (input.type === "debt") {
      await db.insertInto("debtRecords").values({ id, userId: viewer.userId, person: input.person, amount: String(input.amount), direction: input.direction, note: input.note, currency: input.currency }).execute();
    } else {
      await db.insertInto("documentRecords").values({ id, userId: viewer.userId, name: input.name, category: input.category }).execute();
    }
    return new Response(superjson.stringify({ ok: true, id } satisfies OutputType));
  } catch (error) {
    return new Response(superjson.stringify({ error: error instanceof Error ? error.message : "تعذر حفظ البيانات" }), { status: 400 });
  }
}
