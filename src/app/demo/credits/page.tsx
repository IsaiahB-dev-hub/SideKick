import Link from "next/link";
import type { Metadata } from "next";
import { PHOTO_CREDITS, demoPhotoSrc } from "@/lib/demo-pages";
import { LIGHT_VIEWPORT } from "@/lib/theme";

export const viewport = LIGHT_VIEWPORT;
export const metadata: Metadata = { title: "Sample page photo credits · SideKick", robots: { index: false } };

export default function Credits() {
  return (
    <div className="smp pt-light">
      <header className="dm-top">
        <Link href="/#samples" className="dm-back">‹ SideKick</Link>
        <span className="dm-flag">Photo credits</span>
        <Link href="/signup" className="dm-get">Get yours</Link>
      </header>
      <main className="dm-cred">
        <h1>Photo credits</h1>
        <p>
          The sample booking pages use free stock photos from <a href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a>, under the{" "}
          <a href="https://unsplash.com/license" target="_blank" rel="noreferrer">Unsplash License</a>. They show the kind of work each craft does. They are not the work of any SideKick pro, and the businesses on the sample pages are made up.
        </p>
        <ul>
          {PHOTO_CREDITS.map((p) => (
            <li key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element -- remote stock photo thumbnails */}
              <img src={demoPhotoSrc(p.id, 160)} alt="" loading="lazy" />
              <span>Photo by <b>{p.by}</b> on Unsplash</span>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
