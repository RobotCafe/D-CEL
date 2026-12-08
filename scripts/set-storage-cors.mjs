// Lets browsers on the site upload print files straight to the Storage bucket
// (with the signed URLs the site hands out) and read them back for the 3D preview.
// Run once after the bucket is created, and again if the site's address changes:
//
//   node scripts/set-storage-cors.mjs path/to/service-account.json [bucket-name]
//
// The bucket name defaults to <project id>.firebasestorage.app.
import fs from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";

const ORIGINS = ["https://dcel.denman.app", "https://dcel-one.vercel.app", "http://localhost:3000"];

const sa = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const name = process.argv[3] || `${sa.project_id}.firebasestorage.app`;
initializeApp({ credential: cert(sa) });
const bucket = getStorage().bucket(name);

bucket
  .setCorsConfiguration([
    {
      origin: ORIGINS,
      method: ["GET", "PUT"],
      responseHeader: ["Content-Type", "x-goog-content-length-range"],
      maxAgeSeconds: 3600,
    },
  ])
  .then(() => bucket.getMetadata())
  .then(([m]) => console.log(`CORS set on ${name} (${m.location}):`, JSON.stringify(m.cors)))
  .catch((e) => {
    console.error("Failed:", e.message);
    process.exit(1);
  });
