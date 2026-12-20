import { db } from "../helpers/db";
import superjson from "superjson";
import { requireViewer } from "@floot/viewer";

export async function handle() {
  const viewer = requireViewer();
  try {
    const [entries, debts, documents] = await Promise.all([
      db.selectFrom("financeEntries").selectAll().where("userId", "=", viewer.userId).orderBy("createdAt", "desc").execute(),
      db.selectFrom("debtRecords").selectAll().where("userId", "=", viewer.userId).orderBy("createdAt", "desc").execute(),
      db.selectFrom("documentRecords").selectAll().where("userId", "=", viewer.userId).orderBy("createdAt", "desc").execute(),
    ]);
    return new Response(superjson.stringify({ entries, debts, documents }));
  } catch (error) {
    return new Response(superjson.stringify({ error: error instanceof Error ? error.message : "تعذر تحميل البيانات" }), { status: 500 });
  }
}
