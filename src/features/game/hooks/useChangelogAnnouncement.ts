import { useEffect, useRef, useState } from "react";
import { useAnalytics } from "@/app/analytics";
import { useAccount } from "@/features/account/AccountContext";
import { useInstallGuide } from "@/features/install/hooks/useInstallHelp";
import {
  type ChangelogEntry,
  getPendingAnnouncement,
} from "@/features/legal/logic/changelog";
import { STORAGE_KEYS, safeGet, safeSet } from "@/lib/storage";
import { hasPlayedBefore } from "../logic/returningPlayer";

export type AnnouncementCloseAction = "dismiss" | "cta" | "account" | "target";

function resolveInitialAnnouncement(): ChangelogEntry | null {
  if (typeof window === "undefined") return null;
  return getPendingAnnouncement({
    seenVersion: safeGet(STORAGE_KEYS.changelogSeen),
  });
}

export function useChangelogAnnouncement(enabled: boolean) {
  const analytics = useAnalytics();
  const [pending, setPending] = useState<ChangelogEntry | null>(
    resolveInitialAnnouncement,
  );
  const shownCapturedRef = useRef(false);
  const accountStatus = useAccount().status;

  // Une annonce qui invite à créer un compte attend de savoir que le joueur
  // n'en a pas, et ne s'affiche jamais à un joueur connecté.
  const announcement = pending?.announcement;
  const waitsForAnonymous =
    announcement?.kind === "spotlight" &&
    announcement.accountCtaLabel !== undefined &&
    accountStatus !== "anonymous";
  // Rien à installer sur ordinateur, dans l'app installée, ni depuis le
  // navigateur intégré d'une autre app.
  const installGuide = useInstallGuide();
  const [returning] = useState(hasPlayedBefore);
  const cannotInstall =
    announcement?.kind === "install" &&
    (installGuide === null || installGuide === "in_app" || !returning);
  const active =
    enabled && !waitsForAnonymous && !cannotInstall ? pending : null;

  useEffect(() => {
    if (!active?.announcement || shownCapturedRef.current) return;
    shownCapturedRef.current = true;
    analytics.capture("changelog_announcement_shown", {
      version: active.version,
      kind: active.announcement.kind,
    });
  }, [active, analytics]);

  function dismiss(action: AnnouncementCloseAction) {
    if (!pending) return;
    safeSet(STORAGE_KEYS.changelogSeen, pending.version);
    if (pending.announcement) {
      analytics.capture("changelog_announcement_closed", {
        version: pending.version,
        kind: pending.announcement.kind,
        action,
      });
    }
    setPending(null);
  }

  return { active, dismiss };
}
