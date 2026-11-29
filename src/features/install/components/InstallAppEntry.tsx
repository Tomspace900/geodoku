import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useAnalytics } from "@/app/analytics";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { promptInstall, useInstallGuide } from "../hooks/useInstallHelp";
import { type DrawerGuide, InstallAppDrawer } from "./InstallAppDrawer";

export type InstallSource = "result_screen" | "footer" | "reminder";

/**
 * « Installer l'app » (#167) : sous le partage de la modale de résultat, et
 * dans le pied de page. Rien sur ordinateur ni dans l'app déjà installée.
 * Android avec invite : l'invite native directement ; sinon, la marche à
 * suivre dans un tiroir. Le déclencheur prend le texte et le style de
 * l'endroit, comme le signalement.
 */
export function InstallAppEntry({
  source,
  className,
  children,
}: {
  source: InstallSource;
  className?: string;
  children: ReactNode;
}) {
  const analytics = useAnalytics();
  const guide = useInstallGuide();
  const [drawerGuide, setDrawerGuide] = useState<DrawerGuide | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const shownTracked = useRef(false);

  // L'aperçu ne compte que sous le résultat : le pied de page est partout.
  useEffect(() => {
    if (source !== "result_screen" || !guide || shownTracked.current) return;
    shownTracked.current = true;
    analytics.capture("install_help_shown", { source, guide });
  }, [analytics, guide, source]);

  function showSteps(next: DrawerGuide) {
    setDrawerGuide(next);
    setDrawerOpen(true);
  }

  async function handleClick() {
    if (!guide) return;
    analytics.capture("install_help_opened", { source, guide });
    if (guide !== "native") {
      showSteps(guide);
      return;
    }
    const outcome = await promptInstall();
    analytics.capture("install_prompt_result", { source, outcome });
    if (outcome === "unavailable") showSteps("android");
  }

  return (
    <>
      {guide && (
        <Button
          type="button"
          variant="ghost"
          size="auto"
          onClick={handleClick}
          className={cn("rounded-sm font-normal", className)}
        >
          {children}
        </Button>
      )}
      {drawerGuide && (
        <InstallAppDrawer
          guide={drawerGuide}
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
        />
      )}
    </>
  );
}
