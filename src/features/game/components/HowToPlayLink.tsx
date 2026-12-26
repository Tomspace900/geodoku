import { Ban, Gem, Grid3x3, Heart, HelpCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAnalytics } from "@/app/analytics";
import { AccentBar } from "@/components/editorial/AccentBar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { currentDisplayMode } from "@/features/install/hooks/useInstallHelp";
import { useT } from "@/i18n/LocaleContext";
import { STORAGE_KEYS, safeGet, safeSet } from "@/lib/storage";
import { hasPlayedBefore } from "../logic/returningPlayer";
import { type IconRule, IconRuleList } from "./IconRuleList";
import { RarityLegend } from "./RarityLegend";

/** Les quatre règles, reprises telles quelles par la page « À propos » (#142). */
export const HOW_TO_PLAY_RULES: readonly IconRule[] = [
  {
    icon: Grid3x3,
    titleKey: "howToPlay.rule1Title",
    bodyKey: "howToPlay.rule1Body",
  },
  {
    icon: Ban,
    titleKey: "howToPlay.rule2Title",
    bodyKey: "howToPlay.rule2Body",
  },
  {
    icon: Heart,
    titleKey: "howToPlay.rule3Title",
    bodyKey: "howToPlay.rule3Body",
  },
  {
    icon: Gem,
    titleKey: "howToPlay.rule4Title",
    bodyKey: "howToPlay.rule4Body",
    BodyComponent: RarityLegend,
  },
];

/**
 * « Comment jouer » s'ouvre seul à l'arrivée tant que « Ne plus afficher »
 * n'est pas coché. Un joueur qui n'a jamais touché la case mais a déjà joué un
 * jour passé connaît les règles : la case se coche pour lui, et l'annonce des
 * nouveautés passe sans attendre. Jamais dans l'app installée : sur iOS elle
 * démarre sans les parties de Safari, et le joueur y a sa propre bienvenue.
 */
export function shouldAutoOpenHowToPlay(): boolean {
  if (!import.meta.env.SSR && currentDisplayMode() === "standalone") {
    return false;
  }
  const stored = safeGet(STORAGE_KEYS.howToPlay);
  if (stored !== null) return stored !== "false";
  if (!hasPlayedBefore()) return true;
  safeSet(STORAGE_KEYS.howToPlay, "false");
  return false;
}

function writeShow(value: boolean) {
  safeSet(STORAGE_KEYS.howToPlay, String(value));
}

type Props = {
  /** Suit l'ouverture de la fenêtre : l'annonce en jeu attend qu'elle soit fermée. */
  onOpenChange?: (open: boolean) => void;
};

export function HowToPlayLink({ onOpenChange }: Props) {
  const analytics = useAnalytics();
  const [show, setShow] = useState<boolean>(() => shouldAutoOpenHowToPlay());
  const [open, setOpen] = useState<boolean>(show);
  const openedAtRef = useRef<number | null>(null);
  const openTriggerRef = useRef<"auto_first_visit" | "manual">("manual");
  const autoOpenCapturedRef = useRef(false);
  const t = useT();

  function beginOpen(trigger: "auto_first_visit" | "manual") {
    openTriggerRef.current = trigger;
    openedAtRef.current = Date.now();
    analytics.capture("how_to_play_opened", { trigger });
    setOpen(true);
  }

  function captureClosed(dontShowAgain: boolean) {
    if (openedAtRef.current === null) return;
    analytics.capture("how_to_play_closed", {
      trigger: openTriggerRef.current,
      duration_ms: Date.now() - openedAtRef.current,
      dont_show_again: dontShowAgain,
    });
    openedAtRef.current = null;
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: le parent passe une fonction stable (setState)
  useEffect(() => {
    onOpenChange?.(open);
  }, [open]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: fire once on mount for auto-popup only
  useEffect(() => {
    if (!show || autoOpenCapturedRef.current) return;
    autoOpenCapturedRef.current = true;
    openTriggerRef.current = "auto_first_visit";
    openedAtRef.current = Date.now();
    analytics.capture("how_to_play_opened", { trigger: "auto_first_visit" });
  }, []);

  function handleDontShowChange(checked: boolean) {
    const nextShow = !checked;
    setShow(nextShow);
    writeShow(nextShow);
    analytics.capture("how_to_play_dont_show_toggled", {
      dont_show_again: checked,
    });
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => beginOpen("manual")}
        className="self-center gap-1.5 text-xs tracking-wide"
      >
        <HelpCircle size={13} />
        {t("ui.howToPlay")}
      </Button>

      {/* La modale s'affiche par-dessus la page, ce que le pré-rendu ne produit
          pas : ses règles manqueraient au HTML servi, seul texte que lisent
          les robots des moteurs IA (#139). Au pré-rendu seulement, on les y
          met, masquées à l'écran comme un texte pour lecteur d'écran : le
          contenu exact de la modale ouverte aux nouveaux visiteurs, sans rien
          changer à l'affichage. Le rendu client ne les contient pas. */}
      {import.meta.env.SSR ? (
        <section className="sr-only">
          <h2>{t("howToPlay.title")}</h2>
          <IconRuleList rules={HOW_TO_PLAY_RULES} />
        </section>
      ) : null}

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            captureClosed(!show);
            setOpen(false);
            return;
          }
          if (!openedAtRef.current) {
            beginOpen("manual");
            return;
          }
          setOpen(true);
        }}
      >
        <DialogContent closeLabel={t("ui.closeDialog")} className="max-w-sm">
          <DialogHeader className="items-start space-y-0 text-left sm:text-left">
            <DialogTitle className="font-serif text-2xl font-medium italic tracking-normal text-on-surface leading-none">
              {t("howToPlay.title")}
            </DialogTitle>
            <AccentBar className="mt-3" />
          </DialogHeader>

          <IconRuleList rules={HOW_TO_PLAY_RULES} />

          <p className="text-center text-xs text-on-surface-variant">
            {t("howToPlay.sourcesHint")}
          </p>

          <label
            htmlFor="howtoplay-dont-show"
            className="flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer select-none"
          >
            <Checkbox
              id="howtoplay-dont-show"
              checked={!show}
              onCheckedChange={(v) => handleDontShowChange(v === true)}
            />
            <span>{t("howToPlay.dontShowAgain")}</span>
          </label>
        </DialogContent>
      </Dialog>
    </>
  );
}
