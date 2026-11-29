/**
 * Aide « Installer l'app » (#167) : quelle marche à suivre montrer, selon
 * l'appareil. Module pur, l'environnement est passé en argument.
 *
 * - `native` : Android (Chromium) a donné son invite d'installation, un tap la
 *   déclenche.
 * - `android` : Android sans invite (cas le plus courant, Chrome ne la donne pas
 *   toujours) : le menu du navigateur.
 * - `ios` : iOS n'a aucune invite, seulement « Partager → Sur l'écran
 *   d'accueil », dans Safari comme dans Chrome depuis iOS 16.4.
 * - `in_app` : navigateur intégré d'une app (Instagram, Facebook…), qui ne sait
 *   pas installer : il faut d'abord ouvrir la page dans le navigateur.
 *
 * `null` : rien à proposer, l'app tourne déjà installée, ou on est sur
 * ordinateur, où l'aide n'est pas proposée.
 */
export type InstallGuide = "native" | "android" | "ios" | "in_app";

export type DisplayMode = "standalone" | "browser";

export type InstallEnv = {
  userAgent: string;
  maxTouchPoints: number;
  displayMode: DisplayMode;
  nativePromptReady: boolean;
};

const IOS_DEVICE = /iPhone|iPad|iPod/;
const IN_APP_BROWSER = /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|TikTok/;

/** iPadOS se présente en Mac : seul l'écran tactile le trahit. */
export function isIos({
  userAgent,
  maxTouchPoints,
}: Pick<InstallEnv, "userAgent" | "maxTouchPoints">): boolean {
  return (
    IOS_DEVICE.test(userAgent) ||
    (userAgent.includes("Macintosh") && maxTouchPoints > 1)
  );
}

export function installGuide(env: InstallEnv): InstallGuide | null {
  if (env.displayMode === "standalone") return null;
  const ios = isIos(env);
  const android = env.userAgent.includes("Android");
  if (!ios && !android) return null;
  if (IN_APP_BROWSER.test(env.userAgent)) return "in_app";
  if (ios) return "ios";
  return env.nativePromptReady ? "native" : "android";
}

/**
 * Lancée depuis l'écran d'accueil ? `display-mode` couvre Android et iOS
 * récents ; `navigator.standalone`, propre à iOS, couvre les plus anciens.
 */
export function displayModeOf({
  standaloneMedia,
  iosStandalone,
}: {
  standaloneMedia: boolean;
  iosStandalone: boolean;
}): DisplayMode {
  return standaloneMedia || iosStandalone ? "standalone" : "browser";
}
