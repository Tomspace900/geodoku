import { STORAGE_KEYS, safeGet, safeRemove, safeSet } from "@/lib/storage";
import type { ReminderThemes, ThemeShare } from "./reminderMessage";
import { isReminderHour } from "./reminderSchedule";

/**
 * Rappel quotidien de cet appareil (#194), tel que l'appareil le connaît.
 * Le serveur fait foi : un abonnement qu'il a supprimé (14 rappels sans
 * partie) se découvre au prochain appel, qui rend `false`.
 */
export type StoredReminder = {
  endpoint: string;
  hour: number;
  themes: ReminderThemes | null;
  /** Dernière grille du jour signalée finie au serveur. */
  markedDate: string | null;
};

function sanitizeShare(value: unknown): ThemeShare | null {
  if (typeof value !== "object" || value === null) return null;
  const { theme, rate } = value as Record<string, unknown>;
  // Le serveur refuse une thématique inconnue : la liste reste hors du
  // chargement initial, où cette lecture a lieu (carte du rappel).
  if (typeof theme !== "string") return null;
  if (typeof rate !== "number" || !(rate >= 0 && rate <= 1)) return null;
  return { theme: theme as ThemeShare["theme"], rate };
}

function sanitizeThemes(value: unknown): ReminderThemes | null {
  if (typeof value !== "object" || value === null) return null;
  const { strong, weak } = value as Record<string, unknown>;
  if (!Array.isArray(strong)) return null;
  return {
    strong: strong.map(sanitizeShare).filter((s): s is ThemeShare => !!s),
    weak: sanitizeShare(weak),
  };
}

export function sanitizeReminder(value: unknown): StoredReminder | null {
  if (typeof value !== "object" || value === null) return null;
  const { endpoint, hour, themes, markedDate } = value as Record<
    string,
    unknown
  >;
  if (typeof endpoint !== "string" || endpoint.length === 0) return null;
  if (typeof hour !== "number" || !isReminderHour(hour)) return null;
  return {
    endpoint,
    hour,
    themes: sanitizeThemes(themes),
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

/**
 * Thématiques classées par « Mes stats » : gardées pour le prochain envoi au
 * serveur, avec la partie finie. Rien sans abonnement.
 */
export function rememberReminderThemes(themes: ReminderThemes | null): void {
  const stored = loadReminder();
  if (!stored) return;
  if (JSON.stringify(stored.themes) === JSON.stringify(themes)) return;
  saveReminder({ ...stored, themes });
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
