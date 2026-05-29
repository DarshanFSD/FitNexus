// ── Firebase Cloud Messaging — browser side ───────────────
// Requests notification permission and registers the FCM
// device token with our backend so the server can push
// workout reminders via Firebase.
//
// Called once after login from AuthContext.
// No-ops gracefully if Firebase env vars are not configured.

import { api } from "./api";

const {
  VITE_FIREBASE_API_KEY:             apiKey,
  VITE_FIREBASE_AUTH_DOMAIN:         authDomain,
  VITE_FIREBASE_PROJECT_ID:          projectId,
  VITE_FIREBASE_MESSAGING_SENDER_ID: messagingSenderId,
  VITE_FIREBASE_APP_ID:              appId,
  VITE_FIREBASE_VAPID_KEY:           vapidKey,
} = import.meta.env;

const firebaseConfigured = !!(apiKey && projectId && vapidKey);

export async function registerForPushNotifications(): Promise<void> {
  if (!firebaseConfigured) return;
  if (!("Notification" in window)) return;
  if (!("serviceWorker" in navigator)) return;

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return;

    // Dynamically import firebase so it's tree-shaken when not configured
    const { initializeApp, getApps } = await import("firebase/app");
    const { getMessaging, getToken } = await import("firebase/messaging");

    const firebaseApp = getApps().length
      ? getApps()[0]
      : initializeApp({ apiKey, authDomain, projectId, messagingSenderId, appId });

    const messaging = getMessaging(firebaseApp);
    const token = await getToken(messaging, { vapidKey });

    if (token) {
      await api.post("/profile/fcm-token", { token });
      console.log("🔔 FCM token registered");
    }
  } catch (err) {
    // Non-fatal — app works fine without push notifications
    console.warn("FCM registration skipped:", (err as Error).message);
  }
}

// Handle foreground messages (tab is open)
export async function onForegroundMessage(
  callback: (payload: { title: string; body: string }) => void
): Promise<(() => void) | undefined> {
  if (!firebaseConfigured) return undefined;
  try {
    const { initializeApp, getApps } = await import("firebase/app");
    const { getMessaging, onMessage } = await import("firebase/messaging");
    const app = getApps()[0] ?? initializeApp({ apiKey, authDomain, projectId, messagingSenderId, appId });
    const messaging = getMessaging(app);
    const unsubscribe = onMessage(messaging, payload => {
      callback({
        title: payload.notification?.title ?? "FitNexus",
        body:  payload.notification?.body  ?? "",
      });
    });
    return unsubscribe;
  } catch { return undefined; }
}
