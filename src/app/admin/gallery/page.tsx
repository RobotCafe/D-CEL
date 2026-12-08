import { listPhotos } from "@/lib/photos";
import { PURPOSES } from "@/lib/requestRules";
import { PhotoCapture } from "@/components/PhotoCapture";
import { addPhotoByHand, updatePhoto } from "@/app/operator/photoActions";
import { PhotoEditor } from "./PhotoEditor";

export const metadata = { title: "Photo gallery" };

export default async function GalleryAdmin() {
  const photos = await listPhotos(false);
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Edit the gallery</h1>
        <p className="lead">Reorder, feature, caption, hide or delete photos. Hidden photos stay in the record and out of public pages and reports.</p>
      </div>
      <section className="card">
        <h2>Add a photo by hand</h2>
        <PhotoCapture action={addPhotoByHand} submit="Add photo">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
            <label className="field">Project title<input type="text" name="title" required maxLength={120} /></label>
            <label className="field">Purpose
              <select name="purpose" defaultValue="">
                <option value="">Not given</option>
                {PURPOSES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </label>
            <label className="field">Grams<input type="number" name="grams" min={0} step="any" /></label>
            <label className="field">Hours<input type="number" name="hours" min={0} step="any" /></label>
            <label className="field">kWh<input type="number" name="kWh" min={0} step="any" /></label>
            <label className="field">Caption<input type="text" name="caption" maxLength={300} /></label>
          </div>
        </PhotoCapture>
      </section>
      <div className="gallery">
        {photos.map((p) => (
          <div key={p.id} className="card" style={{ opacity: p.visible ? 1 : 0.6 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- served from the public photo bucket */}
            <img src={p.small} alt={`Photo of ${p.title}`} style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 8 }} />
            {!p.visible ? <span className="pill grey">Hidden</span> : null}
            <PhotoEditor action={updatePhoto.bind(null, p.id)} title={p.title} caption={p.caption} visible={p.visible} featured={p.featured} />
          </div>
        ))}
      </div>
      {photos.length === 0 ? <p className="muted">No photos yet.</p> : null}
    </div>
  );
}
