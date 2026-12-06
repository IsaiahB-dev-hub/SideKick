"use client";

import { useState, useSyncExternalStore } from "react";
import type { SwitchMessage } from "@/lib/switch-message";

const noop = () => () => {};

function One({ m }: { m: SwitchMessage }) {
  const [text, setText] = useState(m.text);
  const [done, setDone] = useState("");
  const flash = (s: string) => {
    setDone(s);
    setTimeout(() => setDone(""), 2000);
  };
  // Phones get the share sheet; computers get a Messages link. Decided after load so the page matches the server.
  const canShare = useSyncExternalStore(noop, () => !!navigator.share && /Mobi/i.test(navigator.userAgent), () => false);
  return (
    <div className="card mt16">
      <b>{m.title}</b>
      <p className="mut sm" style={{ margin: "4px 0 8px" }}>{m.hint}</p>
      <textarea className="sw-msg" value={text} onChange={(e) => setText(e.target.value)} aria-label={`${m.title} wording`} />
      <div className={canShare || m.sms ? "g2 mt8" : "mt8"}>
        <button
          type="button"
          className="btn sm block"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              flash("copy");
            } catch {}
          }}
        >
          {done === "copy" ? "Copied" : "Copy"}
        </button>
        {canShare ? (
          <button
            type="button"
            className="btn ghost sm"
            onClick={async () => {
              try {
                await navigator.share({ text });
                flash("share");
              } catch {}
            }}
          >
            {done === "share" ? "Shared" : "Share"}
          </button>
        ) : m.sms ? (
          <a className="btn ghost sm block center" href={`sms:?&body=${encodeURIComponent(text)}`}>Open in Messages</a>
        ) : null}
      </div>
    </div>
  );
}

export function SwitchMessages({ messages }: { messages: SwitchMessage[] }) {
  return (
    <>
      {messages.map((m) => (
        <One key={m.id} m={m} />
      ))}
    </>
  );
}
