/**
 * Heure d'envoi du rappel quotidien (#194). Le joueur choisit une heure locale
 * (« vers 14 h ») ; on la garde avec son fuseau IANA, jamais en UTC, pour que
 * le rappel suive l'heure d'été. Module pur, partagé par le client et Convex.
 */

export function isReminderHour(hour: number): boolean {
  return Number.isInteger(hour) && hour >= 0 && hour <= 23;
}

export function isValidTimeZone(timeZone: string): boolean {
  if (timeZone.length === 0 || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

type WallTime = { year: number; month: number; day: number; hour: number };

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatters.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  });
  formatters.set(timeZone, formatter);
  return formatter;
}

/** Wall-clock parts of an instant in a time zone, plus its UTC offset (ms). */
function wallTime(
  instant: number,
  timeZone: string,
): WallTime & { offset: number } {
  const parts = Object.fromEntries(
    formatterFor(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, Number(part.value)]),
  );
  const minute = parts.minute ?? 0;
  const local = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    minute,
  );
  const truncated = Math.floor(instant / 60_000) * 60_000;
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    offset: local - truncated,
  };
}

/** Date locale (`YYYY-MM-DD`) d'un instant : le jour qu'il est chez le joueur. */
export function localDateAt(instant: number, timeZone: string): string {
  const { year, month, day } = wallTime(instant, timeZone);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

/**
 * UTC instant of a local wall time. Two passes on the offset cover DST
 * changes; a wall time skipped by a spring-forward lands an hour away, earlier
 * or later depending on the zone.
 */
function instantOf(wall: WallTime, timeZone: string): number {
  const naive = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour);
  const first = naive - wallTime(naive, timeZone).offset;
  return naive - wallTime(first, timeZone).offset;
}

/**
 * Prochain envoi : le premier passage à `hour` h 00, heure locale, strictement
 * après `now`. Un rappel réglé ce soir pour une heure déjà passée part demain.
 */
export function nextReminderAt(
  now: number,
  timeZone: string,
  hour: number,
): number {
  const today = wallTime(now, timeZone);
  // Calendar days, not now + 24 h: around a DST change, 24 h later can already be
  // the day after tomorrow, locally. Two days ahead at most: tomorrow's hour can
  // be skipped by that change and land on an instant already past (Havana, 0:00).
  for (let ahead = 0; ahead <= 1; ahead++) {
    const candidate = instantOf(dayAhead(today, ahead, hour), timeZone);
    if (candidate > now) return candidate;
  }
  return instantOf(dayAhead(today, 2, hour), timeZone);
}

function dayAhead(today: WallTime, days: number, hour: number): WallTime {
  const date = new Date(
    Date.UTC(today.year, today.month - 1, today.day + days),
  );
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour,
  };
}

/** Midi, heure locale du joueur : l'heure du rappel tant qu'il ne la change pas. */
export const DEFAULT_REMINDER_HOUR = 12;

/** « 14 h » en français, « 2 PM » en anglais. */
export function formatReminderHour(locale: string, hour: number): string {
  return new Intl.DateTimeFormat(locale, { hour: "numeric" }).format(
    new Date(2000, 0, 1, hour),
  );
}
