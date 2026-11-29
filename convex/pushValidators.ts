import { v } from "convex/values";

/** Validateurs du rappel quotidien (#194), partagés par le schéma et les fonctions. */

export const reminderTemplateValidator = v.union(
  v.literal("strong"),
  v.literal("weak"),
  v.literal("new_constraint"),
  v.literal("neutral"),
);

const themeShareValidator = v.object({ theme: v.string(), rate: v.number() });

/** Les deux meilleures thématiques du joueur et sa moins bonne, rien d'autre. */
export const reminderThemesValidator = v.object({
  strong: v.array(themeShareValidator),
  weak: v.union(themeShareValidator, v.null()),
});

export const reminderLocaleValidator = v.union(
  v.literal("fr"),
  v.literal("en"),
);
