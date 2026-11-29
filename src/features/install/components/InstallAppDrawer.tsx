import {
  Check,
  EllipsisVertical,
  ExternalLink,
  Info,
  Share,
  SquarePlus,
} from "lucide-react";
import { Notice } from "@/components/Notice";
import { SheetDrawer } from "@/components/SheetDrawer";
import {
  type IconRule,
  IconRuleList,
} from "@/features/game/components/IconRuleList";
import { useT } from "@/i18n/LocaleContext";
import type { InstallGuide } from "../logic/installGuide";

/** Marche à suivre affichée : l'invite native n'en a pas besoin. */
export type DrawerGuide = Exclude<InstallGuide, "native">;

const STEPS: Record<DrawerGuide, readonly IconRule[]> = {
  ios: [
    {
      icon: Share,
      titleKey: "install.iosShareTitle",
      bodyKey: "install.iosShareBody",
    },
    {
      icon: SquarePlus,
      titleKey: "install.iosAddTitle",
      bodyKey: "install.iosAddBody",
    },
    {
      icon: Check,
      titleKey: "install.iosConfirmTitle",
      bodyKey: "install.confirmBody",
    },
  ],
  android: [
    {
      icon: EllipsisVertical,
      titleKey: "install.androidMenuTitle",
      bodyKey: "install.androidMenuBody",
    },
    {
      icon: SquarePlus,
      titleKey: "install.androidInstallTitle",
      bodyKey: "install.androidInstallBody",
    },
    {
      icon: Check,
      titleKey: "install.androidConfirmTitle",
      bodyKey: "install.confirmBody",
    },
  ],
  in_app: [
    {
      icon: ExternalLink,
      titleKey: "install.inAppTitle",
      bodyKey: "install.inAppBody",
    },
  ],
};

/**
 * Marche à suivre pour ajouter Geodoku à l'écran d'accueil (#167). Sur iOS,
 * l'app installée a son propre stockage, séparé de celui du navigateur : elle
 * démarre sans les parties de l'appareil, d'où l'encart, qui renvoie au compte.
 * Un seul texte, connecté ou non : lire le compte ici (`useAccount`) tirait
 * son contexte dans le graphe du pied de page et coûtait ~3 KiB au chargement
 * initial, par un découpage de chunks.
 */
export function InstallAppDrawer({
  guide,
  open,
  onOpenChange,
}: {
  guide: DrawerGuide;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();

  return (
    <SheetDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={t("install.title")}
      subtitle={t("install.subtitle")}
      closeLabel={t("ui.closeDialog")}
    >
      <div className="flex flex-col gap-5 pt-2">
        <IconRuleList rules={STEPS[guide]} />
        {guide === "ios" && (
          <Notice tone="neutral" icon={<Info aria-hidden />}>
            {t("install.iosStorage")}
          </Notice>
        )}
      </div>
    </SheetDrawer>
  );
}
