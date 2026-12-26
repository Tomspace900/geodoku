import { describe, expect, it } from "vitest";
import { readReminderOpen } from "../reminderOpen";

describe("readReminderOpen", () => {
  it("lit le modèle et rend l'adresse sans les paramètres du rappel", () => {
    expect(readReminderOpen("?from=reminder&template=ordinary&x=1")).toEqual({
      template: "ordinary",
      rest: "?x=1",
    });
  });

  it("ignore une adresse qui ne vient pas d'un rappel", () => {
    expect(readReminderOpen("?template=ordinary")).toBeNull();
  });

  it("garde l'ouverture même avec un modèle inconnu", () => {
    expect(readReminderOpen("?from=reminder&template=bogus")).toEqual({
      template: null,
      rest: "",
    });
  });
});
