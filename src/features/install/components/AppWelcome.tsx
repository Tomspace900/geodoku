import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useAnalytics } from "@/app/analytics";
import { DecisionDialog } from "@/components/DecisionDialog";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/features/account/AccountContext";
import { openAccountState } from "@/features/account/logic/openAccount";
import { useReminder } from "@/features/reminder/hooks/useReminder";
import {
  forgetReminderPrompted,
  isReminderOfferDismissed,
  markReminderPrompted,
  wasReminderPrompted,
} from "@/features/reminder/logic/reminderStorage";
import { shouldPromptReminder } from "@/features/reminder/logic/reminderSupport";
import { useLocale } from "@/i18n/LocaleContext";
import { currentDisplayMode } from "../hooks/useInstallHelp";
import { isMobileDevice } from "../logic/installGuide";

/**
 * Une seule fois par ouverture de l'app, même si l'activation échoue : `ready`
 * redevient vrai à chaque case refermée. Au niveau du module, pour survivre à un
 * passage par « Mes stats ».
 */
let shownThisSession = false;

const DOUBLE_TAP_MS = 500;

/**
 * Bienvenue à la première ouverture de l'app installée (#194), une chose à la
 * fois. D'abord le rappel, annoncé en une phrase : « C'est parti » ouvre la
 * demande de notifications du système (le tap est le seul moment où iOS
 * l'accepte), et c'est là que le joueur accepte ou refuse. Puis, s'il est
 * déconnecté, son compte : la seconde fenêtre l'attend derrière cette demande.
 * Sur iOS, l'app a son propre stockage et démarre toujours déconnectée ; sur
 * Android, elle garde la session de Chrome. `ready` : rien d'autre n'est ouvert
 * sur la grille.
 */
export function AppWelcome({ ready }: { ready: boolean }) {
  const analytics = useAnalytics();
  const navigate = useNavigate();
  const { t, localizedPath } = useLocale();
  const account = useAccount();
  const reminder = useReminder("first_open");
  const [step, setStep] = useState<"welcome" | "account" | null>(null);
  const { kind } = reminder.view;
  const accountKnown = account.status !== "loading";
  // Dernier état connu : le compte repasse un instant en « loading » quand il
  // revérifie la session, au retour dans l'app par exemple.
  const signedInRef = useRef(false);
  const accountShownAtRef = useRef(0);
  if (accountKnown) signedInRef.current = account.status === "signedIn";

  // biome-ignore lint/correctness/useExhaustiveDependencies: analytics est stable
  useEffect(() => {
    // `off` : push disponible, clé VAPID chargée, aucun rappel réglé.
    if (!ready || !accountKnown || kind !== "off" || shownThisSession) return;
    const wanted = shouldPromptReminder({
      displayMode: currentDisplayMode(),
      mobile: isMobileDevice(navigator),
      alreadyPrompted: wasReminderPrompted(),
      offerDismissed: isReminderOfferDismissed(),
    });
    if (!wanted) return;
    shownThisSession = true;
    setStep("welcome");
    analytics.capture("reminder_offer_shown", {
      variant: "enable",
      surface: "first_open",
    });
  }, [ready, accountKnown, kind]);

  if (step === null) return null;
  // Partie finie entre-temps (reprise du compte) : le résultat prend la place.
  if (step === "welcome" && !ready) return null;

  function start() {
    markReminderPrompted();
    accountShownAtRef.current = Date.now();
    if (signedInRef.current) {
      setStep(null);
    } else {
      setStep("account");
      analytics.capture("account_offer_shown", { surface: "app_welcome" });
    }
    // La partie est en cours : aucune grille finie à signaler.
    void reminder.enable(null).then((outcome) => {
      // Panne (réseau, service de push) : on reproposera à la prochaine
      // ouverture. Un refus du joueur, lui, est définitif.
      if (outcome === "failed") forgetReminderPrompted();
    });
  }

  /** Le second tap d'un double tap sur « C'est parti » tomberait sur « Plus tard ». */
  function isDoubleTap() {
    return Date.now() - accountShownAtRef.current < DOUBLE_TAP_MS;
  }

  function signIn() {
    if (isDoubleTap()) return;
    setStep(null);
    navigate(localizedPath("/stats"), {
      state: openAccountState("app_welcome"),
    });
  }

  function skipAccount() {
    setStep(null);
    analytics.capture("account_offer_dismissed", { surface: "app_welcome" });
  }

  /** Sortie au clavier : pas un refus, la carte de fin de partie reste. */
  function skip() {
    markReminderPrompted();
    setStep(null);
    analytics.capture("reminder_offer_dismissed", { surface: "first_open" });
  }

  if (step === "account") {
    return (
      <DecisionDialog
        key="account"
        title={t("install.accountTitle")}
        onEscape={skipAccount}
      >
        <WelcomeText>{t("install.accountBody")}</WelcomeText>
        <div className="flex flex-col gap-2">
          <Button type="button" size="lg" className="w-full" onClick={signIn}>
            {t("install.accountSignIn")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="w-full"
            onClick={() => {
              if (!isDoubleTap()) skipAccount();
            }}
          >
            {t("changelog.spotlight.later")}
          </Button>
        </div>
      </DecisionDialog>
    );
  }

  return (
    <DecisionDialog
      key="welcome"
      visual={
        <img
          src="/icon-192.png"
          alt=""
          className="mx-auto mt-2 size-16 rounded-xl shadow-editorial"
        />
      }
      title={t("install.welcomeTitle")}
      onEscape={skip}
    >
      <WelcomeText>{t("install.welcomeBody")}</WelcomeText>
      <Button type="button" size="lg" className="w-full" onClick={start}>
        {t("account.letsGo")}
      </Button>
    </DecisionDialog>
  );
}

function WelcomeText({ children }: { children: string }) {
  return (
    <p className="-mt-2 text-balance text-sm leading-relaxed text-on-surface-variant">
      {children}
    </p>
  );
}
