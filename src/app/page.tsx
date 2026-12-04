import Link from "next/link";
import Image from "next/image";
import { Pricing } from "@/components/Pricing";

export default function Home() {
  return (
    <div className="app landing">
      <header className="top">
        <Link href="/" className="logo" aria-label="SideKick home">
          <Image src="/brand/logo.png" alt="SideKick" width={112} height={42} priority />
        </Link>
        <span className="sp" />
        <Link href="/login" className="btn ghost sm">Sign in</Link>
      </header>
      <main>
        <section className="hero">
          <h1>Booking made easy. Keep every dollar.</h1>
          <p className="mut" style={{ maxWidth: "70%" }}>
            Online booking for barbers, stylists and every appointment pro. One flat monthly price. We never take a percentage from you or your clients.
          </p>
          <Link href="/signup" className="btn mt16">Start free</Link>
          <Image className="mascot" src="/brand/mark.png" alt="" width={170} height={170} />
        </section>
        <section className="pad">
          <Pricing />
          <p className="foot mut">© SideKick</p>
        </section>
      </main>
    </div>
  );
}
