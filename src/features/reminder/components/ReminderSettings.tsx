import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { InstallAppEntry } from "@/features/install/components/InstallAppEntry";
import { StatsSection } from "@/features/stats/components/StatsSection";
import { useLocale } from "@/i18n/LocaleContext";
import { type EnableOutcome, useReminder } from "../hooks/useReminder";
import { formatReminderHour } from "../logic/reminderSchedule";

const HOURS_PER_DAY = 24;

/**
 * Réglage du rappel quotidien (#194), en bas de « Mes stats », avec ou sans
 * compte : l'heure, d'une heure à l'autre, et « Couper le rappel ». Rien là
 * où le push n'existe pas.
 */
export function ReminderSettings({
  finishedDate,
}: {
  finishedDate: string | null;
}) {
  const { t, locale } = useLocale();
  const reminder = useReminder("stats");
  const [outcome, setOutcome] = useState<EnableOutcome | null>(null);
  const { view } = reminder;
  if (view.kind === "hidden") return null;

  const shiftHour = (hour: number, delta: number) =>
    reminder.changeHour((hour + delta + HOURS_PER_DAY) % HOURS_PER_DAY);

  return (
    <StatsSection title={t("reminder.settingsTitle")}>
      <div className="flex flex-col gap-3 rounded-xl bg-surface-low px-4 py-3 text-sm text-on-surface-variant">
        {view.kind === "needs_install" && (
          <>
            <p>{t("reminder.settingsInstall")}</p>
            <InstallAppEntry
              source="reminder"
              className="h-9 self-start rounded-md bg-surface-highest px-3 text-sm font-medium text-on-surface hover:bg-surface-highest/70"
            >
              {t("reminder.offerInstallCta")}
            </InstallAppEntry>
          </>
        )}
        {view.kind === "denied" && <p>{t("reminder.settingsDenied")}</p>}
        {view.kind === "off" && (
          <>
            <p>
              {outcome === "failed"
                ? t("reminder.failed")
                : t("reminder.settingsOff")}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="self-start"
              disabled={reminder.busy}
              onClick={async () =>
                setOutcome(await reminder.enable(finishedDate))
              }
            >
              {t("reminder.settingsEnable")}
            </Button>
          </>
        )}
        {view.kind === "on" && (
          <>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("reminder.earlier")}
                onClick={() => shiftHour(view.hour, -1)}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <span className="min-w-16 text-center font-serif text-2xl text-on-surface tabular-nums">
                {formatReminderHour(locale, view.hour)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("reminder.later")}
                onClick={() => shiftHour(view.hour, 1)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
            <p>{t("reminder.settingsOn")}</p>
            <Button
              type="button"
              variant="link"
              className="self-start"
              onClick={() => reminder.disable()}
            >
              {t("reminder.settingsDisable")}
            </Button>
          </>
        )}
      </div>
    </StatsSection>
  );
}
