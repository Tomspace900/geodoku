import { describe, expect, it } from "vitest";
import {
  formatReminder,
  pickReminderMessage,
  reminderThemes,
} from "../reminderMessage";

const GRID = {
  rows: ["continent_asia", "continent_africa", "continent_europe"],
  cols: ["water_landlocked", "flag_has_star", "density_high"],
};

const STRONG_ASIA = {
  strong: [{ theme: "continent_asia" as const, rate: 0.9 }],
  weak: { theme: "continent_africa" as const, rate: 0.3 },
};

describe("pickReminderMessage", () => {
  it("met en avant une thématique forte au programme", () => {
    expect(
      pickReminderMessage({
        ...GRID,
        newConstraintIds: [],
        themes: STRONG_ASIA,
        lastTemplate: null,
      }),
    ).toEqual({ template: "strong", theme: "continent_asia", percent: 90 });
  });

  it("ne reprend pas le modèle de la veille", () => {
    expect(
      pickReminderMessage({
        ...GRID,
        newConstraintIds: [],
        themes: STRONG_ASIA,
        lastTemplate: "strong",
      }),
    ).toEqual({ template: "weak", theme: "continent_africa" });
  });

  it("ne vante pas une thématique sous 60 %", () => {
    expect(
      pickReminderMessage({
        ...GRID,
        newConstraintIds: [],
        themes: {
          strong: [{ theme: "continent_asia", rate: 0.5 }],
          weak: null,
        },
        lastTemplate: null,
      }).template,
    ).toBe("neutral");
  });

  it("annonce une contrainte qui n'était jamais sortie", () => {
    expect(
      pickReminderMessage({
        ...GRID,
        newConstraintIds: ["water_landlocked"],
        themes: null,
        lastTemplate: null,
      }),
    ).toEqual({ template: "new_constraint", constraintId: "water_landlocked" });
  });

  it("cite une ligne puis une colonne dans le neutre", () => {
    const message = pickReminderMessage({
      ...GRID,
      newConstraintIds: [],
      themes: null,
      lastTemplate: null,
    });
    expect(message).toEqual({
      template: "neutral",
      constraintIds: [
        "continent_asia",
        "water_landlocked",
        "continent_africa",
        "flag_has_star",
        "continent_europe",
        "density_high",
      ],
    });
  });

  it("prend le neutre sans thématique ni nouveauté", () => {
    expect(
      pickReminderMessage({
        ...GRID,
        newConstraintIds: [],
        themes: null,
        lastTemplate: "neutral",
      }).template,
    ).toBe("neutral");
  });
});

describe("reminderThemes", () => {
  it("garde les deux meilleures et la moins bonne", () => {
    expect(
      reminderThemes([
        { id: "flags", rate: 0.912 },
        { id: "continent_asia", rate: 0.8 },
        { id: "seas", rate: 0.6 },
        { id: "history", rate: 0.2 },
      ]),
    ).toEqual({
      strong: [
        { theme: "flags", rate: 0.91 },
        { theme: "continent_asia", rate: 0.8 },
      ],
      weak: { theme: "history", rate: 0.2 },
    });
  });

  it("n'envoie rien sans thématique classée", () => {
    expect(reminderThemes([])).toBeNull();
  });
});

describe("formatReminder", () => {
  it("écrit la part du premier coup en français", () => {
    expect(
      formatReminder("fr", {
        template: "strong",
        theme: "continent_asia",
        percent: 90,
      }),
    ).toEqual({
      title: "Asie au programme",
      body: "90 % du premier coup chez toi. La grille t'attend.",
    });
  });

  it("cite trois contraintes du jour", () => {
    expect(
      formatReminder("en", {
        template: "neutral",
        constraintIds: ["continent_asia", "water_landlocked", "density_high"],
      }).body,
    ).toBe(
      "Asian country, Landlocked (no sea access), High population density (>300\u00A0inhab./km²)…",
    );
  });
});
