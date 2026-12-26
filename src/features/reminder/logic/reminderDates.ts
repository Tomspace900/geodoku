/**
 * Dates mobiles du rappel quotidien (#194). Module pur, dates `YYYY-MM-DD`.
 */

export type MovableHoliday = "lunarNewYear" | "ramadan" | "easter" | "diwali";

/**
 * Table recalculée en décembre 2026 : Pâques par l'algorithme grégorien, Nouvel
 * An lunaire à l'heure de Pékin, ramadan sur le calendrier d'Umm al-Qura,
 * Diwali sur la nouvelle lune en Inde. Le ramadan et Diwali peuvent varier d'un
 * jour selon le pays. Après 2050, ces jours redeviennent ordinaires.
 */
const MOVABLE_HOLIDAYS: Record<MovableHoliday, readonly string[]> = {
  lunarNewYear: [
    "2026-02-17",
    "2027-02-06",
    "2028-01-26",
    "2029-02-13",
    "2030-02-03",
    "2031-01-23",
    "2032-02-11",
    "2033-01-31",
    "2034-02-19",
    "2035-02-08",
    "2036-01-28",
    "2037-02-15",
    "2038-02-04",
    "2039-01-24",
    "2040-02-12",
    "2041-02-01",
    "2042-01-22",
    "2043-02-10",
    "2044-01-30",
    "2045-02-17",
    "2046-02-06",
    "2047-01-26",
    "2048-02-14",
    "2049-02-02",
    "2050-01-23",
  ],
  ramadan: [
    "2026-02-18",
    "2027-02-08",
    "2028-01-28",
    "2029-01-16",
    "2030-01-05",
    "2030-12-26",
    "2031-12-16",
    "2032-12-04",
    "2033-11-23",
    "2034-11-12",
    "2035-11-01",
    "2036-10-21",
    "2037-10-10",
    "2038-09-30",
    "2039-09-19",
    "2040-09-08",
    "2041-08-28",
    "2042-08-17",
    "2043-08-06",
    "2044-07-26",
    "2045-07-16",
    "2046-07-05",
    "2047-06-25",
    "2048-06-13",
    "2049-06-02",
    "2050-05-22",
  ],
  easter: [
    "2026-04-05",
    "2027-03-28",
    "2028-04-16",
    "2029-04-01",
    "2030-04-21",
    "2031-04-13",
    "2032-03-28",
    "2033-04-17",
    "2034-04-09",
    "2035-03-25",
    "2036-04-13",
    "2037-04-05",
    "2038-04-25",
    "2039-04-10",
    "2040-04-01",
    "2041-04-21",
    "2042-04-06",
    "2043-03-29",
    "2044-04-17",
    "2045-04-09",
    "2046-03-25",
    "2047-04-14",
    "2048-04-05",
    "2049-04-18",
    "2050-04-10",
  ],
  diwali: [
    "2026-11-08",
    "2027-10-29",
    "2028-10-17",
    "2029-11-05",
    "2030-10-26",
    "2031-11-14",
    "2032-11-02",
    "2033-10-22",
    "2034-11-10",
    "2035-10-30",
    "2036-10-18",
    "2037-11-07",
    "2038-10-27",
    "2039-11-15",
    "2040-11-04",
    "2041-10-24",
    "2042-11-12",
    "2043-11-01",
    "2044-10-20",
    "2045-11-08",
    "2046-10-29",
    "2047-10-18",
    "2048-11-05",
    "2049-10-26",
    "2050-11-14",
  ],
};

export function movableHolidayOn(date: string): MovableHoliday | null {
  const holidays = Object.keys(MOVABLE_HOLIDAYS) as MovableHoliday[];
  return holidays.find((id) => MOVABLE_HOLIDAYS[id].includes(date)) ?? null;
}

export type SeasonStart =
  | "marchEquinox"
  | "juneSolstice"
  | "septemberEquinox"
  | "decemberSolstice";

/** Mean instants (Julian day) for years 2000–3000, Meeus, table 27.B. */
const SEASON_TERMS: Record<SeasonStart, readonly number[]> = {
  marchEquinox: [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
  juneSolstice: [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.0003],
  septemberEquinox: [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
  decemberSolstice: [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
};

const UNIX_EPOCH_JULIAN_DAY = 2440587.5;
const MS_PER_DAY = 86_400_000;

/**
 * Saison qui commence ce jour-là, à la date UTC. L'instant moyen suffit : sur
 * 2026-2050, il ne se trompe de jour qu'une fois (décembre 2043, à 2 min près).
 */
export function seasonStartOn(date: string): SeasonStart | null {
  const millennia = (Number(date.slice(0, 4)) - 2000) / 1000;
  const seasons = Object.keys(SEASON_TERMS) as SeasonStart[];
  return (
    seasons.find((id) => {
      const julianDay = SEASON_TERMS[id].reduceRight(
        (sum, term) => sum * millennia + term,
        0,
      );
      const instant = (julianDay - UNIX_EPOCH_JULIAN_DAY) * MS_PER_DAY;
      return new Date(instant).toISOString().slice(0, 10) === date;
    }) ?? null
  );
}
