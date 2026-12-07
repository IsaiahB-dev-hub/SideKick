import { siteUrl } from "@/lib/env";
import { loadStatement } from "@/lib/statement-server";
import { fmtLongDay, statementFileName } from "@/lib/statement";
import { payoutPdf, statementPdf } from "@/lib/statement-pdf";

// The downloadable earnings statement (or Shop chair payout report). Signed-in only; same rules as the Money tab.
export async function GET(req: Request) {
  const q = Object.fromEntries(new URL(req.url).searchParams) as Record<string, string>;
  const s = await loadStatement(q);
  const { b, me, period } = s;
  const link = `${siteUrl().replace(/^https?:\/\//, "")}/${b.handle}${s.focus && s.focus.role !== "owner" ? `/${s.focus.slug}` : ""}`;
  const common = {
    businessName: b.business_name,
    city: b.city,
    link,
    period,
    preparedOn: fmtLongDay(s.today),
  };
  const bytes =
    s.kind === "payouts" && s.chairs
      ? await payoutPdf({ ...common, proName: me.name || b.pro_name, lines: s.chairs.lines, sum: s.chairs.sum })
      : await statementPdf({
          ...common,
          proName: s.isOwner ? me.name || b.pro_name : "",
          scope: s.focus ? (s.isOwner && s.focus.id === me.id && !s.hasTeam ? "" : s.focus.name) : s.hasTeam ? "Whole shop" : "",
          totals: s.totals,
          months: s.months,
        });
  const name = statementFileName(s.kind, period);
  const download = q.view !== "1";
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
