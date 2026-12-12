import { myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { CARD_SIZE_INFO, isCardSize, stationCardPdf } from "@/lib/station-card-pdf";

// Printable station card (mirror sticker, table tent or business cards) with the pro's booking QR. Signed-in only.
export async function GET(req: Request) {
  const { business: b, me, isOwner } = await requireBusiness();
  const q = new URL(req.url).searchParams;
  const raw = q.get("size");
  const size = isCardSize(raw) ? raw : "sticker";
  const url = `${siteUrl()}${myLinkPath(b, me)}`;
  const proName = (me.name || b.pro_name || "").trim();
  // Owners show the business; team members show their own name with the shop under it.
  const title = isOwner ? b.business_name : proName || b.business_name;
  const sub = isOwner ? (proName && proName !== b.business_name ? proName : "") : proName ? b.business_name : "";
  const bytes = await stationCardPdf(size, { title, sub, url });
  const name = `sidekick-${CARD_SIZE_INFO[size].file}.pdf`;
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${q.get("download") === "1" ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
