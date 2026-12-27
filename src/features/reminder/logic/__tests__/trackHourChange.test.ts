import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOUR_CHANGE_SETTLE_MS, trackHourChange } from "../trackHourChange";

describe("trackHourChange", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("compte une rafale de taps pour un seul changement", () => {
    const capture = vi.fn();
    trackHourChange(12, 13, capture);
    trackHourChange(13, 14, capture);
    trackHourChange(14, 15, capture);
    vi.advanceTimersByTime(HOUR_CHANGE_SETTLE_MS);
    expect(capture.mock.calls).toEqual([[{ hour: 15, previous_hour: 12 }]]);
  });

  it("ignore un retour à l'heure de départ", () => {
    const capture = vi.fn();
    trackHourChange(12, 13, capture);
    trackHourChange(13, 12, capture);
    vi.advanceTimersByTime(HOUR_CHANGE_SETTLE_MS);
    expect(capture).not.toHaveBeenCalled();
  });

  it("repart de la dernière heure choisie au réglage suivant", () => {
    const capture = vi.fn();
    trackHourChange(12, 13, capture);
    vi.advanceTimersByTime(HOUR_CHANGE_SETTLE_MS);
    trackHourChange(13, 14, capture);
    vi.advanceTimersByTime(HOUR_CHANGE_SETTLE_MS);
    expect(capture).toHaveBeenLastCalledWith({ hour: 14, previous_hour: 13 });
  });
});
