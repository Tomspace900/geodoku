import { REMINDER_TEMPLATES, type ReminderTemplate } from "./reminderMessage";

/**
 * Ouverture depuis un rappel (#194) : le service worker ouvre
 * `/fr?from=reminder&template=holiday`. On lit le modèle pour la mesure, puis
 * on rend l'adresse propre. Module pur : rend le modèle (ou `null`) et
 * l'adresse sans ces paramètres.
 */
export function readReminderOpen(search: string): {
  template: ReminderTemplate | null;
  rest: string;
} | null {
  const params = new URLSearchParams(search);
  if (params.get("from") !== "reminder") return null;
  const raw = params.get("template");
  const template = REMINDER_TEMPLATES.find((known) => known === raw) ?? null;
  params.delete("from");
  params.delete("template");
  const rest = params.toString();
  return { template, rest: rest ? `?${rest}` : "" };
}
