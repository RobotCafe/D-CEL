import { listPhotos } from "@/lib/photos";
import { formatHours, purposeLabel } from "@/lib/requestRules";

export const metadata = { title: "Gallery" };

// Public: photos of printed objects with their numbers. Titles only, never names.
export default async function GalleryPage() {
  const photos = await listPhotos(true);
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Gallery of finished prints</h1>
        <p className="lead">Photos of printed objects, with their numbers. Project titles only, never names.</p>
      </div>
      <div className="gallery">
        {photos.map((p) => (
          <figure key={p.id} className="card" style={{ margin: 0, padding: 0, overflow: "hidden", gap: 0 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- served from the public photo bucket */}
            <img src={p.small} alt={`Photo of ${p.title}`} loading="lazy" style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", display: "block" }} />
            <figcaption className="stack" style={{ padding: 16, gap: 4 }}>
              <strong>{p.title}{p.featured ? " ★" : ""}</strong>
              {p.caption ? <span className="small">{p.caption}</span> : null}
              <span className="small muted">
                {[p.stats.purpose ? purposeLabel(p.stats.purpose) : null, p.stats.grams !== null ? `${p.stats.grams} g` : null, p.stats.hours !== null ? formatHours(p.stats.hours) : null, p.stats.kWh !== null ? `${p.stats.kWh} kWh` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      {photos.length === 0 ? <p className="muted">The first photos will appear here after the first prints.</p> : null}
    </div>
  );
}
