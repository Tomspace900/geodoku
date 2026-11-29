import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/localePath";
import { manifestPath } from "../webManifest";

const PUBLIC_DIR = join(import.meta.dirname, "../../../public");

type Manifest = {
  id: string;
  lang: string;
  start_url: string;
  icons: { purpose: string }[];
};

function readManifest(locale: (typeof LOCALES)[number]): Manifest {
  return JSON.parse(
    readFileSync(join(PUBLIC_DIR, manifestPath(locale)), "utf8"),
  ) as Manifest;
}

describe("manifests de l'app installable (#167)", () => {
  it.each(LOCALES)("%s : langue du manifest", (locale) => {
    expect(readManifest(locale).lang).toBe(locale);
  });

  it.each(LOCALES)("%s : s'ouvre sur l'accueil de sa langue", (locale) => {
    expect(readManifest(locale).start_url).toBe(`/${locale}`);
  });

  it.each(LOCALES)("%s : icône maskable pour Android", (locale) => {
    expect(
      readManifest(locale).icons.some((icon) => icon.purpose === "maskable"),
    ).toBe(true);
  });

  it("même id dans toutes les langues : une seule app installée", () => {
    expect(new Set(LOCALES.map((locale) => readManifest(locale).id))).toEqual(
      new Set(["/"]),
    );
  });
});
