import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAnalytics } from "@/app/analytics";
import { Button } from "@/components/ui/button";
import {
  closeDiscovery,
  DISCOVERY_ANSWERS,
  type DiscoveryAnswer,
  markDiscoveryShown,
} from "@/features/game/logic/discoveryQuestion";
import { hasPlayedBefore } from "@/features/game/logic/returningPlayer";
import { useT } from "@/i18n/LocaleContext";
import { todayUTC } from "@/lib/dates";

/**
 * « Comment as-tu connu Geodoku ? » (#145), en un tap et sans texte libre.
 * L'appelant décide de l'affichage (`discoveryPlan`).
 */
export function DiscoveryQuestion() {
  const analytics = useAnalytics();
  const t = useT();
  const [returning] = useState(() => hasPlayedBefore());
  const [step, setStep] = useState<"asking" | "answered" | "dismissed">(
    "asking",
  );

  useEffect(() => {
    if (!markDiscoveryShown(todayUTC())) return;
    analytics.capture("discovery_question_shown", { returning });
  }, [analytics, returning]);

  function answer(id: DiscoveryAnswer) {
    closeDiscovery(todayUTC());
    setStep("answered");
    analytics.capture("discovery_question_answered", { answer: id, returning });
  }

  function dismiss() {
    closeDiscovery(todayUTC());
    setStep("dismissed");
    analytics.capture("discovery_question_dismissed", { returning });
  }

  if (step === "dismissed") return null;

  return (
    <section className="flex w-full flex-col gap-2 rounded-xl bg-surface-low px-4 py-3 text-left text-sm text-on-surface-variant">
      {step === "answered" ? (
        <p role="status">{t("ui.discoveryThanks")}</p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium text-on-surface">
              {t("ui.discoveryQuestion")}
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="auto"
              onClick={dismiss}
              aria-label={t("ui.discoveryDismiss")}
              className="-mr-1.5 shrink-0 p-1.5"
            >
              <X aria-hidden="true" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {DISCOVERY_ANSWERS.map(({ id, label }) => (
              <Button
                key={id}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => answer(id)}
              >
                {t(label)}
              </Button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
