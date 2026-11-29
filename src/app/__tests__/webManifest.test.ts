import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../../..");

type Manifest = {
  id: string;
  lang?: string;
  start_url: string;
  icons: { purpose: string }[];
};

const manifest = JSON.parse(
  readFileSync(join(ROOT, "public/site.webmanifest"), "utf8"),
) as Manifest;

describe("manifest de l'app installable (#167)", () => {
  it("garde l'id d'avant : les installations existantes restent la même app", () => {
    expect(manifest.id).toBe("/");
  });

  it("s'ouvre sur la racine, que le middleware envoie vers la langue du joueur", () => {
    expect(manifest.start_url).toBe("/");
  });

  it("n'a pas de langue : aucune langue n'est celle par défaut", () => {
    expect(manifest.lang).toBeUndefined();
  });

  it("a une icône maskable pour Android", () => {
    expect(manifest.icons.some((icon) => icon.purpose === "maskable")).toBe(
      true,
    );
  });

  it("est celui que pose le gabarit HTML", () => {
    expect(readFileSync(join(ROOT, "index.html"), "utf8")).toContain(
      'href="/site.webmanifest"',
    );
  });
});
