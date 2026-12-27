"use node";

import { v } from "convex/values";
import webPush from "web-push";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";

/** Un rappel non délivré en 6 h ne vaut plus rien : la journée a avancé. */
const REMINDER_TTL_SECONDS = 6 * 60 * 60;
/** Une connexion qui pend retiendrait tout le lot. */
const SEND_TIMEOUT_MS = 10_000;
/** Garde-fou d'un passage du cron : 20 lots de 100 au plus. */
const MAX_BATCHES = 20;
const GONE_STATUSES = new Set([404, 410]);

/**
 * Passage du cron (#194) : réserve les rappels dus, les envoie, puis supprime
 * les abonnements que le service de push refuse. Sans clés VAPID (dev,
 * preview), rien ne part et rien ne lève ; personne ne peut d'ailleurs s'y
 * abonner, le client n'ayant pas de clé publique.
 */
export const sendDueReminders = internalAction({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT ?? "mailto:support@geodoku.app";
    if (!publicKey || !privateKey) {
      console.log("[push] clés VAPID absentes, aucun rappel envoyé");
      return null;
    }
    webPush.setVapidDetails(subject, publicKey, privateKey);

    for (let batch = 0; batch < MAX_BATCHES; batch++) {
      const { sends, more } = await ctx.runMutation(
        internal.push.claimDueReminders,
        {},
      );
      const outcomes = await Promise.all(
        sends.map(async (send) => {
          try {
            await webPush.sendNotification(
              {
                endpoint: send.endpoint,
                keys: { p256dh: send.p256dh, auth: send.auth },
              },
              send.payload,
              {
                TTL: REMINDER_TTL_SECONDS,
                topic: "daily-reminder",
                timeout: SEND_TIMEOUT_MS,
              },
            );
            return { endpoint: send.endpoint, status: "sent" as const };
          } catch (error) {
            const statusCode =
              error instanceof webPush.WebPushError ? error.statusCode : 0;
            if (!GONE_STATUSES.has(statusCode)) {
              console.error(`[push] envoi refusé (${statusCode})`);
            }
            return {
              endpoint: send.endpoint,
              status: GONE_STATUSES.has(statusCode)
                ? ("gone" as const)
                : ("failed" as const),
            };
          }
        }),
      );
      if (outcomes.length > 0) {
        await ctx.runMutation(internal.push.recordReminderResults, {
          sent: outcomes.filter((o) => o.status === "sent").length,
          // Une adresse refusée compte dans les abonnements expirés, pas ici.
          failed: outcomes.filter((o) => o.status === "failed").length,
          goneEndpoints: outcomes
            .filter((o) => o.status === "gone")
            .map((o) => o.endpoint),
        });
      }
      if (!more) break;
    }
    return null;
  },
});
