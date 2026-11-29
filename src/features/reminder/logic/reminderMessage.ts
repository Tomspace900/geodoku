import { type Locale, translate } from "../../../i18n";
import { CONSTRAINT_BY_ID } from "../../game/logic/constraints";
import { type ThemeId, themeOf } from "../../stats/logic/themes";

/**
 * Texte du rappel quotidien (#194) : un petit moteur qui relie la grille du
 * jour au joueur. Module pur, appelé par Convex au moment de l'envoi.
 *
 * Ce que le serveur sait du joueur : ses deux meilleures thématiques et sa
 * moins bonne, avec leur part « du premier coup », calculées sur l'appareil
 * comme « Mes stats ». Rien d'autre. Jamais le nombre de joueurs.
 */

export const REMINDER_TEMPLATES = [
  "strong",
  "weak",
  "new_constraint",
  "neutral",
] as const;

export type ReminderTemplate = (typeof REMINDER_TEMPLATES)[number];

export type ThemeShare = { theme: ThemeId; rate: number };

export type ReminderThemes = {
  strong: ThemeShare[];
  weak: ThemeShare | null;
};

export type ReminderMessage =
  | { template: "strong"; theme: ThemeId; percent: number }
  | { template: "weak"; theme: ThemeId }
  | { template: "new_constraint"; constraintId: string }
  | { template: "neutral"; constraintIds: readonly string[] };

/** Une thématique « forte » qui ne l'est pas ne se vante pas. */
export const STRONG_MIN_RATE = 0.6;
/** Et une « faible » à plus d'une case sur deux n'appelle pas de revanche. */
export const WEAK_MAX_RATE = 0.5;
const STRONG_THEMES = 2;
const NEUTRAL_LABELS = 3;

/**
 * Ce que l'appareil envoie au serveur, depuis les thématiques classées de
 * « Mes stats » (meilleure part d'abord). Sans au moins une thématique classée,
 * rien : le moteur prendra le modèle neutre.
 */
export function reminderThemes(
  ranked: readonly { id: ThemeId; rate: number }[],
): ReminderThemes | null {
  if (ranked.length === 0) return null;
  const round = (rate: number) => Math.round(rate * 100) / 100;
  const strong = ranked
    .slice(0, STRONG_THEMES)
    .map((stat) => ({ theme: stat.id, rate: round(stat.rate) }));
  const last = ranked[ranked.length - 1];
  const weak =
    ranked.length > STRONG_THEMES
      ? { theme: last.id, rate: round(last.rate) }
      : null;
  return { strong, weak };
}

/**
 * Du plus personnel au plus neutre ; jamais le même modèle deux jours de
 * suite, la nouveauté d'un message s'usant vite. Seul le neutre peut se
 * répéter, quand rien d'autre ne s'applique.
 */
export function pickReminderMessage({
  rows,
  cols,
  newConstraintIds,
  themes,
  lastTemplate,
}: {
  rows: readonly string[];
  cols: readonly string[];
  newConstraintIds: readonly string[];
  themes: ReminderThemes | null;
  lastTemplate: ReminderTemplate | null;
}): ReminderMessage {
  // Une ligne, une colonne, une ligne… : le neutre cite les deux axes.
  const constraintIds = rows.flatMap((row, i) =>
    cols[i] === undefined ? [row] : [row, cols[i]],
  );
  const todayThemes = new Set(
    constraintIds.map(themeOf).filter((id): id is ThemeId => id !== null),
  );
  const candidates: ReminderMessage[] = [];

  const strong = themes?.strong.find(
    (share) => share.rate >= STRONG_MIN_RATE && todayThemes.has(share.theme),
  );
  if (strong) {
    candidates.push({
      template: "strong",
      theme: strong.theme,
      percent: Math.round(strong.rate * 100),
    });
  }
  const weak = themes?.weak;
  if (weak && weak.rate <= WEAK_MAX_RATE && todayThemes.has(weak.theme)) {
    candidates.push({ template: "weak", theme: weak.theme });
  }
  const fresh = newConstraintIds.find((id) => isKnownConstraint(id));
  if (fresh) {
    candidates.push({ template: "new_constraint", constraintId: fresh });
  }
  const neutral: ReminderMessage = {
    template: "neutral",
    constraintIds: constraintIds.filter(isKnownConstraint),
  };

  return (
    candidates.find((message) => message.template !== lastTemplate) ?? neutral
  );
}

function isKnownConstraint(id: string): boolean {
  return CONSTRAINT_BY_ID.has(id as never);
}

function constraintLabel(locale: Locale, id: string): string {
  const constraint = CONSTRAINT_BY_ID.get(id as never);
  return constraint ? translate(locale, constraint.labelKey) : id;
}

export type ReminderText = { title: string; body: string };

/**
 * Textes des notifications. Hors des catalogues de l'app : seul le serveur les
 * lit, ils n'ont rien à faire dans le chargement initial du jeu. Libellés des
 * thématiques et des contraintes repris de l'app, pour qu'ils restent les mêmes.
 */
const TEMPLATES = {
  fr: {
    strongTitle: "{theme} au programme",
    strongBody:
      "{percent}\u00A0% du premier coup chez toi. La grille t'attend.",
    weakTitle: "Revanche\u00A0?",
    weakBody: "{theme} au programme aujourd'hui.",
    newTitle: "Nouvelle contrainte aujourd'hui",
    neutralTitle: "La grille du jour est prête",
    neutralBody: "{constraints}…",
    neutralFallback: "Neuf cases, cinq vies.",
  },
  en: {
    strongTitle: "{theme} on today's grid",
    strongBody: "{percent}% first try for you. The grid is waiting.",
    weakTitle: "Rematch?",
    weakBody: "{theme} is on today's grid.",
    newTitle: "New constraint today",
    neutralTitle: "Today's grid is ready",
    neutralBody: "{constraints}…",
    neutralFallback: "Nine cells, five lives.",
  },
} as const satisfies Record<Locale, Record<string, string>>;

function fill(
  template: string,
  vars: Record<string, string | number> = {},
): string {
  return template.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ""));
}

export function formatReminder(
  locale: Locale,
  message: ReminderMessage,
): ReminderText {
  const texts = TEMPLATES[locale];
  switch (message.template) {
    case "strong": {
      const theme = translate(locale, `theme.${message.theme}`);
      return {
        title: fill(texts.strongTitle, { theme }),
        body: fill(texts.strongBody, {
          percent: message.percent,
        }),
      };
    }
    case "weak": {
      const theme = translate(locale, `theme.${message.theme}`);
      return {
        title: fill(texts.weakTitle),
        body: fill(texts.weakBody, { theme }),
      };
    }
    case "new_constraint":
      return {
        title: fill(texts.newTitle),
        body: constraintLabel(locale, message.constraintId),
      };
    case "neutral": {
      const labels = message.constraintIds
        .slice(0, NEUTRAL_LABELS)
        .map((id) => constraintLabel(locale, id));
      return {
        title: fill(texts.neutralTitle),
        body:
          labels.length > 0
            ? fill(texts.neutralBody, {
                constraints: labels.join(", "),
              })
            : fill(texts.neutralFallback),
      };
    }
  }
}
