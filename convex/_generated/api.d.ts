/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as accountErasure from "../accountErasure.js";
import type * as adminGridOperations from "../adminGridOperations.js";
import type * as adminReadModel from "../adminReadModel.js";
import type * as adminToken from "../adminToken.js";
import type * as alerts from "../alerts.js";
import type * as auth from "../auth.js";
import type * as authEmail from "../authEmail.js";
import type * as cellKeys from "../cellKeys.js";
import type * as cellStats from "../cellStats.js";
import type * as crons from "../crons.js";
import type * as gameWriteValidation from "../gameWriteValidation.js";
import type * as games from "../games.js";
import type * as gridData from "../gridData.js";
import type * as gridGameplay from "../gridGameplay.js";
import type * as grids from "../grids.js";
import type * as health from "../health.js";
import type * as http from "../http.js";
import type * as lib_alertEmail from "../lib/alertEmail.js";
import type * as lib_cellMetrics from "../lib/cellMetrics.js";
import type * as lib_codeEmail from "../lib/codeEmail.js";
import type * as lib_dates from "../lib/dates.js";
import type * as lib_emailLayout from "../lib/emailLayout.js";
import type * as lib_gameStats from "../lib/gameStats.js";
import type * as lib_gridConstants from "../lib/gridConstants.js";
import type * as lib_gridContentCompatibility from "../lib/gridContentCompatibility.js";
import type * as lib_gridGenerator from "../lib/gridGenerator.js";
import type * as lib_gridScheduler from "../lib/gridScheduler.js";
import type * as lib_mailjet from "../lib/mailjet.js";
import type * as lib_poolReconciliation from "../lib/poolReconciliation.js";
import type * as poolOperations from "../poolOperations.js";
import type * as push from "../push.js";
import type * as pushSend from "../pushSend.js";
import type * as pushValidators from "../pushValidators.js";
import type * as rateLimit from "../rateLimit.js";
import type * as reportValidators from "../reportValidators.js";
import type * as reports from "../reports.js";
import type * as scheduling from "../scheduling.js";
import type * as seed from "../seed.js";
import type * as stats from "../stats.js";
import type * as wipe from "../wipe.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  accountErasure: typeof accountErasure;
  adminGridOperations: typeof adminGridOperations;
  adminReadModel: typeof adminReadModel;
  adminToken: typeof adminToken;
  alerts: typeof alerts;
  auth: typeof auth;
  authEmail: typeof authEmail;
  cellKeys: typeof cellKeys;
  cellStats: typeof cellStats;
  crons: typeof crons;
  gameWriteValidation: typeof gameWriteValidation;
  games: typeof games;
  gridData: typeof gridData;
  gridGameplay: typeof gridGameplay;
  grids: typeof grids;
  health: typeof health;
  http: typeof http;
  "lib/alertEmail": typeof lib_alertEmail;
  "lib/cellMetrics": typeof lib_cellMetrics;
  "lib/codeEmail": typeof lib_codeEmail;
  "lib/dates": typeof lib_dates;
  "lib/emailLayout": typeof lib_emailLayout;
  "lib/gameStats": typeof lib_gameStats;
  "lib/gridConstants": typeof lib_gridConstants;
  "lib/gridContentCompatibility": typeof lib_gridContentCompatibility;
  "lib/gridGenerator": typeof lib_gridGenerator;
  "lib/gridScheduler": typeof lib_gridScheduler;
  "lib/mailjet": typeof lib_mailjet;
  "lib/poolReconciliation": typeof lib_poolReconciliation;
  poolOperations: typeof poolOperations;
  push: typeof push;
  pushSend: typeof pushSend;
  pushValidators: typeof pushValidators;
  rateLimit: typeof rateLimit;
  reportValidators: typeof reportValidators;
  reports: typeof reports;
  scheduling: typeof scheduling;
  seed: typeof seed;
  stats: typeof stats;
  wipe: typeof wipe;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
};
