import { ConvexError, v } from "convex/values";
import { getGridNumberForDate } from "../src/features/game/logic/gridIssue";
import { buildReminder } from "../src/features/reminder/logic/reminderMessage";
import {
  isReminderHour,
  isValidTimeZone,
  localDateAt,
  nextReminderAt,
} from "../src/features/reminder/logic/reminderSchedule";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internalMutation, mutation, query } from "./_generated/server";
import { assertCanonicalDate, assertClientId } from "./gameWriteValidation";
import { addHealthCounts, recordRateLimited } from "./health";
import { daysAgoUTC, todayUTC } from "./lib/dates";
import { rateLimiter } from "./rateLimit";

const reminderLocaleValidator = v.union(v.literal("fr"), v.literal("en"));

/**
 * Rappel quotidien (#194). Un abonnement push par appareil, identifié par
 * l'adresse que le service de push a donnée au navigateur (`endpoint`), longue
 * et imprévisible : la connaître suffit pour régler ou couper son rappel.
 * Aucune query ne lit les abonnements.
 */

/** 14 rappels de suite sans partie finie : le joueur ne joue plus. */
export const MAX_MISSED_REMINDERS = 14;
const CLAIM_BATCH = 100;
/** Un rappel en retard de plus de 2 h (cron arrêté) ne part pas : mauvaise heure. */
const MAX_LATENESS_MS = 2 * 60 * 60 * 1000;
const MAX_KEY_LENGTH = 200;
const MAX_ENDPOINT_LENGTH = 1024;
const KEY_PATTERN = /^[A-Za-z0-9_-]+=*$/;

/**
 * Le serveur enverra une requête à cette adresse : seuls les services de push
 * des navigateurs sont acceptés (Google, Mozilla, Apple, Microsoft).
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];

function assertEndpoint(endpoint: string): void {
  if (endpoint.length > MAX_ENDPOINT_LENGTH) {
    throw new ConvexError("Invalid endpoint");
  }
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new ConvexError("Invalid endpoint");
  }
  if (
    url.protocol !== "https:" ||
    !PUSH_HOSTS.some((host) => host.test(url.hostname))
  ) {
    throw new ConvexError("Invalid endpoint");
  }
}

function assertKey(key: string): void {
  if (
    key.length < 16 ||
    key.length > MAX_KEY_LENGTH ||
    !KEY_PATTERN.test(key)
  ) {
    throw new ConvexError("Invalid key");
  }
}

function assertSchedule(timeZone: string, hour: number): void {
  if (!isValidTimeZone(timeZone)) throw new ConvexError("Invalid timeZone");
  if (!isReminderHour(hour)) throw new ConvexError("Invalid hour");
}

async function findSubscription(
  ctx: MutationCtx,
  endpoint: string,
): Promise<Doc<"pushSubscriptions"> | null> {
  return ctx.db
    .query("pushSubscriptions")
    .withIndex("by_endpoint", (q) => q.eq("endpoint", endpoint))
    .unique();
}

/** Clé publique VAPID du déploiement ; `null` tant qu'elle n'est pas posée. */
export const vapidPublicKey = query({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async () => process.env.VAPID_PUBLIC_KEY ?? null,
});

/**
 * Abonne l'appareil, ou met à jour son abonnement. Appelé juste après une
 * partie finie : `finishedDate` évite un rappel le jour même.
 */
export const subscribe = mutation({
  args: {
    clientId: v.string(),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    locale: reminderLocaleValidator,
    timeZone: v.string(),
    hour: v.number(),
    finishedDate: v.union(v.string(), v.null()),
  },
  returns: v.union(v.literal("subscribed"), v.literal("rate_limited")),
  handler: async (ctx, args) => {
    assertClientId(args.clientId);
    assertEndpoint(args.endpoint);
    assertKey(args.p256dh);
    assertKey(args.auth);
    assertSchedule(args.timeZone, args.hour);
    if (args.finishedDate !== null) assertCanonicalDate(args.finishedDate);

    const fields = {
      p256dh: args.p256dh,
      auth: args.auth,
      locale: args.locale,
      timeZone: args.timeZone,
      hour: args.hour,
      nextSendAt: nextReminderAt(Date.now(), args.timeZone, args.hour),
      ...(args.finishedDate !== null && {
        lastFinishedDate: args.finishedDate,
      }),
    };
    const existing = await findSubscription(ctx, args.endpoint);
    if (existing) {
      await ctx.db.patch(existing._id, fields);
      return "subscribed";
    }
    const limit = await rateLimiter.limit(ctx, "pushSubscribe", {
      key: args.clientId,
    });
    if (!limit.ok) {
      await recordRateLimited(ctx);
      return "rate_limited";
    }
    await ctx.db.insert("pushSubscriptions", {
      endpoint: args.endpoint,
      missedCount: 0,
      ...fields,
    });
    return "subscribed";
  },
});

/**
 * Nouvelle heure, langue ou fuseau. Appelée aussi à chaque ouverture, pour
 * savoir si l'abonnement existe encore (`false` sinon) : elle n'écrit alors rien
 * et ne décale pas un rappel sur le point de partir.
 */
export const update = mutation({
  args: {
    endpoint: v.string(),
    locale: reminderLocaleValidator,
    timeZone: v.string(),
    hour: v.number(),
  },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    assertSchedule(args.timeZone, args.hour);
    const existing = await findSubscription(ctx, args.endpoint);
    if (!existing) return false;
    const rescheduled =
      existing.timeZone !== args.timeZone || existing.hour !== args.hour;
    if (!rescheduled && existing.locale === args.locale) return true;
    await ctx.db.patch(existing._id, {
      locale: args.locale,
      timeZone: args.timeZone,
      hour: args.hour,
      ...(rescheduled && {
        nextSendAt: nextReminderAt(Date.now(), args.timeZone, args.hour),
      }),
    });
    return true;
  },
});

export const unsubscribe = mutation({
  args: { endpoint: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const existing = await findSubscription(ctx, args.endpoint);
    if (existing) await ctx.db.delete(existing._id);
    return null;
  },
});

/**
 * La grille du jour est finie sur cet appareil : pas de rappel aujourd'hui,
 * et le compte des rappels sans partie repart de zéro. Langue et fuseau suivent
 * l'appareil.
 * Rend `false` si l'abonnement n'existe plus (supprimé par le serveur).
 */
export const markFinished = mutation({
  args: {
    endpoint: v.string(),
    date: v.string(),
    locale: reminderLocaleValidator,
    timeZone: v.string(),
  },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    assertCanonicalDate(args.date);
    if (!isValidTimeZone(args.timeZone)) {
      throw new ConvexError("Invalid timeZone");
    }
    // Une partie finie juste avant minuit UTC arrive parfois après.
    if (args.date !== todayUTC() && args.date !== daysAgoUTC(1)) {
      throw new ConvexError("Invalid date");
    }
    const existing = await findSubscription(ctx, args.endpoint);
    if (!existing) return false;
    const lastFinishedDate =
      existing.lastFinishedDate && existing.lastFinishedDate > args.date
        ? existing.lastFinishedDate
        : args.date;
    // Langue changée, ou joueur en voyage : le rappel suit l'appareil.
    const moved = existing.timeZone !== args.timeZone;
    await ctx.db.patch(existing._id, {
      lastFinishedDate,
      missedCount: 0,
      locale: args.locale,
      timeZone: args.timeZone,
      ...(moved && {
        nextSendAt: nextReminderAt(Date.now(), args.timeZone, existing.hour),
      }),
    });
    return true;
  },
});

const reminderSendValidator = v.object({
  endpoint: v.string(),
  p256dh: v.string(),
  auth: v.string(),
  payload: v.string(),
});

/**
 * Réserve les rappels dus : `nextSendAt` avance dans la même transaction que
 * la lecture, si bien qu'un rappel ne part jamais deux fois, même si deux
 * passages du cron se chevauchent. Un appareil qui a fini la grille du jour
 * (`lastFinishedDate`, la grille changeant à minuit UTC) ne reçoit rien.
 */
export const claimDueReminders = internalMutation({
  args: {},
  returns: v.object({
    sends: v.array(reminderSendValidator),
    more: v.boolean(),
  }),
  handler: async (ctx) => {
    const now = Date.now();
    const due = await ctx.db
      .query("pushSubscriptions")
      .withIndex("by_next_send_at", (q) => q.lte("nextSendAt", now))
      .take(CLAIM_BATCH);
    if (due.length === 0) return { sends: [], more: false };

    const today = todayUTC();
    const grid = await ctx.db
      .query("grids")
      .withIndex("by_date", (q) => q.eq("date", today))
      .unique();
    const gridNumber = grid ? getGridNumberForDate(grid.date) : null;

    const sends: Array<typeof reminderSendValidator.type> = [];
    let expired = 0;
    for (const subscription of due) {
      const nextSendAt = nextReminderAt(
        now,
        subscription.timeZone,
        subscription.hour,
      );
      if (
        subscription.lastFinishedDate === today ||
        gridNumber === null ||
        now - subscription.nextSendAt > MAX_LATENESS_MS
      ) {
        await ctx.db.patch(subscription._id, { nextSendAt });
        continue;
      }
      if (subscription.missedCount >= MAX_MISSED_REMINDERS) {
        await ctx.db.delete(subscription._id);
        expired += 1;
        continue;
      }
      const { template, title, body } = buildReminder(subscription.locale, {
        // L'heure prévue, pas celle du cron : à 23 h, il passe parfois minuit.
        localDate: localDateAt(subscription.nextSendAt, subscription.timeZone),
        gridNumber,
      });
      await ctx.db.patch(subscription._id, {
        nextSendAt,
        missedCount: subscription.missedCount + 1,
      });
      sends.push({
        endpoint: subscription.endpoint,
        p256dh: subscription.p256dh,
        auth: subscription.auth,
        payload: JSON.stringify({
          title,
          body,
          url: `/${subscription.locale}?from=reminder&template=${template}`,
        }),
      });
    }
    if (expired > 0) {
      await addHealthCounts(ctx, { subscriptionsExpired: expired });
    }
    return { sends, more: due.length === CLAIM_BATCH };
  },
});

/** Bilan d'un envoi : une adresse refusée (404, 410) ne servira plus. */
export const recordReminderResults = internalMutation({
  args: {
    sent: v.number(),
    failed: v.number(),
    goneEndpoints: v.array(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    let expired = 0;
    for (const endpoint of args.goneEndpoints) {
      const existing = await findSubscription(ctx, endpoint);
      if (existing) {
        await ctx.db.delete(existing._id);
        expired += 1;
      }
    }
    await addHealthCounts(ctx, {
      remindersSent: args.sent,
      remindersFailed: args.failed,
      subscriptionsExpired: expired,
    });
    return null;
  },
});
