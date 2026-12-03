import { initializeApp, type FirebaseApp } from 'firebase/app';

/** Config de la app web de Firebase, desde variables VITE_FIREBASE_* (.env en local, secrets en CI). */
export function firebaseConfig() {
  const env = import.meta.env;
  const cfg = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
  return cfg.apiKey && cfg.projectId && cfg.appId ? cfg : null;
}

let app: FirebaseApp | null = null;
export function firebaseApp(): FirebaseApp | null {
  const cfg = firebaseConfig();
  if (!cfg) return null;
  app ??= initializeApp(cfg);
  return app;
}
