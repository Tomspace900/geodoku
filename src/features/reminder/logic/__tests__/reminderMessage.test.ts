import { describe, expect, it } from "vitest";
import { getGridNumberForDate } from "../../../game/logic/gridIssue";
import { buildReminder, ORDINARY_TITLES } from "../reminderMessage";

const TITLE_MAX_LENGTH = 38;
/** Numéro sans anniversaire : la date seule décide. */
const PLAIN_GRID = 312;

function titleOn(localDate: string, gridNumber = PLAIN_GRID): string {
  return buildReminder("fr", { localDate, gridNumber }).title;
}

/** Tous les jours de 2027 à 2050, avec leur vrai numéro de grille. */
function everyDay(): Array<{ localDate: string; gridNumber: number }> {
  const days: Array<{ localDate: string; gridNumber: number }> = [];
  const day = new Date(Date.UTC(2027, 0, 1));
  while (day.getUTCFullYear() <= 2050) {
    const localDate = day.toISOString().slice(0, 10);
    days.push({
      localDate,
      gridNumber: getGridNumberForDate(localDate) as number,
    });
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return days;
}

describe("buildReminder", () => {
  it("garde le numéro de la grille sous le titre", () => {
    expect(
      buildReminder("fr", { localDate: "2027-04-08", gridNumber: 312 }).body,
    ).toBe("La grille #312 t'attend");
  });

  it.each([
    ["2027-01-01", "Bonne année 2027\u00A0!"],
    ["2027-12-31", "Dernier challenge de l'année"],
    ["2027-02-06", "Bonne année lunaire\u00A0!"],
    ["2027-02-08", "Bon ramadan\u00A0!"],
    ["2030-12-26", "Bon ramadan\u00A0!"],
    ["2027-03-28", "Joyeuses Pâques\u00A0!"],
    ["2027-10-29", "Joyeux Diwali\u00A0!"],
    ["2027-03-20", "Printemps au nord, automne au sud"],
    ["2027-09-23", "Automne au nord, printemps au sud"],
    ["2027-12-22", "Hiver au nord, été au sud"],
    ["2028-02-29", "Un jour bonus dans l'année"],
    ["2027-08-13", "Vendredi 13, pas besoin de chance"],
    ["2027-04-10", "100e jour de l'année"],
    ["2028-04-09", "100e jour de l'année"],
    ["2027-07-02", "Moitié de l'année dépassée"],
    ["2027-08-01", "Bienvenue en août"],
  ])("choisit le titre du %s", (date, title) => {
    expect(titleOn(date)).toBe(title);
  });

  it.each([
    [365, "Un an de Geodoku, déjà"],
    [400, "Déjà 400 jours de Geodoku"],
    [404, "Erreur 404, aucun pays introuvable"],
    [500, "Cap des 500 atteint"],
    [730, "2 ans de Geodoku, déjà"],
    [1000, "1\u00A0000 jours de Geodoku"],
    [1100, "Déjà 1\u00A0100 jours de Geodoku"],
  ])("fête la grille #%i", (gridNumber, title) => {
    expect(titleOn("2027-05-04", gridNumber)).toBe(title);
  });

  it("fait passer Pâques avant le 1er avril", () => {
    expect(titleOn("2029-04-01")).toBe("Joyeuses Pâques\u00A0!");
  });

  it("fait passer une fête avant un numéro anniversaire", () => {
    expect(titleOn("2027-12-25", 500)).toBe("Joyeux Noël\u00A0!");
  });

  it("fait passer un numéro anniversaire avant le calendrier", () => {
    expect(titleOn("2027-08-01", 500)).toBe("Cap des 500 atteint");
  });

  it("fait tourner tous les titres ordinaires", () => {
    const titles = ORDINARY_TITLES.map((_, i) =>
      titleOn("2027-05-04", 201 + i),
    );
    expect(new Set(titles).size).toBe(ORDINARY_TITLES.length);
  });

  it.each(["fr", "en"] as const)(
    "ne dépasse jamais 38 caractères en %s",
    (locale) => {
      const tooLong = everyDay()
        .map((day) => buildReminder(locale, day).title)
        .filter((title) => title.length > TITLE_MAX_LENGTH);
      expect(tooLong).toEqual([]);
    },
  );
});
