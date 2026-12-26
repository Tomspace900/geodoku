import { useState } from "react";
import { useAnalytics } from "@/app/analytics";
import { DecisionDialog } from "@/components/DecisionDialog";
import { Eyebrow } from "@/components/editorial/Eyebrow";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/LocaleContext";
import type { TKey } from "@/i18n/types";
import { promptInstall, useInstallGuide } from "../hooks/useInstallHelp";
import { type DrawerGuide, InstallAppDrawer } from "./InstallAppDrawer";

/**
 * Annonce en jeu de l'app installable (#167), une seule fois : une fenêtre qui
 * attend un choix, puis l'invite native d'Android ou la marche à suivre dans son
 * tiroir. `onClose` mémorise l'annonce comme vue.
 */
export function InstallAnnouncement({
  title,
  onClose,
}: {
  title: TKey;
  onClose: (action: "cta" | "dismiss") => void;
}) {
  const analytics = useAnalytics();
  const t = useT();
  const guide = useInstallGuide();
  const [steps, setSteps] = useState<DrawerGuide | null>(null);

  async function install() {
    if (!guide) return;
    analytics.capture("install_help_opened", { source: "announcement", guide });
    if (guide !== "native") {
      setSteps(guide);
      return;
    }
    const outcome = await promptInstall();
    analytics.capture("install_prompt_result", {
      source: "announcement",
      outcome,
    });
    if (outcome === "unavailable") setSteps("android");
    else onClose("cta");
  }

  if (steps) {
    return (
      <InstallAppDrawer
        guide={steps}
        open
        onOpenChange={(open) => {
          if (!open) onClose("cta");
        }}
      />
    );
  }

  return (
    <DecisionDialog
      visual={<HomeScreenPreview />}
      title={
        <>
          <Eyebrow
            as="span"
            className="mb-1.5 block font-sans font-semibold text-brand"
          >
            {t("changelog.spotlight.badge")}
          </Eyebrow>
          {t(title)}
        </>
      }
      onEscape={() => onClose("dismiss")}
    >
      <div className="flex flex-col gap-2">
        <Button type="button" size="lg" className="w-full" onClick={install}>
          {t("install.footerEntry")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="w-full"
          onClick={() => onClose("dismiss")}
        >
          {t("changelog.spotlight.later")}
        </Button>
      </div>
    </DecisionDialog>
  );
}

/** Un bout d'écran d'accueil : l'icône de Geodoku parmi des apps sans nom. */
function HomeScreenPreview() {
  const neighbour = <span className="size-12 rounded-xl bg-surface-highest" />;
  return (
    <div
      aria-hidden="true"
      className="flex items-start justify-center gap-5 rounded-xl bg-surface-low px-4 pb-3 pt-5"
    >
      {neighbour}
      <span className="flex flex-col items-center gap-1.5">
        <img
          src="/icon-192.png"
          alt=""
          className="size-14 rounded-xl shadow-editorial"
        />
        <span className="font-sans text-xs text-on-surface">Geodoku</span>
      </span>
      {neighbour}
    </div>
  );
}
