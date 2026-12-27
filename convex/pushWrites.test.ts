// @vitest-environment edge-runtime
/// <reference types="vite/client" />

import rateLimiterTest from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { describe, expect, it, vi } from "vitest";
import { getGridNumberForDate } from "../src/features/game/logic/gridIssue";
import { api, internal } from "./_generated/api";
import { daysAgoUTC, todayUTC } from "./lib/dates";
import schema from "./schema";

const modules = import.meta.glob([
  "./**/*.ts",
  "!./**/*.test.ts",
  "!./**/__tests__/**",
]);

function createBackend() {
  const backend = convexTest(schema, modules);
  rateLimiterTest.register(backend);
  return backend;
}

type Backend = ReturnType<typeof createBackend>;

const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc123";
const KEYS = {
  p256dh:
    "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
  auth: "tBHItJI5svbpez7KI4CCXg",
};

async function seedGrid(
  backend: Backend,
  date: string,
  rows = ["continent_asia", "continent_africa", "continent_europe"],
  cols = ["water_landlocked", "flag_has_star", "density_high"],
): Promise<void> {
  await backend.run(async (ctx) => {
    const candidateId = await ctx.db.insert("gridCandidates", {
      rows,
      cols,
      metadata: {
        seedConstraint: rows[0],
        constraintIds: [],
        categories: [],
        avgCellSize: 2,
        minCellSize: 1,
        countryPool: [],
      },
      status: "used",
    });
    await ctx.db.insert("grids", {
      date,
      rows,
      cols,
      countryPool: [],
      candidateId,
    });
  });
}

async function subscribe(
  backend: Backend,
  overrides: { endpoint?: string; finishedDate?: string | null } = {},
) {
  return backend.mutation(api.push.subscribe, {
    clientId: "client-0001",
    endpoint: overrides.endpoint ?? ENDPOINT,
    ...KEYS,
    locale: "fr",
    timeZone: "Europe/Paris",
    hour: 14,
    finishedDate: overrides.finishedDate ?? null,
  });
}

/** Rend l'abonnement dû maintenant, comme si son heure venait de passer. */
async function makeDue(backend: Backend): Promise<void> {
  await backend.run(async (ctx) => {
    const rows = await ctx.db.query("pushSubscriptions").collect();
    await Promise.all(
      rows.map((row) => ctx.db.patch(row._id, { nextSendAt: Date.now() - 1 })),
    );
  });
}

describe("push.subscribe", () => {
  it("refuse une adresse qui n'est pas celle d'un service de push", async () => {
    const backend = createBackend();
    await expect(
      subscribe(backend, { endpoint: "https://example.com/hook" }),
    ).rejects.toThrow("Invalid endpoint");
  });

  it("refuse un port inattendu sur l'hôte d'un service de push", async () => {
    const backend = createBackend();
    await expect(
      subscribe(backend, { endpoint: "https://fcm.googleapis.com:22/abc" }),
    ).rejects.toThrow("Invalid endpoint");
  });

  it("refuse une partie finie dans le futur", async () => {
    const backend = createBackend();
    await expect(
      subscribe(backend, { finishedDate: "2099-01-01" }),
    ).rejects.toThrow("Invalid date");
  });

  it("refuse une clé qui n'a pas la bonne longueur", async () => {
    const backend = createBackend();
    await expect(
      backend.mutation(api.push.subscribe, {
        clientId: "client-0001",
        endpoint: ENDPOINT,
        ...KEYS,
        auth: "trop-court-pour-etre-1",
        p256dh: KEYS.p256dh.slice(0, 40),
        locale: "fr",
        timeZone: "Europe/Paris",
        hour: 14,
        finishedDate: null,
      }),
    ).rejects.toThrow("Invalid key");
  });

  it("met à jour l'abonnement existant au lieu d'en créer un second", async () => {
    const backend = createBackend();
    await subscribe(backend);
    await subscribe(backend);
    const count = await backend.run(
      async (ctx) => (await ctx.db.query("pushSubscriptions").collect()).length,
    );
    expect(count).toBe(1);
  });

  it("laisse couper et réactiver le rappel plusieurs fois de suite", async () => {
    const backend = createBackend();
    const results: string[] = [];
    for (let i = 0; i < 10; i++) {
      results.push(await subscribe(backend));
      await backend.mutation(api.push.unsubscribe, { endpoint: ENDPOINT });
    }
    expect(new Set(results)).toEqual(new Set(["subscribed"]));
  });
});

describe("push.claimDueReminders", () => {
  it("envoie un rappel dû, texte compris", async () => {
    const backend = createBackend();
    await seedGrid(backend, todayUTC());
    await subscribe(backend);
    await makeDue(backend);
    const { sends } = await backend.mutation(
      internal.push.claimDueReminders,
      {},
    );
    expect(JSON.parse(sends[0].payload)).toMatchObject({
      body: `La grille #${getGridNumberForDate(todayUTC())} t'attend`,
      url: expect.stringMatching(/^\/fr\?from=reminder&template=/),
    });
  });

  it("n'envoie rien quand la grille du jour est finie", async () => {
    const backend = createBackend();
    await seedGrid(backend, todayUTC());
    await subscribe(backend, { finishedDate: todayUTC() });
    await makeDue(backend);
    const { sends } = await backend.mutation(
      internal.push.claimDueReminders,
      {},
    );
    expect(sends).toEqual([]);
  });

  it("n'envoie pas deux fois le même rappel", async () => {
    const backend = createBackend();
    await seedGrid(backend, todayUTC());
    await subscribe(backend, { finishedDate: daysAgoUTC(1) });
    await makeDue(backend);
    await backend.mutation(internal.push.claimDueReminders, {});
    const second = await backend.mutation(internal.push.claimDueReminders, {});
    expect(second.sends).toEqual([]);
  });

  it("n'envoie pas un rappel en retard de plus de deux heures", async () => {
    const backend = createBackend();
    await seedGrid(backend, todayUTC());
    await subscribe(backend);
    await backend.run(async (ctx) => {
      const row = await ctx.db.query("pushSubscriptions").first();
      const nextSendAt = Date.now() - 3 * 60 * 60 * 1000;
      if (row) await ctx.db.patch(row._id, { nextSendAt });
    });
    const { sends } = await backend.mutation(
      internal.push.claimDueReminders,
      {},
    );
    expect(sends).toEqual([]);
  });

  it("garde la date locale prévue quand le cron passe après minuit", async () => {
    vi.useFakeTimers();
    try {
      // 23 h à New York le 24 décembre ; le cron passe à minuit et quart.
      const scheduled = Date.UTC(2027, 11, 25, 4);
      vi.setSystemTime(scheduled + 75 * 60 * 1000);
      const backend = createBackend();
      await seedGrid(backend, "2027-12-25");
      await subscribe(backend);
      await backend.run(async (ctx) => {
        const row = await ctx.db.query("pushSubscriptions").first();
        if (row) {
          await ctx.db.patch(row._id, {
            timeZone: "America/New_York",
            nextSendAt: scheduled,
          });
        }
      });
      const { sends } = await backend.mutation(
        internal.push.claimDueReminders,
        {},
      );
      expect(JSON.parse(sends[0].payload).title).not.toBe("Joyeux Noël\u00A0!");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("push.update", () => {
  const SETTINGS = {
    endpoint: ENDPOINT,
    locale: "fr" as const,
    timeZone: "Europe/Paris",
    hour: 14,
  };

  async function nextSendAt(backend: Backend) {
    return backend.run(
      async (ctx) =>
        (await ctx.db.query("pushSubscriptions").first())?.nextSendAt,
    );
  }

  it("ne décale pas le prochain rappel quand rien ne change", async () => {
    const backend = createBackend();
    await subscribe(backend);
    await makeDue(backend);
    const before = await nextSendAt(backend);
    await backend.mutation(api.push.update, SETTINGS);
    expect(await nextSendAt(backend)).toBe(before);
  });

  it("recalcule le prochain rappel à la nouvelle heure", async () => {
    const backend = createBackend();
    await subscribe(backend);
    await makeDue(backend);
    await backend.mutation(api.push.update, { ...SETTINGS, hour: 15 });
    expect(await nextSendAt(backend)).toBeGreaterThan(Date.now());
  });

  it("dit au client que l'abonnement n'existe plus", async () => {
    const backend = createBackend();
    expect(await backend.mutation(api.push.update, SETTINGS)).toBe(false);
  });
});

describe("push.markFinished", () => {
  it("retient le rappel du jour", async () => {
    const backend = createBackend();
    await seedGrid(backend, todayUTC());
    await subscribe(backend);
    await makeDue(backend);
    await backend.mutation(api.push.markFinished, {
      endpoint: ENDPOINT,
      date: todayUTC(),
      locale: "fr",
      timeZone: "Europe/Paris",
    });
    const { sends } = await backend.mutation(
      internal.push.claimDueReminders,
      {},
    );
    expect(sends).toEqual([]);
  });

  it("dit au client que l'abonnement n'existe plus", async () => {
    const backend = createBackend();
    expect(
      await backend.mutation(api.push.markFinished, {
        endpoint: ENDPOINT,
        date: todayUTC(),
        locale: "fr",
        timeZone: "Europe/Paris",
      }),
    ).toBe(false);
  });
});
