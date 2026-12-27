/**
 * Abonnement push du navigateur (#194). Chargé à la demande, au premier tap
 * sur le rappel : le service worker et ce code restent hors du chargement
 * initial, et rien ne change pour les joueurs qui ne s'abonnent pas.
 */

const SERVICE_WORKER_URL = "/sw.js";

export type PushKeys = { endpoint: string; p256dh: string; auth: string };

function applicationServerKey(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = `${base64Url}${"=".repeat((4 - (base64Url.length % 4)) % 4)}`;
  const binary = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function keysOf(subscription: PushSubscription): PushKeys {
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!json.endpoint || !p256dh || !auth) {
    throw new Error("Push subscription without keys");
  }
  return { endpoint: json.endpoint, p256dh, auth };
}

export async function subscribeToPush(
  vapidPublicKey: string,
): Promise<PushKeys> {
  await navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: "/" });
  const registration = await navigator.serviceWorker.ready;
  const options = {
    userVisibleOnly: true,
    applicationServerKey: applicationServerKey(vapidPublicKey),
  };
  try {
    return keysOf(await registration.pushManager.subscribe(options));
  } catch (error) {
    // Un abonnement fait avec une autre clé (clés VAPID changées) bloque le
    // nouveau : on le retire, puis on réessaie une fois.
    const existing = await registration.pushManager.getSubscription();
    if (!existing) throw error;
    await existing.unsubscribe();
    return keysOf(await registration.pushManager.subscribe(options));
  }
}

/**
 * L'appareil reçoit-il encore ce rappel ? Permission accordée et abonnement
 * du navigateur à la même adresse.
 */
export async function hasPushSubscription(endpoint: string): Promise<boolean> {
  if (Notification.permission !== "granted") return false;
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  return subscription?.endpoint === endpoint;
}

/** Retire l'abonnement et le service worker, qui ne servait qu'à lui. */
export async function unsubscribeFromPush(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  if (!registration) return;
  const subscription = await registration.pushManager.getSubscription();
  await subscription?.unsubscribe();
  await registration.unregister();
}
