import type { DisplayMode } from "../../install/logic/installGuide";

/**
 * Le rappel quotidien (#194) peut-il être proposé ici ? Module pur.
 *
 * - `available` : le push marche (Android, ordinateur, iOS installé).
 * - `needs_install` : iOS dans le navigateur. Le push n'y existe que dans
 *   l'app ajoutée à l'écran d'accueil : on renvoie à l'installation.
 * - `denied` : le joueur a refusé les notifications ; seul le réglage du
 *   navigateur les rouvre.
 * - `unsupported` : pas de push (vieux navigateur, navigateur intégré).
 */
export type ReminderAvailability =
  | "available"
  | "needs_install"
  | "denied"
  | "unsupported";

export type ReminderEnv = {
  ios: boolean;
  displayMode: DisplayMode;
  hasPush: boolean;
  permission: NotificationPermission | null;
};

export function reminderAvailability(env: ReminderEnv): ReminderAvailability {
  if (env.ios && env.displayMode !== "standalone") return "needs_install";
  if (!env.hasPush || env.permission === null) return "unsupported";
  if (env.permission === "denied") return "denied";
  return "available";
}
