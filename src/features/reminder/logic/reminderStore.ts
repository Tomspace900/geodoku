import {
  clearReminder,
  type StoredReminder,
  saveReminder,
} from "./reminderStorage";
import type { ReminderAvailability } from "./reminderSupport";

/**
 * État du rappel partagé par tous les écrans (#194). L'app installée l'active
 * d'elle-même depuis la grille, ce qui prend une seconde ou deux : un joueur
 * qui ouvre « Mes stats » entre-temps doit voir l'activation aboutir, et non
 * l'état lu à l'arrivée sur la page.
 */
export type ReminderState = {
  /** `null` avant le montage : le pré-rendu n'a pas de navigateur. */
  availability: ReminderAvailability | null;
  /** `undefined` tant que l'appareil n'a pas été vérifié. */
  stored: StoredReminder | null | undefined;
  /** Une activation est en cours, sur cet écran ou un autre. */
  busy: boolean;
};

export const INITIAL_REMINDER_STATE: ReminderState = {
  availability: null,
  stored: undefined,
  busy: false,
};

let state = INITIAL_REMINDER_STATE;
const listeners = new Set<() => void>();

export function getReminderState(): ReminderState {
  return state;
}

export function subscribeToReminderState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function patchReminderState(patch: Partial<ReminderState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => {
    listener();
  });
}

/** Enregistre le rappel de l'appareil (`null` : l'oublie) et prévient les écrans. */
export function storeReminder(stored: StoredReminder | null): void {
  if (stored) saveReminder(stored);
  else clearReminder();
  patchReminderState({ stored });
}
