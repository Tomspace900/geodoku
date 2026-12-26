import type { Locale } from "../../../i18n";
import {
  type MovableHoliday,
  movableHolidayOn,
  type SeasonStart,
  seasonStartOn,
} from "./reminderDates";

/**
 * Texte du rappel quotidien (#194) : un titre court qui change, au-dessus d'une
 * phrase fixe qui porte le numéro de la grille. Module pur, appelé par Convex au
 * moment de l'envoi. Le même message pour tous un jour donné : rien sur le
 * joueur, rien sur les contraintes, jamais le nombre de joueurs.
 *
 * Règles des titres : 38 caractères au plus (au-delà, Android coupe), aucun mot
 * sur le moment de la journée (chacun choisit son heure), pas de point final,
 * « ! » réservé aux fêtes.
 *
 * Ces textes restent hors des catalogues de l'app : seul le serveur les lit.
 */

/** Par ordre de priorité quand deux titres tombent le même jour. */
export const REMINDER_TEMPLATES = [
  "holiday",
  "milestone",
  "calendar",
  "ordinary",
] as const;

export type ReminderTemplate = (typeof REMINDER_TEMPLATES)[number];

type Title = Readonly<Record<Locale, string>>;

const MOVABLE_HOLIDAY_TITLES: Record<MovableHoliday, Title> = {
  lunarNewYear: {
    fr: "Bonne année lunaire\u00A0!",
    en: "Happy Lunar New Year!",
  },
  ramadan: { fr: "Bon ramadan\u00A0!", en: "Ramadan Mubarak!" },
  easter: { fr: "Joyeuses Pâques\u00A0!", en: "Happy Easter!" },
  diwali: { fr: "Joyeux Diwali\u00A0!", en: "Happy Diwali!" },
};

/** Clé `MM-DD`. */
const FIXED_HOLIDAY_TITLES: Readonly<Record<string, Title>> = {
  "02-14": {
    fr: "Joyeuse Saint-Valentin\u00A0!",
    en: "Happy Valentine's Day!",
  },
  "04-01": {
    fr: "Pas de poisson d'avril aujourd'hui",
    en: "No April Fools' tricks today",
  },
  "10-31": { fr: "Joyeux Halloween\u00A0!", en: "Happy Halloween!" },
  "12-25": { fr: "Joyeux Noël\u00A0!", en: "Merry Christmas!" },
  "12-31": {
    fr: "Dernier challenge de l'année",
    en: "Last challenge of the year",
  },
};

const SEASON_TITLES: Record<SeasonStart, Title> = {
  marchEquinox: {
    fr: "Printemps au nord, automne au sud",
    en: "Spring up north, fall down south",
  },
  juneSolstice: {
    fr: "Été au nord, hiver au sud",
    en: "Summer up north, winter down south",
  },
  septemberEquinox: {
    fr: "Automne au nord, printemps au sud",
    en: "Fall up north, spring down south",
  },
  decemberSolstice: {
    fr: "Hiver au nord, été au sud",
    en: "Winter up north, summer down south",
  },
};

const LEAP_DAY_TITLE: Title = {
  fr: "Un jour bonus dans l'année",
  en: "A bonus day on the calendar",
};
const FRIDAY_13_TITLE: Title = {
  fr: "Vendredi 13, pas besoin de chance",
  en: "Friday the 13th, no luck needed",
};
const DAY_100_TITLE: Title = {
  fr: "100e jour de l'année",
  en: "Day 100 of the year",
};
const MID_YEAR_TITLE: Title = {
  fr: "Moitié de l'année dépassée",
  en: "Halfway through the year",
};

/** Janvier et avril n'y passent jamais : le 1er y est déjà une fête. */
const MONTHS: readonly Title[] = [
  { fr: "janvier", en: "January" },
  { fr: "février", en: "February" },
  { fr: "mars", en: "March" },
  { fr: "avril", en: "April" },
  { fr: "mai", en: "May" },
  { fr: "juin", en: "June" },
  { fr: "juillet", en: "July" },
  { fr: "août", en: "August" },
  { fr: "septembre", en: "September" },
  { fr: "octobre", en: "October" },
  { fr: "novembre", en: "November" },
  { fr: "décembre", en: "December" },
];

/** Un par jour ordinaire, à tour de rôle, d'après le numéro de la grille. */
export const ORDINARY_TITLES: readonly Title[] = [
  { fr: "Ton Geodoku du jour", en: "Your daily Geodoku" },
  { fr: "C'est l'heure de Geodoku", en: "Time for Geodoku" },
  { fr: "À toi de jouer", en: "Your turn" },
  { fr: "Petite pause géo\u00A0?", en: "Quick geography break?" },
  { fr: "Trois minutes de géographie", en: "Three minutes of geography" },
  { fr: "Une pause, neuf pays", en: "A quick break, nine countries" },
  {
    fr: "On fait un tour sur la carte\u00A0?",
    en: "Ready for a spin around the map?",
  },
  {
    fr: "Envie de voyager trois minutes\u00A0?",
    en: "Up for a three-minute trip?",
  },
  { fr: "Ton petit détour quotidien", en: "Your daily detour" },
  {
    fr: "Neuf pays pour couper un peu",
    en: "Nine countries to clear your head",
  },
  {
    fr: "Un peu de monde pour changer",
    en: "A change of scenery in nine picks",
  },
  { fr: "On joue\u00A0?", en: "Fancy a game?" },
  { fr: "Neuf cases à remplir", en: "Nine cells to fill" },
  { fr: "Quels pays aujourd'hui\u00A0?", en: "Which countries today?" },
  { fr: "Le monde en neuf cases", en: "The world in nine cells" },
  { fr: "De nouveaux pays à placer", en: "New countries to place" },
  { fr: "Un nouveau Geodoku est arrivé", en: "A new Geodoku is here" },
  { fr: "Ton rendez-vous géo", en: "Your geography fix" },
];

const BODY: Title = {
  fr: "La grille #{n} t'attend",
  en: "Grid #{n} is waiting for you",
};

function holidayTitle(date: string): Title | null {
  // Fête mobile d'abord : Pâques passe avant le 1er avril (2029, 2040).
  const movable = movableHolidayOn(date);
  if (movable) return MOVABLE_HOLIDAY_TITLES[movable];
  if (date.endsWith("-01-01")) {
    const year = date.slice(0, 4);
    return {
      fr: `Bonne année ${year}\u00A0!`,
      en: `Happy New Year ${year}!`,
    };
  }
  return FIXED_HOLIDAY_TITLES[date.slice(5)] ?? null;
}

const GRIDS_PER_YEAR = 365;

/** « 1 100 » en français, « 1,100 » en anglais. */
function groupThousands(value: number, separator: string): string {
  return String(value).replace(/\B(?=(\d{3})+$)/g, separator);
}

function milestoneTitle(gridNumber: number): Title | null {
  if (gridNumber === 404) {
    return {
      fr: "Erreur 404, aucun pays introuvable",
      en: "Error 404, no countries missing",
    };
  }
  if (gridNumber === GRIDS_PER_YEAR) {
    return { fr: "Un an de Geodoku, déjà", en: "One full year of Geodoku" };
  }
  if (gridNumber % GRIDS_PER_YEAR === 0) {
    const years = gridNumber / GRIDS_PER_YEAR;
    return {
      fr: `${years} ans de Geodoku, déjà`,
      en: `${years} years of Geodoku`,
    };
  }
  if (gridNumber === 500) {
    return { fr: "Cap des 500 atteint", en: "500 and counting" };
  }
  if (gridNumber === 1000) {
    return {
      fr: "1\u00A0000 jours de Geodoku",
      en: "1,000 days of Geodoku",
    };
  }
  if (gridNumber % 100 === 0) {
    return {
      fr: `Déjà ${groupThousands(gridNumber, "\u00A0")} jours de Geodoku`,
      en: `${groupThousands(gridNumber, ",")} days of Geodoku`,
    };
  }
  return null;
}

const MS_PER_DAY = 86_400_000;
const FRIDAY = 5;

function calendarTitle(date: string): Title | null {
  const season = seasonStartOn(date);
  if (season) return SEASON_TITLES[season];

  const [year, month, day] = date.split("-").map(Number);
  const time = Date.UTC(year, month - 1, day);
  if (month === 2 && day === 29) return LEAP_DAY_TITLE;
  if (day === 13 && new Date(time).getUTCDay() === FRIDAY) {
    return FRIDAY_13_TITLE;
  }
  const dayOfYear = (time - Date.UTC(year, 0, 1)) / MS_PER_DAY + 1;
  if (dayOfYear === 100) return DAY_100_TITLE;
  if (month === 7 && day === 2) return MID_YEAR_TITLE;
  if (day === 1) {
    const name = MONTHS[month - 1];
    return { fr: `Bienvenue en ${name.fr}`, en: `Hello, ${name.en}` };
  }
  return null;
}

export type Reminder = {
  template: ReminderTemplate;
  title: string;
  body: string;
};

/**
 * Message du jour. `localDate` (`YYYY-MM-DD`) est la date chez le joueur : à
 * 20 h à New York, la grille est déjà celle du lendemain, mais Noël non.
 */
export function buildReminder(
  locale: Locale,
  { localDate, gridNumber }: { localDate: string; gridNumber: number },
): Reminder {
  const candidates: ReadonlyArray<[ReminderTemplate, Title | null]> = [
    ["holiday", holidayTitle(localDate)],
    ["milestone", milestoneTitle(gridNumber)],
    ["calendar", calendarTitle(localDate)],
  ];
  const body = BODY[locale].replace("{n}", String(gridNumber));
  for (const [template, title] of candidates) {
    if (title) return { template, title: title[locale], body };
  }
  const ordinary = ORDINARY_TITLES[gridNumber % ORDINARY_TITLES.length];
  return { template: "ordinary", title: ordinary[locale], body };
}
