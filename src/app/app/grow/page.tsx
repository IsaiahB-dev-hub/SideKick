/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage at a per-project address */
import Link from "next/link";
import type { Metadata } from "next";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { CopyButton } from "@/components/CopyButton";
import { SubmitButton } from "@/components/SubmitButton";
import { connectionForStaff, dmsAllowed, replyData } from "@/lib/manychat-server";
import { buildReply, DEFAULT_BOOKED_TAG, type Ask } from "@/lib/manychat";
import { connectManyChatAction, disconnectManyChatAction, newManyChatKeyAction, saveManyChatTokenAction } from "@/lib/actions/manychat";

export const metadata: Metadata = { title: "Grow" };

const SOON = [
  ["Fill empty spots", "When a time opens up, text clients who like that day and time. Coming soon."],
  ["Rebooking reminders", "Remind each client when it's time for their next visit, based on the service. Coming soon."],
];

/** The ManyChat setup, one action per step. Mirrors what worked in a real Instagram test. */
const STEPS: [string, React.ReactNode][] = [
  ["Start a new automation", <>In ManyChat, go to <b>Automation</b> and tap <b>New Automation</b>.</>],
  ["Pick the keywords", <>Choose the trigger <b>Instagram &rsaquo; Direct Message</b>. Add the keywords <span className="kw">BOOK</span> <span className="kw">PRICE</span> <span className="kw">HOURS</span> <span className="kw">TODAY</span></>],
  ["Add a message", <>Add a <b>Send Message</b> step. Type a short hello like &ldquo;Hey! Here&rsquo;s how to book 👇&rdquo;. Then tap <b>+ Add</b> and choose <b>Dynamic</b>.</>],
  ["Paste your link", <>Set it to <b>POST</b> and paste your link from above. Open <b>Body</b> and tap <b>Add Full Contact Data</b>. Tap <b>Test</b>, then <b>Save</b>.</>],
  ["Go live", <>Tap <b>Set Live</b>. From another account, DM yourself <span className="kw">BOOK</span>. Your services pop up in a few seconds.</>],
];

const ASKS: [Ask, string][] = [
  ["book", "BOOK"],
  ["price", "PRICE"],
  ["hours", "HOURS"],
  ["today", "TODAY"],
];

function ago(iso: string | null) {
  if (!iso) return null;
  const min = Math.round((Date.now() - Date.parse(iso)) / 60e3);
  if (min < 60) return `${Math.max(1, min)} min ago`;
  if (min < 48 * 60) return `${Math.round(min / 60)} hr ago`;
  return `${Math.round(min / 1440)} days ago`;
}

type Search = { dm?: string; dmerr?: string; preview?: string };

export default async function GrowPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { business: b, me, isOwner } = await requireBusiness();
  const sp = await searchParams;
  const link = `${siteUrl()}${myLinkPath(b, me)}`;
  return (
    <div className="pad">
      <h1>Grow</h1>
      <p className="mut sm">Get more bookings and keep your calendar full.</p>
      <div className="card mt16">
        <b>Your booking link</b>
        <p className="sm" style={{ margin: "6px 0" }}>{link.replace(/^https?:\/\//, "")}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <CopyButton text={link} />
          <Link className="btn ghost sm" href="/app/share">QR code and sharing</Link>
        </div>
        <p className="mut sm">Put it in your Instagram bio, Google profile and texts.</p>
      </div>
      <div className="card mt16">
        <b>Show your work</b>
        <p className="mut sm" style={{ margin: "6px 0" }}>Clients book more when they see your work. Add photos with a &ldquo;Book this look&rdquo; button.</p>
        <Link className="btn sm" href="/app/photos">Manage photos</Link>
      </div>
      <DmBooking sp={sp} isOwner={isOwner} />
      {SOON.map(([t, d]) => (
        <div key={t} className="card mt16 soon">
          <b>{t}</b> <span className="pill">Soon</span>
          <p className="mut sm" style={{ margin: "6px 0 0" }}>{d}</p>
        </div>
      ))}
    </div>
  );
}

async function DmBooking({ sp, isOwner }: { sp: Search; isOwner: boolean }) {
  const { business: b, me } = await requireBusiness();
  const allowed = await dmsAllowed(b);
  const notes = (
    <>
      {sp.dm && <p className="good" role="status">{sp.dm}</p>}
      {sp.dmerr && <p className="err" role="alert">{sp.dmerr}</p>}
    </>
  );

  if (!allowed) {
    return (
      <div className="card mt16" id="dm">
        <b>Instagram and Facebook DM booking</b> <span className="pill d">Pro</span>
        {notes}
        <p className="mut sm" style={{ margin: "6px 0" }}>
          When a client DMs &ldquo;BOOK&rdquo;, &ldquo;PRICE&rdquo;, &ldquo;HOURS&rdquo; or &ldquo;TODAY&rdquo;, they get your services, prices and live open times right in the DM, with a
          button to book. Works through your own ManyChat account. Part of the Pro, Shop and Elite plans.
        </p>
        {isOwner ? <Link className="btn sm" href="/app/setup#plan">See plans</Link> : <p className="mut sm">Ask your shop owner about the Shop plan.</p>}
      </div>
    );
  }

  const { conn, missing } = await connectionForStaff(me.id);
  if (missing) {
    return (
      <div className="card mt16" id="dm">
        <b>Instagram and Facebook DM booking</b>
        {notes}
        <p className="err">DM booking isn&rsquo;t set up in the database yet. Run the ManyChat SQL update (supabase-update-6-manychat.sql) in Supabase, then come back here.</p>
      </div>
    );
  }

  if (!conn) {
    return (
      <div className="card mt16" id="dm">
        <b>Instagram and Facebook DM booking</b>
        {notes}
        <p className="sm" style={{ margin: "6px 0" }}>
          Clients DM &ldquo;BOOK&rdquo;, &ldquo;PRICE&rdquo;, &ldquo;HOURS&rdquo; or &ldquo;TODAY&rdquo; and get your services, prices and live open times back in seconds, with a button that
          books them. Bookings show up in your calendar marked as Instagram or Facebook.
        </p>
        <p className="mut sm">
          You&rsquo;ll need your own ManyChat account on ManyChat Pro (ManyChat is a separate service with its own price). Setup takes about 10 minutes.
        </p>
        <form action={connectManyChatAction}>
          <SubmitButton className="btn sm mt8" pending="Turning on…">Turn on DM booking</SubmitButton>
        </form>
      </div>
    );
  }

  const url = `${siteUrl()}/api/manychat?key=${conn.api_key}`;
  const ask = (ASKS.find(([a]) => a === sp.preview)?.[0] ?? "book") as Ask;
  const found = await replyData(conn);
  const preview = found ? buildReply(ask, found.data) : null;
  const used = ago(conn.last_used_at);

  return (
    <div className="card mt16" id="dm">
      <div className="row"><b className="sp">Instagram DM booking</b><span className="pill a">On</span></div>
      {notes}
      <p className="mut sm" style={{ margin: "4px 0 0" }}>{used ? `Last DM answered ${used}.` : "Finish the 5 steps below, then DM yourself BOOK to try it."}</p>

      <div className="dm-link">
        <div>
          <b>Your ManyChat link</b>
          <span className="mut sm">Private. You&rsquo;ll paste it in step 4.</span>
        </div>
        <CopyButton text={url} label="Copy link" share={false} small />
      </div>

      <ol className="dm-walk">
        {STEPS.map(([title, body], i) => (
          <li key={title}>
            <span className="dm-n">{i + 1}</span>
            <div>
              <b>{title}</b>
              <p>{body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mut sm">Needs ManyChat Pro (a separate ManyChat plan). One automation answers all four words.</p>

      <h2 className="mt24" style={{ fontSize: 20 }}>What clients see</h2>
      <div className="seg" style={{ margin: "6px 0 10px" }}>
        {ASKS.map(([a, label]) => (
          <Link key={a} className={a === ask ? "on" : ""} href={`/app/grow?preview=${a}#dm`} scroll={false}>{label}</Link>
        ))}
      </div>
      {preview ? (
        <div className="dm-chat" aria-label="Preview of the DM reply">
          {preview.map((m, i) =>
            m.type === "text" ? (
              <div key={i} className="dm-bubble">
                {m.text}
                {m.buttons?.map((x) => <a key={x.url} className="dm-btn" href={x.url} target="_blank" rel="noreferrer">{x.caption}</a>)}
              </div>
            ) : (
              <div key={i} className="dm-cards">
                {m.elements.map((e) => (
                  <div key={e.title} className="dm-card">
                    {e.image_url && <img src={e.image_url} alt="" />}
                    <div><b>{e.title}</b><br /><span className="mut">{e.subtitle}</span></div>
                    {e.buttons?.map((x) => <a key={x.url} className="dm-btn" href={x.url} target="_blank" rel="noreferrer">{x.caption}</a>)}
                  </div>
                ))}
              </div>
            ),
          )}
        </div>
      ) : (
        <p className="mut sm">Your booking page isn&rsquo;t live yet, so there&rsquo;s nothing to preview.</p>
      )}

      <details className="dm-more">
        <summary>Help and more options</summary>

        <div className="dm-opt">
          <b>The client sees code instead of cards</b>
          <p>Your link is in an <b>Actions &rsaquo; External Request</b> step. Move it into a <b>Dynamic</b> block inside the message (step 3).</p>
        </div>

        <div className="dm-opt">
          <b>Facebook Messenger too</b>
          <p>Make the same automation with a <b>Messenger</b> trigger. Use the same link.</p>
        </div>

        <div className="dm-opt">
          <b>Tag clients who book</b>
          <p>SideKick can add a tag in ManyChat when someone books from a DM. In ManyChat go to <b>Settings &rsaquo; API</b>, generate a key and paste it here. Then create a tag with the same name.</p>
          {conn.mc_token && <p>Connected to <b>{conn.mc_page_name || "ManyChat"}</b>.</p>}
          <form action={saveManyChatTokenAction}>
            <label className="f" htmlFor="mcT">ManyChat API key</label>
            <input id="mcT" name="token" type="password" autoComplete="off" placeholder={conn.mc_token ? "Saved. Paste a new one to change it." : "Paste from ManyChat > Settings > API"} />
            {conn.mc_token && (
              <label className="row sm mt8"><input type="checkbox" name="clear" /> Remove the saved key (stop tagging)</label>
            )}
            <label className="f" htmlFor="mcG">Tag name</label>
            <input id="mcG" name="tag" defaultValue={conn.booked_tag || DEFAULT_BOOKED_TAG} maxLength={60} />
            <SubmitButton className="btn sm mt8" pending="Checking with ManyChat…">Save</SubmitButton>
          </form>
        </div>

        <div className="dm-opt">
          <b>No Dynamic option?</b>
          <p>Use <b>Actions &rsaquo; External Request</b> instead, with <code>&amp;format=fields</code> added to the end of your link. Map <code>$.reply</code> to a text field <code>sk_reply</code> and <code>$.link</code> to <code>sk_link</code>. Then send a message with <code>{"{{sk_reply}}"}</code> and a button that opens <code>{"{{sk_link}}"}</code>. Replies come as plain text instead of cards.</p>
        </div>

        <div className="dm-opt">
          <b>New link or turn off</b>
          <p>If your link got out, make a new one and paste it into ManyChat. The old one stops working right away.</p>
          <div className="row">
            <form action={newManyChatKeyAction}><SubmitButton className="btn ghost sm" pending="Making…">Make a new link</SubmitButton></form>
            <form action={disconnectManyChatAction}><SubmitButton className="btn warn sm" pending="Turning off…">Turn off DM booking</SubmitButton></form>
          </div>
        </div>
      </details>
    </div>
  );
}
