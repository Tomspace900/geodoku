// @vitest-environment edge-runtime
/// <reference types="vite/client" />

import rateLimiterTest from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { describe, expect, it, vi } from "vitest";
import { getGridNumberForDate } from "../src/features/game/logic/gridIssue";
import { api, internal } from "./_generated/api";
import { daysAgoUTC, todayUTC } from "./lib/dates";
import { MAX_MISSED_REMINDERS } from "./push";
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

  it("met à jour l'abonnement existant au lieu d'en créer un second", async () => {
    const backend = createBackend();
    await subscribe(backend);
    await subscribe(backend);
    const count = await backend.run(
      async (ctx) => (await ctx.db.query("pushSubscriptions").collect()).length,
    );
    expect(count).toBe(1);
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

  it("supprime l'abonnement après 14 rappels sans partie finie", async () => {
    const backend = createBackend();
    await seedGrid(backend, todayUTC());
    await subscribe(backend);
    await backend.run(async (ctx) => {
      const row = await ctx.db.query("pushSubscriptions").first();
      if (row) {
        await ctx.db.patch(row._id, {
          missedCount: MAX_MISSED_REMINDERS,
          nextSendAt: Date.now() - 1,
        });
      }
    });
    await backend.mutation(internal.push.claimDueReminders, {});
    const remaining = await backend.run((ctx) =>
      ctx.db.query("pushSubscriptions").collect(),
    );
    expect(remaining).toEqual([]);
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
  it("remet à zéro les rappels sans partie", async () => {
    const backend = createBackend();
    await subscribe(backend);
    await backend.run(async (ctx) => {
      const row = await ctx.db.query("pushSubscriptions").first();
      if (row) await ctx.db.patch(row._id, { missedCount: 5 });
    });
    await backend.mutation(api.push.markFinished, {
      endpoint: ENDPOINT,
      date: todayUTC(),
      locale: "fr",
      timeZone: "Europe/Paris",
    });
    const row = await backend.run((ctx) =>
      ctx.db.query("pushSubscriptions").first(),
    );
    expect(row?.missedCount).toBe(0);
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
