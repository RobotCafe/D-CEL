"use client";
import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

// Public web config: safe to ship to the browser. Access is enforced by the
// server and by Firestore and Storage rules, not by hiding these values.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let app: FirebaseApp | undefined;

export function clientAuth(): Auth {
  if (!config.apiKey) {
    throw new Error("Firebase web config is missing. Set the NEXT_PUBLIC_FIREBASE_* variables.");
  }
  app = app ?? getApps()[0] ?? initializeApp(config);
  return getAuth(app);
}
