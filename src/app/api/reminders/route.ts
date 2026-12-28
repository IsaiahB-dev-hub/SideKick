import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendDueReminders } from "@/lib/reminders-server";

// The database's timer calls this every 15 minutes (supabase/migrations/20261229000000_email_reminders.sql).

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const key = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  if (!/^[a-f0-9]{64}$/.test(key)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const db = createAdminClient();
  const { data: ok, error } = await db.rpc("check_reminder_key", { k: key });
  if (error) {
    console.error("reminder key check failed", error.message);
    return NextResponse.json({ error: "Try again later" }, { status: 503 });
  }
  if (ok !== true) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const result = await sendDueReminders(db);
  return NextResponse.json(result, { status: result.error ? 500 : 200 });
}
