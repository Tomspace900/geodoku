import { useSyncExternalStore } from "react";
import { analytics } from "@/app/analytics";
import {
  type DisplayMode,
  displayModeOf,
  type InstallGuide,
  installGuide,
  isMobileDevice,
} from "../logic/installGuide";

/** Invite d'installation de Chromium : pas encore dans les types du DOM. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type InstallPromptOutcome = "accepted" | "dismissed" | "unavailable";

// Gardée au niveau du module : Chromium la donne une fois, souvent avant le
// montage de React, et elle ne sert qu'une fois.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
// Invite à l'écran : un second tap rejoint la même, sans ouvrir en plus la
// marche à suivre.
let pendingPrompt: Promise<InstallPromptOutcome> | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => {
    listener();
  });
}

export function currentDisplayMode(): DisplayMode {
  return displayModeOf({
    standaloneMedia:
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches,
    iosStandalone:
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  });
}

/**
 * Appelée une fois au démarrage (`main.tsx`), avant PostHog :
 * - `display_mode` part avec tous les events, la seule mesure de l'installation
 *   sur iOS, qui ne signale rien ;
 * - l'invite de Chromium est gardée pour le bouton « Installer l'app ». Pas de
 *   `preventDefault` : la petite barre d'installation de Chrome reste un chemin
 *   d'installation de plus ;
 * - `app_installed` à l'installation, Chromium seulement.
 *
 * Geodoku ne s'installe que sur téléphone et tablette : sur ordinateur, on
 * retire le manifest avant que Chrome ne le lise, sans quoi il propose
 * l'installation dans sa barre d'adresse.
 */
export function watchInstallEvents() {
  if (!isMobileDevice(navigator)) {
    document.querySelector('link[rel="manifest"]')?.remove();
  }
  analytics.register({ display_mode: currentDisplayMode() });
  window.addEventListener("beforeinstallprompt", (event) => {
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
    analytics.capture("app_installed");
  });
}

/** Déclenche l'invite native d'Android, si Chromium l'a donnée. */
export function promptInstall(): Promise<InstallPromptOutcome> {
  if (pendingPrompt) return pendingPrompt;
  const prompt = deferredPrompt;
  if (!prompt) return Promise.resolve("unavailable");
  deferredPrompt = null;
  pendingPrompt = showPrompt(prompt).finally(() => {
    pendingPrompt = null;
    notify();
  });
  return pendingPrompt;
}

async function showPrompt(
  prompt: BeforeInstallPromptEvent,
): Promise<InstallPromptOutcome> {
  try {
    await prompt.prompt();
    return (await prompt.userChoice).outcome;
  } catch {
    return "unavailable";
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): InstallGuide | null {
  return installGuide({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    displayMode: currentDisplayMode(),
    nativePromptReady: deferredPrompt !== null || pendingPrompt !== null,
  });
}

/** Marche à suivre pour installer l'app ici, `null` s'il n'y a rien à proposer. */
export function useInstallGuide(): InstallGuide | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
