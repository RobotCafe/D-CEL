import QRCode from "qrcode";

/** A QR code for the Zeffy print-cost form, drawn on the server as SVG. */
export async function PayQr({ url, size = 180, label = "Scan to pay on your phone" }: { url: string; size?: number; label?: string }) {
  if (!/^https:\/\//.test(url)) return null;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
  return (
    <figure className="stack" style={{ gap: 4, margin: 0, alignItems: "center", width: size }}>
      <div role="img" aria-label={label} style={{ width: size, height: size, background: "#fff", padding: 4, borderRadius: 6 }} dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="small muted" style={{ textAlign: "center" }}>{label}</figcaption>
    </figure>
  );
}
