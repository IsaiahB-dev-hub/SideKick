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
      <b>Instagram and Facebook DM booking</b> <span className="pill a">On</span>
      {notes}
      <p className="mut sm" style={{ margin: "6px 0" }}>{used ? `Last DM answered ${used}.` : "Waiting for the first DM. Follow the steps below."}</p>

      <label className="f">Your ManyChat request URL (keep it private)</label>
      <code className="dm-url">{url}</code>
      <CopyButton text={url} label="Copy URL" share={false} small />

      <h2 className="mt24" style={{ fontSize: 20 }}>Set it up in ManyChat</h2>
      <ol className="dm-steps">
        <li>In ManyChat, connect your Instagram (and Facebook Page, if you want Messenger too). You need <b>ManyChat Pro</b>: the step below is a Pro feature.</li>
        <li>Go to <b>Automation</b> &rsaquo; <b>New Automation</b> &rsaquo; <b>Start from scratch</b>.</li>
        <li>
          Add a trigger: <b>Instagram</b> &rsaquo; <b>User sends a message</b>. Choose <b>Message contains</b> and add the keywords <code>BOOK</code>, <code>PRICE</code>, <code>HOURS</code>,{" "}
          <code>TODAY</code>. (Optional: add a second trigger, <b>User comments on your Post or Reel</b>, with the keyword <code>BOOK</code>, for comment-to-DM.)
        </li>
        <li>Connect the trigger to a <b>Send Message</b> step. Don&rsquo;t type any text in it. At the bottom of the message, click <b>+ Add</b> (or <b>More</b>) and pick <b>Dynamic</b>. (Not <b>Actions &rsaquo; External Request</b>: that only saves the answer, so the client sees code.)</li>
        <li>In the Dynamic block, set <b>Request type</b> to <b>POST</b> and paste your URL from above.</li>
        <li>Open the <b>Body</b> tab and click <b>Add Full Contact Data</b>. That tells SideKick who&rsquo;s asking and what they typed, so their name is filled in and the booking is tagged.</li>
        <li>Click <b>Test the request</b>: you should see status 200. Click <b>Save</b>, then delete any empty text from the message so only the Dynamic block is left.</li>
        <li>Set the automation <b>Live</b>. From another account, DM yourself <code>BOOK</code>. The reply comes back in a few seconds.</li>
        <li>For Facebook Messenger, make the same automation with a <b>Messenger</b> trigger. It uses the same URL.</li>
        <li>If the client ever sees code like <code>{"{\"version\":\"v2\"..."}</code>, the URL is in the wrong kind of step: move it into a Dynamic block (step 4).</li>
      </ol>
      <p className="mut sm">
        SideKick reads the message, so one automation answers all four words: &ldquo;price&rdquo; or &ldquo;how much&rdquo; gets prices, &ldquo;hours&rdquo; or &ldquo;open&rdquo; gets hours, &ldquo;today&rdquo; gets
        today&rsquo;s open times, and anything else gets the booking cards.
      </p>
      <details className="dm-more">
        <summary>No Dynamic option, or want plain text instead of cards?</summary>
        <ol className="dm-steps">
          <li>Use <b>Actions</b> &rsaquo; <b>External Request</b> (POST, same body) with <code>&amp;format=fields</code> added to the end of the URL.</li>
          <li>In its <b>Response mapping</b>, save <code>$.reply</code> into a new text field called <code>sk_reply</code>, and <code>$.link</code> into <code>sk_link</code>.</li>
          <li>After the request, add a <b>Send Message</b> step with the text <code>{"{{sk_reply}}"}</code> and a button &ldquo;Book now&rdquo; that opens the URL <code>{"{{sk_link}}"}</code>.</li>
        </ol>
      </details>

      <h2 className="mt24" style={{ fontSize: 20 }}>Preview the reply</h2>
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
      <p className="mut sm">Links in real DMs also mark the booking as coming from Instagram or Facebook.</p>

      <h2 className="mt24" style={{ fontSize: 20 }}>Tag clients who book (optional)</h2>
      <p className="mut sm" style={{ margin: "6px 0" }}>
        When someone books from a DM, SideKick can add a tag to them in ManyChat, so you can send a thank-you or stop follow-ups. In ManyChat, go to <b>Settings</b> &rsaquo; <b>API</b>,
        click <b>Generate your API Key</b>, and paste it here. Then create a tag with the same name as below.
      </p>
      {conn.mc_token && <p className="sm">Connected to <b>{conn.mc_page_name || "ManyChat"}</b>.</p>}
      <form action={saveManyChatTokenAction}>
        <label className="f" htmlFor="mcT">ManyChat API key</label>
        <input id="mcT" name="token" type="password" autoComplete="off" placeholder={conn.mc_token ? "Saved. Paste a new one to change it." : "Paste from ManyChat > Settings > API"} />
        {conn.mc_token && (
          <label className="row sm mt8"><input type="checkbox" name="clear" /> Remove the saved API key (stop tagging)</label>
        )}
        <label className="f" htmlFor="mcG">Tag to add</label>
        <input id="mcG" name="tag" defaultValue={conn.booked_tag || DEFAULT_BOOKED_TAG} maxLength={60} />
        <SubmitButton className="btn sm mt8" pending="Checking with ManyChat…">Save</SubmitButton>
      </form>

      <details className="dm-more">
        <summary>Change or turn off</summary>
        <p className="mut sm">If your URL got out, make a new one and paste it into ManyChat. The old one stops working right away.</p>
        <div className="row">
          <form action={newManyChatKeyAction}><SubmitButton className="btn ghost sm" pending="Making…">Make a new URL</SubmitButton></form>
          <form action={disconnectManyChatAction}><SubmitButton className="btn warn sm" pending="Turning off…">Turn off DM booking</SubmitButton></form>
        </div>
      </details>
    </div>
  );
}
