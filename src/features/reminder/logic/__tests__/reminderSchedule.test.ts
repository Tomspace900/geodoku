import { describe, expect, it } from "vitest";
import {
  formatReminderHour,
  isValidTimeZone,
  nextReminderAt,
  roundedLocalHour,
} from "../reminderSchedule";

const at = (iso: string) => Date.parse(iso);

describe("nextReminderAt", () => {
  it("part aujourd'hui quand l'heure n'est pas encore passée", () => {
    expect(nextReminderAt(at("2026-06-10T08:00:00Z"), "Europe/Paris", 14)).toBe(
      at("2026-06-10T12:00:00Z"),
    );
  });

  it("part demain quand l'heure est passée", () => {
    expect(nextReminderAt(at("2026-06-10T13:00:00Z"), "Europe/Paris", 14)).toBe(
      at("2026-06-11T12:00:00Z"),
    );
  });

  it("part demain quand c'est l'heure pile", () => {
    expect(nextReminderAt(at("2026-06-10T12:00:00Z"), "Europe/Paris", 14)).toBe(
      at("2026-06-11T12:00:00Z"),
    );
  });

  it("suit l'heure d'hiver : 14 h à Paris devient 13 h UTC", () => {
    expect(nextReminderAt(at("2026-12-10T08:00:00Z"), "Europe/Paris", 14)).toBe(
      at("2026-12-10T13:00:00Z"),
    );
  });

  it("passe le changement d'heure sans sauter de jour", () => {
    // Dimanche 29 mars 2026 : Paris passe de UTC+1 à UTC+2 à 2 h.
    expect(nextReminderAt(at("2026-03-28T22:30:00Z"), "Europe/Paris", 9)).toBe(
      at("2026-03-29T07:00:00Z"),
    );
  });

  it("tombe à la demi-heure UTC pour un fuseau décalé d'une demi-heure", () => {
    expect(nextReminderAt(at("2026-06-10T00:00:00Z"), "Asia/Kolkata", 9)).toBe(
      at("2026-06-10T03:30:00Z"),
    );
  });

  it("calcule le jour local, pas le jour UTC", () => {
    // 23 h à New York le 10 juin = 03 h UTC le 11 : le rappel de 8 h est le 11.
    expect(
      nextReminderAt(at("2026-06-11T03:00:00Z"), "America/New_York", 8),
    ).toBe(at("2026-06-11T12:00:00Z"));
  });
});

describe("isValidTimeZone", () => {
  it("accepte un fuseau IANA", () => {
    expect(isValidTimeZone("Pacific/Chatham")).toBe(true);
  });

  it("refuse un fuseau inconnu", () => {
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
});

describe("roundedLocalHour", () => {
  it("arrondit à l'heure la plus proche", () => {
    expect(roundedLocalHour(new Date(2026, 5, 10, 13, 40))).toBe(14);
  });

  it("revient à minuit après 23 h 30", () => {
    expect(roundedLocalHour(new Date(2026, 5, 10, 23, 45))).toBe(0);
  });
});

describe("formatReminderHour", () => {
  it("écrit l'heure à la française", () => {
    // L'espace varie selon la version d'ICU (insécable ou fine).
    expect(formatReminderHour("fr", 14).replace(/\s/g, " ")).toBe("14 h");
  });
});
