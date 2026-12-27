/** L'heure se règle d'heure en heure : on attend que le joueur se soit arrêté. */
export const HOUR_CHANGE_SETTLE_MS = 2000;

let timer: ReturnType<typeof setTimeout> | null = null;
let initialHour: number | null = null;

/**
 * Mesure un changement d'heure du rappel, une fois l'heure choisie : une rafale
 * de taps compte pour un seul changement, de l'heure de départ à celle
 * d'arrivée. Revenir à l'heure de départ ne compte pas.
 */
export function trackHourChange(
  from: number,
  to: number,
  capture: (props: { hour: number; previous_hour: number }) => void,
): void {
  if (timer) clearTimeout(timer);
  initialHour ??= from;
  const previous = initialHour;
  timer = setTimeout(() => {
    timer = null;
    initialHour = null;
    if (to !== previous) capture({ hour: to, previous_hour: previous });
  }, HOUR_CHANGE_SETTLE_MS);
}
