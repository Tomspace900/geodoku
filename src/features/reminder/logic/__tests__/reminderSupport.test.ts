import { describe, expect, it } from "vitest";
import { autoEnableReminder, reminderAvailability } from "../reminderSupport";

const INSTALLED = {
  displayMode: "standalone" as const,
  ios: false,
  alreadyAsked: false,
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

describe("autoEnableReminder", () => {
  it("demande tout de suite dans l'app installée sur Android", () => {
    expect(autoEnableReminder(INSTALLED)).toBe("prompt");
  });

  it("attend le premier tap sur iOS", () => {
    expect(autoEnableReminder({ ...INSTALLED, ios: true })).toBe("on_tap");
  });

  it("ne fait rien dans le navigateur", () => {
    expect(autoEnableReminder({ ...INSTALLED, displayMode: "browser" })).toBe(
      null,
    );
  });

  it("ne redemande jamais", () => {
    expect(autoEnableReminder({ ...INSTALLED, alreadyAsked: true })).toBe(null);
  });
});
