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

/**
 * Dans l'app installée, le rappel s'active de lui-même à la première ouverture
 * (#194) : le joueur installe pour l'icône et pour la notification. Une seule
 * fois par appareil. À n'appeler que si le push est disponible et qu'aucun
 * rappel n'est réglé.
 *
 * - `prompt` : demander la permission tout de suite (Android, ordinateur) ;
 * - `on_tap` : iOS n'affiche la demande qu'en réponse à un geste, elle part
 *   donc au premier tap dans l'app ;
 * - `null` : rien à faire.
 */
export type AutoEnable = "prompt" | "on_tap" | null;

export function autoEnableReminder({
  displayMode,
  ios,
  alreadyAsked,
}: {
  displayMode: DisplayMode;
  ios: boolean;
  alreadyAsked: boolean;
}): AutoEnable {
  if (displayMode !== "standalone" || alreadyAsked) return null;
  return ios ? "on_tap" : "prompt";
}
