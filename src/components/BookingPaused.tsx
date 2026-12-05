import Image from "next/image";
import Link from "next/link";
import type { Business } from "@/lib/types";

/** What clients see when the shop hasn't picked a SideKick plan yet. */
export function BookingPaused({ b }: { b: Pick<Business, "business_name" | "phone"> }) {
  return (
    <div className="app">
      <section className="hero">
        <h1>{b.business_name}</h1>
      </section>
      <section className="pad">
        <div className="card">
          <b>Online booking isn&rsquo;t open yet</b>
          <p className="mut sm" style={{ margin: "6px 0 0" }}>
            {b.phone ? <>To book, call or text <a href={`tel:${b.phone}`}>{b.phone}</a>.</> : "Check back soon, or reach out to the shop directly."}
          </p>
        </div>
        <div className="foot"><Image src="/brand/icon-192.png" alt="SideKick" width={44} height={44} /></div>
        <p className="foot mut sm legal-links" style={{ marginTop: 0 }}><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link></p>
      </section>
    </div>
  );
}
