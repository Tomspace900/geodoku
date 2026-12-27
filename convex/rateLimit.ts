import { DAY, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";

/**
 * Limites des écritures publiques (#70).
 *
 * - Création d'une partie anonyme : clé `clientId` (UUID du localStorage), seul
 *   usage qui lui reste. 1 par minute et 3 par jour et par navigateur : un
 *   joueur n'en crée qu'une par jour, la marge couvre un stockage vidé.
 * - Coups et note : clé hash du jeton de la partie. Une partie compte au plus
 *   14 coups ; le seau absorbe les renvois d'un client qui a perdu ses accusés.
 *
 * - Compte (#155) : coups par id de compte (même seau `move`), écritures du
 *   profil et rattachement par compte (`accountWrite`).
 * - Codes par e-mail : 4 d'affilée puis 10 par jour et par adresse (5 essais
 *   par code : deviner un code à 6 chiffres reste hors de portée), et un
 *   plafond global par jour qui protège le quota Mailjet (200 par jour et
 *   6 000 par mois en gratuit) d'un script qui changerait d'adresse à chaque
 *   appel.
 * - Signalements (#127) : 3 d'affilée puis 10 par jour par `clientId`, et 50
 *   par jour en tout. Chaque signalement accepté part par e-mail : le plafond
 *   global garde au quota Mailjet de quoi envoyer les 100 codes du jour.
 *
 * - Rappel quotidien (#194) : 20 abonnements d'affilée puis 50 par jour et par
 *   `clientId`, et 5 000 par jour en tout, contre un script qui changerait de
 *   `clientId` à chaque appel pour remplir la table.
 *
 * Pas une barrière contre un attaquant qui change de clé à chaque appel, mais
 * de quoi arrêter un script naïf et plafonner la facture. La table du
 * composant ne s'efface jamais seule : `health.purgeRateLimits` la vide.
 */
export const rateLimiter = new RateLimiter(components.rateLimiter, {
  createGamePerMinute: {
    kind: "token bucket",
    rate: 1,
    period: MINUTE,
    capacity: 1,
  },
  createGamePerDay: { kind: "token bucket", rate: 3, period: DAY, capacity: 3 },
  move: { kind: "token bucket", rate: 30, period: MINUTE, capacity: 30 },
  accountWrite: {
    kind: "token bucket",
    rate: 30,
    period: MINUTE,
    capacity: 30,
  },
  sendCodePerEmail: {
    kind: "token bucket",
    rate: 10,
    period: DAY,
    capacity: 4,
  },
  sendCodeGlobal: { kind: "fixed window", rate: 100, period: DAY },
  reportPerClient: {
    kind: "token bucket",
    rate: 10,
    period: DAY,
    capacity: 3,
  },
  reportGlobal: { kind: "fixed window", rate: 50, period: DAY },
  // Couper puis réactiver recrée l'abonnement : un geste normal, à ne pas
  // bloquer. La limite n'arrête qu'un script.
  reminderSubscribe: {
    kind: "token bucket",
    rate: 50,
    period: DAY,
    capacity: 20,
  },
  reminderSubscribeGlobal: { kind: "fixed window", rate: 5000, period: DAY },
});
