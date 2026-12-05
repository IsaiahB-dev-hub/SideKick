import { after, NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { connectionByKey, dmsAllowed, replyData } from "@/lib/manychat-server";
import { block, buildReply, contactId, detectAsk, detectChannel, flatReply, looksLikeKey, trackReply, trackedUrl } from "@/lib/manychat";
import { siteUrl } from "@/lib/env";

// ManyChat's External Request calls this when a client DMs the pro.
// URL: /api/manychat?key=skmc_...   Body: ManyChat's "Full Contact Data" (optional).
// Optional URL settings: ask=price|hours|today (default: the all-in-one reply), ch=ig|fb, mc=<contact id>, format=fields.
// The answer is a ManyChat Dynamic Block. Set it up as a "Dynamic" block inside a Send Message
// step (not an Actions > External Request step, which only stores the answer).

export const maxDuration = 10; // ManyChat waits about 10 seconds

/** JSON with the charset spelled out, so emoji and "·" don't arrive garbled in ManyChat. */
function json(data: unknown, status = 200) {
  return new NextResponse(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

function keyFrom(req: NextRequest, body: Record<string, unknown> | null) {
  const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  return req.nextUrl.searchParams.get("key") ?? auth ?? (typeof body?.key === "string" ? body.key : null);
}

async function handle(req: NextRequest) {
  let body: Record<string, unknown> | null = null;
  if (req.method === "POST") {
    const raw = await req.text();
    try {
      const parsed = raw ? JSON.parse(raw) : null;
      body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch {
      body = null;
    }
  }
  const q = req.nextUrl.searchParams;
  const key = keyFrom(req, body);
  if (!looksLikeKey(key)) return json({ error: "Missing or wrong key. Copy the URL from SideKick > Grow > DM booking." }, 401);

  const db = createAdminClient();
  const conn = await connectionByKey(key, db);
  if (!conn) return json({ error: "This key isn't active. Get the current one from SideKick > Grow > DM booking." }, 401);

  const channel = detectChannel(q.get("ch"), body);
  // Every keyword gets the same all-in-one reply (cards with price, photo and next time, plus
  // hours). A URL with ask=price|hours|today still gets just that part, for custom flows.
  const ask = q.get("ask") ? detectAsk(null, q.get("ask")) : "book";
  const mc = contactId(body, q.get("mc"));
  const name = typeof body?.name === "string" ? body.name : null;
  const track = { channel, mc, name };

  const found = await replyData(conn, db);
  if (!found) return json({ error: "This booking page isn't live." }, 404);

  after(async () => {
    if (!conn.last_used_at || Date.now() - Date.parse(conn.last_used_at) > 10 * 60e3) {
      await db.from("manychat_connections").update({ last_used_at: new Date().toISOString() }).eq("staff_id", conn.staff_id);
    }
  });

  let messages;
  if (await dmsAllowed(found.business, db)) {
    messages = trackReply(buildReply(ask, found.data), track);
  } else {
    // Plan doesn't include DM booking (anymore): still give the client the link, nothing more.
    messages = [{ type: "text" as const, text: `Thanks for reaching out to ${found.data.businessName}! Book here 👇`, buttons: [{ type: "url" as const, caption: "Book now", url: trackedUrl(found.data.shopUrl, track) }] }];
  }

  if (q.get("format") === "fields") return json({ ask, ...flatReply(messages) });
  return json(block(channel, messages));
}

export async function POST(req: NextRequest) {
  return handle(req);
}

export async function GET(req: NextRequest) {
  // Opening the URL in a browser with no key shows how to use it.
  if (!req.nextUrl.searchParams.get("key")) return json({ ok: true, help: `Set this up from ${siteUrl()}/app/grow/dm` });
  return handle(req);
}
