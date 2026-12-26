import { useEffect, useState } from "react";
import { useAnalytics } from "@/app/analytics";
import { SheetDrawer } from "@/components/SheetDrawer";
import { Button } from "@/components/ui/button";
import { currentDisplayMode } from "@/features/install/hooks/useInstallHelp";
import { isMobileDevice } from "@/features/install/logic/installGuide";
import { useT } from "@/i18n/LocaleContext";
import { useLocaleSuggestion } from "@/i18n/useLocaleSuggestion";
import { useReminder } from "../hooks/useReminder";
import {
  forgetReminderPrompted,
  isReminderOfferDismissed,
  markReminderPrompted,
  wasReminderPrompted,
} from "../logic/reminderStorage";
import { shouldPromptReminder } from "../logic/reminderSupport";

/**
 * Première ouverture de l'app installée (#194) : une phrase à nous avant la
 * demande d'autorisation du système, pour qu'elle ne surprenne pas. Un seul
 * bouton, comme Apple le recommande : il mène à cette demande, et c'est là que
 * le joueur accepte ou refuse. Le tap la déclenche aussitôt, seul moment où iOS
 * accepte de l'afficher. `ready` : rien d'autre n'est ouvert sur la grille.
 */
export function ReminderPrompt({ ready }: { ready: boolean }) {
  const analytics = useAnalytics();
  const t = useT();
  const reminder = useReminder("first_open");
  const [open, setOpen] = useState(false);
  const { kind } = reminder.view;
  // La proposition de langue s'affiche au même endroit, par-dessus : elle passe
  // d'abord, et le rappel se lit ensuite dans la langue choisie.
  const localeSettled = useLocaleSuggestion() === null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: analytics est stable
  useEffect(() => {
    // `off` : push disponible, clé VAPID chargée, aucun rappel réglé.
    if (!ready || !localeSettled || kind !== "off") return;
    const wanted = shouldPromptReminder({
      displayMode: currentDisplayMode(),
      mobile: isMobileDevice(navigator),
      alreadyPrompted: wasReminderPrompted(),
      offerDismissed: isReminderOfferDismissed(),
    });
    if (!wanted) return;
    setOpen(true);
    analytics.capture("reminder_offer_shown", {
      variant: "enable",
      surface: "first_open",
    });
  }, [ready, localeSettled, kind]);

  function accept() {
    markReminderPrompted();
    setOpen(false);
    // La partie est en cours : aucune grille finie à signaler.
    void reminder.enable(null).then((outcome) => {
      // Panne (réseau, service de push) : on reproposera à la prochaine
      // ouverture. Un refus du joueur, lui, est définitif.
      if (outcome === "failed") forgetReminderPrompted();
    });
  }

  /** Fermée d'un geste : pas un refus, la carte de fin de partie reste. */
  function skip() {
    markReminderPrompted();
    setOpen(false);
    analytics.capture("reminder_offer_dismissed", { surface: "first_open" });
  }

  return (
    <SheetDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next) skip();
      }}
      title={t("reminder.promptTitle")}
      closeLabel={t("ui.closeDialog")}
    >
      <p className="text-sm leading-relaxed text-on-surface-variant">
        {t("reminder.promptBody")}
      </p>
      <Button type="button" size="lg" className="mt-5 w-full" onClick={accept}>
        {t("reminder.promptContinue")}
      </Button>
    </SheetDrawer>
  );
}
