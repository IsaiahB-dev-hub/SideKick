import QRCode from "qrcode";

/** Server-rendered QR code as inline SVG. */
export async function QrCode({ text }: { text: string }) {
  const svg = await QRCode.toString(text, { type: "svg", margin: 0, color: { dark: "#0e0e10", light: "#ffffff" } });
  return <div className="code" dangerouslySetInnerHTML={{ __html: svg }} />;
}
