import { requireBusiness } from "@/lib/data";
import { TabBar } from "@/components/TabBar";
import { Logo } from "@/components/Logo";

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const { business } = await requireBusiness();
  return (
    <div className="app shell">
      <header className="top">
        <Logo href="/app" />
        <span className="sp" />
        <a className="btn ghost sm" href={`/${business.handle}`} target="_blank" rel="noreferrer">My booking page</a>
      </header>
      <main>{children}</main>
      <TabBar />
    </div>
  );
}
