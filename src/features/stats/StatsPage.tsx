import { useQuery } from "convex/react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import AppFooter from "@/app/AppFooter";
import { useAnalytics } from "@/app/analytics";
import { BackLink } from "@/components/editorial/BackLink";
import { DisplayHeader } from "@/components/editorial/DisplayHeader";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/features/account/AccountContext";
import { AccountDialog } from "@/features/account/components/AccountDialog";
import { AccountDrawer } from "@/features/account/components/AccountDrawer";
import { forgetGoogleSignIn } from "@/features/account/logic/googleSignIn";
import { wantsAccountDialog } from "@/features/account/logic/openAccount";
import { isDailyGameFinished } from "@/features/archive/logic/dailyGate";
import { loadHistory } from "@/features/game/logic/history";
import { loadPersistedGame } from "@/features/game/logic/persistence";
import { ReminderSettings } from "@/features/reminder/components/ReminderSettings";
import { reminderThemes } from "@/features/reminder/logic/reminderMessage";
import { rememberReminderThemes } from "@/features/reminder/logic/reminderStorage";
import { useLocale } from "@/i18n/LocaleContext";
import { api } from "../../../convex/_generated/api";
import { AccountLine } from "./components/AccountLine";
import { AccountTitle } from "./components/AccountTitle";
import { DayDrawer } from "./components/DayDrawer";
import { EmptyStats } from "./components/EmptyStats";
import { InviteCard } from "./components/InviteCard";
import { LeaguesTeaser } from "./components/LeaguesTeaser";
import { PaletteBar } from "./components/PaletteBar";
import { RecentDaysChart } from "./components/RecentDaysChart";
import { StatsSection } from "./components/StatsSection";
import { StatTiles } from "./components/StatTiles";
import { ThemeSummary } from "./components/ThemeSummary";
import { ThemesDrawer } from "./components/ThemesDrawer";
import { useStatsResults } from "./hooks/useStatsResults";
import { type StatsDetail, useStatsVisit } from "./hooks/useStatsVisit";
import {
  computeMyStats,
  type DayResult,
  type PlayedGame,
  recentDays,
} from "./logic/myStats";

/** Retour de Google annulé : la fenêtre du compte se rouvre au choix. */
const ACCOUNT_PARAM = "compte";

function StatsSkeleton() {
  const { t } = useLocale();
  return (
    <output aria-busy="true" className="grid grid-cols-2 gap-2">
      <span className="sr-only">{t("ui.loading")}</span>
      {Array.from({ length: 4 }, (_, index) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: quatre cases fixes
          key={index}
          className="h-[84px] animate-pulse rounded-xl bg-surface-low"
        />
      ))}
    </output>
  );
}

function StatsBody({
  games,
  footer,
  onDetailOpened,
}: {
  games: readonly PlayedGame[] | undefined;
  footer: ReactNode;
  onDetailOpened: (detail: StatsDetail) => void;
}) {
  const { t } = useLocale();
  const data = useStatsResults(games);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [themesOpen, setThemesOpen] = useState(false);
  // Garde de l'archive : on ne propose de rejouer qu'une fois le jour fini.
  const replayAllowed = useMemo(
    () =>
      data.status === "ready" &&
      isDailyGameFinished(loadPersistedGame(), data.today),
    [data],
  );

  const stats = data.status === "ready" ? computeMyStats(data.results) : null;
  // Le texte du rappel (#194) s'appuie sur les thématiques : gardées pour le
  // prochain envoi au serveur, si l'appareil est abonné.
  const rankedThemes = stats?.themes;
  useEffect(() => {
    if (rankedThemes) rememberReminderThemes(reminderThemes(rankedThemes));
  }, [rankedThemes]);

  if (data.status === "loading" || !stats) return <StatsSkeleton />;
  if (stats.played === 0) {
    return (
      <div className="flex flex-col gap-8">
        <EmptyStats />
        {footer}
      </div>
    );
  }
  const recent = recentDays(data.results, data.today);
  const byDate = new Map<string, DayResult>(
    data.results.map((result) => [result.date, result]),
  );
  const lastPlayed = [...recent.days]
    .reverse()
    .find((day) => day.kind !== "none")?.date;
  const openDay = (date: string) => {
    if (selectedDay === null) onDetailOpened("day");
    setSelectedDay(date);
  };
  const openThemes = () => {
    onDetailOpened("themes");
    setThemesOpen(true);
  };

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12">
        <div className="flex flex-col gap-8">
          <StatTiles stats={stats} />
          <StatsSection title={t("stats.palette")}>
            <PaletteBar stats={stats} />
          </StatsSection>
        </div>
        <div className="flex flex-col gap-8">
          <StatsSection
            title={t("stats.recent")}
            onOpen={lastPlayed ? () => openDay(lastPlayed) : undefined}
          >
            <RecentDaysChart
              recent={recent}
              selected={null}
              onSelect={openDay}
            />
          </StatsSection>
          <ThemeSummary themes={stats.themes} onOpen={openThemes} />
        </div>
      </div>
      <ReminderSettings finishedDate={replayAllowed ? data.today : null} />
      {footer}
      <DayDrawer
        open={selectedDay !== null}
        recent={recent}
        results={byDate}
        selected={selectedDay}
        onSelect={setSelectedDay}
        onClose={() => setSelectedDay(null)}
        today={data.today}
        replayAllowed={replayAllowed}
      />
      <ThemesDrawer
        open={themesOpen}
        themes={stats.themes}
        onClose={() => setThemesOpen(false)}
      />
    </div>
  );
}

/**
 * « Mes stats » (#155) : une page à part, avec son adresse. Sans compte,
 * calculée sur le journal de l'appareil (« Sur cet appareil »), avec
 * l'invitation ; connecté, sur les parties du compte, avec le joueur en titre.
 */
export function StatsPage() {
  const { t, localizedPath } = useLocale();
  const analytics = useAnalytics();
  const account = useAccount();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const signedIn = account.status === "signedIn";
  const accountGames = useQuery(api.account.myGames, signedIn ? {} : "skip");
  // Relu à chaque passage sans compte : une déconnexion ramène au journal.
  // biome-ignore lint/correctness/useExhaustiveDependencies: le statut déclenche la relecture
  const deviceGames = useMemo(() => loadHistory(), [account.status]);
  const games =
    account.status === "loading"
      ? undefined
      : signedIn
        ? (accountGames ?? undefined)
        : deviceGames;
  const profile = account.profile;
  const { detailOpened } = useStatsVisit(account.status);

  // Google annulé : retour au choix, sans message.
  useEffect(() => {
    if (params.get(ACCOUNT_PARAM) === null) return;
    forgetGoogleSignIn();
    setDialogOpen(true);
    setParams(
      (current) => {
        current.delete(ACCOUNT_PARAM);
        return current;
      },
      { replace: true },
    );
  }, [params, setParams]);

  const openAccount = (source: "title_link" | "invite_card" | "spotlight") => {
    analytics.capture("account_dialog_opened", { source });
    setDialogOpen(true);
  };

  // « Créer un compte » de l'annonce en jeu : la fenêtre s'ouvre à l'arrivée,
  // une fois sûr que le joueur n'a pas de compte. L'état est effacé aussitôt,
  // pour qu'un retour sur la page ne la rouvre pas.
  // biome-ignore lint/correctness/useExhaustiveDependencies: openAccount change à chaque rendu
  useEffect(() => {
    if (!wantsAccountDialog(location.state) || account.status === "loading") {
      return;
    }
    if (account.status === "anonymous") openAccount("spotlight");
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: null,
    });
  }, [location, account.status, navigate]);

  const footer =
    signedIn && profile ? (
      <div className="flex flex-col gap-8">
        <LeaguesTeaser />
        <AccountLine
          email={profile.email}
          onOpen={() => setAccountOpen(true)}
        />
      </div>
    ) : account.status === "anonymous" ? (
      <InviteCard onOpenAccount={() => openAccount("invite_card")} />
    ) : null;

  return (
    <div className="flex min-h-svh flex-col items-center bg-surface px-4 py-6">
      <div className="flex w-full max-w-2xl flex-1 flex-col gap-8 lg:max-w-5xl">
        <header className="flex flex-col gap-5">
          <BackLink to={localizedPath("/")} label={t("stats.backToGrid")} />
          {signedIn && profile?.pseudo ? (
            <AccountTitle pseudo={profile.pseudo} country={profile.country} />
          ) : (
            <DisplayHeader
              as="h1"
              size="lg"
              title={t("stats.title")}
              eyebrow={
                <span className="inline-flex flex-wrap items-center gap-x-1.5">
                  {t("stats.onThisDevice")}
                  {account.status === "anonymous" && (
                    <>
                      {" ·"}
                      <Button
                        type="button"
                        variant="ghost-label"
                        onClick={() => openAccount("title_link")}
                        className="text-brand hover:text-brand"
                      >
                        {t("stats.createAccountLink")}
                      </Button>
                    </>
                  )}
                </span>
              }
            />
          )}
        </header>
        <StatsBody
          games={games}
          footer={footer}
          onDetailOpened={detailOpened}
        />
      </div>
      <AppFooter className="mt-auto w-full shrink-0" />

      <AccountDialog open={dialogOpen} onOpenChange={setDialogOpen} />
      {signedIn && profile && (
        <AccountDrawer
          open={accountOpen}
          profile={profile}
          gamesCount={accountGames?.length ?? 0}
          onClose={() => setAccountOpen(false)}
        />
      )}
    </div>
  );
}
