<!-- convex-ai-start -->
This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read `convex/_generated/ai/guidelines.md` first** for important guidelines on how to correctly use Convex APIs and patterns. The file contains rules that override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running `npx convex ai-files install`.
<!-- convex-ai-end -->

# Geodoku — Guide du projet

## 1. Le projet en une page

Geodoku est un mini-jeu web quotidien inspiré de Wordle et du Sudoku, sur le thème de la géographie.

**Principe.** Chaque jour, une grille 3×3 est proposée à tous les joueurs. Chaque ligne et chaque colonne impose une contrainte géographique (ex: « Asie », « Enclavé », « Plus de 50M d'habitants », « Frontalier de la France »). Pour chacune des 9 cases, le joueur doit trouver un pays qui valide **simultanément** la contrainte de sa ligne et celle de sa colonne. Il dispose de **5 vies** et ne peut pas réutiliser deux fois le même pays. Une case dont tous les pays valides ont déjà été placés ailleurs devient **bloquée** (impossible à remplir) ; la partie se termine quand les vies tombent à zéro **ou** quand plus aucune case n'est remplissable.

**Le twist — rareté.** Plus le pays trouvé est rare (parmi les choix des autres joueurs de la journée), plus le tier de rareté est élevé (🟪 commun → 🟥 ultra). Un joueur qui remplit « Asie × Enclavé » avec « Bhoutan » obtient un meilleur tier qu'avec « Mongolie ».

**Score de fin — additif, en points (max 1000).** `computeScore` / `computeScoreBreakdown` dans [`scoreVariant.ts`](src/features/game/logic/scoreVariant.ts). Trois parts, additionnées :

- **Grille** : `50 × cases remplies` (max 450). L'anneau central — **cases uniquement, jamais les vies**.
- **Rareté** : cumulée, `Σ` sur les cases remplies, `50 ×` la fraction de rareté de chaque part — **plein dès qu'un pick est ultra** (part ≤ 0,1), puis décroissance linéaire jusqu'à 0 à `RARITY_ZERO_SHARE` (0,6) ; une case vide = 0, un pays très commun (≥ 0,6) = 0. Max 450 (grille tout-ultra).
- **Vies** : `20 × vies restantes` (max 100).

Barème tranché sur données réelles. La rareté d'une case s'appuie sur la **part brute du jour** (cohorte, coup du joueur inclus — `count/total`, [`rarity.ts`](src/features/game/logic/rarity.ts) `filledCellShare`/`filledCellTier`). **Une seule base de rareté partout** : score, couleur des cases en jeu, emojis de partage ET grille solution — un pays affiche donc le même tier sur tous les écrans (pas de leave-one-out : il inflait le score des premiers joueurs, qui redescendait ensuite, et désaccordait emojis ↔ grille solution). Sous `ESTIMATED_MAX_TOTAL` (5, `constants.ts`) soumissions, la part est encore mince → rareté signalée provisoire (marqueur « ≈ », `ScoreBreakdown.estimated`) ; le score étant live (`useQuery` réactif), il **évolue et s'affine** au fil de la journée à mesure que la cohorte se remplit. Affichage : anneau (grille) + couronne à **2 arcs** (rareté, couleur du tier moyen ; vies, rouge comme les cœurs, masqué à 0 vie), total au centre — [`ScoreDisplay.tsx`](src/features/game/components/ScoreDisplay.tsx). **La couleur de l'arc rareté (`averageRarityTier`) dérive de la fraction de rareté moyenne — la grandeur que l'arc mesure — pas de la moyenne des parts brutes**, pour que couleur et nombre affiché restent cohérents (à points par case égaux, couleur égale ; une seule case très commune ne fait plus basculer la couronne). Explication in-situ : `ScoreInfoDialog` (icône Info sur `ResultScreen`) + `RarityLegend` (aussi dans How-to-play).

**Toi et les autres (#70).** Dans la modale de résultat, **seule la zone de la grille d'emojis glisse** ([`ResultSlides`](src/features/game/components/ResultSlides.tsx)) : page 1 les emojis, sous la pilule « Mieux que X % des joueurs › » ([`StandingPill`](src/features/game/components/StandingPill.tsx), pour tous, sans règle sous la médiane, un tap glisse vers le graphique) ; page 2 l'histogramme du jour en barres de 50 points, la tienne en violet, la médiane en pointillé ([`ScoreHistogram`](src/features/game/components/ScoreHistogram.tsx)) ; la 3ᵉ page reviendra aux ligues (#156). Le serveur recalcule les scores des parties finies du jour et renvoie 101 seaux de 10 points avec, par case, le nombre de joueurs qui s'y sont trompés (`games.getTodayCohort`, lu **à la demande** : fin de partie et retour sur l'onglet, [`useTodayCohort`](src/features/game/hooks/useTodayCohort.ts)) ; le client se place lui-même ([`cohort.ts`](src/features/game/logic/cohort.ts)). **Le nombre de joueurs ne s'affiche jamais.** Sous 5 parties finies (`THIN_COHORT_MAX` = `ESTIMATED_MAX_TOTAL`), la pilule dit « Parmi les premiers à finir » et le graphique est grisé. La grille solution se lit par **calques** (coin haut-gauche, un tap = calque suivant, [`useSolutionLayer`](src/features/game/hooks/useSolutionLayer.ts)) : Réponses, Erreurs (taux par case en teinte rouge, tes erreurs en croix ; croix seules sur une cohorte mince), Meilleure grille (combo le plus rare sans doublon, affectation hongroise sur la répartition, [`bestCombo.ts`](src/features/game/logic/bestCombo.ts)), Ma grille (tes pays et leur part ; tiret pour une case vide, croix pour une case bloquée, comme en jeu). Le tiroir d'une case dit « X % des joueurs se sont trompés ici ». La cohorte est relue quand les derniers coups du joueur sont arrivés au serveur (`movesSettled`) : le coup qui finit la partie part après l'écran de fin, et sans cette relecture la partie du joueur n'y comptait pas.

**L'enjeu communautaire.** À la fin, le joueur partage sa grille sous forme d'emojis colorés (🟪🟦🟨🟥⬜⬛) avec `<total> pts`, à la manière de Wordle. `⬛` = cases bloquées ; `⬜` = cases non remplies en défaite. Le partage ([`share.ts`](src/features/game/logic/share.ts)) ouvre la **feuille native** (Web Share API) **uniquement sur appareil tactile** (`canUseNativeShare` = `navigator.share` **et** pointeur principal `coarse` / `maxTouchPoints > 0`) et retombe sur le **presse-papiers** sur desktop. **Ne pas** élargir vers « feuille native dès que `navigator.share` existe » — Safari/Chrome desktop l'exposent aussi. Les deux chemins envoient **exactement la même chaîne** (`formatShareString`), et `navigator.share` ne reçoit qu'**un seul champ `text`**, URL comprise en fin de corps : **jamais `{title, text, url}`**. La feuille iOS transmet chaque champ comme un item distinct et l'app réceptrice n'en garde souvent qu'un — avec une `url` séparée, Messages/WhatsApp/Mail n'envoyaient que le lien, sans score ni emojis, de façon variable selon l'app cible (d'où l'impression que « le partage dépend du navigateur »). L'aperçu de lien qu'un champ `url` ferait gagner ne vaut pas le contenu perdu. Un échec de copie (`ShareOutcome` `failed`) se dit à l'écran mais n'émet pas d'event. `share_method` (`native`/`clipboard`) part dans l'event PostHog `result_shared`.

**Mode entraînement (`/archive`).** Les grilles des **30 derniers jours** (J-1 → J-30, `REPLAY_WINDOW_DAYS`, la même profondeur que « Mes 30 derniers jours », #72) sont rejouables une fois la partie du jour terminée — sinon la route **redirige vers l'accueil de sa langue** (garde d'expérience, pas de sécurité : l'endpoint est public et sans identité). Essais **illimités** : on compte les essais ratés au lieu de décompter des vies, donc une partie ne se perd que par **blocage** ou **abandon** (lien « Abandonner », sans confirmation, #148 : statut `lost`, pas de statut dédié ; seul fait persisté en plus des cases, `givenUp`, puisqu'il ne se lit pas dans la grille — `isGivenUp`, [`lives.ts`](src/features/game/logic/lives.ts)). Pas d'abandon sur la grille du jour : il toucherait stats et score partagé. Les cases se colorent normalement, sur la **cohorte figée** du jour concerné (complète → score exact et stable, sans marqueur « ≈ »). **Cohorte close ⇒ un pays absent de la distribution vaut une part de 0, donc ultra** (`isCohortComplete` / `filledCellShare`, [`rarity.ts`](src/features/game/logic/rarity.ts)) : sur une grille passée l'absence est définitive et signifie « personne ne l'a choisi », alors que sur la grille du jour elle signifie « pas encore » : le coup du joueur, envoyé en arrière-plan, n'est pas encore agrégé, et on l'ajoute localement (`1 / (total + 1)`, marqué « ≈ ») pour que badge et score ne restent jamais en attente d'un envoi qui n'arrive pas. Sans cette distinction, un pays inédit n'avait aucun badge **et laissait le score bloqué sur `null`** — c'est la même lecture que la grille solution, qui applique `rarityByCountry[iso] ?? 0` depuis toujours. Score sur **900** : grille + rareté, part vies neutralisée, avec le nombre d'essais affiché à part ([`TrainingResultScreen`](src/features/archive/components/TrainingResultScreen.tsx)). Titres de fin réutilisés du quotidien (paliers calibrés sur /1000, donc le haut du barème sort plus rarement — assumé). **Pas de partage** (les emojis n'ont de sens comparés que le même jour), pas de notation de difficulté, pas d'histogramme « Toi et les autres » (un score sur 900 à essais illimités ne se compare pas aux scores du jour), et surtout **aucune écriture Convex hors signalement** : les cohortes passées restent figées (la seule écriture permise est `reports.submit`, qui ne touche ni `games` ni `cellStats`). La grille solution garde ses quatre calques, sur la cohorte figée (`games.getReplayStats`) ; les croix du calque « Erreurs » sont les essais ratés de l'entraînement (`failed` persisté avec la partie). Une date future (ou aujourd'hui) est refusée **côté serveur et côté client** — `classifyReplayDate` ([`replayWindow.ts`](src/features/game/logic/replayWindow.ts)) est le module pur partagé par les deux ; un petit malin qui bricole l'URL tombe sur `ErrorScreen variant="time-traveller"`.

**« Mes stats » et le compte facultatif (#155).** Une page à part, `/fr/stats` et `/en/stats` (hors index), ouverte par l'icône `ChartColumnBig` à droite des cœurs, la même pour tous ([`StatsPage`](src/features/stats/StatsPage.tsx)). Sans compte, elle se calcule sur le journal de l'appareil (« Sur cet appareil ») ; connecté, sur les parties du compte, avec le drapeau et le nom du joueur en titre. De haut en bas : 4 cases (parties jouées, grilles complètes, score moyen, record), « Ma palette » (part de chaque tier parmi les pays placés), « Mes 30 derniers jours › » (barres, moyenne en pointillé, meilleur score en violet ; le jour en tiroir, qu'on glisse d'une partie à l'autre : l'anneau figé, la pilule fixe « Mieux que X % des joueurs » de ce jour-là, puis la grille d'emojis du partage et « #GEODOKU #N »), « Mes thématiques › » (les 3 premières, « du premier coup » dit une fois à droite du titre, toutes en tiroir), puis l'invitation ou, connecté, l'annonce des ligues et « Mon compte › ». **Seules les parties finies comptent**, comme dans « Toi et les autres » : une partie pas finie n'entre nulle part et sa barre est en pointillé. Le score d'un jour passé est toujours recalculé, sur cohorte close ([`myStats.ts`](src/features/stats/logic/myStats.ts)). Thématiques : chaque continent à part, les autres familles regroupées ([`themes.ts`](src/features/stats/logic/themes.ts)), classées à partir de 6 cases (`THEME_MIN_CELLS`). Le compte : code par e-mail ou Google, nom « Animal + lieu » tiré une seule fois à la création, puis libre au clavier (pas de dé, ni pour le nom ni pour le pays), pays facultatif, suppression en libre-service qui détache les parties (§6). **Le titre s'édite au tap** ([`AccountTitle`](src/features/stats/components/AccountTitle.tsx)), sans aucun indice au repos : le nom s'écrit sur place (Entrée ou tap ailleurs enregistre, Échap annule), le drapeau met la recherche du pays à la place du nom. **Le pays se cherche sur place partout** (titre, « Mon compte », bienvenue : [`CountrySearch`](src/features/account/components/CountrySearch.tsx)), sans tiroir des pays ; la liste ne prend jamais le focus du champ. **Un seul tiroir « Mon compte »** ([`AccountDrawer`](src/features/account/components/AccountDrawer.tsx)), ouvert seulement par « Mon compte › » en bas de la page : nom, pays, e-mail, déconnexion, suppression ; pas de bouton « Enregistrer » (le nom part en quittant le champ, le pays dès qu'il est choisi) ; le changement d'e-mail et la suppression s'affichent sur place, avec « ← Mon compte ». Rebond ([`useBounce`](src/features/account/hooks/useBounce.ts)) : le drapeau à chaque pays posé, le nom une fois validé, s'il a changé (Entrée ou champ quitté ; compteur tenu par le parent), jamais au montage. **Le rang d'un jour passé ne se lit que dans son tiroir** (« Mieux que X % », « Parmi les premiers à finir » sous 5 parties finies, rien avant la bascule du 5 novembre 2026 ni pour une partie pas finie) : pas de rang permanent.

**Signaler une erreur (#127).** Deux entrées, tranchées sur maquettes : un **petit drapeau gris en haut à droite** du tiroir de la grille solution (case ou contrainte, quotidien et entraînement), et **« ⚑ Signaler »** sur la dernière ligne du pied de page (« © Geodoku · ⚑ Signaler · 🌐 FR EN »). Depuis le tiroir, le formulaire remplace la liste sur place (« ← Retour aux réponses ») et la case ou la contrainte part avec ; depuis le pied de page, ou depuis « Signaler un problème » de la section « Contact » d'« À propos », un `SheetDrawer` « Signaler un problème » avec la page sans la langue. Deux onglets, « Réponse ou contrainte » / « Bug ou autre », présélectionnés selon l'entrée ; sans case ni contrainte, l'onglet réponse rappelle qu'on peut signaler depuis la grille des réponses. Texte libre de 500 caractères au plus, au trait des tiroirs du compte (`Notice`, bouton pleine largeur). **Aucun identifiant du joueur** dans la ligne. Chaque signalement accepté **part aussitôt par e-mail** à `ALERT_EMAIL_TO` (prod seulement) et reste dans `/admin` (« Traité » / « Rejeté »), effacé un an après traitement, trois ans au plus ([`ReportForm`](src/features/reports/components/ReportForm.tsx), [`reports.ts`](convex/reports.ts), [`alerts.ts`](convex/alerts.ts)). Hors ligne, une mutation Convex attend le réseau sans échouer : l'envoi abandonne après 15 s (`SUBMIT_TIMEOUT_MS`) et un nouvel essai garde le même `reportId` (`duplicate` = succès).

**App installable (#167).** Un seul manifest, sans langue ([`public/site.webmanifest`](public/site.webmanifest), gardé par [`webManifest.test.ts`](src/app/__tests__/webManifest.test.ts)) : nom « Geodoku », `id: "/"` (l'`id` implicite d'avant, pour que les installations existantes restent la même app), icône `maskable`, et `start_url: "/"`, que le middleware envoie vers la langue du joueur (§4 i18n) : sur Android l'app installée partage les cookies de Chrome et suit son choix, même changé après l'installation ; sur iOS, sans le cookie de Safari, elle suit la langue du téléphone et le toast propose l'autre. Un manifest par langue (essayé puis retiré) figeait la langue à l'installation et ajoutait un fichier par langue. Le lien porte `crossorigin="use-credentials"` : develop est derrière l'authentification Vercel, et sans cookie Chrome recevait la page de connexion au lieu du manifest. « Installer l'app » ([`InstallAppEntry`](src/features/install/components/InstallAppEntry.tsx)) sous « Reviens demain » dans la modale de résultat et sur la première ligne du pied de page, **sur téléphone seulement et jamais dans l'app déjà installée** ([`installGuide.ts`](src/features/install/logic/installGuide.ts)) : l'invite native d'Android quand Chromium l'a donnée (souvent pas : Chrome l'exige d'un service worker avec gestionnaire `fetch`, qu'on n'a pas), sinon une marche à suivre en tiroir (menu du navigateur sur Android, « Partager → Sur l'écran d'accueil » sur iOS, qui n'a aucune invite ; « ouvrir dans le navigateur » depuis le navigateur intégré d'une app). **Sur iOS, l'app installée a son propre stockage**, séparé de Safari : elle démarre sans les parties de l'appareil (journal, partie du jour, jeton). Le tiroir ne le dit pas : le joueur le voit une fois, et le compte les lui rend. Le seul service worker est celui du rappel (ci-dessous), sans gestionnaire `fetch`.

**Rappel quotidien (#194).** Une notification par jour pour qui la demande, **jamais une fois la grille du jour finie**, sans streak ni culpabilité, jamais le nombre de joueurs. **Dans l'app installée, il s'active de lui-même** à la première ouverture ([`useReminderAutoEnable`](src/features/reminder/hooks/useReminderAutoEnable.ts), une seule fois par appareil, `geodoku:reminder-auto-asked`) : le joueur installe pour l'icône et pour la notification. La demande de permission part tout de suite sur Android, au premier tap sur iOS, qui ne l'affiche qu'en réponse à un geste. Ailleurs (navigateur sur Android ou ordinateur), une carte sous « Reviens demain » dans la modale de résultat le propose ([`ReminderOffer`](src/features/reminder/components/ReminderOffer.tsx), « Pas maintenant » la retire pour de bon). **Midi, heure locale du joueur**, par défaut (`DEFAULT_REMINDER_HOUR`). Réglé en bas de « Mes stats » sur une seule ligne ([`ReminderSettings`](src/features/reminder/components/ReminderSettings.tsx) : l'heure d'une heure à l'autre, puis « Couper le rappel »), partout où le push existe (Android, ordinateur, iOS **installé**). Sur iOS dans le navigateur, le push n'existe pas : la carte renvoie à l'installation et prend la place du lien « Installer l'app ». La permission se demande **avant tout `await`** (iOS ne l'affiche qu'en réponse directe à un geste), puis le code charge à la demande [`pushClient.ts`](src/features/reminder/pushClient.ts), qui enregistre [`public/sw.js`](public/sw.js) (push et clic seulement, `Cache-Control: no-cache`) : rien ne change pour les autres joueurs. **L'appareil fait foi, pas le stockage** : au chargement, un rappel gardé dans `geodoku:reminder-v1` n'est affiché que si la permission est accordée et que le navigateur a toujours l'abonnement à la même adresse (`hasPushSubscription`). Sinon (app désinstallée puis réinstallée sur Android, qui garde le stockage de Chrome mais perd la permission ; notifications coupées dans les réglages), il est oublié, serveur compris, et la demande automatique de l'app installée revient. Un abonnement par appareil, **sans lien au compte ni à la partie** ; une partie du jour finie le signale au serveur (`push.markFinished`, une fois par jour, [`useReminderFinished`](src/features/reminder/hooks/useReminderFinished.ts)), avec les trois thématiques de « Mes stats » que l'appareil a gardées. Le texte se choisit au serveur ([`reminderMessage.ts`](src/features/reminder/logic/reminderMessage.ts), pur et testé) : thématique forte au programme (part du premier coup ≥ 60 %), thématique faible (≤ 50 %), contrainte jamais sortie dans une grille publiée, sinon le neutre (trois contraintes du jour) ; jamais le même modèle deux jours de suite, le neutre seul pouvant se répéter. Ses textes vivent dans ce module, pas dans les catalogues de l'app : seul le serveur les lit. **Limite connue** : sur iOS, une partie finie dans Safari ne prévient pas l'abonnement de l'app installée (stockages séparés) ; le rappel part quand même ce jour-là.

**Ce que Geodoku n'est PAS.** Pas de compte obligatoire (le compte est facultatif et le reste : on joue sans lui), pas de leaderboard ni de classement mondial, pas de streak inter-jours, pas d'ads, pas de mobile app. Un site web minimaliste, une partie par jour (plus l'entraînement sur les 30 dernières), un partage. Point.

## 2. Stack technique

- **Frontend** : Vite + React + React Router (mode déclaratif) + TypeScript 7 (compilateur natif, strict mode)
- **Styling** : Tailwind CSS + shadcn/ui (install manuelle par composant) + Lucide React
- **Backend** : Convex (cloud remote, pas local, région `eu-west-1` depuis #70) — DB, mutations, queries, crons ; rate limiting via `@convex-dev/rate-limiter` ([`convex/rateLimit.ts`](convex/rateLimit.ts), [`convex/convex.config.ts`](convex/convex.config.ts))
- **Compte** : Better Auth via `@convex-dev/better-auth` (composant Convex, plugin cross-domain : la page et `.convex.site` n'ont pas le même domaine) — code par e-mail (`emailOTP`) et Google ([`convex/auth.ts`](convex/auth.ts), [`src/lib/authClient.ts`](src/lib/authClient.ts)). Codes envoyés par **Mailjet** (API Send v3.1, suivi des ouvertures et des clics coupé à chaque envoi), par la fonction partagée [`convex/lib/mailjet.ts`](convex/lib/mailjet.ts), seule à changer pour changer de service : elle sert aussi aux alertes (#127), avec le même gabarit d'e-mail ([`emailLayout.ts`](convex/lib/emailLayout.ts)). Versions épinglées (`better-auth` 1.7.x, intégration 0.13.x, depuis #176) : l'intégration fixe la plage de `better-auth` qu'elle accepte, une montée se fait par paire.
- **Observabilité front** : **PostHog** seul, pages vues et Web Vitals compris — chargé après le rendu, voir §10 ([`src/app/analytics.ts`](src/app/analytics.ts)). Vercel Analytics et Speed Insights retirés en 2026-11 (#181) : ils mesuraient la même chose, et PostHog passe déjà par notre propre domaine.
- **Package manager** : pnpm, sur Node **24** partout : Volta et `.node-version` (24.22.3), la CI, et `engines` borné à `24.x`, qui fixe aussi la version de Vercel (un `engines` ouvert lui faisait suivre seul chaque nouvelle majeure, #176). Volta épingle aussi pnpm (`volta.pnpm`, même version que `packageManager` et la CI) : avec `VOLTA_FEATURE_PNPM=1` dans le profil du shell, pnpm tourne sur le Node du projet. Sans ce réglage, un pnpm installé globalement garde le Node de son installation (22 sur le Mac jusqu'en 2026-11), et les tests locaux divergent de la CI.
- **Lint/format** : Biome **2.x** (pas ESLint, pas Prettier) — Biome 2 lint aussi le CSS, d'où `css.parser.tailwindDirectives: true` (sans quoi `@apply` ne parse pas) et `noUnknownAtRules: "off"` (`@tailwind` n'est pas standard). `noImportantStyles` est off : le `!important` est un outil délibéré face aux utilitaires Tailwind. `.claude/` est exclu — les worktrees y sont des checkouts d'autres branches, avec leur propre config.
- **Tests unitaires** : Vitest + @testing-library/react (`e2e/**` exclu dans [`vite.config.ts`](vite.config.ts))
- **Tests e2e** : Playwright ([`playwright.config.ts`](playwright.config.ts), [`e2e/`](e2e/))
- **Hooks / CI** : Git hook `pre-commit` (lint-staged) ; GitHub Actions — voir §8
- **Recherche fuzzy** : match-sorter (normalisation NFD côté requête)
- **Fonts** : Newsreader (serif) + Inter (sans-serif), servies par le site depuis les paquets Fontsource variables, sous-ensembles latin et latin-ext (#180, [`src/fonts.css`](src/fonts.css)), jamais par Google Fonts

**Choix assumés et non négociables.** Pas de state manager externe : `useReducer` + `Context`. Pas de TanStack Query. Pas de Zod. Pas de date-fns : dates en `YYYY-MM-DD` ([`src/lib/dates.ts`](src/lib/dates.ts)). Routage déclaratif minimal avec React Router ([`src/App.tsx`](src/App.tsx)) : accueil, `/about`, `/privacy`, `/changelog`, `/stats` et `/archive[/:date]`, chacune sous chaque langue (`/fr/…`, `/en/…`, §4 i18n), plus `/admin`. Jeu et pages éditoriales eager ; « Mes stats » (et les écrans du compte), archive et admin chargées en lazy.

**Écartés à l'audit technique de novembre 2026** (#175, mesures dans l'épic). Ne pas les reproposer sans fait nouveau :

- **Bun** : plus rapide sur les scripts CPU (simulation −36 %, sorties identiques) et à l'installation, mais un second runtime à côté de Node, que Vercel, Convex et Playwright gardent, pour une dizaine de secondes par run CI ; `bun test` casse 122 tests (DOM, `vi.mock`, `convex-test`).
- **Type stripping natif de Node** à la place de `tsx` : exige des extensions `.ts` partout et ignore les `paths`.
- **Preact** : −35 KiB gzip, mais compatibilité incertaine avec les primitives d'UI et Convex, et hors du chemin React 19.
- **Rust / WASM** : le seul calcul lourd, la génération du pool, est rare ; WASM casserait « lib pure TS importable partout » (§6).
- **Docker** hors CI : Vercel et Convex sont managés. En CI, seulement l'image officielle de Playwright pour l'e2e (#178).
- **Backend Convex local pour isoler l'e2e** (#178, étape 4) : il faudrait générer le pool à chaque run, faire tourner Better Auth et le rate limiter en auto-hébergé, couper crons et e-mails, pour des stats de develop propres et des tests en parallèle. L'e2e ne bloque plus les mises en prod (une fois par push sur `develop`, ~7 min) et ses parties sont les seules données de jeu régulières de `preview/develop` : il continue d'y écrire. À rouvrir si l'e2e devient instable ou si ce bruit gêne.
- **Oxlint, ESLint, Prettier** : Biome tourne en ~1 s.
- **Autres frameworks** (Next.js, React Router en mode framework, Astro, TanStack Start, Svelte, Solid) et **autres backends** (Supabase, Firebase, PocketBase, Cloudflare D1) : le pré-rendu maison suffit, et les requêtes réactives, mutations transactionnelles, crons et composants de Convex sont au cœur du jeu.
- **Librairies d'UI stylées** (MUI, Mantine, Chakra, HeroUI) : leurs styles se battent avec les tokens (§5). Les primitives modales (vaul, Radix Dialog) **restent en place** : leur passage sur Base UI (#183) a été essayé le 2026-11-28 puis remis à plus tard, moins fluide sur un vrai Android (clignotement à l'ouverture du tiroir de saisie) pour de l'entretien préventif ; vaul accepte React 19, et `pnpm dedupe --check` garde la panne de novembre. Le travail attend sur la branche `base-ui`, avec ce qu'il a appris dans l'issue. La recherche de pays n'y passerait de toute façon pas : le Combobox de Base UI ajoute 17 KiB gzip de positionnement de popup inutile dans un tiroir, cmdk reste.
- **Tailwind 4**, pour l'instant : aucun gain de build (1,6 s), plancher Safari 16.4 / Chrome 111 / Firefox 128, v3.4 toujours publiée (`v3-lts`). À rouvrir quand les navigateurs sous ce plancher seront négligeables (#144).

## 3. Architecture

```
content/                  # snapshot de contenu versionné, TERMINAL (n'importe rien de src/convex)
  README.md               # carte du dossier + modèle facts → dérivation → listes
  sources.ts               # registre des sources externes (nom, URL, millésime), partagé par les about.ts
  countries/              # catalog (identité) + countryCodes + facts + popularity (générés, datés) + SOURCE.md
  constraints/            # index (registre typé) + derivations (prédicats) + abouts.ts (registre "à propos") + SOURCES.md + <id>/{answers.ts, about.ts, SOURCE.md}
src/features/<feature>/   # game, archive, stats, account, reports, install, reminder, countries, admin, legal, errors
  logic/                  # pur, testé, zéro React/Convex
  testing/                # simulation partagée par Vitest/E2E/scripts
  hooks/                  # glue logique + Convex + React
  components/             # consomment l'état, dispatchent des actions
convex/                   # schema, grids, games, cellStats, health, scheduling, seed, crons
convex/lib/               # gridGenerator, gridScheduler, gridConstants (purs)
scripts/content/            # dérivation & garde du snapshot content/ (check-content, build-answers, emit)
scripts/build/              # appelé par vite.config.ts : pré-rendu au build (prerender, pageHead), en-têtes Vercel de vite preview (vercelHeaders)
scripts/ci/                 # exécutés en CI (check-bundle-size, check-design-system, check-deployment)
scripts/countries/          # pipeline contenu pays (build-countries, flagData, patches)
  harvest/                # récoltes réseau isolées (Wikidata…) → data/*.ts committé, relu en diff
  data/                   # datasets de faits datés (curés ou récoltés)
scripts/local/              # outillage local versionné (analytics, simulate, sync gh…)
scripts/dev/                # scratch perso (gitignored)
e2e/                      # Playwright — helpers.ts + *.shared|desktop|mobile.spec.ts
.husky/pre-commit         # Biome (staged) + tsc + Vitest
.github/workflows/        # ci.yml (quality), e2e.yml, deploy-check.yml, release-tag.yml
```

**Règles de placement.**

- Logique métier pure → `features/<feature>/logic/`. Testée en isolation.
- Hooks → seule couche logique + Convex + React.
- Composants → pas de calcul significatif ; reducer + dispatch.
- Pas de copie `src/` ↔ `convex/lib/` sauf [`convex/lib/dates.ts`](convex/lib/dates.ts) qui réexporte [`src/lib/dates.ts`](src/lib/dates.ts). `gridGenerator`, `gridScheduler`, `gridConstants` importent depuis `src/`.
- `content/` est **terminal** (n'importe rien de `src/`, `convex/`, features), et à l'intérieur du dossier tous les imports sont **relatifs internes**. La règle est vérifiée par `validateContentSeam` (`pnpm check:content`) : ni `tsx` ni Vite ne la feraient échouer — ils résolvent les `paths` du tsconfig — et le typecheck Convex ne couvre que la part de `content/` qu'il importe. Les imports **vers** `content/` depuis `src/`, `convex/`, `scripts/` et `e2e/` sont eux aussi toujours relatifs (`../../content/…`), jamais l'alias `@/` : le bundler Convex ne résout pas les `paths`. `src/features/countries/types.ts` réexporte `Country` depuis `content/countries/type` pour garder l'import familier `@/features/countries/types` ; les scripts du pipeline, en **amont** de `content/`, importent `content/countries/type` directement.
- **Vies = union discriminée** `LivesState` ([`types.ts`](src/features/game/types.ts)), jamais un compteur nu : `{kind:"limited",remaining}` en daily, `{kind:"unlimited",failedAttempts}` en entraînement. Toute lecture passe par [`logic/lives.ts`](src/features/game/logic/lives.ts) — le reducer, le score et la persistance n'ont donc **aucune branche de mode**. Le format persisté du daily garde en revanche un `remainingLives` numérique (compatibilité du shadow v2).
- **Erreurs par case** : `GameState.failed` (#154) avance avec `LivesState` dans le reducer (`guessFailure` reçoit la case), invariant `somme(failed) == failedAttemptCount(lives)`. Il nourrit le **journal local** `geodoku:history-v1` ([`history.ts`](src/features/game/logic/history.ts)) : une entrée par jour joué de la grille quotidienne, au format de la ligne serveur `games` (`date`, `cells[9]`, `failed[9]`, plus le `token` de la partie, qui servira au rattachement au login, #155), jamais de score, de vies ni de statut, jamais l'entraînement. Il fait aussi les croix du calque « Erreurs ». Plan du chantier : [`docs/comptes-stats-ligues.md`](docs/comptes-stats-ligues.md).
- **Ligne de partie** ([`gameRecord.ts`](src/features/game/logic/gameRecord.ts)) : `cells[9]` + `failed[9]`, et rien d'autre. Vies, cases bloquées, statut et score se recalculent depuis elle, avec la même logique pure côté serveur (`playMove`, cohorte, admin) et côté client.
- `archive` dépend de `game` (reducer, validation, composants de grille), jamais l'inverse. Les sanitizers d'entraînement vivent dans `game/logic/sanitizePersisted.ts` et prennent des **primitives**, pour que le domaine du jeu ignore la feature `archive`.

**Contenu (pays, contraintes, pool).** Règles critiques :

- **Archiver, jamais supprimer** une contrainte (`ARCHIVED_CONSTRAINTS` + `CONSTRAINT_BY_ID` pour replay).
- Une contrainte **active** n'a pas de prédicat runtime : sa liste ISO3 est **dérivée** de [`content/constraints/derivations.ts`](content/constraints/derivations.ts) sur le snapshot de faits, **générée** par `pnpm build:answers` dans `content/constraints/<id>/answers.ts`, **committée** et relue en diff. `matchesConstraint(id, iso3)` lit cette liste. `pnpm check:content` (job `quality`) échoue si un `answers.ts` est obsolète.
- Les 12 listes **archivées** sont figées à la main (pas d'en-tête `@generated`), hors dérivation.
- **Périmètre territorial** : un pays inclut son territoire **pleinement intégré**, et rien d'autre (DOM français, Canaries, Açores, Jan Mayen, îles BES… ; pas les territoires britanniques d'outre-mer, la Polynésie, le Groenland ni Heard-et-MacDonald). Règle commune à toutes les familles géographiques — volcans, océans, fuseaux, relief — écrite une fois dans [`content/constraints/SOURCES.md`](content/constraints/SOURCES.md) et qui prime sur le découpage de la source. Sans elle, chaque dataset imposait sa convention : le Royaume-Uni « possédait un volcan » par Tristan da Cunha pendant que la France n'avait qu'un fuseau horaire.
- Contraintes **en réserve** (`RESERVE_CONSTRAINT_IDS`, [`content/constraints/index.ts`](content/constraints/index.ts)) : conçues et sourcées mais écartées du jeu actif (arbitrage gameplay). **Ni** générables **ni** rejouables — volontairement hors de `ConstraintId` (un id de réserve dans une grille échoue bruyamment) ; seul leur `SOURCE.md` subsiste (`status: archived`, sans `answers.ts`). `check:content` garde présence + absence d'`answers.ts` + non-chevauchement. Réactivation : réintroduire dans `CONSTRAINTS` + `derivations.ts` + i18n, puis `pnpm build:answers`.
- Chaque contrainte porte un `SOURCE.md` (définition, dérivation, cas limites) ; le socle (`constraints/SOURCES.md`, `content/README.md`, `content/countries/SOURCE.md`) porte le principe et la provenance par famille de champs. `check:content` vérifie présence et frontmatter.
- Chaque contrainte active/archivée porte aussi un `about.ts` (source(s) + millésime, `basis` `source`/`convention`, clarification ≤ 160 caractères sans nom de pays hors libellé) — c'est ce texte, pas le `SOURCE.md`, qu'affiche le toast joueur au tap sur un en-tête de contrainte. Registre séparé [`content/constraints/abouts.ts`](content/constraints/abouts.ts) : **jamais** dans `index.ts`, que Convex importe — les textes joueur n'ont rien à faire côté serveur. Sources externes centralisées dans [`content/sources.ts`](content/sources.ts). Gardé par `validateConstraintAbouts` (`pnpm check:content`).
- Deux leviers pour réviser une contrainte active : la **définition** change → `derivations.ts` (+ `CONSTRAINTS`) ; une **donnée** est fausse → curation (`countryPatches.ts`, `flagData.json`) ou `pnpm build:countries`. Jamais `answers.ts` à la main.
- `content/countries/facts.ts` est **généré** : les champs dérivés des datasets de `scripts/countries/data/` (fuseaux, volcans, relief, forêt, centres urbains, rangs de production, charbon, souveraineté, point culminant, indicateurs WDI, IDH, éditions des événements) sont re-fusionnés par `check:content` ([`validateDatasetFacts.ts`](scripts/countries/validateDatasetFacts.ts)) — un dataset révisé sans `pnpm build:countries`, ou une édition à la main, échoue en CI. Les champs venus du réseau (population, capitales, adhésions, pageviews) n'ont d'autre juge que la regen.
- [`content/countries/factProvenance.ts`](content/countries/factProvenance.ts) déclare la provenance de chaque **ligne affichée de la fiche pays** (`SheetRowId`, pas `keyof CountryFacts` : un champ composite se décompose en lignes de sources distinctes), même union `basis` + `SourceId[]` que les `about.ts`. Aucun écran ne la lit : la fiche pays (#125) est retirée de `develop` et sa branche `fiches-pays` la reprendra — la donnée et ses gardes restent pour elle. Une ligne qui recoupe une contrainte reprend la provenance de son `about.ts` (test [`factProvenance.test.ts`](content/countries/__tests__/factProvenance.test.ts)) ; `validateFactProvenance` compte ses sources dans la garde « source référencée ».
- Les faits sont chargés en **lazy** : seul [`countrySheetData.ts`](src/features/countries/logic/countrySheetData.ts) importe `content/countries/facts.ts` côté joueur, pour `getConstraintValues` (préchargé au montage de la grille solution). `check:bundle` ([`check-bundle-size.ts`](scripts/ci/check-bundle-size.ts)) échoue si `facts.ts` atteint le graphe initial. Les noms `countrySheet*` restent ceux de la future fiche (#125).
- **Histoire.** `history_from_*` lisent `dominations`, dataset curé [`historicalDominations.ts`](scripts/countries/data/historicalDominations.ts) : un pays passé **un jour** sous la puissance compte, et non le seul souverain *immédiatement antérieur* du Factbook (`formerSovereigns`, que plus aucune contrainte ne lit). Règles d'inclusion dans [`SOURCES.md`](content/constraints/SOURCES.md#histoire-et-souveraineté), chaque refus gardé dans `excluded` avec sa règle ; une année qu'aucune source ne donne reste `null`, jamais estimée. `formerSovereigns` reste gardé pour la fiche par [`validateSovereigntySources.ts`](scripts/countries/validateSovereigntySources.ts) : une omission ne s'accepte que motivée dans `ACCEPTED_OMISSIONS`.
- **Valeur d'une contrainte** ([`constraintValue.ts`](src/features/countries/logic/constraintValue.ts)) : sous chaque pays, le Drawer de la grille solution affiche ce que le fait dit *en plus* du libellé (« 2ᵉ producteur de cacao », « 59 % de forêt ») — `null` quand la valeur répéterait le libellé. Une extraction par contrainte, `satisfies Record<ConstraintId, …>` : une contrainte ajoutée sans décision ne compile pas. **Une contrainte archivée n'a jamais de valeur** : sa liste est figée alors que les faits se régénèrent, la valeur courante la contredirait (le Salvador à 287 hab./km² dans « > 300 »). Lue dans le chunk lazy des faits (`getConstraintValues`), jamais depuis `facts.ts` directement. Les lignes du Drawer sont de l'information, pas des boutons.
- Après un levier : `pnpm build:answers` → relire le diff ISO3 → `pnpm simulate:scheduling` → régénération du pool via `/admin` si OK.
- Le snapshot `content/countries/` (identité, faits, popularité) est régénéré par `pnpm build:countries` (réseau), qui enchaîne `build:answers`.
- **Récoltes réseau** (`scripts/countries/harvest/`, `pnpm harvest:capitals` / `highest-points` / `world-bank` / `hdi` / `forest`) : un script par source, séparé de `build-countries`, qui écrit un dataset de `scripts/countries/data/` relu en diff puis committé ; `build:countries` le fusionne hors-ligne. Overrides curés avec motif obligatoire, préservés à chaque récolte ; jamais de repli silencieux (une capitale sans libellé fr/en passe en override). Chaque récolte imprime le millésime à reporter à la main dans `content/sources.ts`, que `validateSourceVintages` (`check:content`) compare exactement au dataset. Détail par source : [`docs/content-pipeline.md`](docs/content-pipeline.md).
- Drapeaux → [`scripts/countries/flagData.json`](scripts/countries/flagData.json) curé, pas d'heuristique.

Détail complet : [`docs/content-pipeline.md`](docs/content-pipeline.md).

## 4. Conventions de code

**TypeScript.** `strict: true`. Pas de `any`. Préférer `type` aux `interface`. Unions discriminées plutôt qu'optionals. Pas de `// @ts-ignore`. TypeScript 7 (depuis #177) : plus de `baseUrl` (les `paths` se lisent depuis leur tsconfig), et `types` vaut `[]` par défaut, donc chaque config déclare les types globaux qu'elle voit. L'app reçoit `node` (elle embarque des tests et des fichiers de `convex/`) par `/// <reference types="node" />` dans [`src/vite-env.d.ts`](src/vite-env.d.ts), **pas** par `types` dans `tsconfig.json` : Vercel compile `middleware.ts` avec un tsconfig temporaire, hors du dépôt, qui étend le nôtre, et `types` s'y chercherait depuis ce dossier (`TS2688` au build). `pnpm typecheck` lance les quatre configs en parallèle. Le CLI Convex type-checke au déploiement avec ce même `tsc`.

**React.** Fonctions pures > `useMemo`/`useCallback` par défaut. Un module React public principal par fichier, avec exports nommés ; helpers privés colocalisés. Pas de classes, sauf Error Boundaries imposées par l'API React.

**Style.** `forEach`/`flatMap` plutôt que `for...of` sauf `break`/`await`. Fonctions nommées pour les exports de logique. Commentaires en français (business), anglais (algos). Pas de magic numbers.

**Imports.** Alias `@/` pour `src/`. Biome gère l'ordre.

**i18n.** Tout texte joueur via `translate()` ([`src/i18n/`](src/i18n/)). Ajouter les clés dans `locales/fr.ts` **et** `en.ts`. Contraintes actives + archivées couvertes par le test `translate`. **Pas de tiret cadratin (« — ») dans un texte joueur** : il fait « texte généré » ; point, virgule, deux-points ou parenthèses selon le cas. Le demi-cadratin des intervalles (« 2022–2024 ») reste, comme le « — » de case vide de la grille solution (glyphe, pas prose). Gardé par [`noEmDash.test.ts`](src/i18n/__tests__/noEmDash.test.ts) sur les locales, `content/sources.ts`, les `about.ts`, `index.html` et le manifeste.

**La langue vient de l'URL, et toutes les langues sont au même niveau** (#140, [`localePath.ts`](src/i18n/localePath.ts)) : `/fr/…`, `/en/…`, `/admin` hors i18n. Aucune langue n'est « par défaut » : le jeu vise un public international, et la première version (français à la racine, anglais sous `/en`) faisait arriver en français un anglophone qui tapait l'adresse. Ajouter une langue = l'ajouter à `LOCALES` et traduire. Les adresses **sans langue** (`/`, `/about`, `/privacy`, `/changelog`, `/archive…`) n'ont pas de page : le middleware Vercel [`middleware.ts`](middleware.ts) les redirige en 302, avant tout affichage, vers la même page dans la langue du visiteur — son choix (cookie `geodoku_locale`), sinon `Accept-Language`, sinon l'anglais (`preferredLocale`). Elles sont le `x-default` des `hreflang` ; Googlebot, sans langue, part vers l'anglais et découvre le reste par les `hreflang` et le sitemap. Son matcher est un littéral (lu statiquement par Vercel) : une nouvelle page publique doit y être ajoutée, ce que garde `middleware.test.ts`. En dev (pas de middleware), `HomeRedirect` ([`App.tsx`](src/App.tsx)) fait le même choix côté client pour `/` et les adresses inconnues. Tout lien interne passe par `localizedPath` (`useLocale`), jamais un chemin en dur. Le choix du joueur (sélecteur FR/EN ou toast) vit dans un **cookie** et non en localStorage, pour que le middleware le lise ([`localeCookie.ts`](src/i18n/localeCookie.ts)) ; l'ancienne clé `geodoku:locale` n'est plus lue que pour y être recopiée une fois. Un **lien direct** (`/en/about`) affiche toujours la page demandée : quand la langue du joueur en diffère, [`LocaleSuggestionToast`](src/i18n/components/LocaleSuggestionToast.tsx) la propose, rédigé dans la langue proposée (`suggestedLocale`) — on suggère, on ne redirige pas, comme le recommande Google. Pour la suggestion, l'ordre est **choix, puis pays, puis navigateur** : le middleware transmet la langue du pays de connexion (`x-vercel-ip-country` → `countryLocale`, cookie de session `geodoku_country_locale` qui ne contient que la langue). Ainsi un téléphone réglé en anglais à Bordeaux est redirigé vers `/en` (le navigateur décide de la redirection) puis se voit proposer le français. Seuls les pays à langue dominante claire comptent : Belgique, Suisse, Canada et Luxembourg ne suggèrent rien. Le lien de partage est l'accueil dans la langue du joueur (`shareSiteUrl`, `geodoku.app/fr`) : les messageries qui génèrent l'aperçu depuis leurs serveurs n'annoncent aucune langue, et la racine leur donnait une carte anglaise même entre francophones. Un destinataire d'une autre langue se voit proposer la sienne par le toast.

**Tests unitaires.**

- Co-localisés dans `__tests__/`.
- Priorité logique pure. Peu de tests composants visuels. Pas de tests hooks Convex.
- Un test = une assertion fonctionnelle.
- Environnement `node` par défaut ([`vite.config.ts`](vite.config.ts)) : un test qui touche au DOM ou au stockage web (`localStorage`, `sessionStorage`, `window`, rendu React) commence par `// @vitest-environment happy-dom`, comme les tests Convex par `// @vitest-environment edge-runtime`. Monter happy-dom pour les 123 fichiers coûtait ~10 s à chaque `pnpm test`.
- Pas de génération du pool complet dans un test (~25 s) : `generateDiversePool([], { gridsPerSeed })` en réduit la taille, le pool complet étant vérifié en CI par `pnpm simulate:scheduling`.

**Tests e2e (Playwright).** Dans [`e2e/`](e2e) : vraie app (Vite) contre Convex, grille du jour via `ConvexHttpClient` — **jamais de réponses devinées**. Routage par suffixe (`*.shared` = tous moteurs · `*.desktop` = Chromium seul · `*.mobile` = profils tactiles). `workers: 1` (grille Convex partagée). Helpers clés ([`e2e/helpers.ts`](e2e/helpers.ts)) : `solveGrid`, `pickCountry`, `fillCell`. Les propriétés qui ne sont pas garanties par chaque grille publiée, comme l'existence d'un plan de blocage, restent couvertes par des tests Vitest déterministes plutôt que par des E2E conditionnels.

**Documentation.** Après chaque feature, se demander si `README`, `AGENTS.md`, `/changelog` ou une docstring méritent une mise à jour — **pas systématiquement**. Mettre à jour quand la feature change une convention, commande, structure, contrat d'API, flux ou décision documentée.

## 5. Design system

Philosophie **Editorial Intellectual** (NYT Games) : spacieux, typographique, tokens Geodoku uniquement (pas de palette Tailwind native ni tokens shadcn parasites).

**Patterns nommés** — importer les composants, ne pas recopier : `DisplayHeader`, `Eyebrow`, `AccentBar` ([`src/components/editorial/`](src/components/editorial/)) ; admin : `PanelCard`, `PanelHeader`, `StatGlyph` ([`src/features/admin/components/`](src/features/admin/components/)).

**Règles dures (résumé).** Pas de bordures pour sectionner. Pas de `#000` / `bg-black/*`. Shadow : `shadow-editorial` par défaut. Toujours `<Button variant="...">` sauf `Cell.tsx` et fermeture modale `ResultScreen`. `brand` (accent violet) réservé aux CTA/accents ponctuels ; `brand` ≠ `rarity.*`.

**Référence complète** (palette, variants, `rounded-*`, typo) : [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md).

**Audit automatique.** `pnpm check:design-system` est la règle versionnée — à lancer après toute feature visuelle (voir §11). Le skill local `/verify-design-system` reste un confort optionnel.

## 6. Backend Convex

**Architecture en pool.** Pool de grilles candidates (`available`) + **scheduler greedy** (`selectNextGrid`) qui maximise diversité vs les 15 dernières grilles. Pipeline : `generateDiversePool` → finalize → `selectNextGrid` avec garde cold-start (`MAX_NEW_CONSTRAINTS_PER_GRID`). Détail : [`convex/lib/gridGenerator.ts`](convex/lib/gridGenerator.ts), [`gridScheduler.ts`](convex/lib/gridScheduler.ts).

**Migration du pool legacy.** Tant qu'un stock legacy non vide existe sans `activeGenerationId`, le refill automatique retourne `legacy_migration_required` et ne le remplace pas. La première bascule vers un pool générationnel doit être déclenchée explicitement par « Regénérer le pool » dans `/admin`, après `pnpm simulate:scheduling`. Un stock legacy vide reste auto-réparable.

**Tables.** `gridCandidates`, `grids`, `gridAnswers` (snapshot satellite `validAnswers`), `poolState` (génération active + lease), `games` (une ligne par partie, #70 ; `owner` anonyme par hash de jeton ou compte par id Better Auth, `origin` `live` ou `import`, #155), `profiles` (nom et pays d'un compte, #155 ; l'e-mail et les sessions vivent dans le composant Better Auth), `cellStats` (joueurs par pays, un document par case et par jour : seule donnée dérivée stockée, tenue dans la transaction du coup) `reports` (signalements des joueurs, #127 : nature, cible, texte, langue, statut, sans aucun identifiant du joueur ; `reportId` tiré par le navigateur à chaque ouverture du formulaire, pour l'idempotence) et, pour la surveillance, `healthCounters` (refus du rate limiter par heure), `healthSnapshots` (répartition vue au passage précédent du cron) et `sentAlerts` (alertes déjà envoyées, une par grille manquante, oubliées après 30 jours). Rappel (#194) : `pushSubscriptions` (un abonnement push par appareil, clé `endpoint` ; heure locale et fuseau IANA, jamais l'heure UTC, d'où `nextSendAt` recalculé après chaque passage ; langue, dernière partie finie, trois thématiques, dernier modèle, rappels sans partie ; aucun lien au compte) et `reminderDay` (une ligne : les contraintes du jour jamais sorties, calculées au premier envoi du jour pour ne pas relire toutes les grilles à chaque passage). `guesses`, `dailyStats`, `gridFeedback` et `operationReceipts` ont disparu à la bascule de #70 ; leurs stats admin d'avant ont été exportées hors du repo.

**Une query publique ne lit jamais l'identité** (ni jeton, ni compte, ni `ctx.auth`) : grille, répartition, cohorte et jour fini sont sans argument d'identité, donc calculés une fois et partagés en cache entre tous les joueurs. Une lecture propre à un joueur passe par un endpoint à part (`account.*`, qui lit la session et n'est jamais partagé).

**Compte facultatif (#155)** ([`convex/auth.ts`](convex/auth.ts), [`account.ts`](convex/account.ts)). Routes Better Auth dans [`http.ts`](convex/http.ts) (CORS, avec les en-têtes `x-geodoku-locale` et `x-geodoku-purpose` qui portent la langue et l'objet de l'e-mail du code). Réglages : code de 6 chiffres, 5 minutes, **5 essais**, stocké chiffré et renvoyé tel quel tant qu'il vaut ; côté navigateur, un parcours relancé moins de 4 minutes après un envoi (le tiroir s'est fermé pendant qu'on lisait ses e-mails) passe à la saisie du code sans renvoyer d'e-mail, « Renvoyer » forçant l'envoi ([`recentCodes.ts`](src/features/account/logic/recentCodes.ts), sessionStorage) ; `name` de Better Auth vidé à la création puis remis au nom tiré, aucune photo ; liaison e-mail/Google sur la même adresse ; suppression d'utilisateur activée. **La suppression se confirme par un code** : la connexion par code redonne la session « fraîche » que Better Auth exige pour supprimer sans mot de passe. **Changer d'e-mail** (`emailOTP` `changeEmail`, `verifyCurrentEmail: false`) : un seul code, envoyé à la nouvelle adresse, qui ne remplace l'ancienne qu'une fois le code saisi ; une session valide suffit, pas besoin qu'elle soit fraîche. Une adresse qui a déjà un compte ne reçoit rien, et **l'écran ne le dit pas** : il passe au code comme pour une autre adresse, la carte « Rien reçu ? » du parcours ajoutant seulement que rien n'est envoyé à une adresse qui a déjà un compte. Seul le propriétaire de la boîte voit que rien n'arrive, comme à la connexion : on n'apprend rien en essayant l'adresse d'un autre. Le déclencheur `onDelete` (composant) appelle `forgetAccount` ([`accountErasure.ts`](convex/accountErasure.ts)) : profil effacé, **parties détachées** (chacune reçoit sa propre empreinte aléatoire, comme un anonyme qui a perdu son jeton), chiffres passés stables. Même geste pour l'effacement après 3 ans sans partie (`purgeInactiveAccounts`, cron hebdomadaire). **Partie du jour d'un compte : le serveur fait foi**, une par compte et par jour (`games.playAccountMove`, même règle et même file que l'anonyme, `owner: "account"` dans `moveSync`). À la connexion, `account.syncAccount` rattache le journal par tranches : une partie anonyme passe au compte par son jeton si le compte n'a rien ce jour-là, une entrée passée sans ligne est importée (`origin: import`, pays vérifiés contre la grille), la partie locale du jour sans ligne reste locale ; le premier appel crée le profil (bienvenue). Un appareil reprend la ligne du serveur quand elle diffère de la partie affichée et qu'aucun coup n'attend (`myGameForDate`, [`accountGame.ts`](src/features/game/logic/accountGame.ts)). **Les imports n'entrent ni dans les cohortes, ni dans l'admin, ni dans la surveillance** (`readGamesForDate` les écarte) : jamais validés coup par coup, ils ne servent qu'à « Mes stats » (et ne compteront pas dans les ligues). Nom ([`pseudo.ts`](src/features/account/logic/pseudo.ts)) : tiré une seule fois, à la création du compte, parmi les noms libres (index `by_pseudo`) ; un nom écrit ensuite à la main n'est pas unique ; 3 à 20 caractères, filtre de mots refusés ([`refusedWords.ts`](src/features/account/logic/refusedWords.ts)) ; listes du générateur dans [`nameParts.ts`](src/features/account/logic/nameParts.ts), à ne pas retoucher à la légère : chaque nom tiré se relit en « animal + lieu », ce dont aurait besoin un sous-titre tiré de ces noms (piste écartée du lot 2).

**Crons** ([`convex/crons.ts`](convex/crons.ts)) : `ensureDailyGrids` (toutes les heures à :00 UTC : calé sur minuit, sans quoi la grille du lendemain manquait jusqu'à une heure après minuit et `/health` répondait 503, #128) ; `reconcilePoolAndSchedule` (03:00 UTC si stock bas, hors migration legacy explicite) ; `server health hourly` (h+5, event serveur `server_health_hourly` vers PostHog : parties créées, refus du rate limiter, plus forte hausse d'un pays dans une case, sans identifiant ; variables Convex `POSTHOG_PROJECT_TOKEN` et `POSTHOG_HOST`, sans jeton rien ne part) ; `purge rate limits` (03:30 UTC, le composant n'efface jamais ses lignes) ; `purge inactive accounts` (lundi 04:00 UTC, comptes sans partie depuis 3 ans, #155) ; `missing grid alert` (h+15, après `ensureDailyGrids` : grille du jour ou du lendemain absente, **un e-mail par date** à `ALERT_EMAIL_TO`, #127/#128 ; plus de moniteur externe sur `/health`, une panne de Convex reste couverte par l'alerte PostHog « aucun `server_health_hourly` en 3 h ») ; `purge reports` (lundi 04:30 UTC, signalements traités ou rejetés depuis un an, et tout signalement de plus de trois ans) ; `send daily reminders` (toutes les 15 min, #194 : les heures locales tombent à :00, :30 ou :45 UTC selon le fuseau. `push.claimDueReminders` réserve les rappels dus en avançant `nextSendAt` dans la même transaction, donc jamais deux envois ; un appareil qui a fini la grille du jour (minuit UTC) ne reçoit rien ; un rappel en retard de plus de 2 h ne part pas ; après 14 rappels de suite sans partie finie, l'abonnement est supprimé. L'action `"use node"` [`pushSend.ts`](convex/pushSend.ts) envoie par `web-push` (TTL 6 h) et supprime les adresses refusées, 404 ou 410. Sans clés VAPID, rien ne part ; `server_health_hourly` compte `reminders_sent`, `reminders_failed` et `subscriptions_expired`).

**Endpoints jeu** ([`convex/grids.ts`](convex/grids.ts), [`games.ts`](convex/games.ts), [`cellStats.ts`](convex/cellStats.ts)) : `getTodayGrid` (sans identifiant interne), `cellStats.getToday` (répartition live, comptes entiers, abonnée pendant la partie), `games.playMove`, `games.playAccountMove` (#155), `games.getTodayCohort`, `reports.submit` (signalement, #127 : idempotent par `reportId`, cible vérifiée contre la grille publiée, date future refusée, rend `sent`, `duplicate` ou `rate_limited`, planifie l'e-mail), `stats.getFinishedDay({date})` (« Mes stats » : contraintes, répartition finale, réponses des cases de 8 réponses ou moins, qui suffisent à lire un blocage, et histogramme des parties finies du jour, imports exclus, qui donne le rang du tiroir du jour ; date d'aujourd'hui ou future refusée côté serveur ; gardé par le navigateur dans `geodoku:finished-days-v1`, 730 jours). La note de difficulté de fin de partie a été retirée avec #70 (assez de joueurs pour lire la difficulté dans le taux de victoire et les erreurs par case) : ni modale, ni ligne de partie, ni admin. **Saisie local-first** : un coup est jugé contre `validAnswers` côté client, la case se remplit tout de suite, puis le coup rejoint une file ([`moveSync.ts`](src/features/game/logic/moveSync.ts), `geodoku:move-sync-v1`) envoyée **dans l'ordre**, un coup à la fois, par `playMove({date, token, clientId, moveIndex, cellKey, countryCode})` ([`useGameState`](src/features/game/hooks/useGameState.ts)). Le jeton (UUID v4) est tiré par le navigateur au premier coup ; le serveur n'en garde que le hash SHA-256 et crée la ligne à ce premier coup. Le rang attendu se lit dans la ligne (cases remplies + erreurs) : un rang déjà appliqué renvoie `duplicate` sans rien écrire (idempotence sans reçu), un rang en avance est refusé. Le serveur rejoue le coup avec la règle du client (`applyMove`) ; une erreur n'écrit que dans la ligne du joueur, jamais dans `cellStats`. Un refus définitif (`date_mismatch`, `unknown_game`, `rate_limited`…) arrête l'envoi : la partie continue **en local seulement**, sans plantage. Une partie commencée sans file (avant #70, ou stockage plein) reste locale de bout en bout.

**Endpoints rappel** ([`convex/push.ts`](convex/push.ts), #194) : `push.vapidPublicKey` (la clé publique du déploiement, ou `null`), `push.subscribe` (crée ou met à jour l'abonnement de l'appareil, `finishedDate` évitant un rappel le jour même ; rend `subscribed` ou `rate_limited`), `push.update` (heure, langue, fuseau), `push.unsubscribe` et `push.markFinished({endpoint, date, themes, locale, timeZone})` (date du jour ou de la veille UTC ; remet à zéro les rappels sans partie ; langue et fuseau suivent l'appareil). `update` et `markFinished` rendent `false` quand l'abonnement n'existe plus : l'appareil l'oublie alors. Aucune query ne lit les abonnements.

**Endpoints archive** (mode entraînement, **lecture seule**) : `getReplayableGrids` (J-1 → J-30, **sans `validAnswers`** — la liste ne doit rien révéler), `getReplayGrid({date})` (grille + réponses) et `games.getReplayStats({date})` (répartition figée, erreurs par case et nombre de parties finies). Les deux derniers sont gardés par `assertReplayableDate` ([`gameWriteValidation.ts`](convex/gameWriteValidation.ts)) : **le refus des dates `>= todayUTC()` est le point critique** — sans lui, `/archive/<demain>` livrerait la grille du lendemain avec ses réponses. Une date hors fenêtre **lève** ; une grille absente renvoie `null` (trou de données, pas une demande illégitime). Aucune mutation, donc aucun rate-limit sur ce chemin. Les journées d'avant la bascule n'ont que leur répartition (importée), pas de lignes de partie : leurs taux d'erreur restent vides.

**Endpoints admin** (token `ADMIN_TOKEN`) : `getScheduledGrids`, `getGridCellMetrics` et `getDailyGameStats` (ex-`getGridFeedbackStats`, recalculés depuis `games` et `cellStats`, [`gameStats.ts`](convex/lib/gameStats.ts) ; vides avant la bascule de #70), `getPoolStats`, `refreshPool`, `retryPoolFinalization`, `runEnsureTomorrow`, `reports.listReports` (paginé, les plus récents d'abord, par statut), `reports.countNewReports`, `reports.setReportStatus`, etc. Après activation, `refreshPool` retourne d'éventuels warnings de finalisation ; leur retry ne doit jamais relancer une génération.

**Rate limiting** ([`convex/rateLimit.ts`](convex/rateLimit.ts)) : le `clientId` (localStorage) ne sert plus qu'à **créer** une partie anonyme (`createGamePerMinute` 1/min, `createGamePerDay` 3/jour) ; ensuite la limite se fait par hash de jeton (`move`). Un refus ne lève pas : il rend `rate_limited` et compte dans `healthCounters` (une exception annulerait le compteur). Compte (#155) : coups par id de compte (même seau `move`), écritures du profil et rattachement (`accountWrite`), codes par e-mail (`sendCodePerEmail` : 4 d'affilée puis 10 par jour et par adresse ; `sendCodeGlobal` : 100 par jour, qui protège le quota Mailjet de 200 par jour). Le limiteur de Better Auth, en mémoire, est désactivé : les fonctions Convex ne partagent pas de mémoire. Signalements (#127) : `reportPerClient` (clé `clientId`, 3 d'affilée puis 10 par jour, jamais stockée dans `reports`) et `reportGlobal` (50 par jour en tout : chaque signalement accepté part par e-mail, et le quota Mailjet garde ainsi de quoi envoyer les 100 codes). L'idempotence passe avant la limite : un renvoi ne consomme rien. Rappel (#194) : `pushSubscribe` (clé `clientId`, 3 abonnements d'affilée puis 5 par jour) à la création seulement ; régler, couper et signaler une partie finie demandent de connaître l'`endpoint`, long et imprévisible. Le serveur n'accepte que les adresses des services de push (Google, Mozilla, Apple, Microsoft) : il leur enverra une requête.

**Admin UI** ([`src/features/admin/AdminPage.tsx`](src/features/admin/AdminPage.tsx)) : `PoolOverviewPanel` (santé pool), `ReportsPanel` (signalements, #127 : compteur des nouveaux, filtre par statut, texte brut, « Traité » / « Rejeté », « Voir le jour » ouvre la date dans le calendrier), `GameCalendar` + `GridDayDetail` (métriques par jour ; par case, côte à côte, la facilité estimée via `topKPopularity`, la part de parties finies où le joueur s'est trompé, comme le calque « Erreurs », et la part où la case est restée vide, qui voit le joueur qui ne tente rien ; taux masqués sous 5 parties finies ; les jours d'avant la bascule du 5 novembre 2026, `GAME_ROWS_SINCE`, n'ont que leur répartition des pays et le disent, #160, #58), `GameHealthPanel` (win rate ~30 j, jour en cours hors moyenne, pic et creux), `ConstraintExplorerPanel` (intersection des listes ISO3 + chevauchement générateur, analyse 100 % client). Pas de panneau de tuning : ajuster `gridConstants.ts` + simuler.

**Règles Convex.** Pas de `.filter()` sur queries — index `by_<field>_and_<field>`. `gridGenerator`/`gridScheduler`/`gridConstants` restent **purs** (importables depuis Vitest et scripts).

## 7. Commandes utiles

```bash
# Dev
pnpm dev                          # Vite (--host)
pnpm convex:dev                   # Convex cloud dev

# Qualité (aussi dans pre-commit Husky)
pnpm lint                         # biome check + tsc
pnpm typecheck
pnpm test                         # Vitest (e2e/ exclu)
pnpm format
pnpm check:design-system          # audit tokens/DS sur src/**/*.tsx (job quality)
pnpm check:dead-code              # Knip : fichiers, exports et dépendances que personne n'utilise (knip.jsonc, job quality)
pnpm check:bundle                 # vite build + budget bundle joueur 300 KiB, bloquant (job quality)

# E2E Playwright — nécessite une grille du jour
pnpm test:e2e
pnpm test:e2e:ui
pnpm test:e2e:reset               # environnement dev perso jetable uniquement

# Build & release
pnpm build
pnpm release                      # liste les commits pas encore en prod ; `pnpm release patch|minor|major` bumpe package.json (§11)

# Contenu & pool
pnpm build:countries             # regen réseau du snapshot content/ (+ enchaîne build:answers)
pnpm build:answers               # re-dérive content/constraints/<id>/answers.ts (hors-ligne)
pnpm check:content               # cohérence content/ (job quality + pre-commit) : obsolescence des listes + fraîcheur des faits dérivés + cohérence souveraineté + seam terminal + provenance SOURCE.md + sources des contraintes (about.ts)
pnpm analyze:pool
pnpm simulate:scheduling          # validateur changement contraintes
pnpm simulate:players             # dry-run par défaut ; --execute pour écrire (develop/dev)
pnpm analyze:observed
pnpm export:analytics             # écrit par défaut dans docs/reports/ (gitignored)

# Reproduire / observer prod (ou develop) en local — LE workflow par défaut
pnpm dump:prod                    # copie l'état prod → cloud dev local
pnpm dump:develop                 # copie l'état develop → cloud dev local
pnpm dump:prod-to-develop         # ops : aligner develop sur prod (confirmation interactive)
# … puis re-générer le pool via l'UI /admin (refreshPool). JAMAIS wipe+seed pour ça.

# Dev local VIDE / nouvel environnement UNIQUEMENT (ne reproduit PAS prod)
pnpm seed:grids
pnpm wipe:db                      # dev:* uniquement + ALLOW_DESTRUCTIVE_DEV_COMMANDS=true côté Convex
pnpm exec convex env set ADMIN_TOKEN "xxx"
```

> **⚠️ Reproduire prod/develop en local = `pnpm dump:[env]` puis régénérer le pool via l'UI
> `/admin` (`refreshPool`) — jamais `wipe:db` + `seed:grids`.** Ces deux dernières
> n'initialisent qu'un dev local vide ou un nouvel env ; elles ne reproduisent PAS
> l'état ni le comportement de prod (pool et grilles servies différents). Prod et
> develop ont des **données persistantes** : on ne les wipe jamais. Pour diagnostiquer
> un souci observé en prod, on **dump puis on observe**.

**Pre-commit** ([`.husky/pre-commit`](.husky/pre-commit)) : `lint-staged` (Biome sur fichiers stagés, auto-fix + re-stage) → si fichiers stagés : `typecheck` → `pnpm test` → `pnpm check:content` (~1 s, attrape l'oubli de `build:answers` avant l'aller-retour CI) (skip si rien en stage, ex. `amend --no-edit`). Pas d'e2e (trop lent) — e2e en CI. `core.hooksPath` posé au `pnpm install` (`prepare`). Bypass : `git commit --no-verify` ou `HUSKY=0`.

## 8. CI, Vercel et `convex/_generated`

**GitHub Actions** ([`.github/workflows/`](.github/workflows/)) :

- `quality` ([`ci.yml`](.github/workflows/ci.yml), sans secret) — doublons de dépendances (`pnpm dedupe --check`), lint, typechecks, Vitest, design system, code mort (Knip) et bundle. Push `main`/`develop` + PR vers `main`/`develop`. Le contrôle des doublons compte d'autant plus que l'e2e saute les PR Dependabot : en 2026-11, `vaul` gardait son ancienne copie de `@radix-ui/react-dialog` après une montée, et la page ne répondait plus aux clics une fois la modale de résultat fermée. Une PR qui échoue là se corrige par `pnpm dedupe`.
- `Playwright e2e` ([`e2e.yml`](.github/workflows/e2e.yml)) — Playwright contre `vars.VITE_CONVEX_URL` = deploy `preview/develop`, d'adresse fixe (cf. ci-dessous). Pas de deploy key ni seed (develop déjà seedé, cron horaire). **Une fois par commit, au push sur `develop`** (et sur les PR vers `develop`), **jamais sur `main`** (#178) : la PR `develop → main` a pour tête celle de `develop`, dont le check « Playwright e2e » satisfait déjà la règle de `main`. La relancer sur la PR puis sur le commit de merge (même code, même backend) faisait attendre chaque mise en prod ~20 min. Corollaire : une PR vers `main` d'une autre branche que `develop` reste bloquée, faute de ce check. Servi par `vite preview` avec les en-têtes de `vercel.json`, CSP bloquante comprise (§8, Content-Security-Policy). Lancé en parallèle de `quality`, dans l'image Docker officielle de Playwright, dont la version est lue dans le lockfile (rien à changer à une montée de `@playwright/test`). **Sérialisé** (`concurrency: e2e-develop`). ⚠️ soumet de vrais guesses → bruite les stats develop (staging assumé). **Sauté sur les PR Dependabot** (`github.actor`) pour cette raison précise : un bump de dépendance ne vaut pas de polluer les stats de staging. Le build reste couvert, `quality` lançant `check:bundle` (qui fait un `vite build`), et la suite complète tourne au merge dans `develop`.
- `Deployment check` ([`deploy-check.yml`](.github/workflows/deploy-check.yml), [`check-deployment.sh`](scripts/ci/check-deployment.sh)) — à chaque déploiement Vercel réussi (develop et prod), sur l'adresse propre du déploiement : `/`, `/about` et `/archive` redirigent en 302 vers `/en/…`, ou vers `/fr/…` avec le cookie `geodoku_locale=fr`, et la cible répond 200 ; `/en` porte une CSP bloquante (un retour en `Report-Only` échoue). Seul contrôle automatique du middleware, que l'e2e (`vite preview`) ne sert pas : en #176, il répondait 500 sur develop sans qu'aucun check ne rougisse. Le check se pose sur le commit déployé, donc sur la PR `develop → main` ; en prod, il ne peut que détecter (retour arrière par Instant Rollback de Vercel). Secret `VERCEL_AUTOMATION_BYPASS_SECRET` (clé « Protection Bypass for Automation » de Vercel) : les adresses de déploiement sont protégées, seuls nos domaines sont publics.

**Mapping branche → environnement :**

| Contexte           | Front             | Backend Convex                 | Données                    |
| ------------------ | ----------------- | ------------------------------ | -------------------------- |
| `main`             | Vercel Production | prod                           | persistantes               |
| `develop`          | Vercel Preview    | `preview/develop` (n'expire jamais) | persistantes               |
| toute autre branche (WIP, `claude/*`, `dependabot/*`) | aucun déploiement | aucun | — |
| local              | `pnpm dev`        | cloud dev perso (`convex dev`) | gérées manuellement        |

**`preview/develop` ne doit jamais expirer.** Convex supprime un preview deployment
5 jours après sa création sur les offres Free/Starter (14 jours sur les offres
payantes), quelle que soit l'activité. Pour `develop`, cela changeait l'adresse
(et cassait `vars.VITE_CONVEX_URL`) et effaçait les données tous les 5 jours :
le déploiement est donc réglé pour ne jamais expirer dans le dashboard Convex,
depuis le 2026-10-20. Recréé ce jour-là (`seed:autoSeedIfEmpty`), il a été
réaligné sur la prod par `pnpm dump:prod-to-develop` le même jour. À la
bascule de #70, il a été recréé en `eu-west-1` (même réglage, nouvelle adresse,
données reprises de l'ancien déploiement par export, transformation et import). Aucun outil ne
resynchronise l'adresse : si les e2e ne joignent plus Convex, c'est que ce réglage
a sauté.

**Content-Security-Policy** (#180), **bloquante depuis la 3.1.5**, dans les en-têtes de [`vercel.json`](vercel.json) : le site, Convex (`*.convex.cloud` en HTTPS et WebSocket, `*.convex.site` pour Better Auth) et l'hôte PostHog (`https://e.geodoku.app`, events et scripts d'extensions) ; `style-src 'unsafe-inline'` pour les attributs `style` du pré-rendu ; aucun script inline (le JSON-LD n'est pas exécuté) ; `frame-ancestors 'none'`, avec `X-Frame-Options: DENY` gardé pour les navigateurs qui l'ignorent. Elle a tourné trois jours en `Report-Only` en prod avant de bloquer : `develop` n'a pas de jeton PostHog, une CSP relue sur develop ne voit ni le script, ni les extensions, ni les envois de PostHog. Sur `www.geodoku.app` seulement (`has` / `missing` sur l'hôte, pour que develop n'écrive pas dans le projet de prod), les violations des vrais joueurs partent au point de collecte CSP de PostHog (event `$csp_violation`, `eu.i.posthog.com/report/`, jeton public du projet, sans échantillonnage), en `report-uri` et `report-to` : en bloquant, elles servent de surveillance. **Bruit connu**, à ne pas prendre pour une casse : scripts `inline` signalés par Firefox depuis des extensions (`$csp_source_file` `moz-extension` ou « sandbox eval code »), images d'extensions (Joko), scripts injectés par les navigateurs intégrés aux applis (`connect.facebook.net/…/pcm.js` depuis l'appli Facebook sur iPhone, `FBAN/FBIOS` dans le user agent), `vercel.live` (barre d'outils Vercel, coupée en production). Une casse réelle se reconnaît à un groupe venu de Chrome ou Safari, sur nos pages, depuis notre propre code. **L'e2e sert la même politique** : `vite preview` reçoit les en-têtes que `vercel.json` sert hors de `www` ([`vercelHeaders.ts`](scripts/build/vercelHeaders.ts), `preview.headers` de `vite.config.ts`), donc une origine oubliée casse l'e2e avant la prod. Pas `vite dev`, dont le rechargement à chaud injecte un script inline. **Toute nouvelle origine** (script, API, police, image) s'ajoute à cette politique.

L'`ignoreCommand` de [`vercel.json`](vercel.json) ne déploie que `main` et `develop` (#149) : toute autre branche poussée (travail, `claude/*` ouvertes par les sessions cloud, Dependabot) ne crée ni preview Vercel ni déploiement Convex preview. Chacun de ces previews était seedé au premier déploiement (`seed:autoSeedIfEmpty` génère un pool complet puis appelle `assignGridForDate` date par date, qui relit tout le pool à chaque fois), pour un environnement jetable que personne n'ouvrait. Pour prévisualiser une branche malgré tout, l'ajouter le temps du besoin au `case` de l'`ignoreCommand`, dans un commit de cette branche.

**Suppression des branches.** Le repo supprime la branche de tête après merge (`delete_branch_on_merge`), ce qui nettoie les branches de travail et Dependabot. `develop` en est exemptée par le ruleset « develop — suppression interdite », dont la seule règle est l'interdiction de suppression : les push forcés après rebase restent permis. Sans lui, le merge d'une PR `develop → main` supprimait `develop` (2026-10-15), et GitHub redirigeait alors vers `main` les PR qui la visaient. `main` est gardée par son propre ruleset, « Main protection ».

**Dependabot** ([`.github/dependabot.yml`](.github/dependabot.yml)) — cible `develop` (le flux est `develop → main`, une PR sur `main` serait inmergeable), cadence mensuelle, **un seul groupe prod+dev** : des groupes séparés bloquent les bumps couplés (`convex-test` exige un `convex` récent). Les **majeures npm sont ignorées** — elles demandent du code à adapter et se font délibérément, pas en cliquant une PR. Avant une majeure, lire ses `peerDependencies` : React Router 8 exige React ≥ 19.2.7 et a tourné deux mois sur React 18 sans que rien ne casse à l'écran, jusqu'au pré-rendu ; il reste en 7.x tant que React 19 n'est pas passé. Majeures en attente : #144. `world-countries` est ignoré entièrement : c'est une source du snapshot `content/countries/`, que `check:content` confronte aux monnaies et gentilés committés — il se met à jour avec `pnpm build:countries`, jamais par un bump isolé.

**Build Vercel :**

```bash
pnpm exec convex deploy --preview-run seed:autoSeedIfEmpty --cmd 'vite build' --cmd-url-env-var-name VITE_CONVEX_URL
```

`--preview-run` seed uniquement en preview, jamais en prod. Clé : `CONVEX_DEPLOY_KEY` par environnement.

**Variables Convex du compte (#155)**, par déploiement, à poser **avant** de déployer le code : `BETTER_AUTH_SECRET` (aléatoire, un par déploiement), `SITE_URL` (l'origine de la page : `https://www.geodoku.app` en prod, `https://www.dev.geodoku.app` pour develop, l'apex redirigeant vers `www`), `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` (sans eux, pas de Google), `MAILJET_API_KEY` et `MAILJET_SECRET_KEY`. En dev seulement : `EXTRA_TRUSTED_ORIGINS` (autres origines, séparées par des virgules : un autre port, un téléphone sur le réseau local) et `LOG_AUTH_CODES=true` (sans clés Mailjet, le code est écrit dans les logs Convex au lieu d'être envoyé ; jamais en prod). Redirection Google : **sur le site, jamais sur `convex.site`** (Google n'accepte que des domaines qu'on possède) : `<SITE_URL>/api/auth/callback/google`, soit `https://www.geodoku.app/…`, `https://www.dev.geodoku.app/…` et `http://localhost:5173/…`. La page relaie aussitôt vers la même route chez Convex, avant tout rendu ([`convexSite.ts`](src/lib/convexSite.ts), `main.tsx`, réécriture vers `/app-shell` dans `vercel.json`), et Better Auth échange le code avec cette même adresse (`redirectURI`). Côté Vercel, rien : l'adresse `.convex.site` se déduit de `VITE_CONVEX_URL`.

**Clés VAPID du rappel (#194)**, par déploiement, avant ou après le déploiement du code : `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY` (une paire par déploiement, `pnpm exec web-push generate-vapid-keys`), et `VAPID_SUBJECT` facultatif (`mailto:support@geodoku.app` par défaut). La clé publique est lue par la page (`push.vapidPublicKey`) : sans elle, le rappel n'est proposé nulle part et le cron ne fait rien ; il apparaît dès qu'elle est posée. Develop : `--deployment preview/develop`, prod : `--prod`. Changer la paire rend les abonnements existants inutilisables (refusés par le service de push, donc supprimés).

**Alertes par e-mail (#127, #128)** : `ALERT_EMAIL_TO` (`support@geodoku.app`), **sur la prod seulement**. Sans elle, ni signalement ni grille manquante ne part par e-mail (une ligne dans les logs) : develop, où les e2e signalent, et les déploiements de dev restent muets. Le lien vers `/admin` des e-mails se construit sur `SITE_URL`.

Le CLI Convex exécute d'abord `--cmd 'vite build'`, puis pousse les fonctions,
index et schéma. Vercel n'expose toutefois le bundle qu'après le succès de la
commande complète : le push Convex précède donc toujours l'exposition du nouveau
frontend aux joueurs, et un échec du push fait échouer le déploiement Vercel.

**Pré-rendu** (#139). Tout `vite build` se termine par le plugin `geodoku-prerender`
([`vite.config.ts`](vite.config.ts), [`scripts/build/prerender.ts`](scripts/build/prerender.ts)) :
build SSR de [`src/entry-server.tsx`](src/entry-server.tsx), puis un vrai HTML par page
publique et par langue (`PRERENDERED_PAGES`, [`pageMeta.ts`](src/app/pageMeta.ts)), avec
titre, description, canonical, `hreflang` et `og:image:alt` propres à la page ; l'accueil seul
porte les données structurées (JSON-LD, `structuredData`), dans sa langue. Les robots des moteurs IA
n'exécutent pas le JavaScript : sans ce HTML, ils ne voyaient qu'un `<div id="root">` vide.
Une modale ne passe pas au pré-rendu : `HowToPlayLink` y ajoute donc ses règles, sous
`import.meta.env.SSR`, masquées à l'écran (`sr-only`) — le contenu exact de la modale ouverte
aux nouveaux visiteurs, absent du rendu client, sans rien changer à l'affichage.
Le client garde `createRoot().render()` ; le HTML servi est l'app en chargement, déjà
stylée, que React remplace par un rendu identique. Fichiers au format `cleanUrls` de
[`vercel.json`](vercel.json) (`fr/privacy.html`, `en/privacy.html`…), avec `trailingSlash: false` : `/fr/privacy/`
est redirigé vers `/fr/privacy`, une seule adresse par page. Les adresses sans langue n'ont
pas de fichier (middleware, §4 i18n) ; `index.html` n'est que le gabarit. Les autres routes du SPA
(`/fr/archive…`, `/en/archive…`, `/admin`) sont réécrites vers `/app-shell` (le fichier
`app-shell.html` ; avec `cleanUrls`, viser `.html` donne un 404), le gabarit vide, pour ne
pas afficher l'accueil avant `/archive` ; son en-tête ne décrivant aucune page réelle, ce
gabarit porte un `noindex`. **Toute nouvelle route du SPA doit y être ajoutée**,
sinon elle répond 404 : le reste reçoit `404.html`, ce même gabarit avec un vrai statut 404
(#141) — le joueur est renvoyé vers l'accueil, un robot voit une page inexistante.
`sitemap.xml` est généré depuis les pages pré-rendues, jamais écrit à la main. Sous
Node, rien ne doit toucher au navigateur au chargement d'un module. Le client Convex y
reçoit une adresse factice (`import.meta.env.SSR`, branche absente du bundle navigateur) :
il ne se connecte qu'à la première souscription, qui n'a jamais lieu au pré-rendu, donc
le build n'a besoin ni du réseau ni de `VITE_CONVEX_URL`, que le job `quality` de la CI
n'a pas.

**`convex/_generated/` est versionné** — régénérer avec `pnpm convex:dev` ou `pnpm exec convex codegen` après changement schéma/API et commiter le diff.

## 9. Anti-patterns à bannir

- 🚫 Over-engineering, features spéculatives, code mort (gardé par `pnpm check:dead-code` : un export que seul son fichier lit n'est pas signalé, un symbole que personne ne lit l'est).
- 🚫 Logique dans les composants au-delà du formatting.
- 🚫 Données dérivées stockées.
- 🚫 Tests de composants visuels (low ROI).
- 🚫 Bordures pour sectionner (cf. design system).
- 🚫 Commentaires qui paraphrasent le code.

## 10. Analytics produit (PostHog)

Complémentaire à Convex (`games`/`cellStats` = santé grilles ; PostHog = parcours joueur). **Convex = source de vérité** en cas de chevauchement.

**Chargement différé** (#180) : posthog-js pèse plus que react-dom, il n'est donc jamais importé en statique. Tout passe par la façade [`analytics.ts`](src/app/analytics.ts) (`useAnalytics()`, `analytics` hors React, `useFeatureFlagEnabled`), qui met les appels en file et charge [`posthogClient.ts`](src/app/posthogClient.ts) après l'événement `load` ; la file est rejouée dans l'ordre juste après `init`, avant le pageview initial (les `register` y arrivent donc à temps), et une exception levée avant le chargement est attrapée par `watchEarlyErrors`. `pnpm check:bundle` échoue si posthog-js revient dans le graphe initial. **Init** ([`posthogClient.ts`](src/app/posthogClient.ts)) : `autocapture: false`, `persistence: "localStorage"` (pas de cookies). **Pas d'init sans jeton** : les previews Vercel n'ont volontairement pas de `VITE_POSTHOG_PROJECT_TOKEN` (stats non polluées), chaque appel de la façade y est un no-op (`disableAnalytics`). **Pas d'init en local** non plus (`isDevHostname`, [`analyticsNoise.ts`](src/app/analyticsNoise.ts)), jeton présent ou non : le dev envoyait ses events et ses exceptions au projet de prod et déclenchait l'alerte d'exceptions (#151). Le même module fournit le `before_send` qui jette les exceptions inexploitables (`Script error.`, extensions, `ResizeObserver`) : en ajouter une seulement si elle n'a aucune piste d'action. Pas de `identify()`, pas de PII. Tenir [`/privacy`](src/features/legal/PrivacyPage.tsx) à jour.

**Conventions.** Events `snake_case`, passé (`game_completed`). `analytics.capture(...)` via `useAnalytics()`, jamais `posthog-js` ni `@posthog/react` directement. `grid_date` sur events partie. **Vérifier le catalogue avant d'en ajouter.**

**Super-propriétés** (`posthog.register`, portées par tous les events, persistées en localStorage) : `locale` (langue active, [`LocaleContext`](src/i18n/LocaleContext.tsx)) et `signed_in` (booléen, compte connecté ou non, [`AccountContext`](src/features/account/AccountContext.tsx), mis à jour à la connexion comme à la déconnexion ; rien n'est posé pendant la vérification de la session, les events gardent la dernière valeur). `display_mode` (`standalone` / `browser`, lu une fois au démarrage, `watchInstallEvents` dans [`useInstallHelp`](src/features/install/hooks/useInstallHelp.ts), #167) : la seule mesure de l'installation sur iOS, qui ne signale rien. **L'installation ne se lit qu'en agrégat** (joueurs distincts en `standalone` par jour) : sur iOS, l'app installée repart d'un localStorage vide, donc d'un nouveau `distinct_id`, et aucun entonnoir ne relie `install_help_opened` dans Safari à la personne de l'app. Jamais d'identifiant ni de donnée du compte dans une super-propriété.

| Domaine | Events |
| ------- | ------ |
| Partie | `game_started`, `session_resumed`, `cell_opened`, `guess_submitted` (émis à l'accusé serveur d'un coup réussi par `playMove`, jamais pour un `duplicate`, avec `replayed` (coup joué avant le chargement) et `submit_latency_ms` hors rejeu), `guess_failed`, `game_completed` (n'émet plus `grid_score_percent` — dérivable de `filled_cells`+`lives_left`) |
| Saisie | `guess_modal_closed` (`grid_date`, `mode`, `cell`, `outcome` : `found`/`dismissed`/`game_over`, `duration_ms`, `query_edits`, `no_results_seen`, `failed_attempts`, `had_query`, `query_length`) : une ouverture de la modale = un event, émis à **chaque** fermeture depuis #152 ([`useGuessModalAnalytics`](src/features/game/hooks/useGuessModalAnalytics.ts)). Avant, il n'était émis qu'à l'abandon et sans `outcome` ni `mode` : un taux d'abandon filtre `coalesce(outcome, 'dismissed') = 'dismissed'`. Partagé daily/entraînement, distingué par `mode` (absent avant #152). |
| Résultat | `result_screen_viewed`, `solution_viewed` (`source` : `dismiss_modal`/`view_answers_button`, plus de `skip_feedback` depuis #70), `result_shared` (portent `score_total`/`score_grid`/`score_rarity`/`score_lives` — les anciens `originality_*`/`grid_score_percent` sont **retirés**, groupements dashboards à recréer), `result_comparison_viewed` (`grid_date`, `source` : `pill`/`swipe`/`dots`, `thin` : cohorte mince ; première arrivée sur la page « scores du jour » de la modale, une fois par ouverture, #70), `scoring_info_opened` (prop `source`: `result_screen`). `difficulty_rated` est retiré avec la note de difficulté (#70). |
| UI | `how_to_play_*`, `locale_changed` (prop `source`: `footer`/`suggestion`), `locale_suggestion_shown` / `locale_suggestion_dismissed` (props `from`/`to`/`basis` : `choice`/`country`/`browser` ; toast de suggestion d'une autre langue, #140 — `locale_changed` venu du toast porte aussi `basis`), `footer_link_clicked`, `survey_link_clicked` / `survey_dismissed` (props `source`: `result_screen`/`solution_screen`/`footer` et `survey_id` ; banderole sondage post-partie via `SurveyCta` — écran de résultat sous le partage + écran de solution — gated par feature flag PostHog `survey_active` ; `geodoku:survey-done` mémorise l'interaction **par sondage** (`SURVEY_ID`, à changer avec les URLs : un clic sur l'ancien sondage ne masque pas le nouveau) et dissocie clic (masquage définitif, cf. `isSurveyDone`) et fermeture (masquage du jour courant, réapparaît le lendemain, plus du tout après `MAX_SURVEY_DISMISSALS` fermetures) ; lien permanent et discret dans `AppFooter` (même flag, toujours affiché quel que soit `geodoku:survey-done`, mais un clic dessus masque aussi la banderole) pour rester accessible aux joueurs qui changent d'avis après avoir fermé la banderole) |
| Sources | `constraint_source_viewed` (`grid_date`, `mode`: `daily`/`training`, `surface`: toujours `playing`, `constraint_id`) — tap sur un en-tête de contrainte **en jeu uniquement** (toast de source, [`useConstraintSourceToast`](src/features/game/hooks/useConstraintSourceToast.ts)) ; sur la grille solution, l'en-tête ouvre le Drawer de contrainte à la place (`solution_constraint_opened`, ci-dessous) — `surface` reste dans l'event pour ne pas casser les groupements existants, bien qu'il ne prenne plus qu'une seule valeur. `blocked_cell_opened` (`grid_date`, `mode`, `cell`) : tap sur une case bloquée ⬛ en jeu, qui ouvre le même toast avec l'explication du blocage (#60) ; event distinct car une case n'a pas de `constraint_id` |
| Grille solution | `solution_cell_opened` (`grid_date`, `mode`, `cell`, `answer_count`) et `solution_constraint_opened` (`grid_date`, `mode`, `constraint_id`, `answer_count`) — tap sur une case ou un en-tête de la grille solution, qui ouvre le Drawer partagé ([`useSolutionDrawer`](src/features/game/hooks/useSolutionDrawer.ts)). `solution_layer_changed` (`grid_date`, `mode`, `layer` : `answers`/`errors`/`best`/`choices`, le calque affiché après le tap sur le coin, #70). Les deux events sont **partagés** daily/entraînement, distingués par `mode`, jamais émis en cours de partie (la grille solution n'existe qu'une fois `status !== "playing"`). `solution_screen_left` (`grid_date`, `mode`, `leave_reason` : `left`/`hidden`, `duration_ms`, `cells_opened`, `constraints_opened`) mesure chaque visite de la grille solution : retour au résultat, navigation, ou onglet masqué (le retour sur l'onglet ouvre une nouvelle visite ; additionner les visites par joueur et par grille). `country_sheet_opened` est retiré avec la fiche pays (#125) ; il reviendra avec elle. |
| Entraînement | `archive_opened`, `training_started` (`grid_date`, `resumed`, `restart`), `training_completed` (`grid_date`, `outcome`, `filled_cells`, `failed_attempts`, `given_up` : abandon, #148), `training_result_viewed` (`grid_date`, `outcome`, `score_total`/`score_grid`/`score_rarity` sur 900, `failed_attempts`) — **noms distincts des events daily** pour ne pas corrompre les groupements existants. Corollaire : le mode entraînement n'émet **aucun** event daily, `cell_opened` compris (il alimente le tunnel du quotidien) ; `game_started`/`game_completed`/`result_screen_viewed`/`cell_opened` restent daily-only. `scoring_info_opened` et `constraint_source_viewed` sont partagés, distingués par leur prop `mode`/`source`. |
| Légal | `legal_page_viewed`, `legal_page_left` (prop `page` : `privacy`, `changelog`, `about`), `changelog_announcement_shown` (`version`, `kind` : `spotlight`), `changelog_announcement_closed` (`version`, `kind`, `action` : `dismiss`/`cta`/`account`/`target`) |
| Signalement | `report_dialog_opened` (`source` : `solution_cell`/`solution_constraint`/`footer`/`about`, `mode` : `daily`/`training`, absent depuis le pied de page et « À propos ») et `report_submitted` (mêmes props + `category` : `content`/`bug`, `outcome` : `sent`/`duplicate`/`rate_limited`/`failed`, `failed` couvrant aussi l'abandon après 15 s hors ligne), **jamais le texte** (#127). Convex (`reports`) reste la source de vérité. |
| Installation | `install_help_shown` (`source` : `result_screen` seulement, le pied de page étant partout ; `guide` : `native`/`android`/`ios`/`in_app`, une fois par affichage de la modale), `install_help_opened` (`source` : `result_screen`/`footer`/`reminder`, ce dernier depuis la carte ou le réglage du rappel sur iOS, `guide`), `install_prompt_result` (`source`, `outcome` : `accepted`/`dismissed`/`unavailable`, invite native d'Android), `app_installed` (événement `appinstalled`, Chromium seulement). #167. |
| Fiabilité | `backend_timeout_shown`, `$exception` |
| Mes stats | `stats_page_viewed` (`signed_in`, une fois par arrivée, dès que l'on sait si le joueur est connecté), `stats_detail_opened` (`detail` : `day`/`themes`, une fois par ouverture de tiroir), `stats_page_left` (`signed_in` à la sortie, `leave_reason` : `left`/`hidden`, `duration_ms`, `days_opened`, `themes_opened`) : chaque visite de la page, sur le modèle de `solution_screen_left` (onglet masqué = fin de visite, le retour en ouvre une nouvelle), [`useStatsVisit`](src/features/stats/hooks/useStatsVisit.ts), #155. |
| Compte | `account_dialog_opened` (`source` : `title_link`/`invite_card`/`spotlight`, ce dernier venu du bouton « Créer un compte » de l'annonce en jeu), `account_sign_in_started` (`method` : `email`/`google`), `account_code_requested` (`purpose` : `sign-in`/`change-email`/`delete-account`, `outcome` : `sent`/`too_many`/`offline`/`invalid_email`, `resent` ; chaque demande partie au serveur, pas un code resservi), `account_code_rejected` (`purpose`, `reason` : `wrong`/`expired`/`too_many_attempts`/`offline`), `account_signed_in` (`method` : `email` au code juste, `google` au retour de Google, grâce à une marque `geodoku:google-sign-in` en sessionStorage, [`googleSignIn.ts`](src/features/account/logic/googleSignIn.ts)), `account_created` (`attached_games` : parties de l'appareil rattachées, `method`), `account_welcome_completed` (`name_changed`, `country_set` : « C'est parti » de la bienvenue ; une bienvenue fermée n'émet rien), `account_signed_out`, `account_email_changed`, `account_deleted`. Funnel : `account_dialog_opened` → `account_sign_in_started` → (`account_code_requested` `sent`) → `account_signed_in` → `account_created` → `account_welcome_completed`. **Toujours anonymes** : pas d'`identify()`, ni e-mail, ni nom, ni pays, ni id de compte (#155). Dashboard PostHog « Geodoku — Mes stats & compte ». |
| Rappel | `reminder_offer_shown` (`variant` : `enable`/`install`, une fois par ouverture de la modale), `reminder_offer_dismissed`, `reminder_enabled` (`source` : `result_screen`/`stats`/`auto`, ce dernier pour l'activation de l'app installée, `hour`), `reminder_permission_denied` (`source`, `permission` : `denied`/`default`), `reminder_disabled` (`source`), `reminder_opened` (`template` : `strong`/`weak`/`new_constraint`/`neutral`, lu au démarrage sur `?from=reminder`, puis retiré de l'adresse). Aucun identifiant de l'abonnement. #194. |
| Serveur | `server_health_hourly` (`hour`, `games_created`, `rate_limited`, `max_country_increase`, `reminders_sent`, `reminders_failed`, `subscriptions_expired`), envoyé par le cron Convex `server health hourly` avec un `distinct_id` fixe et `$process_person_profile: false` : aucune personne, aucun identifiant. Alertes réglées dans PostHog. |

Source de vérité détaillée : grep `analytics.capture` dans le code.

## 11. Checklist avant PR / fin de ticket

**Toujours**

- `pnpm lint` et `pnpm test` (aussi exécutés au pre-commit Husky)
- Issue référencée dans le commit, **fermée à l'arrivée sur `develop`** (« Sur develop »), et Project à jour aux quatre moments de §12 (création, début, `develop`, prod)

**Selon le périmètre**

| Changement | Vérification |
| ---------- | ------------ |
| Logique pure (`logic/`, `convex/lib/*`) | tests unitaires ciblés + `pnpm test` |
| UI / styles | `pnpm check:design-system` (skill local `/verify-design-system` optionnel) |
| Parcours jeu (grille, modale, résultat, persistance) | `pnpm test:e2e` contre un backend avec grille du jour ; `wipe` + `seed` uniquement sur un dev perso jetable |
| Mode entraînement / fenêtre de rejeu | tests `replayWindow` + `trainingPersistence` + `dailyGate` ; `e2e/archive.shared.spec.ts` (inclut le refus serveur des dates futures) |
| Compte / auth (#155) | `convex/accountWrites.test.ts` ; `pnpm exec convex dev --once` (les `returns` ne sont vérifiés qu'à l'exécution) ; parcours réel contre un déploiement de dev avec `LOG_AUTH_CODES=true` (code lu dans les logs) |
| Contraintes / pool / scheduler | `pnpm simulate:scheduling` ; pour observer sur données réalistes : `pnpm dump:prod` puis régénération via `/admin` (`refreshPool`) — **pas** `wipe`+`seed` |
| Schéma ou API Convex | `pnpm convex:dev` / codegen + commiter `convex/_generated/` |
| Texte utilisateur | clés `fr` + `en` via `translate()` |
| Nouvel event analytics | grep catalogue §10 / code existant |
| Release / PR `develop → main` | voir « Versions » ci-dessous |
| Convention / commande / flux documenté | mettre à jour `AGENTS.md` ou `README` si pertinent (cf. §4 Documentation) |

**E2E — conventions.** `*.shared.spec.ts` → tous navigateurs ; `*.desktop.spec.ts` → Chromium ; `*.mobile.spec.ts` → profils mobile. Workers sérialisés. Voir [`playwright.config.ts`](playwright.config.ts).

**Versions (SemVer).** Chaque mise en prod (PR `develop → main`) monte `package.json#version`, au dernier commit avant la PR :

- `patch` : correctifs, rien de nouveau pour le joueur. Rien d'autre à faire.
- `minor` : une nouveauté que le joueur voit. Entrée en tête de `CHANGELOG_ENTRIES` ([`changelog.ts`](src/features/legal/logic/changelog.ts)) : `version`, `kind`, `dateYmd` (jour de la mise en prod, la date affichée et le mois de l'en-tête en dérivent), `title` et `body` en FR et EN.
- `major` : **sur décision de Thomas seulement**. Même entrée, plus un `milestone` (sous-titre) et un `announcement` : le spotlight qui montre la nouveauté en jeu pendant `ANNOUNCEMENT_WINDOW_DAYS`. Il s'accroche à un bouton existant (`ChangelogSpotlightTarget`) : pour une nouvelle cible, l'ajouter à l'union et envelopper le bouton dans [`ChangelogSpotlight`](src/features/game/components/ChangelogSpotlight.tsx), le bouton se mettant lui-même en valeur et fermant l'annonce au clic (`onDismiss("target")`), comme l'icône des stats dans `Header`. Une annonce peut ajouter un bouton « Créer un compte » (`accountCtaLabel`, ouvre la création de compte sur « Mes stats ») : elle ne s'affiche alors qu'aux joueurs sans compte.
- Texte joueur d'une `minor` ou d'une `major` : le montrer à Thomas et attendre son go avant de commiter.

`pnpm release` liste ce qui n'est pas encore en prod (`origin/main..HEAD`), `pnpm release patch|minor|major` monte la version. Trois gardes rendent l'oubli impossible : la CI refuse une PR vers `main` sans hausse de version ; `changelog.test.ts` refuse une `minor`/`major` sans entrée (MAJOR.MINOR de `package.json` = première entrée) et une majeure sans `milestone` ni spotlight ; au merge, [`release-tag.yml`](.github/workflows/release-tag.yml) pose le tag `vX.Y.Z` et la GitHub Release. `/changelog` n'affiche que les `minor` et `major`, mais son en-tête donne la vraie version, celle de `package.json` (`APP_VERSION`, injectée au build par `vite.config.ts`) : montée avant la PR, elle se vérifie déjà sur develop.

**Après un merge de contenu dans `main` : régénérer le pool en production.** Le
refill automatique n'a lieu qu'en dessous de `POOL_LOW_THRESHOLD` (50 candidats,
[`gridConstants.ts`](convex/lib/gridConstants.ts)) — avec ~950 grilles en stock
et une par jour, ce seuil n'arrive jamais. Une contrainte ajoutée, une liste
re-dérivée ou un fait corrigé **ne parviennent donc à aucun joueur** tant que
« Regénérer le pool » (`refreshPool`) n'a pas été lancé dans `/admin` sur la prod.
Aucune garde ne le signale : `getGridContentIssue` vérifie la validité des grilles
futures, pas leur fraîcheur éditoriale. Les grilles déjà publiées restent
protégées par `gridAnswers`.

## 12. Suivi des tâches (issues GitHub)

Le suivi vit dans les **issues GitHub** du repo et dans le Project
[Geodoku](https://github.com/users/Tomspace900/projects/1) (privé). Plus de Kanban
Markdown : un bug, une idée ou un chantier sans issue n'est pas suivi. Un correctif
trivial peut s'en passer.

- **Une tâche = une issue**, avec un label de type : `bug`, `feature`, `ux`,
  `contenu`, `tech`, `admin`, `analytics`, `marketing`, `release`, `idée`. Un gros
  chantier est une issue `epic` découpée en **sous-issues**, avec un **milestone** s'il
  avance par lots (refonte du contenu #38 → P4 #42, milestone « P4 — Fiches pays »).
- **Champs du Project** : `Status` et `Priorité` (🔴 Haute · 🟠 Moyenne · 🟢 Basse).
  Le tableau n'est utile que s'il est vrai : **tout agent qui crée, commence, livre ou
  met en prod une issue met son statut à jour dans la même session**, sans attendre
  qu'on le lui demande.

| Statut | On y met | On en sort |
| ------ | -------- | ---------- |
| Backlog | Une idée pas pour tout de suite, pas encore rédigée. Doit rester court. | Quand « Prêt » est vide : on en pioche une, on la rédige, elle passe en « Prêt ». |
| Prêt | Toute issue bien identifiée, **avec une priorité**. C'est la file de travail, dans laquelle on pioche par priorité. | Au début du travail (branche ou premier commit) : « En cours ». |
| En cours | Le travail a commencé. Une epic y reste tant que ses sous-issues avancent. | Issue simple ou sous-issue : arrivée sur `develop`. Epic : **uniquement sur feu vert explicite de Thomas**, souvent après plusieurs retouches. |
| Sur develop | Issue fermée à la main dès son arrivée sur `develop`. | Merge de la PR `develop → main`. |
| En prod | Le travail est en prod. | Fin. |
| Abandonné | Issue fermée en « not planned ». | Fin. |

- **« Prêt », c'est** : le constat ou le besoin est clair, la piste retenue est écrite
  (ou la décision à prendre est nommée), le hors-périmètre est dit s'il y a ambiguïté,
  les vérifications sont listées. Le format `## Constat` / `## Besoin` / `## Pistes` /
  `## Vérifications` le couvre. Une idée en une phrase reste en Backlog.
- **Les quatre moments où l'on touche au tableau** :
  1. **Création** : poser le statut (« Prêt » ou « Backlog ») et, en « Prêt », la priorité.
  2. **Début** : « En cours », et l'epic aussi si c'est sa première sous-issue.
  3. **Arrivée sur `develop`** : fermer l'issue à la main (`gh issue close N --comment
     "<hash>"`, car `Closes #N` ne ferme qu'au merge dans `main`, la branche par
     défaut) ; le workflow « Item closed » la passe en « Sur develop ». Jamais
     l'epic sans l'accord de Thomas.
  4. **Merge `develop → main`** : passer en « En prod » tout ce qui est « Sur develop »
     et les issues que la PR ferme (ordre ci-dessous : fermer, attendre, poser le
     statut, relire). La PR `develop → main` porte `Closes #<epic>`.
- **Workflows intégrés du Project** (réglés dans l'interface web, l'API ne les montre
  pas) : « Item added » → **Prêt** (colonne par défaut : une idée vague oubliée en
  « Prêt » se voit, une issue prête oubliée en Backlog disparaît) ; « Item closed » →
  **Sur develop** ; « Auto-close issue » ferme une issue passée en **En prod**.
  « Item closed » s'applique à **toute** fermeture, y compris celle d'« Auto-close » en
  prod et celle d'un abandon (constaté le 2026-10-22 sur #38 et #67). D'où la règle :
  pour « En prod » ou « Abandonné », **fermer d'abord, attendre une quinzaine de
  secondes, poser le statut, puis relire**. Le passage en prod se fait toujours depuis
  le `gh` local, qui peut corriger.
  Abandon : fermer en « not planned », puis passer en « Abandonné ».
- **Une issue de mise en prod** (`release`) ne sert que s'il reste des gestes manuels
  après le déploiement (régénérer le pool, Search Console). Sinon, la PR `develop → main`
  et l'epic suffisent.
- **Outils.** Les outils GitHub des sessions cloud ne gèrent pas les Projects v2 : le
  tableau se manipule avec le `gh` **local** de Thomas (scope `project`, posé une fois
  par `gh auth refresh -s project`), depuis une session locale ou une session Remote
  Control sur son Mac. Une session cloud sans accès au Mac le dit au lieu de sauter
  l'étape. Identifiants :

  ```bash
  # Project « Geodoku » n°1 : PVT_kwHOBW96fc4BmVUK
  # Status   PVTSSF_lAHOBW96fc4BmVUKzhk-x9g : Backlog f75ad846 · Prêt be9518dc · En cours 47fc9ee4
  #          Sur develop 6571d1bd · En prod 98236657 · Abandonné 656dff45
  # Priorité PVTSSF_lAHOBW96fc4BmVUKzhk-yCU : Haute 6085a7f0 · Moyenne e70ef5e7 · Basse 68bc87c3
  ITEM=$(gh project item-list 1 --owner Tomspace900 --limit 300 --format json \
    --jq '.items[] | select(.content.number == 52) | .id')
  gh project item-edit --project-id PVT_kwHOBW96fc4BmVUK --id "$ITEM" \
    --field-id PVTSSF_lAHOBW96fc4BmVUKzhk-x9g --single-select-option-id 47fc9ee4
  ```

- **Commits** : le code se fait sur le Mac de Thomas, commits à son nom empilés sur
  son `develop` local, sans PR, puis poussés par lui ou par la session locale avec son
  accord. Une session cloud ne commite ni ne pousse jamais sur `develop` : elle ne crée
  une branche `claude/…` que sur demande explicite, que Thomas intègre ensuite en local
  (squash ou cherry-pick). Les PR ne vont que de `develop` vers `main`.
- **Plans longs** : un plan d'exécution peut vivre dans `docs/` le temps du chantier,
  avec son issue comme point d'entrée. À la mise en prod, ses décisions durables
  passent dans `AGENTS.md`, `content/constraints/SOURCES.md` ou
  `docs/content-pipeline.md`, ses points ouverts dans des issues, et le plan est
  retiré : l'historique git le garde. Une décision durable ne vit jamais
  seulement dans un commentaire d'issue.
- **Repo public** : rien de privé dans une issue ni un commentaire. Pas de chiffres du
  sondage joueurs (ses docs sont gitignorés), pas de données de prod, pas de secrets.
