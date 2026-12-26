import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  isDevelopBuild,
  renameAppInHtml,
  renameAppInManifest,
} from "./developIdentity.ts";

const read = (path: string) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

describe("identité de develop", () => {
  it("ne touche pas au build de la prod", () => {
    expect(isDevelopBuild({ VERCEL_GIT_COMMIT_REF: "main" })).toBe(false);
  });

  it("ne change que le nom dans le manifest", () => {
    const original = JSON.parse(read("public/site.webmanifest"));
    expect(
      JSON.parse(renameAppInManifest(read("public/site.webmanifest"))),
    ).toEqual({ ...original, name: "Geodoku Dev", short_name: "Geodoku Dev" });
  });

  it("renomme l'app ajoutée à l'écran d'accueil d'iOS", () => {
    expect(renameAppInHtml(read("index.html"))).toContain(
      '<meta name="apple-mobile-web-app-title" content="Geodoku Dev" />',
    );
  });
});
