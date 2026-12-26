import { STORAGE_KEYS, safeGet, safeRemove, safeSet } from "@/lib/storage";
import { isReminderHour } from "./reminderSchedule";

/**
 * Rappel quotidien de cet appareil (#194), tel que l'appareil le connaît.
 * Le serveur fait foi : un abonnement qu'il a supprimé (14 rappels sans
 * partie) se découvre au prochain appel, qui rend `false`.
 */
export type StoredReminder = {
  endpoint: string;
  hour: number;
  /** Dernière grille du jour signalée finie au serveur. */
  markedDate: string | null;
};

export function sanitizeReminder(value: unknown): StoredReminder | null {
  if (typeof value !== "object" || value === null) return null;
  const { endpoint, hour, markedDate } = value as Record<string, unknown>;
  if (typeof endpoint !== "string" || endpoint.length === 0) return null;
  if (typeof hour !== "number" || !isReminderHour(hour)) return null;
  return {
    endpoint,
    hour,
    markedDate: typeof markedDate === "string" ? markedDate : null,
  };
}

export function loadReminder(): StoredReminder | null {
  const raw = safeGet(STORAGE_KEYS.reminder);
  if (!raw) return null;
  try {
    return sanitizeReminder(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveReminder(reminder: StoredReminder): void {
  safeSet(STORAGE_KEYS.reminder, JSON.stringify(reminder));
}

export function clearReminder(): void {
  safeRemove(STORAGE_KEYS.reminder);
}

export function isReminderOfferDismissed(): boolean {
  return safeGet(STORAGE_KEYS.reminderOfferDismissed) !== null;
}

export function dismissReminderOffer(): void {
  safeSet(STORAGE_KEYS.reminderOfferDismissed, "1");
}

export function wasReminderAutoAsked(): boolean {
  return safeGet(STORAGE_KEYS.reminderAutoAsked) !== null;
}

export function markReminderAutoAsked(): void {
  safeSet(STORAGE_KEYS.reminderAutoAsked, "1");
}

/** Rappel perdu par l'appareil (réinstallation) : la demande peut revenir. */
export function forgetReminderAutoAsked(): void {
  safeRemove(STORAGE_KEYS.reminderAutoAsked);
}
