import { BellRing } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useAnalytics } from "@/app/analytics";
import { Button } from "@/components/ui/button";
import { InstallAppEntry } from "@/features/install/components/InstallAppEntry";
import { currentDisplayMode } from "@/features/install/hooks/useInstallHelp";
import { useLocale } from "@/i18n/LocaleContext";
import { type EnableOutcome, useReminder } from "../hooks/useReminder";
import { formatReminderHour } from "../logic/reminderSchedule";
import {
  dismissReminderOffer,
  isReminderOfferDismissed,
} from "../logic/reminderStorage";

/**
 * « Te rappeler la grille chaque jour ? » (#194), sous « Reviens demain » dans
 * la modale de résultat, une fois la partie du jour finie. Un tap : la
 * permission du système, puis l'abonnement à l'heure qu'il est, modifiable dans
 * « Mes stats ». Sur iOS dans le navigateur, la carte renvoie à l'installation
 * et prend la place du lien « Installer l'app » (`installLink`), affiché sinon.
 */
export function ReminderOffer({
  finishedDate,
  installLink,
}: {
  finishedDate: string | null;
  installLink: ReactNode;
}) {
  const analytics = useAnalytics();
  const { t, locale } = useLocale();
  const reminder = useReminder("result_screen");
  const [dismissed, setDismissed] = useState(true);
  const [outcome, setOutcome] = useState<EnableOutcome | null>(null);
  // Déjà réglé à l'ouverture : la carte ne dit rien.
  const [alreadyOn, setAlreadyOn] = useState<boolean | null>(null);
  const shownTracked = useRef(false);
  const { view } = reminder;

  useEffect(() => {
    setDismissed(isReminderOfferDismissed());
  }, []);

  useEffect(() => {
    if (view.kind === "hidden" || alreadyOn !== null) return;
    setAlreadyOn(view.kind === "on");
  }, [view.kind, alreadyOn]);

  const offered =
    !dismissed &&
    alreadyOn === false &&
    (view.kind === "off" || view.kind === "needs_install" || outcome !== null);

  useEffect(() => {
    if (!offered || shownTracked.current) return;
    shownTracked.current = true;
    analytics.capture("reminder_offer_shown", {
      variant: view.kind === "needs_install" ? "install" : "enable",
      surface: "result_screen",
    });
  }, [analytics, offered, view.kind]);

  if (!offered) return installLink;

  function dismiss() {
    dismissReminderOffer();
    setDismissed(true);
    analytics.capture("reminder_offer_dismissed", {
      surface: "result_screen",
    });
  }

  async function handleEnable() {
    setOutcome(await reminder.enable(finishedDate));
  }

  if (view.kind === "needs_install") {
    return (
      <OfferCard title={t("reminder.offerTitle")}>
        <p>{t("reminder.offerInstall")}</p>
        <div className="flex items-center gap-2">
          <InstallAppEntry
            source="reminder"
            className="h-9 rounded-md bg-surface-highest px-3 text-sm font-medium text-on-surface hover:bg-surface-highest/70"
          >
            {t("reminder.offerInstallCta")}
          </InstallAppEntry>
          <Button type="button" variant="ghost" size="sm" onClick={dismiss}>
            {t("reminder.offerDismiss")}
          </Button>
        </div>
      </OfferCard>
    );
  }

  if (outcome === "enabled" && view.kind === "on") {
    return (
      <OfferCard title={t("reminder.offerTitle")}>
        <p role="status">
          {t("reminder.enabled", {
            hour: formatReminderHour(locale, view.hour),
          })}
        </p>
      </OfferCard>
    );
  }

  return (
    <OfferCard title={t("reminder.offerTitle")}>
      <p>
        {outcome === "denied"
          ? t(
              currentDisplayMode() === "standalone"
                ? "reminder.deniedInApp"
                : "reminder.denied",
            )
          : outcome === "failed"
            ? t("reminder.failed")
            : t("reminder.offerBody")}
      </p>
      {outcome !== "denied" && (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleEnable}
            disabled={reminder.busy}
          >
            {t("reminder.offerEnable")}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={dismiss}>
            {t("reminder.offerDismiss")}
          </Button>
        </div>
      )}
    </OfferCard>
  );
}

function OfferCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex w-full flex-col gap-2 rounded-xl bg-surface-low px-4 py-3 text-left text-sm text-on-surface-variant">
      <h3 className="flex items-center gap-2 font-medium text-on-surface">
        <BellRing aria-hidden="true" className="size-4 shrink-0" />
        {title}
      </h3>
      {children}
    </section>
  );
}
