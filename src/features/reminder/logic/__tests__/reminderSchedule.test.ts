import { describe, expect, it } from "vitest";
import {
  formatReminderHour,
  isValidTimeZone,
  localDateAt,
  nextReminderAt,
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

  it.each([
    ["America/Havana", "2027-03-14T04:00:00Z"],
    ["America/Santiago", "2027-09-05T03:00:00Z"],
    ["Atlantic/Azores", "2027-03-28T00:00:00Z"],
  ])(
    "ne rend jamais un instant passé quand minuit est sauté (%s)",
    (timeZone, start) => {
      const quarters = Array.from(
        { length: 12 },
        (_, i) => at(start) + i * 900_000,
      );
      expect(
        quarters.filter((now) => nextReminderAt(now, timeZone, 0) <= now),
      ).toEqual([]);
    },
  );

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

describe("formatReminderHour", () => {
  it("écrit l'heure à la française", () => {
    // L'espace varie selon la version d'ICU (insécable ou fine).
    expect(formatReminderHour("fr", 14).replace(/\s/g, " ")).toBe("14 h");
  });
});

describe("localDateAt", () => {
  it("rend le jour qu'il est chez le joueur, pas en UTC", () => {
    expect(localDateAt(Date.UTC(2027, 11, 26, 1), "America/New_York")).toBe(
      "2027-12-25",
    );
  });
});
