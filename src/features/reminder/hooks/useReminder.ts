import { useMutation, useQuery } from "convex/react";
import { useEffect, useSyncExternalStore } from "react";
import { useAnalytics } from "@/app/analytics";
import { getOrCreateClientId } from "@/features/game/logic/clientId";
import { currentDisplayMode } from "@/features/install/hooks/useInstallHelp";
import { isIos } from "@/features/install/logic/installGuide";
import { useLocale } from "@/i18n/LocaleContext";
import { api } from "../../../../convex/_generated/api";
import { DEFAULT_REMINDER_HOUR } from "../logic/reminderSchedule";
import {
  forgetReminderPrompted,
  loadReminder,
  markReminderPrompted,
  type StoredReminder,
} from "../logic/reminderStorage";
import {
  getReminderState,
  INITIAL_REMINDER_STATE,
  patchReminderState,
  storeReminder,
  subscribeToReminderState,
} from "../logic/reminderStore";
import {
  type ReminderAvailability,
  reminderAvailability,
} from "../logic/reminderSupport";
import { trackHourChange } from "../logic/trackHourChange";

export type ReminderSource = "result_screen" | "stats" | "first_open";

/**
 * Ce que l'écran montre du rappel (#194) :
 * - `hidden` : rien à proposer (pas de push, ou pas de clé VAPID sur ce
 *   déploiement, ou rendu sans navigateur) ;
 * - `needs_install` : iOS dans le navigateur, renvoi à l'installation ;
 * - `denied` : notifications refusées ;
 * - `off` / `on` : le rappel, coupé ou réglé à une heure.
 */
export type ReminderView =
  | { kind: "hidden" }
  | { kind: "needs_install" }
  | { kind: "denied" }
  | { kind: "off" }
  | { kind: "on"; hour: number };

/** `dismissed` : demande du système fermée sans réponse, rien n'est bloqué. */
export type EnableOutcome = "enabled" | "denied" | "dismissed" | "failed";

export function detectAvailability(): ReminderAvailability {
  return reminderAvailability({
    ios: isIos({
      userAgent: navigator.userAgent,
      maxTouchPoints: navigator.maxTouchPoints,
    }),
    displayMode: currentDisplayMode(),
    hasPush: "serviceWorker" in navigator && "PushManager" in window,
    permission:
      typeof Notification === "undefined" ? null : Notification.permission,
  });
}

export function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * `stored` vaut `undefined` tant que l'appareil n'a pas été vérifié : rien ne
 * s'affiche, et la proposition de l'app installée attend.
 */
function viewOf(
  vapidKey: string | null | undefined,
  availability: ReminderAvailability | null,
  stored: StoredReminder | null | undefined,
): ReminderView {
  if (
    !vapidKey ||
    availability === null ||
    availability === "unsupported" ||
    stored === undefined
  ) {
    return { kind: "hidden" };
  }
  if (availability === "needs_install") return { kind: "needs_install" };
  if (availability === "denied") return { kind: "denied" };
  return stored ? { kind: "on", hour: stored.hour } : { kind: "off" };
}

export function useReminder(source: ReminderSource) {
  const analytics = useAnalytics();
  const { locale } = useLocale();
  const vapidKey = useQuery(api.push.vapidPublicKey);
  const subscribe = useMutation(api.push.subscribe);
  const update = useMutation(api.push.update);
  const unsubscribe = useMutation(api.push.unsubscribe);
  const { stored, availability, busy } = useSyncExternalStore(
    subscribeToReminderState,
    getReminderState,
    () => INITIAL_REMINDER_STATE,
  );

  // Lu après le montage : le pré-rendu n'a ni navigateur ni stockage.
  // Le stockage ne suffit pas : l'appareil fait foi. Une app désinstallée puis
  // réinstallée sur Android garde le stockage de Chrome mais perd la
  // permission ; des notifications coupées dans les réglages aussi. Un
  // rappel que l'appareil ne recevrait plus est alors oublié (serveur
  // compris), et la proposition de l'app installée peut revenir.
  // Même chose quand le serveur a supprimé l'abonnement (refusé par le service
  // de push) : on le lui demande dès l'ouverture, sans quoi l'écran annoncerait
  // un rappel qui ne part plus. Vérification impossible (réseau, code non
  // chargé) ou hors ligne : on ne conclut rien, on garde ce que dit l'appareil.
  function checkDevice() {
    const availability = detectAvailability();
    const saved = loadReminder();
    if (!saved || availability === "needs_install") {
      patchReminderState({ availability, stored: saved });
      return;
    }
    patchReminderState({ availability });
    // Un autre abonnement a pu naître pendant la vérification : on le garde.
    const forget = () => {
      if (loadReminder()?.endpoint !== saved.endpoint) return;
      forgetReminderPrompted();
      storeReminder(null);
    };
    import("../pushClient")
      .then(({ hasPushSubscription }) => hasPushSubscription(saved.endpoint))
      .catch(() => null)
      .then((alive) => {
        if (alive === false) {
          forget();
          void unsubscribe({ endpoint: saved.endpoint }).catch(() => {});
          return;
        }
        // Relu : l'heure a pu changer pendant la vérification.
        const current = loadReminder();
        patchReminderState({ stored: current });
        if (alive === null || current?.endpoint !== saved.endpoint) return;
        void update({
          endpoint: current.endpoint,
          locale,
          timeZone: localTimeZone(),
          hour: current.hour,
        })
          .then((known) => {
            if (!known) forget();
          })
          .catch(() => {});
      });
  }

  // Au retour dans l'app aussi : le joueur revient peut-être des réglages du
  // téléphone, où il a autorisé ou coupé les notifications. Et quand il change
  // de langue, pour que le rappel suive.
  // biome-ignore lint/correctness/useExhaustiveDependencies: au montage et au changement de langue
  useEffect(() => {
    checkDevice();
    const onVisible = () => {
      if (document.visibilityState === "visible") checkDevice();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [locale]);

  /**
   * Le tap : la permission se demande en premier, sans rien attendre avant,
   * sans quoi iOS refuse de l'afficher.
   */
  async function enable(finishedDate: string | null): Promise<EnableOutcome> {
    if (!vapidKey) return "failed";
    patchReminderState({ busy: true });
    // Où l'activation s'arrête, pour voir une panne que le joueur est seul à
    // constater : le navigateur et son service de push, ou notre serveur.
    let failedAt: "push_service" | "server" = "push_service";
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        analytics.capture("reminder_permission_denied", { source, permission });
        patchReminderState({ availability: detectAvailability() });
        return permission === "denied" ? "denied" : "dismissed";
      }
      const { subscribeToPush } = await import("../pushClient");
      const keys = await subscribeToPush(vapidKey);
      const hour = DEFAULT_REMINDER_HOUR;
      failedAt = "server";
      const result = await subscribe({
        clientId: getOrCreateClientId(),
        ...keys,
        locale,
        timeZone: localTimeZone(),
        hour,
        finishedDate,
      });
      if (result !== "subscribed") {
        analytics.capture("reminder_enable_failed", { source, reason: result });
        return "failed";
      }
      const next: StoredReminder = {
        endpoint: keys.endpoint,
        hour,
        markedDate: finishedDate,
      };
      storeReminder(next);
      // Activé, d'où que ce soit : la bienvenue de l'app n'a plus à le proposer,
      // même s'il est coupé ensuite.
      markReminderPrompted();
      analytics.capture("reminder_enabled", { source, hour });
      return "enabled";
    } catch {
      analytics.capture("reminder_enable_failed", { source, reason: failedAt });
      return "failed";
    } finally {
      patchReminderState({ busy: false });
    }
  }

  async function changeHour(hour: number): Promise<void> {
    if (!stored) return;
    const next = { ...stored, hour };
    storeReminder(next);
    trackHourChange(stored.hour, hour, (props) =>
      analytics.capture("reminder_hour_changed", props),
    );
    try {
      const alive = await update({
        endpoint: stored.endpoint,
        locale,
        timeZone: localTimeZone(),
        hour,
      });
      if (!alive) {
        storeReminder(null);
      }
    } catch {
      // Hors ligne : l'heure affichée reste, le prochain réglage la renverra.
    }
  }

  async function disable(): Promise<void> {
    if (!stored) return;
    storeReminder(null);
    // Une réactivation attend la fin : le désabonnement du navigateur, encore en
    // cours, emporterait le nouvel abonnement. Le serveur, lui, peut attendre le
    // réseau : Convex lui enverra les demandes dans l'ordre.
    patchReminderState({ busy: true });
    analytics.capture("reminder_disabled", { source });
    void unsubscribe({ endpoint: stored.endpoint }).catch(() => {});
    await import("../pushClient")
      .then(({ unsubscribeFromPush }) => unsubscribeFromPush())
      .catch(() => {});
    patchReminderState({ busy: false });
  }

  return {
    view: viewOf(vapidKey, availability, stored),
    busy,
    enable,
    changeHour,
    disable,
  };
}
