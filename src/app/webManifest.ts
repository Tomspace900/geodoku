import type { Locale } from "@/i18n/types";

/**
 * Manifest de l'app installable, un par langue (#167) : nom, description et
 * `start_url` sur l'accueil de la langue, même `id` partout pour qu'un
 * changement de langue ne crée pas une seconde app. Un fichier par langue de
 * `LOCALES` dans `public/`, gardé par `webManifest.test.ts`.
 */
export function manifestPath(locale: Locale): string {
  return `/manifest-${locale}.webmanifest`;
}

/**
 * Les routes non pré-rendues (`/en/stats`, `/en/archive`) reçoivent le gabarit,
 * qui pointe le manifest français, et un changement de langue ne recharge pas
 * la page : le lien suit donc la langue active, pour qu'une installation
 * depuis n'importe quelle page donne l'app de cette langue.
 */
export function syncManifestLink(locale: Locale) {
  const link = document.querySelector('link[rel="manifest"]');
  const href = manifestPath(locale);
  if (link && link.getAttribute("href") !== href) {
    link.setAttribute("href", href);
  }
}
