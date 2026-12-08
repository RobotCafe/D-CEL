import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

/**
 * Reads an environment variable, removing whitespace and any byte-order mark.
 * (A BOM sneaks in when values are piped into the Vercel CLI from Windows PowerShell.)
 */
const BOM = String.fromCharCode(0xfeff);

export function env(name: string): string | undefined {
  const v = process.env[name]?.split(BOM).join("").trim();
  return v ? v : undefined;
}

// Server credentials come from one environment variable holding the service
// account JSON, base64-encoded (see .env.example). Nothing here reaches the browser.
function loadCredentials() {
  const b64 = env("FIREBASE_SERVICE_ACCOUNT_BASE64");
  if (!b64) {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT_BASE64 is not set. See .env.example and HANDOVER.md.",
    );
  }
  const json = JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
  return cert({
    projectId: json.project_id,
    clientEmail: json.client_email,
    privateKey: json.private_key,
  });
}

let app: App | undefined;
function adminApp(): App {
  if (app) return app;
  app = getApps()[0] ?? initializeApp({ credential: loadCredentials() });
  return app;
}

// Kept on globalThis: the bundler can load this module more than once per server
// (one copy per route chunk), but Firestore's settings may only be applied once.
const shared = globalThis as unknown as { __dcelFirestore?: Firestore };

/**
 * The Montreal Firestore database (northamerica-northeast1). All personal
 * information lives here. FIRESTORE_DATABASE_ID selects a named database if the
 * project's default database could not be created in Montreal.
 */
export function db(): Firestore {
  if (shared.__dcelFirestore) return shared.__dcelFirestore;
  const id = env("FIRESTORE_DATABASE_ID") ?? "(default)";
  const firestore = id === "(default)" ? getFirestore(adminApp()) : getFirestore(adminApp(), id);
  try {
    firestore.settings({ ignoreUndefinedProperties: true });
  } catch {
    // Another copy of this module already set it up.
  }
  shared.__dcelFirestore = firestore;
  return firestore;
}

export function adminAuth() {
  return getAuth(adminApp());
}

/**
 * The default Storage bucket (US-EAST1): resized photos of objects and print
 * files filed by request id. FIREBASE_STORAGE_BUCKET names it; the default is
 * the project's own bucket.
 */
export function bucket() {
  const name = env("FIREBASE_STORAGE_BUCKET") ?? `${env("NEXT_PUBLIC_FIREBASE_PROJECT_ID")}.firebasestorage.app`;
  return getStorage(adminApp()).bucket(name);
}
