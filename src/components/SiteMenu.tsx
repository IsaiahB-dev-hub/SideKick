"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

type Item = { id: string; label: string };
type Social = { k: string; href: string; label: string; icon: React.ReactNode };

/**
 * The Website layout's top bar and slide-out menu. The bar sits over the home photo, then turns
 * solid once you scroll past it. The menu jumps to each section of the page.
 */
export function SiteMenu({ name, items, socials, back }: { name: string; items: Item[]; socials: Social[]; back?: string }) {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > window.innerHeight * 0.75);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <>
      <header className={`ws-bar${solid ? " solid" : ""}`}>
        <button type="button" className="ws-burger" aria-label="Menu" aria-expanded={open} aria-controls="ws-menu" onClick={() => setOpen(true)}>
          <i /><i /><i />
        </button>
        <a className="ws-name" href="#top">{name}</a>
      </header>
      <div className={`ws-shade${open ? " on" : ""}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <nav id="ws-menu" className={`ws-drawer${open ? " on" : ""}`} aria-label="Menu" aria-hidden={!open} inert={!open}>
        <button type="button" className="ws-x" aria-label="Close menu" onClick={() => setOpen(false)}>×</button>
        <span className="ws-dname">{name}</span>
        {back && <Link className="ws-link sm" href={back} onClick={() => setOpen(false)}>‹ Everyone</Link>}
        {items.map((it) => (
          <a key={it.id} className="ws-link" href={`#${it.id}`} onClick={() => setOpen(false)}>{it.label}</a>
        ))}
        <a className="ws-link" href="#services" onClick={() => setOpen(false)}>Book</a>
        {socials.length > 0 && (
          <div className="ws-soc">
            {socials.map((s) => <a key={s.k} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label}>{s.icon}</a>)}
          </div>
        )}
        <div className="ws-legal">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy Policy</Link>
        </div>
        <Link className="ws-pow" href="/" target="_blank">
          <span>Powered by</span>
          <b><Image src="/brand/icon-192.png" alt="" width={20} height={20} />SideKick</b>
        </Link>
      </nav>
    </>
  );
}
