import { useMutation } from "convex/react";
import { useEffect, useSyncExternalStore } from "react";
import { useLocale } from "@/i18n/LocaleContext";
import { api } from "../../../../convex/_generated/api";
import { loadReminder } from "../logic/reminderStorage";
import {
  getReminderState,
  INITIAL_REMINDER_STATE,
  storeReminder,
  subscribeToReminderState,
} from "../logic/reminderStore";
import { localTimeZone } from "./useReminder";

/**
 * Grille du jour finie sur un appareil abonné (#194) : on prévient le serveur
 * une fois par jour, pour qu'aucun rappel ne parte aujourd'hui. Si le serveur
 * a déjà supprimé l'abonnement (refusé par le service de push), l'appareil l'oublie.
 */
export function useReminderFinished(date: string | null, finished: boolean) {
  const { locale } = useLocale();
  const markFinished = useMutation(api.push.markFinished);
  // Un rappel activé pendant que la partie se finit compte aussi.
  const endpoint = useSyncExternalStore(
    subscribeToReminderState,
    getReminderState,
    () => INITIAL_REMINDER_STATE,
  ).stored?.endpoint;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `endpoint` relance l'effet, qui relit le stockage
  useEffect(() => {
    if (!finished || !date) return;
    const stored = loadReminder();
    if (!stored || stored.markedDate === date) return;
    markFinished({
      endpoint: stored.endpoint,
      date,
      locale,
      timeZone: localTimeZone(),
    })
      .then((alive) => {
        // Réglé, coupé ou réabonné pendant l'envoi : l'état du moment prime.
        const current = loadReminder();
        if (current?.endpoint !== stored.endpoint) return;
        if (alive) {
          storeReminder({ ...current, markedDate: date });
          return;
        }
        // L'abonnement du navigateur reste : inoffensif sans ligne au serveur,
        // et `useReminder` peut être en train de réabonner l'appareil.
        storeReminder(null);
      })
      .catch(() => {
        // Hors ligne : on réessaiera au prochain chargement de la partie finie.
      });
  }, [date, finished, locale, markFinished, endpoint]);
}
