import type { TKey } from "@/i18n/types";
import { STORAGE_KEYS, safeGet, safeSet } from "@/lib/storage";

/**
 * « Comment as-tu connu Geodoku ? » (#145). La réponse part dans PostHog ;
 * l'appareil ne retient que ce qu'il faut pour ne pas la reposer.
 */
export const DISCOVERY_ANSWERS = [
  { id: "friend", label: "ui.discoveryFriend" },
  { id: "work_school", label: "ui.discoveryWorkSchool" },
  { id: "social", label: "ui.discoverySocial" },
  { id: "article", label: "ui.discoveryArticle" },
  { id: "google", label: "ui.discoveryGoogle" },
  { id: "ai", label: "ui.discoveryAi" },
  { id: "other", label: "ui.discoveryOther" },
] as const satisfies readonly { id: string; label: TKey }[];

export type DiscoveryAnswer = (typeof DISCOVERY_ANSWERS)[number]["id"];

/**
 * Elle pousse les boutons du résultat, partage compris, sous le bas de l'écran
 * d'un téléphone : on ne la pose donc qu'un seul jour, répondue ou non.
 */
export type DiscoveryState = {
  /** Jour d'affichage (`YYYY-MM-DD`). */
  day: string;
  /** Répondue ou fermée : ne revient plus, même ce jour-là. */
  closed: boolean;
};

export function sanitizeDiscovery(value: unknown): DiscoveryState | null {
  if (typeof value !== "object" || value === null) return null;
  const { day, closed } = value as Record<string, unknown>;
  return typeof day === "string" ? { day, closed: closed === true } : null;
}

/** `shownToday` : la question prend la place des autres demandes du jour. */
export function discoveryPlan(
  state: DiscoveryState | null,
  today: string,
): { ask: boolean; shownToday: boolean } {
  const shownToday = state === null || state.day === today;
  return { ask: shownToday && !state?.closed, shownToday };
}

export function loadDiscovery(): DiscoveryState | null {
  const raw = safeGet(STORAGE_KEYS.discovery);
  if (!raw) return null;
  try {
    return sanitizeDiscovery(JSON.parse(raw));
  } catch {
    return null;
  }
}

function saveDiscovery(state: DiscoveryState): void {
  safeSet(STORAGE_KEYS.discovery, JSON.stringify(state));
}

/** Rend `true` au premier affichage, `false` aux réouvertures de la modale. */
export function markDiscoveryShown(today: string): boolean {
  if (loadDiscovery() !== null) return false;
  saveDiscovery({ day: today, closed: false });
  return true;
}

export function closeDiscovery(today: string): void {
  saveDiscovery({ day: today, closed: true });
}
