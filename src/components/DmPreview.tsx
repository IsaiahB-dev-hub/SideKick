"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Homepage "DM booking" preview: a small phone that plays the ManyChat flow on a loop.
 * A client sends "BOOK", gets SideKick's instant reply with service cards, picks a time,
 * pays the deposit and is booked. Every name, price and time is sample data.
 * Steps are buttons, so the person giving a demo can tap straight to any part.
 * Plays only while on screen; with reduced motion it never auto-plays.
 */

const STEPS = [
  { t: "They comment or DM “book”", d: "On your Instagram or Facebook.", ms: 2400 },
  { t: "An answer in seconds", d: "Your link, your services and your next opening.", ms: 3600 },
  { t: "They pick a time", d: "Live openings from your calendar.", ms: 3000 },
  { t: "A deposit locks it in", d: "Paid to your own Stripe account.", ms: 2800 },
  { t: "Booked and paid", d: "It lands on your calendar while you work.", ms: 3800 },
];

export function DmPreview() {
  const [step, setStep] = useState(0);
  const [play, setPlay] = useState(false);
  const [run, setRun] = useState(0); // bumps on every jump so animations restart
  const ref = useRef<HTMLElement>(null);

  // Auto-play only while the section is on screen, and never with reduced motion.
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => setPlay(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!play) return;
    const id = window.setTimeout(() => {
      setStep((s) => (s + 1) % STEPS.length);
      setRun((r) => r + 1);
    }, STEPS[step].ms);
    return () => window.clearTimeout(id);
  }, [play, step, run]);

  const go = (i: number) => {
    setStep(i);
    setRun((r) => r + 1);
  };

  return (
    <section className="lp-sec dmp" id="dm-booking" ref={ref} aria-labelledby="dmp-h">
      <div className="dmp-grid">
        <div className="dmp-head">
          <p className="lp-eyebrow">Instagram DM booking</p>
          <h2 id="dmp-h">They DM &ldquo;book.&rdquo; <em>It books itself.</em></h2>
          <p className="dmp-lede">
            When a client comments or DMs &ldquo;book,&rdquo; they get an instant reply with your SideKick link and open times. They pick a time, pay your deposit, and it lands on your calendar. You never stop working.
          </p>
        </div>
        <div className="dmp-side">
          <ol className="dmp-steps">
            {STEPS.map((s, i) => (
              <li key={s.t}>
                <button
                  type="button"
                  className={i === step ? "on" : i < step ? "done" : ""}
                  aria-pressed={i === step}
                  onClick={() => go(i)}
                  style={{ ["--dur" as string]: `${s.ms}ms` }}
                >
                  <span className="dmp-n">{i + 1}</span>
                  <span className="dmp-st"><b>{s.t}</b><i>{s.d}</i></span>
                  {i === step && play && <span className="dmp-bar" key={run} />}
                </button>
              </li>
            ))}
          </ol>
          <p className="dmp-fine">
            DM booking is on the Pro plan and runs through your own ManyChat account, which is a separate subscription. Sample conversation with a made-up business and example prices.
          </p>
        </div>

        <div className="dmp-stage">
          <div className="dmp-phone" aria-hidden="true">
            <div className="dmp-scr" data-s={step} key={run}>
              <div className="dmp-sb"><span>2:14</span><span className="dmp-isl" /><span>●●● ▮</span></div>

              {/* 1 + 2: the DM thread */}
              <div className={`dmp-v dmp-dm${step <= 1 ? " on" : ""}`}>
                <div className="dmp-dmh">
                  <span className="dmp-bk">‹</span>
                  <span className="dmp-av">JE</span>
                  <span><b>Jordan Ellis Studio</b><i>@jordan.ellis.studio</i></span>
                </div>
                <div className="dmp-when">Today 2:13 PM</div>
                <div className="dmp-me">BOOK</div>
                {step === 1 && <div className="dmp-dots"><span /><span /><span /></div>}
                {step === 1 && (
                  <>
                    <div className="dmp-them">
                      Book with Jordan 👇 Tap a service to see open times.
                      <br /><br />⚡ Next opening: Today 2:30 PM
                    </div>
                    <div className="dmp-cards">
                      <div className="dmp-card">
                        <div className="dmp-ph a" />
                        <div className="dmp-ct"><b>Signature cut · $45</b><i>45 min · Next: Today 2:30 PM</i></div>
                        <div className="dmp-cb tap">Book this</div>
                      </div>
                      <div className="dmp-card">
                        <div className="dmp-ph b" />
                        <div className="dmp-ct"><b>Cut + style · $65</b><i>60 min · Next: Today 4:45 PM</i></div>
                        <div className="dmp-cb">Book this</div>
                      </div>
                    </div>
                  </>
                )}
                <div className="dmp-inp">Message…</div>
              </div>

              {/* 3: pick a time */}
              <div className={`dmp-v dmp-pg${step === 2 ? " on" : ""}`}>
                <div className="dmp-url">🔒 sidekickbooking.com/jordan</div>
                <div className="dmp-pro"><span className="dmp-av">JE</span><span><b>Jordan Ellis Studio</b><i>Hair studio · sample</i></span></div>
                <div className="dmp-svc"><span><b>Signature cut</b><i>45 min · $15 deposit</i></span><em>$45</em></div>
                <div className="dmp-days">
                  <span className="on">Today<b>15</b></span><span>Wed<b>16</b></span><span>Thu<b>17</b></span><span>Fri<b>18</b></span>
                </div>
                <div className="dmp-times">
                  <span className="pick">2:30</span><span>3:15</span><span>4:45</span><span>5:30</span><span>6:15</span><span>7:00</span>
                </div>
                <div className="dmp-cta">Continue</div>
              </div>

              {/* 4: deposit */}
              <div className={`dmp-v dmp-pg${step === 3 ? " on" : ""}`}>
                <div className="dmp-url">🔒 sidekickbooking.com/jordan</div>
                <h4 className="dmp-h4">Confirm and pay deposit</h4>
                <div className="dmp-kv"><span>Service</span><b>Signature cut</b></div>
                <div className="dmp-kv"><span>When</span><b>Today, 2:30 PM</b></div>
                <div className="dmp-kv"><span>Price</span><b>$45</b></div>
                <div className="dmp-kv"><span>Deposit now</span><b>$15</b></div>
                <div className="dmp-kv"><span>Rest at the visit</span><b>$30</b></div>
                <div className="dmp-card-f"><span>💳 Card</span><span>•••• 4242</span></div>
                <div className="dmp-cta pay"><span className="t1">Pay $15 deposit</span><span className="t2">Paying…</span></div>
              </div>

              {/* 5: booked */}
              <div className={`dmp-v dmp-done${step === 4 ? " on" : ""}`}>
                <div className="dmp-chk">✓</div>
                <h4>You&rsquo;re booked</h4>
                <p>Signature cut with Jordan<br />Today, 2:30 PM</p>
                <span className="dmp-pill">$15 deposit paid</span>
                <div className="dmp-note">
                  <span className="dmp-k">Jordan&rsquo;s calendar</span>
                  <b>2:30 PM · Signature cut</b>
                  <i>New booking · deposit paid</i>
                </div>
              </div>

              <span className={`dmp-tap t${step}`} />
            </div>
          </div>
          <p className="dmp-samp">Sample conversation. Made-up business, example prices.</p>
        </div>
      </div>
    </section>
  );
}
