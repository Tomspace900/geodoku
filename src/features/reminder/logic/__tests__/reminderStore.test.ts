// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadReminder } from "../reminderStorage";
import {
  getReminderState,
  storeReminder,
  subscribeToReminderState,
} from "../reminderStore";

const REMINDER = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc",
  hour: 12,
  markedDate: null,
};

describe("storeReminder", () => {
  beforeEach(() => {
    storeReminder(null);
  });

  it("prévient un écran ouvert avant la fin de l'activation", () => {
    const listener = vi.fn();
    subscribeToReminderState(listener);
    storeReminder(REMINDER);
    expect(listener).toHaveBeenCalledOnce();
  });

  it("donne le même rappel à tous les écrans", () => {
    storeReminder(REMINDER);
    expect(getReminderState().stored).toEqual(REMINDER);
  });

  it("garde le rappel sur l'appareil", () => {
    storeReminder(REMINDER);
    expect(loadReminder()).toEqual(REMINDER);
  });

  it("oublie le rappel sur l'appareil", () => {
    storeReminder(REMINDER);
    storeReminder(null);
    expect(loadReminder()).toBeNull();
  });
});
