// src/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken } from "firebase/app-check";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);

// App Check with reCAPTCHA Enterprise (score-based, invisible: no checkbox, no
// puzzles). Once Firestore enforcement is switched on in the Firebase console,
// requests without a valid token are rejected. Must run before any Firestore call.
// Without a site key (tests, forks) App Check is simply not started.
const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
if (recaptchaSiteKey && import.meta.env.DEV) {
  // localhost cannot pass reCAPTCHA; the SDK prints a debug token to the
  // console, which must be registered in Firebase console → App Check.
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}
export const appCheck = recaptchaSiteKey
  ? initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    })
  : null;

// Explicit check before creating/updating a stage, so a failed verification
// shows a clear message instead of a generic permission error. Resolves when
// App Check is not configured.
export async function verifyHuman() {
  if (!appCheck) return;
  await getToken(appCheck);
}

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export default app;
