import { analytics } from "@/app/analytics";
import { readReminderOpen } from "./logic/reminderOpen";

/**
 * Appelée une fois au démarrage (`main.tsx`), avant le rendu : une ouverture
 * depuis un rappel part en `reminder_opened`, avec son modèle, et l'adresse
 * perd ses paramètres avant que le routeur ne la lise.
 */
export function watchReminderOpen(): void {
  const open = readReminderOpen(window.location.search);
  if (!open) return;
  analytics.capture("reminder_opened", { template: open.template });
  window.history.replaceState(
    window.history.state,
    "",
    `${window.location.pathname}${open.rest}${window.location.hash}`,
  );
}
