import { useMutation } from "convex/react";
import { useEffect } from "react";
import { useLocale } from "@/i18n/LocaleContext";
import { api } from "../../../../convex/_generated/api";
import {
  clearReminder,
  loadReminder,
  saveReminder,
} from "../logic/reminderStorage";
import { localTimeZone } from "./useReminder";

/**
 * Grille du jour finie sur un appareil abonné (#194) : on prévient le serveur
 * une fois par jour, pour qu'aucun rappel ne parte aujourd'hui. Si le serveur
 * a déjà supprimé l'abonnement (14 rappels sans partie), l'appareil l'oublie.
 */
export function useReminderFinished(date: string | null, finished: boolean) {
  const { locale } = useLocale();
  const markFinished = useMutation(api.push.markFinished);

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
        if (alive) {
          saveReminder({ ...stored, markedDate: date });
          return;
        }
        // L'abonnement du navigateur reste : inoffensif sans ligne au serveur,
        // et `useReminder` peut être en train de réabonner l'appareil.
        clearReminder();
      })
      .catch(() => {
        // Hors ligne : on réessaiera au prochain chargement de la partie finie.
      });
  }, [date, finished, locale, markFinished]);
}
