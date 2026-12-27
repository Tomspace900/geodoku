import { Bell, BellOff, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { InstallAppEntry } from "@/features/install/components/InstallAppEntry";
import { currentDisplayMode } from "@/features/install/hooks/useInstallHelp";
import { StatsSection } from "@/features/stats/components/StatsSection";
import { useLocale } from "@/i18n/LocaleContext";
import { type EnableOutcome, useReminder } from "../hooks/useReminder";
import { formatReminderHour } from "../logic/reminderSchedule";

const HOURS_PER_DAY = 24;

/**
 * Réglage du rappel quotidien (#194), en bas de « Mes stats », avec ou sans
 * compte : un encart, l'heure à gauche (d'une heure à l'autre) et la
 * cloche barrée qui le coupe à droite.
 * Rien là où le push n'existe pas.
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
      {view.kind === "needs_install" && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-surface-low px-4 py-3 text-sm text-on-surface-variant">
          <p>{t("reminder.settingsInstall")}</p>
          <InstallAppEntry
            source="reminder"
            className="h-9 rounded-md bg-surface-highest px-3 text-sm font-medium text-on-surface hover:bg-surface-highest/70"
          >
            {t("reminder.offerInstallCta")}
          </InstallAppEntry>
        </div>
      )}
      {view.kind === "denied" && (
        <p className="flex items-start gap-3 rounded-xl bg-surface-low px-4 py-3 text-sm text-on-surface-variant">
          <BellOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t(
            currentDisplayMode() === "standalone"
              ? "reminder.settingsDeniedInApp"
              : "reminder.settingsDenied",
          )}
        </p>
      )}
      {view.kind === "off" && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={reminder.busy}
            onClick={async () =>
              setOutcome(await reminder.enable(finishedDate))
            }
          >
            <Bell aria-hidden="true" />
            {t("reminder.settingsEnable")}
          </Button>
          {outcome === "failed" && (
            <p className="text-sm text-on-surface-variant">
              {t("reminder.failed")}
            </p>
          )}
        </div>
      )}
      {view.kind === "on" && (
        <div className="flex items-center justify-between rounded-xl bg-surface-low px-1.5 py-1">
          <div className="flex items-center">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("reminder.earlier")}
              onClick={() => shiftHour(view.hour, -1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="min-w-14 text-center font-serif text-xl text-on-surface tabular-nums">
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
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("reminder.settingsDisable")}
            title={t("reminder.settingsDisable")}
            disabled={reminder.busy}
            onClick={() => reminder.disable()}
          >
            <BellOff aria-hidden="true" />
          </Button>
        </div>
      )}
    </StatsSection>
  );
}
