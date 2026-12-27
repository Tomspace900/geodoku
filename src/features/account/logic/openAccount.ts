/**
 * État de navigation vers « Mes stats » qui y ouvre la connexion : le bouton
 * « Créer un compte » de l'annonce en jeu et « J'ai déjà un compte » de la
 * bienvenue de l'app y mènent. Passé en `state` et non dans l'URL, pour qu'un
 * rechargement ou un retour ne rouvre rien.
 */
const OPEN_ACCOUNT_SOURCES = ["spotlight", "app_welcome"] as const;

export type OpenAccountSource = (typeof OPEN_ACCOUNT_SOURCES)[number];

export function openAccountState(source: OpenAccountSource) {
  return { openAccount: source };
}

/** D'où l'on demande la connexion, `null` si l'état n'en demande pas. */
export function openAccountSource(state: unknown): OpenAccountSource | null {
  if (typeof state !== "object" || state === null) return null;
  const requested = (state as Record<string, unknown>).openAccount;
  return OPEN_ACCOUNT_SOURCES.find((source) => source === requested) ?? null;
}
