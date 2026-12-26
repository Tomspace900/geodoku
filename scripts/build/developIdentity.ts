/**
 * Develop se distingue de la prod : pastille « DEV » et titre d'onglet dans
 * l'app (`IS_DEVELOP`), et « Geodoku Dev » comme nom de l'app installée. Appelé
 * par `vite.config.ts`, seulement pour le déploiement de la branche `develop`.
 */
import { readFileSync, writeFileSync } from "node:fs";

const DEVELOP_APP_NAME = "Geodoku Dev";

export function isDevelopBuild(env: NodeJS.ProcessEnv): boolean {
  return env.VERCEL_GIT_COMMIT_REF === "develop";
}

/** Nom sous l'icône d'iOS, qui ne lit pas toujours celui du manifest. */
export function renameAppInHtml(html: string): string {
  return html.replace(
    /(<meta name="apple-mobile-web-app-title" content=")[^"]*"/,
    `$1${DEVELOP_APP_NAME}"`,
  );
}

export function renameAppInManifest(manifest: string): string {
  return JSON.stringify(
    {
      ...JSON.parse(manifest),
      name: DEVELOP_APP_NAME,
      short_name: DEVELOP_APP_NAME,
    },
    null,
    2,
  );
}

export function renameManifestFile(path: string): void {
  writeFileSync(path, renameAppInManifest(readFileSync(path, "utf8")));
}
