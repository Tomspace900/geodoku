/**
 * Point d'entrée unique du stockage navigateur.
 *
 * Tout accès à `localStorage`/`sessionStorage` passe par ici : un catalogue de
 * clés (namespace `geodoku:*` homogène) et des wrappers `safe*` qui absorbent
 * les exceptions (mode privé strict Safari, quota plein). Aucun call site ne
 * doit relire ces API directement — cela garantit un espace de noms cohérent et
 * une gestion d'erreur unique.
 */

/** Catalogue des clés persistées. Une seule source de vérité pour l'espace `geodoku:*`. */
export const STORAGE_KEYS = {
  /** Identifiant anonyme par navigateur (clé de rate-limit). localStorage. */
  clientId: "geodoku:client-id",
  /**
   * Ancienne clé v2, retirée du parcours à la sortie du rollout v3. Conservée
   * uniquement pour la purger (`clearPersistedGame`) : plus rien n'y écrit ni
   * n'y lit de partie.
   */
  game: "geodoku:game",
  /** Partie canonique minimale v3 : seul format écrit et lu. */
  gameV3: "geodoku:game-v3",
  /**
   * Journal des parties quotidiennes, une entrée par jour joué (#154). Jamais
   * purgé : c'est l'historique du joueur. localStorage.
   */
  history: "geodoku:history-v1",
  /**
   * Jours finis lus par « Mes stats » (#155) : contraintes et répartition
   * finale, qui ne changent plus. Simple cache, plafonné. localStorage.
   */
  finishedDays: "geodoku:finished-days-v1",
  /** Parties d'entraînement (grilles passées), une entrée par date. localStorage. */
  training: "geodoku:training-v1",
  /** Affichage du panneau « Comment jouer ». localStorage. */
  howToPlay: "geodoku:how-to-play",
  /** Dernière version dont l'annonce en jeu (spotlight) a été vue. localStorage. */
  changelogSeen: "geodoku:changelog-seen-v1",
  /**
   * Ancienne clé de la langue choisie. Le choix vit désormais dans le cookie
   * `geodoku_locale` (#140) ; la clé n'est plus lue que pour y être recopiée
   * une fois (`readStoredLocale`).
   */
  locale: "geodoku:locale",
  /** CTA sondage déjà cliqué/fermé. localStorage. */
  surveyDone: "geodoku:survey-done",
  /**
   * Ancienne file des opérations Convex en attente, remplacée par l'envoi des
   * coups (#70). Conservée uniquement pour la purger (`loadMoveSync`).
   */
  pendingOperations: "geodoku:pending-operations",
  /**
   * Coups de la partie du jour à envoyer au serveur, avec le jeton de la
   * partie (#70). localStorage.
   */
  moveSync: "geodoku:move-sync-v1",
  /**
   * Préfixe des clés de session du compte (#155), tenues par Better Auth :
   * `geodoku:auth_cookie` et `geodoku:auth_session_data`. localStorage.
   */
  authPrefix: "geodoku:auth",
  /**
   * Jusqu'où le journal a déjà été rattaché au compte pendant cette session
   * (#155), pour ne pas tout renvoyer à chaque chargement. Effacé à la
   * déconnexion. localStorage.
   */
  accountSync: "geodoku:account-sync-v1",
  /**
   * Heure d'envoi des derniers codes par e-mail (#155), par objet et par
   * adresse : relancer le parcours ne renvoie pas un code encore bon.
   * sessionStorage.
   */
  recentCodes: "geodoku:recent-codes-v1",
  /**
   * Connexion Google en cours (#155) : posé au départ vers Google, lu au
   * retour pour compter la connexion (`account_signed_in`). sessionStorage.
   */
  googleSignIn: "geodoku:google-sign-in",
  /**
   * Rappel quotidien de cet appareil (#194) : adresse d'abonnement, heure et
   * dernière grille finie signalée au serveur. localStorage.
   */
  reminder: "geodoku:reminder-v1",
  /**
   * Bienvenue de l'app installée déjà vue, ou rappel déjà activé (#194) : elle
   * ne se montre qu'une fois par appareil. localStorage.
   */
  reminderPrompted: "geodoku:reminder-prompted",
  /** Carte « Te rappeler la grille ? » écartée par « Pas maintenant ». localStorage. */
  reminderOfferDismissed: "geodoku:reminder-offer-dismissed",
  /**
   * Question « Comment as-tu connu Geodoku ? » : jour où elle s'est affichée,
   * fermée ou non, jamais la réponse. localStorage.
   */
  discovery: "geodoku:discovery-v1",
  /** Token admin — éphémère, sessionStorage. */
  adminToken: "geodoku:admin-token",
  /** Horodatage du dernier rechargement sur chunk périmé. sessionStorage. */
  chunkReload: "geodoku:chunk-reload",
} as const;

export type StorageArea = "local" | "session";

function area(kind: StorageArea): Storage | null {
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    // Storage inaccessible (mode privé strict, sandbox) → pas de persistance.
    return null;
  }
}

export function safeGet(
  key: string,
  kind: StorageArea = "local",
): string | null {
  try {
    return area(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function safeSet(
  key: string,
  value: string,
  kind: StorageArea = "local",
): boolean {
  try {
    const storage = area(kind);
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    // Quota plein ou storage désactivé → no-op, l'app continue sans persistance.
    return false;
  }
}

export function safeRemove(key: string, kind: StorageArea = "local"): void {
  try {
    area(kind)?.removeItem(key);
  } catch {
    // Même politique que safeSet : storage indisponible → no-op.
  }
}

// La migration one-shot des clés historiques (namespace `geodoku.*` → `geodoku:*`,
// repli des flags par-date, renommage du token admin) a été retirée le
// 2026-08-11, cinq semaines après son déploiement. Un navigateur qui n'a pas
// rouvert le site depuis repart donc sur les valeurs par défaut : langue et
// « ne plus afficher » à re-choisir une fois, `clientId` régénéré (simple
// nouveau seau de rate-limit). La partie, elle, n'était de toute façon plus
// récupérable — la garde de date écarte tout ce qui n'est pas du jour.
