// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEYS, safeSet } from "@/lib/storage";
import {
  closeDiscovery,
  discoveryPlan,
  loadDiscovery,
  markDiscoveryShown,
} from "../discoveryQuestion";

const TODAY = "2026-12-28";
const TOMORROW = "2026-12-29";

beforeEach(() => {
  localStorage.clear();
});

describe("discoveryPlan", () => {
  it("pose la question à qui ne l'a jamais vue", () => {
    expect(discoveryPlan(loadDiscovery(), TODAY)).toEqual({
      ask: true,
      shownToday: true,
    });
  });

  it("la garde le jour même tant qu'elle est sans réponse", () => {
    markDiscoveryShown(TODAY);
    expect(discoveryPlan(loadDiscovery(), TODAY).ask).toBe(true);
  });

  it("ne la repose pas le lendemain, même sans réponse", () => {
    markDiscoveryShown(TODAY);
    expect(discoveryPlan(loadDiscovery(), TOMORROW)).toEqual({
      ask: false,
      shownToday: false,
    });
  });

  it("ne la repose pas après une réponse, mais lui garde la journée", () => {
    markDiscoveryShown(TODAY);
    closeDiscovery(TODAY);
    expect(discoveryPlan(loadDiscovery(), TODAY)).toEqual({
      ask: false,
      shownToday: true,
    });
  });
});

describe("markDiscoveryShown", () => {
  it("ne compte qu'une fois plusieurs ouvertures de la modale", () => {
    expect([TODAY, TODAY].map(markDiscoveryShown)).toEqual([true, false]);
  });
});

describe("loadDiscovery", () => {
  it("traite un stockage corrompu comme une question jamais posée", () => {
    safeSet(STORAGE_KEYS.discovery, "{oups");
    expect(loadDiscovery()).toBeNull();
  });
});
