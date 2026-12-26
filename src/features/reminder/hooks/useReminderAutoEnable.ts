import { useEffect, useRef } from "react";
import { currentDisplayMode } from "@/features/install/hooks/useInstallHelp";
import { isIos } from "@/features/install/logic/installGuide";
import {
  forgetReminderAutoAsked,
  markReminderAutoAsked,
  wasReminderAutoAsked,
} from "../logic/reminderStorage";
import { autoEnableReminder } from "../logic/reminderSupport";
import { useReminder } from "./useReminder";

/**
 * Première ouverture de l'app installée (#194) : le rappel s'active de
 * lui-même, à midi heure locale, après la demande de permission du système.
 * Sur iOS, la demande part au premier tap, seul moment où iOS l'affiche.
 * Une seule fois par appareil ; « Mes stats » règle l'heure ou coupe.
 */
export function useReminderAutoEnable(finishedDate: string | null) {
  const reminder = useReminder("auto");
  const enableRef = useRef(reminder.enable);
  enableRef.current = reminder.enable;
  const finishedRef = useRef(finishedDate);
  finishedRef.current = finishedDate;
  const { kind } = reminder.view;

  useEffect(() => {
    // `off` : push disponible, clé VAPID chargée, aucun rappel réglé.
    if (kind !== "off") return;
    const plan = autoEnableReminder({
      displayMode: currentDisplayMode(),
      ios: isIos({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints,
      }),
      alreadyAsked: wasReminderAutoAsked(),
    });
    if (plan === null) return;

    const ask = () => {
      markReminderAutoAsked();
      void enableRef.current(finishedRef.current).then((outcome) => {
        // Panne (réseau, service de push) : on réessaiera à la prochaine
        // ouverture. Un refus du joueur, lui, est définitif.
        if (outcome === "failed") forgetReminderAutoAsked();
      });
    };
    if (plan === "prompt") {
      ask();
      return;
    }
    document.addEventListener("click", ask, { capture: true, once: true });
    return () => {
      document.removeEventListener("click", ask, { capture: true });
    };
  }, [kind]);
}
