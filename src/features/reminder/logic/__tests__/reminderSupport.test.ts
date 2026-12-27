import { describe, expect, it } from "vitest";
import { reminderAvailability, shouldPromptReminder } from "../reminderSupport";

const FIRST_OPEN = {
  displayMode: "standalone" as const,
  mobile: true,
  alreadyPrompted: false,
  offerDismissed: false,
};

describe("reminderAvailability", () => {
  it("renvoie à l'installation sur iOS dans le navigateur", () => {
    expect(
      reminderAvailability({
        ios: true,
        displayMode: "browser",
        hasPush: false,
        permission: null,
      }),
    ).toBe("needs_install");
  });

  it("propose le rappel là où le push existe", () => {
    expect(
      reminderAvailability({
        ios: false,
        displayMode: "browser",
        hasPush: true,
        permission: "default",
      }),
    ).toBe("available");
  });
});

describe("shouldPromptReminder", () => {
  it("propose le rappel à la première ouverture de l'app installée", () => {
    expect(shouldPromptReminder(FIRST_OPEN)).toBe(true);
  });

  it.each([
    ["dans le navigateur", { displayMode: "browser" as const }],
    ["sur ordinateur", { mobile: false }],
    ["une seconde fois", { alreadyPrompted: true }],
    ["après un « Pas maintenant »", { offerDismissed: true }],
  ])("ne propose rien %s", (_, overrides) => {
    expect(shouldPromptReminder({ ...FIRST_OPEN, ...overrides })).toBe(false);
  });
});
