import { MatchStars, SeasonLeaders } from "./src/RecognitionViews";
import { DirectoryPanel } from "./src/DirectoryPanel";
import { MatchTabs, MatchReview } from "./src/MatchCentre";
import { MatchTab, swipedTab } from "./src/matchNavigation";
import { analyzeMatch } from "./src/matchAnalysis";
import { Guide } from "./src/Guide";
import { MatchExport } from "./src/MatchExport";
import { LiveConnectionSettings } from "./src/LiveConnectionSettings";
import { liveStatus } from "./src/liveStatus";
import { publicScore } from "./src/liveScore";
import { AccountPanel } from "./src/AccountPanel";
import { CompactControls, FitButtonLabels, MenuRow, SectionHeading } from "./src/ui";
import { AppBottomBar, HomeScreen } from "./src/HomeScreen";

const APP_VERSION = require("./app.json").expo.version;
import { LiveScoreSummary, LivePlayers } from "./src/LiveMatchPanels";
import { isAdditionalScoringStyle } from "./src/scoringStyles";
import { AdditionalScoringControls, FitScoringOverview } from "./src/ScoringStylePanels";
import { defaultAppearance, normalizeAppearance } from "./src/appearance";
import {
  SurfacePressable as Pressable,
  SurfaceView as View,
} from "./src/Surface";
import { useLivePublishing } from "./src/useLivePublishing";
import { LivePublishingPanel } from "./src/LivePublishingPanel";
import { LiveScoreHub, type LiveHubNavigation } from "./src/LiveScoreHub";
import { useOpenLive } from "./src/useOpenLive";
import { BroadcastPanel, LiveTeams } from "./src/BroadcastPanel";
import { ParentLink } from "./src/ParentLink";
import { AppText as Text, AppTextInput, FontScale } from "./src/Typography";
import { textScale } from "./src/fontScale";
import { SurfaceColor } from "./src/Surface";
import { Info } from "./src/Info";
import { teamLabels } from "./src/teamLabels";
import { matchPresets, presetRules } from "./src/matchPresets";
import { QuickThemeSwitcher } from "./src/QuickThemeSwitcher";
import { DisplayPicker } from "./src/DisplayPicker";
import { ShotEntry, hasBatRuns } from "./src/WagonWheel";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  PanResponder,
  ScrollView,
  StatusBar,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  Delivery,
  BetweenBallKind,
  legalDismissals,
  Event,
  Match,
  Player,
  Rules,
  SavedEvent,
  Team,
  bowlerOvers,
  defaultRules,
  deliveryLabel,
  inningsOvers,
  replay,
  teamsFor,
  validateEvent,
  validateRules,
  EndReason,
} from "./src/cricket";
import { deliveryTapGuard } from "./src/tapGuard";
import * as store from "./src/storage";
import {
  Button,
  Card,
  Field,
  Label,
  Theme,
  Toggle,
  ui,
  useColors,
} from "./src/ui";
import { RuleEditor } from "./src/RuleEditor";
import { RecentOvers, Scorecard, Stats } from "./src/MatchViews";
import { MyTeams, TeamManagerHandle } from "./src/MyTeams";
import { BackupManager } from "./src/BackupManager";
import {
  initialMatchDefaults,
  MatchDefaults,
  validateMatchDefaults,
} from "./src/matchDefaults";
import { Preferences, displayColors, readableText } from "./src/display";
import { StartupGate } from "./src/StartupGate";
import demoSeason from "./artifacts/Boundary-Cricket-Demo-Season-2026.json";
type Picker = {
  title: string;
  options: { id: string; name: string; detail?: string }[];
  selected?: string;
  choose: (id: string) => void;
  teamId?: string;
  teamRole?: "home" | "away";
  filter?: (p: Player) => boolean;
};
type Panel =
  | "matches"
  | "leaders"
  | "stars"
  | "directories"
  | "guide"
  | "connection"
  | "export"
  | "live"
  | "broadcast"
  | "liveTeams"
  | "liveWebsite"
  | "account"
  | "menu"
  | "defaults"
  | "setupRules"
  | "preferences"
  | "quickTheme"
  | "rules"
  | "shot"
  | "delivery"
  | "correction"
  | "wicket"
  | "more"
  | "matchMenu"
  | "scorecard"
  | "backup"
  | "share"
  | "stats"
  | "batters"
  | "between"
  | "teams"
  | "matchTeams"
  | null;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const matchDateParts = (value: string) => {
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00`)
    : new Date(value);
  if (Number.isNaN(parsed.getTime())) return { day: "", date: value };
  return {
    day: `${parsed.toLocaleDateString("en-ZA", { weekday: "short" })}.`.replace("..", "."),
    date: parsed.toLocaleDateString("en-ZA", { day: "2-digit", month: "2-digit" }),
  };
};
const teamAge = (team: Team) =>
  team.ageGroup ??
  (Number(team.name.match(/(?:under|u)\s*(\d{1,2})/i)?.[1] ?? 0) ||
    undefined);
const kinds: { id: Delivery["kind"]; name: string }[] = [
  { id: "run", name: "Bat runs" },
  { id: "wide", name: "Wide" },
  { id: "noBall", name: "No-ball" },
  { id: "bye", name: "Byes" },
  { id: "legBye", name: "Leg-byes" },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <StartupGate>
        <AppContent />
      </StartupGate>
    </SafeAreaProvider>
  );
}
function AppContent() {
  const [ready, setReady] = useState(false),
    [fatal, setFatal] = useState("");
  const [accountMode, setAccountMode] = useState<"login" | "signup">("login");
  const [prefs, setPrefs] = useState<Preferences>(defaultAppearance);
  const [matchDefaults, setMatchDefaults] =
    useState<MatchDefaults>(initialMatchDefaults);
  const [defaultsDraft, setDefaultsDraft] =
    useState<MatchDefaults>(initialMatchDefaults);
  const [settingsConfirmed, setSettingsConfirmed] = useState(false);
  const [screen, setScreen] = useState<"home" | "setup" | "score">("home");
  const [teams, setTeams] = useState<Team[]>([]),
    [matches, setMatches] = useState<Match[]>([]);
  const [matchTab, setMatchTab] = useState<MatchTab>("Scoring");
  const [matchSearch, setMatchSearch] = useState("");
  const [matchSchool, setMatchSchool] = useState("all");
  const [matchAge, setMatchAge] = useState("all");
  const [matchYear, setMatchYear] = useState("all");
  const [reviewIndex, setReviewIndex] = useState(0);
  const [wagonPlayers, setWagonPlayers] = useState<Record<number, string>>({});
  const [match, setMatch] = useState<Match | null>(null),
    [events, setEvents] = useState<SavedEvent[]>([]);
  useEffect(() => {
    setMatchTab("Scoring");
    setReviewIndex(0);
    setWagonPlayers({});
  }, [match?.id]);
  const live = useLivePublishing(ready, events, false);
  const openLive = useOpenLive(ready, live.config, events, live.retireLegacy, live.records);
  const [directoryTeam, setDirectoryTeam] = useState<Team | null>(null);
  const [panel, setPanel] = useState<Panel>(null),
    [picker, setPicker] = useState<Picker | null>(null),
    [query, setQuery] = useState("");
  const panelParent = useRef<Panel>(null);
  const liveViewerBack = useRef<(() => boolean) | null>(null);
  const liveViewerNavigation = useRef<LiveHubNavigation | null>(null);
  const returnToLive = useRef(false);
  const [themePreview, setThemePreview] = useState<import("./src/display").CustomTheme | null>(null);
  const themeEditorBack = useRef<(() => void) | null>(null);
  const openRootPanel = (next: Panel) => {
    if (panel === "live" && next !== "live") returnToLive.current = true;
    if (next === "live") returnToLive.current = false;
    panelParent.current = null;
    setPanel(next);
  };
  const openChildPanel = (next: Panel) => {
    if (next === "live") returnToLive.current = false;
    panelParent.current = panel;
    setPanel(next);
  };
  const [editPlayer, setEditPlayer] = useState<{
    team: string;
    id: string;
    name: string;
  } | null>(null);
  const teamManager = useRef<TeamManagerHandle>(null);
  const [managedGroup, setManagedGroup] = useState<"own" | "other">("own");
  const [teamPanelTitle, setTeamPanelTitle] = useState("My Teams");
  const [teamReturnRole, setTeamReturnRole] = useState<"home" | "away" | null>(
    null,
  );
  const [matchTeamRole, setMatchTeamRole] = useState<"home" | "away">("home");
  const [home, setHome] = useState(""),
    [away, setAway] = useState(""),
    [matchName, setMatchName] = useState(""),
    [matchNameEdited, setMatchNameEdited] = useState(false),
    [venue, setVenue] = useState(""),
    [date, setDate] = useState(today()),
    [ballType, setBallType] = useState("Leather"),
    [toss, setToss] = useState(""),
    [decision, setDecision] = useState<"bat" | "bowl">("bat"),
    [size, setSize] = useState("11");
  const [setupRules, setSetupRules] = useState<Rules>({ ...defaultRules }),
    [ruleDraft, setRuleDraft] = useState<Rules>({ ...defaultRules });
  useEffect(() => {
    setSettingsConfirmed(false);
  }, [setupRules, size, ballType]);
  useEffect(() => {
    if (matchNameEdited) return;
    const homeTeam = teams.find((team) => team.id === home);
    const awayTeam = teams.find((team) => team.id === away);
    setMatchName(
      homeTeam && awayTeam ? `${homeTeam.name} vs ${awayTeam.name}` : "",
    );
  }, [home, away, teams, matchNameEdited]);
  const [opener, setOpener] = useState(""),
    [partner, setPartner] = useState("");
  const [suppressRequired, setSuppressRequired] = useState(false);
  const [draft, setDraft] = useState<Delivery>({
      type: "ball",
      kind: "wide",
      runs: 0,
    }),
    [runText, setRunText] = useState("0");
  const [correction, setCorrection] = useState<{
    sequence: number;
    original: Delivery;
    replacement: Delivery;
    preserveNextBatter: boolean;
  } | null>(null);
  const [playerOptions, setPlayerOptions] = useState<"batters" | "bowler" | null>(null);
  const ignorePlayerOptionsRelease = useRef(false);
  const [pendingCorrections, setPendingCorrections] = useState<
    Record<string, { at: string; delivery: number; before: string; after: string }[]>
  >({});
  const [dismissal, setDismissal] =
      useState<NonNullable<Delivery["wicket"]>["kind"]>("Bowled"),
    [outPlayer, setOutPlayer] = useState(""),
    [survivorFaces, setSurvivorFaces] = useState(false),
    [fielder, setFielder] = useState("");
  const [betweenKind, setBetweenKind] =
    useState<BetweenBallKind>("Retired hurt");
  const [retirementOnly, setRetirementOnly] = useState(false);
  const [betweenPlayer, setBetweenPlayer] = useState("");
  const [shotDraft, setShotDraft] = useState<Delivery | null>(null);
  const [shotHand, setShotHand] = useState<"left" | "right" | undefined>();
  const [shotBatter, setShotBatter] = useState("");
  const [overviewHeight, setOverviewHeight] = useState(0);
  const [summaryHeight, setSummaryHeight] = useState(0);
  const [playersHeight, setPlayersHeight] = useState(0);
  const [scoreScrollOffset, setScoreScrollOffset] = useState(0);
  const [overBottom, setOverBottom] = useState(0);
  const [scoreBottom, setScoreBottom] = useState(0);
  const [headerBottom, setHeaderBottom] = useState(80);
  const headerRef = useRef<React.ElementRef<typeof View>>(null);
  const lock = useRef(false);
  // Score keys are tapped under pressure; ignore a second delivery tap that lands
  // before the first one could have been seen (a double-tap, not a new ball).
  const lastDeliveryAt = useRef(0);
  // Keep the scoring surface stable while a full-screen match panel opens.
  // The panel supplies its own scorebook theme below; changing this theme
  // first caused the score screen to flash into a different layout.
  const scoringSurface = screen === "score";
  const c = displayColors({
    ...prefs,
    style: scoringSurface ? prefs.style : "scorebook",
  });
  const { height, width } = useWindowDimensions();
  const compact = height < 800;
  const compactOverview =
    compact || (overviewHeight > 0 && overviewHeight < 360);
  const bottomSheet =
    screen === "score" &&
    ["delivery", "wicket", "shot", "more", "between", "quickTheme"].includes(
      panel ?? "",
    ) &&
    !picker &&
    !editPlayer;
  const panelColors = displayColors({
    ...prefs,
    ...(panel === "preferences" && themePreview
      ? { customThemeSlot: 0, customThemes: [themePreview], customAccent: undefined }
      : {}),
    style: panel === "live" || (bottomSheet && screen === "score") ? prefs.style : "scorebook",
  });
  const expandedSheet = panel === "shot" || panel === "wicket";
  const sheetHeight = Math.max(
    180,
    panel === "quickTheme"
      ? Math.min(height - headerBottom, 355 * Math.max(1, textScale(prefs.menuScale)) + 20)
      : panel === "live"
      ? Math.min(height * 0.78, height - headerBottom)
      : expandedSheet
        ? height - Math.max(headerBottom, scoreBottom || height * 0.3)
        : Math.min(
            height * 0.55,
            overBottom ? height - overBottom : height * 0.5,
          ),
  );
  const analysis = useMemo(
    () =>
      match
        ? analyzeMatch(
            match,
            events.map((x) => x.event),
          )
        : null,
    [match, events],
  );
  const correctionContext = useMemo(() => {
    if (!match || !correction) return null;
    return replay(
      match,
      events
        .slice(0, Math.max(0, correction.sequence - 1))
        .map((row) => row.event),
    );
  }, [match, events, correction]);
  const correctionPreview = useMemo(() => {
    if (!match || !correction) return null;
    try {
      const position = correction.sequence - 1;
      const originalEvents = events.map((row) => row.event);
      const replacement = correction.replacement;
      const revised = [...originalEvents];
      revised[position] = replacement;
      const originalAfter = replay(match, originalEvents.slice(0, position + 1)).current;
      const correctedAfter = replay(match, revised.slice(0, position + 1)).current;
      const strikerChanged =
        !!originalAfter.striker &&
        !!correctedAfter.striker &&
        originalAfter.striker !== correctedAfter.striker;
      if (
        correction.preserveNextBatter &&
        !replacement.wicket &&
        strikerChanged &&
        originalAfter.striker === correctedAfter.nonStriker
      )
        revised.splice(position + 1, 0, { type: "face", player: originalAfter.striker! });
      const before = replay(match, originalEvents);
      const after = replay(match, revised);
      return {
        revised,
        strikerChanged,
        originalNext: originalAfter.striker,
        correctedNext: correctedAfter.striker,
        before: before.innings.map((inn) => `${inn.runs}/${inn.wickets} (${inningsOvers(inn)} ov)`).join(" · "),
        after: after.innings.map((inn) => `${inn.runs}/${inn.wickets} (${inningsOvers(inn)} ov)`).join(" · "),
        error: "",
      };
    } catch (error) {
      return { revised: [], strikerChanged: false, originalNext: null, correctedNext: null, before: "", after: "", error: error instanceof Error ? error.message : String(error) };
    }
  }, [match, events, correction]);
  const liveState = analysis?.state ?? null;
  const state = correction && panel !== "correction"
      ? correctionContext
      : liveState,
    s = state?.current;
  useEffect(() => setReviewIndex(state?.index ?? 0), [state?.index, match?.id]);
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) =>
      !panel &&
      !picker &&
      !editPlayer &&
      Math.abs(g.dx) > 18 &&
      Math.abs(g.dx) > Math.abs(g.dy) * 1.6 &&
      (g.x0 < 24 || g.x0 > width - 24),
    onPanResponderRelease: (_e, g) =>
      setMatchTab((tab) => swipedTab(tab, g.dx, g.dy, g.x0, width)),
  });
  const matchRecord = match ? live.records[match.id] : undefined;
  const newRecord = match ? openLive.records[match.id] : undefined;
  const broadcastStatus = {
    tone: newRecord?.actual && newRecord.actual !== "off" && !newRecord.error ? "live" : "muted",
    label: openLive.syncing ? "Connecting…" : newRecord?.error ? "Retry broadcast" : newRecord?.actual === "private" ? "Private live" : newRecord?.actual === "public" ? "Public live" : newRecord && !newRecord.actual ? "Checking broadcast" : matchRecord?.enabled || matchRecord?.removePending ? "Previous broadcast" : "Broadcast off",
  };
  const partnership = analysis?.innings[state?.index ?? 0]?.partnerships.find(
    (p) => !p.closed,
  );
  const sides = state ? teamsFor(state.match, state.index) : null;
  const rules = state?.rules ?? setupRules;
  const refresh = () => {
    const savedTeams = store.listTeams();
    setTeams(savedTeams);
    if (home && !savedTeams.some((t) => t.id === home)) {
      setHome("");
      setSettingsConfirmed(false);
    }
    if (away && !savedTeams.some((t) => t.id === away)) {
      setAway("");
      setSettingsConfirmed(false);
    }
    setMatches(store.listMatches());
  };
  const perform = (work: () => void) => {
    if (lock.current) return;
    lock.current = true;
    try {
      work();
    } catch (e) {
      Alert.alert("Could not save", e instanceof Error ? e.message : String(e));
    } finally {
      lock.current = false;
    }
  };
  useEffect(() => {
    try {
      store.initialize();
      if (
        process.env.EXPO_PUBLIC_BOUNDARY_DEVELOPMENT === "1" &&
        !store.getPreference("developmentTrialDataLoaded", false)
      ) {
        store.restoreBackup(demoSeason as any, {
          replaceRosterDetails: false,
          restorePreferences: true,
        });
        store.setPreference("developmentTrialDataLoaded", true);
      }
      setPendingCorrections(
        store.getPreference("pendingScoreCorrections", {}),
      );
      refresh();
      const display = normalizeAppearance(
        store.getPreference("display", defaultAppearance),
      );
      store.setPreference("display", display);
      setPrefs(display);
      setMatchDefaults(
        store.getPreference("matchDefaults", initialMatchDefaults),
      );
      const last = store.getPreference<string | null>("lastMatch", null);
      if (last) {
        const m = store.listMatches().find((m) => m.id === last);
        if (m) {
          setMatch(m);
          setEvents(store.loadEvents(m.id));
          setScreen("score");
        }
      }
      setReady(true);
    } catch (e) {
      setFatal(String(e));
    }
  }, []);
  const commit = (event: Event, close = true) => {
    let saved = false;
    if (event.type === "ball" && !correction) {
      const now = Date.now();
      if (now - lastDeliveryAt.current < deliveryTapGuard.ms) return false;
      lastDeliveryAt.current = now;
    }
    perform(() => {
      if (!match) throw Error("Open a match first.");
      // Validate against what is saved, not the last render, so a second tap
      // handled before React re-renders cannot be checked against stale events.
      validateEvent(
        match,
        store.loadEvents(match.id).map((x) => x.event),
        event,
      );
      store.appendEvent(match.id, event);
      setEvents(store.loadEvents(match.id));
      setSuppressRequired(false);
      if (close) {
        setPanel(null);
        setPicker(null);
        setQuery("");
      }
      saved = true;
    });
    return saved;
  };
  const finishDelivery = (event: Delivery) => {
    if (correction) {
      setCorrection({ ...correction, replacement: event });
      setShotDraft(null);
      setPanel("correction");
      return true;
    }
    return commit(event);
  };
  const saveDelivery = (event: Delivery) => {
    if (rules.wagonWheel && hasBatRuns(event)) {
      const player = sides?.batting.players.find((p) => p.id === s?.striker);
      const library = store.library();
      const profileId =
        player?.profileId ??
        library.teams
          .find((t) => t.id === sides?.batting.id)
          ?.players.find((p) => p.id === player?.id)?.profileId;
      const profile = library.profiles.find((p) => p.id === profileId);
      setShotDraft(event);
      setShotHand(profile?.battingHand);
      setShotBatter(player?.name ?? "Batter");
      setPanel("shot");
    } else finishDelivery(event);
  };
  const changePrefs = (next: Preferences) =>
    perform(() => {
      const display = normalizeAppearance(next);
      store.setPreference("display", display);
      setPrefs(display);
    });
  const goHome = () =>
    perform(() => {
      returnToLive.current = false;
      store.setPreference("lastMatch", null);
      setCorrection(null);
      setScreen("home");
      setPanel(null);
      setPicker(null);
      refresh();
    });
  const startNewMatch = () => {
    returnToLive.current = false;
    setHome("");
    setAway("");
    setMatchName("");
    setMatchNameEdited(false);
    setToss("");
    setSetupRules({ ...matchDefaults.rules });
    setSize(String(matchDefaults.playersPerSide));
    setBallType(matchDefaults.ballType);
    setDate(today());
    setSettingsConfirmed(false);
    setPanel(null);
    setScreen("setup");
  };
  // Leaving a live match by accident (one Back press) used to drop the scorer out mid-over.
  const leaveMatch = () => {
    if (!s || (s.ended && state?.result)) return goHome();
    Alert.alert(
      "Leave this match?",
      "Every ball is saved. You can carry on later from Matches.",
      [
        { text: "Keep scoring", style: "cancel" },
        { text: "Leave match", style: "destructive", onPress: goHome },
      ],
    );
  };
  const endInnings = () => {
    const chasing = state?.index === 1;
    const end = (reason: EndReason) => commit({ type: "end", reason });
    Alert.alert(
      "End this innings?",
      "Use only when agreed with the umpire. Choose why it is ending.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "All out (no batters left)", onPress: () => end("allOut") },
        {
          text: "Other reason…",
          onPress: () =>
            Alert.alert(
              "Why is the innings ending?",
              chasing
                ? "Time up records the match as drawn. Abandoned records no result."
                : "A declaration or time keeps the score as the target. Abandoned ends the match with no result.",
              [
                { text: "Cancel", style: "cancel" },
                chasing
                  ? { text: "Time up · draw", onPress: () => end("timeUp") }
                  : { text: "Declared / time", onPress: () => end("declared") },
                {
                  text: "Abandoned · no result",
                  style: "destructive",
                  onPress: () => end("abandoned"),
                },
              ],
            ),
        },
      ],
    );
  };
  const confirmExit = () =>
    Alert.alert(
      "Exit Boundary Cricket?",
      "Are you sure you want to exit?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Exit",
          style: "destructive",
          onPress: () => BackHandler.exitApp(),
        },
      ],
    );
  const required =
    screen === "score" && s && !s.ended
      ? !s.bowler
        ? "open"
        : s.pendingBatter
          ? "batter"
          : s.needsBowler
            ? "bowler"
            : null
      : null;
  const close = () => {
    if (panel === "live" && liveViewerBack.current?.()) return;
    if (["broadcast", "liveTeams", "liveWebsite"].includes(panel ?? "")) { const previous = panelParent.current; panelParent.current = null; if (previous === "live") returnToLive.current = false; setPanel(previous ?? (screen === "score" ? null : "live")); return; }
    if (panel === "quickTheme") {
      panelParent.current = null;
      setPanel("more");
      return;
    }
    if (panel === "preferences" && themeEditorBack.current) {
      themeEditorBack.current();
      return;
    }
    if (correction) {
      leaveCorrection();
      return;
    }
    if (panel === "teams" && teamManager.current?.back()) return;
    if (panel === "connection") {
      setPanel("broadcast");
      return;
    }
    if (editPlayer) {
      setEditPlayer(null);
      return;
    }
    if (picker) {
      setPicker(null);
      return;
    }
    if (panel && panelParent.current) {
      const previous = panelParent.current;
      panelParent.current = null;
      if (previous === "live") returnToLive.current = false;
      setPanel(previous);
      return;
    }
    if (panel) {
      if (returnToLive.current) { returnToLive.current = false; setPanel("live"); return; }
      setPanel(null);
      return;
    }
    if (required) {
      setSuppressRequired(true);
      return;
    }
    if (screen === "setup") {
      setScreen("home");
      return;
    }
    if (screen === "score" && matchTab !== "Scoring") {
      setMatchTab("Scoring");
      return;
    }
    if (screen === "score") leaveMatch();
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (screen === "home" && !panel && !picker && !editPlayer) {
        confirmExit();
        return true;
      }
      close();
      return true;
    });
    return () => sub.remove();
  }, [screen, panel, picker, editPlayer, required, matchTab, correction]);
  const showPicker = (p: Picker) => {
    setQuery("");
    setPicker(p);
  };
  const name = (id: string | null) => {
    if (!id) return "Choose batter";
    return (
      [
        ...(state?.match.home.players ?? []),
        ...(state?.match.away.players ?? []),
      ].find((p) => p.id === id)?.name ?? id
    );
  };
  const openMatch = (m: Match) =>
    perform(() => {
      returnToLive.current = false;
      store.setPreference("lastMatch", m.id);
      setMatch(m);
      setEvents(store.loadEvents(m.id));
      setOpener("");
      setPartner("");
      setSuppressRequired(false);
      setQuery("");
      setCorrection(null);
      setScreen("score");
    });
  const deleteMatch = (m: Match) =>
    Alert.alert(
      "Delete this match?",
      `${m.home.name} vs ${m.away.name} · ${m.date}\n\nThis deletes its scores and ball history from this device. Teams and player profiles are kept. Any queued online removal needs this app signed in to the matching Firebase project and connected.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete match",
          style: "destructive",
          onPress: () =>
            perform(() => {
              store.deleteMatch(m.id);
              live.reload();
              if (match?.id === m.id) {
                setMatch(null);
                setEvents([]);
                setPanel(null);
                setPicker(null);
                setEditPlayer(null);
                setScreen("home");
              }
              refresh();
            }),
        },
      ],
    );
  const matchOptions = (m: Match) =>
    Alert.alert(
      "Match options",
      `${m.home.name} vs ${m.away.name} · ${m.date}`,
      [
        { text: "Open match", onPress: () => openMatch(m) },
        {
          text: "Delete match",
          style: "destructive",
          onPress: () => deleteMatch(m),
        },
        { text: "Cancel", style: "cancel" },
      ],
    );
  const selectTeam = (role: "home" | "away") =>
    showPicker({
      title: role === "home" ? "Choose home team" : "Choose away team",
      options: teams
        .filter((t) => t.id !== (role === "home" ? away : home))
        .map((t) => ({
          id: t.id,
          name: t.name,
          detail: t.seasonYear
            ? `${t.seasonYear} · ${t.players.length} players`
            : `${t.players.length} players`,
        })),
      selected: role === "home" ? home : away,
      teamRole: role,
      choose: (id) => {
        (role === "home" ? setHome : setAway)(id);
        setToss("");
        setPicker(null);
      },
    });
  const createMatch = () =>
    perform(() => {
      const a = teams.find((t) => t.id === home),
        b = teams.find((t) => t.id === away),
        count = Number(size);
      if (!a || !b || a.id === b.id) throw Error("Choose two different teams.");
      if (!Number.isInteger(count) || count < 2 || count > 30)
        throw Error("Choose 2–30 players per side.");
      if (!settingsConfirmed)
        throw Error("Confirm the match settings before starting.");
      validateRules(setupRules);
      if (setupRules.wicketLimit >= count)
        throw Error("Wicket limit must be below the players per side.");
      if (![home, away].includes(toss)) throw Error("Choose the toss winner.");
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date
      )
        throw Error("Use a valid date: YYYY-MM-DD.");
      const squad = (t: Team, prefix: string) => ({
        ...t,
        players: Array.from(
          { length: Math.max(count, t.players.length) },
          (_, i) =>
            t.players[i] ?? { id: store.id(), name: `${prefix} ${i + 1}` },
        ),
      });
      const m: Match = {
        id: store.id(),
        name: matchName.trim() || `${a.name} vs ${b.name}`,
        home: squad(a, "Home"),
        away: squad(b, "Away"),
        venue: venue.trim() || "School ground",
        date,
        ballType,
        toss,
        decision,
        rules: { ...setupRules },
      };
      store.saveMatch(m);
      store.setPreference("lastMatch", m.id);
      refresh();
      setMatch(m);
      setEvents([]);
      setOpener("");
      setPartner("");
      setQuery("");
      setSuppressRequired(false);
      setCorrection(null);
      setScreen("score");
    });
  const startDelivery = (kind: Delivery["kind"], wicket = false) => {
    const initialRuns = kind === "bye" || kind === "legBye" ? 1 : 0;
    setDraft({ type: "ball", kind, runs: initialRuns, source: "bat", boundary: false });
    setRunText(String(initialRuns));
    setDismissal("Bowled");
    setOutPlayer(s?.striker ?? "");
    setSurvivorFaces(false);
    setFielder("");
    setPanel(wicket ? "wicket" : "delivery");
  };
  const openCorrection = (sequence: number) => {
    const event = events[sequence - 1]?.event;
    if (!event || event.type !== "ball") {
      Alert.alert("Correction unavailable", "Choose a recorded delivery.");
      return;
    }
    setCorrection({
      sequence,
      original: event,
      replacement: { ...event },
      preserveNextBatter: true,
    });
    setMatchTab("Scoring");
    setPanel(null);
  };
  const saveCorrection = () => {
    if (!match || !correction) return;
    perform(() => {
      const position = correction.sequence - 1;
      const originalEvents = events.map((row) => row.event);
      const replacement = correction.replacement;
      const revised = [...originalEvents];
      revised[position] = replacement;
      const originalAfter = replay(
        match,
        originalEvents.slice(0, position + 1),
      ).current;
      const correctedAfter = replay(
        match,
        revised.slice(0, position + 1),
      ).current;
      if (
        correction.preserveNextBatter &&
        !replacement.wicket &&
        originalAfter.striker &&
        correctedAfter.striker &&
        originalAfter.striker !== correctedAfter.striker &&
        originalAfter.striker === correctedAfter.nonStriker
      )
        revised.splice(position + 1, 0, {
          type: "face",
          player: originalAfter.striker,
        });
      const accepted: Event[] = [];
      for (const event of revised) {
        validateEvent(match, accepted, event);
        accepted.push(event);
      }
      store.reviseEvents(
        match.id,
        accepted,
        `Corrected delivery ${correction.sequence}`,
      );
      const updatedPending = {
        ...pendingCorrections,
        [match.id]: [
          ...(pendingCorrections[match.id] ?? []),
          {
            at: new Date().toISOString(),
            delivery: correction.sequence,
            before: correctionPreview?.before ?? deliveryLabel(correction.original),
            after: correctionPreview?.after ?? deliveryLabel(replacement),
          },
        ],
      };
      store.setPreference("pendingScoreCorrections", updatedPending);
      setPendingCorrections(updatedPending);
      setEvents(store.loadEvents(match.id));
      setCorrection(null);
      setPanel(null);
      setReviewIndex(state?.index ?? reviewIndex);
      setMatchTab("Balls");
    });
  };
  function discardCorrection() {
    setCorrection(null);
    setPanel(null);
    setReviewIndex(state?.index ?? reviewIndex);
    setMatchTab("Balls");
  }
  function leaveCorrection() {
    if (!correction) return;
    const changed =
      JSON.stringify(correction.original) !==
      JSON.stringify(correction.replacement);
    if (!changed) {
      discardCorrection();
      return;
    }
    Alert.alert(
      "Accept this correction?",
      "Choose Accept changes to save the corrected delivery, or Undo changes to return to the ball list without changing the score.",
      [
        { text: "Undo changes", style: "destructive", onPress: discardCorrection },
        { text: "Accept changes", onPress: saveCorrection },
      ],
    );
  }
  const approveCorrections = (afterApproval?: () => void) => {
    if (!match) return;
    const pending = pendingCorrections[match.id] ?? [];
    if (!pending.length) {
      afterApproval?.();
      return;
    }
    Alert.alert(
      "Approve score corrections?",
      `${pending.length} correction${pending.length === 1 ? "" : "s"} were made during this match. Compare the score with the umpire or other scorer before confirming.\n\n${pending.map((item) => `Delivery ${item.delivery}: ${item.before} → ${item.after}`).join("\n")}`,
      [
        { text: "Review later", style: "cancel" },
        {
          text: "Scores agree · approve",
          onPress: () => {
            const updated = { ...pendingCorrections };
            delete updated[match.id];
            store.setPreference("pendingScoreCorrections", updated);
            setPendingCorrections(updated);
            afterApproval?.();
          },
        },
      ],
    );
  };
  const prepareRules = (parent: Panel = null) => {
    setRuleDraft({ ...(state?.pendingOverRules ?? rules) });
    panelParent.current = parent;
    setPanel("rules");
  };
  const playerChoices = (
    title: string,
    team: Team,
    choose: (id: string) => void | boolean,
    filter: (p: Player) => boolean = () => true,
  ) =>
    showPicker({
      title,
      teamId: team.id,
      filter,
      options: team.players.filter(filter).map((p) => ({
        id: p.id,
        name: p.name,
        detail: s?.bowlers[p.id]
          ? `${bowlerOvers(s.bowlers[p.id])} overs · ${s.bowlers[p.id].runs} runs · ${s.bowlers[p.id].wickets} wickets`
          : undefined,
      })),
      choose: (id) => {
        if (choose(id) !== false) setPicker(null);
      },
    });
  const lastCompletedBowler = () =>
    [...(s?.overs ?? [])]
      .reverse()
      .find((over) => over.complete)
      ?.deliveries.at(-1)?.bowler;
  const overrideBowlerLimit = (id: string) =>
    perform(() => {
      if (!match) throw Error("Open a match first.");
      const nextRules = { ...rules, maxBowlerOvers: 0 };
      const currentEvents = events.map((row) => row.event);
      validateEvent(match, currentEvents, { type: "rules", rules: nextRules });
      store.appendEvent(match.id, { type: "rules", rules: nextRules });
      const afterRules = store.loadEvents(match.id);
      validateEvent(
        match,
        afterRules.map((row) => row.event),
        { type: "bowler", player: id },
      );
      store.appendEvent(match.id, { type: "bowler", player: id });
      setEvents(store.loadEvents(match.id));
      setSuppressRequired(false);
      setPicker(null);
      setPlayerOptions(null);
    });
  const chooseBowler = (id: string) => {
    if (!s) return false;
    if (id === lastCompletedBowler()) {
      Alert.alert(
        "Choose a different bowler",
        `${name(id)} completed the previous over and cannot bowl consecutive overs.`,
        [{ text: "Choose different bowler" }],
      );
      return false;
    }
    const limit = rules.maxBowlerOvers ?? 0;
    const completed = s.bowlers[id]?.completedOvers ?? 0;
    if (limit > 0 && completed >= limit) {
      Alert.alert(
        "Bowler has reached the over limit",
        `${name(id)} has bowled the permitted ${limit} over${limit === 1 ? "" : "s"}. Choose another bowler, or remove the match limit if the umpire has authorised an exception.`,
        [
          { text: "Choose different bowler", style: "cancel" },
          {
            text: "Override over limit",
            onPress: () => overrideBowlerLimit(id),
          },
        ],
      );
      return false;
    }
    const saved = commit({ type: "bowler", player: id });
    if (saved) setPlayerOptions(null);
    return saved;
  };
  const changeCurrentBatter = () => {
    if (!s || !sides) return;
    const change = (slot: "striker" | "nonStriker") =>
      playerChoices(
        `Replace ${name(s[slot])} · score unchanged`,
        sides.batting,
        (id) => commit({ type: "replaceBatter", slot, player: id }),
        (p) =>
          ![s.striker, s.nonStriker].includes(p.id) && !s.batters[p.id]?.out,
      );
    Alert.alert("Change batter", "Which current batter was selected incorrectly?", [
      { text: "Cancel", style: "cancel" },
      { text: name(s.striker), onPress: () => change("striker") },
      { text: name(s.nonStriker), onPress: () => change("nonStriker") },
    ]);
  };
  const openBetween = (kind: BetweenBallKind, retireOnly = false) => {
    setBetweenKind(kind);
    setRetirementOnly(retireOnly);
    setBetweenPlayer(
      kind === "Run out (non-striker before delivery)"
        ? (s?.nonStriker ?? "")
        : kind === "Timed out"
          ? ""
          : (s?.striker ?? ""),
    );
    setPanel("between");
  };
  const submitDelivery = () => {
    if (!s || !sides) return;
    const runs = Number(runText);
    const e: Delivery = { ...draft, runs };
    if (panel === "wicket") {
      const survivor = outPlayer === s.striker ? s.nonStriker : s.striker;
      e.wicket = {
        player: outPlayer,
        kind: dismissal,
        deferReplacement: true,
        nextStriker:
          ["Run out", "Obstructing the field"].includes(dismissal) &&
          survivorFaces
            ? survivor
            : null,
        nextNonStriker:
          ["Run out", "Obstructing the field"].includes(dismissal) &&
          survivorFaces
            ? null
            : survivor,
        ...(fielder ? { fielder } : {}),
      };
      e.boundary = false;
    }
    saveDelivery(e);
  };
  const endOverEarly = () => {
    if (!s || s.ended || required || !s.overDeliveries) return;
    Alert.alert(
      "End this over early?",
      `Close over ${s.completedOvers + 1} after ${s.overDeliveries} deliveries? No balls or runs will be added. This counts as a completed over, swaps ends and requires the next bowler unless the innings ends. Undo can reopen it.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "End over", onPress: () => commit({ type: "endOver" }) },
      ],
    );
  };
  const undo = () => {
    if (!match) return;
    const last = events.findLast((x) =>
      ["ball", "dismissal", "endOver"].includes(x.event.type),
    );
    if (!last) return;
    Alert.alert(
      last.event.type === "endOver"
        ? "Reopen this over?"
        : "Undo last delivery?",
      `${last.event.type === "ball" ? deliveryLabel(last.event) : last.event.type === "dismissal" ? last.event.kind : last.event.type === "endOver" ? "Early over ending" : "Action"}. Score, strike and any following player selection will be restored.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Undo",
          onPress: () =>
            perform(() => {
              store.undoDelivery(match.id);
              setEvents(store.loadEvents(match.id));
              setSuppressRequired(false);
              setPanel(null);
            }),
        },
      ],
    );
  };
  const updatePlayer = () => {
    if (!editPlayer || !editPlayer.name.trim()) return;
    if (
      commit(
        {
          type: "player",
          team: editPlayer.team,
          player: { id: editPlayer.id, name: editPlayer.name.trim() },
        },
        false,
      )
    ) {
      setEditPlayer(null);
    }
  };
  // Required selectors are derived from committed events, so closing/reopening resumes them.
  const autoVisible =
    !!required && !suppressRequired && !panel && !picker && !editPlayer;
  const modalVisible = !!panel || !!picker || !!editPlayer || autoVisible;
  const activeTeam =
    picker?.teamId && state
      ? [state.match.home, state.match.away].find((t) => t.id === picker.teamId)
      : null;
  const pickerOptions = activeTeam
    ? activeTeam.players.filter(picker?.filter ?? (() => true)).map((p) => ({
        ...p,
        detail: s?.bowlers[p.id]
          ? `${bowlerOvers(s.bowlers[p.id])} overs · ${s.bowlers[p.id].runs} runs · ${s.bowlers[p.id].wickets} wickets`
          : undefined,
      }))
    : (picker?.options ?? []);
  const requiredTeam =
    required === "bowler" || (required === "open" && opener && partner)
      ? sides?.bowling
      : sides?.batting;
  const requiredTitle =
    required === "batter"
      ? "Choose next batter"
      : required === "bowler"
        ? "Over complete · choose bowler"
        : !opener
          ? "Choose facing batter"
          : !partner
            ? "Choose second batter"
            : "Choose opening bowler";
  const requiredPlayers =
    requiredTeam?.players.filter((p) =>
      required === "batter"
        ? p.id !== s?.striker &&
          p.id !== s?.nonStriker &&
          !s?.batters[p.id]?.out
        : required === "open" && opener && !partner
          ? p.id !== opener
          : true,
    ) ?? [];
  const pickRequired = (id: string) => {
    if (required === "batter") commit({ type: "batter", player: id });
    else if (required === "bowler") chooseBowler(id);
    else if (!opener) setOpener(id);
    else if (!partner) setPartner(id);
    else
      commit({
        type: "open",
        striker: opener,
        nonStriker: partner,
        bowler: id,
      });
  };
  if (fatal)
    return (
      <SafeAreaView style={{ flex: 1, padding: 24 }}>
        <Text>
          Could not open local storage. Your data has not been reset. {fatal}
        </Text>
      </SafeAreaView>
    );
  if (!ready)
    return (
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: "center",
          backgroundColor: "#101923",
        }}
      >
        <ActivityIndicator color="#FFFFFF" />
      </SafeAreaView>
    );
  const extraTotal = s ? Object.values(s.extras).reduce((a, b) => a + b, 0) : 0;
  const runRate =
    s && s.completedOvers + s.overBalls / rules.ballsPerOver > 0
      ? (
          s.runs /
          (s.completedOvers + s.overBalls / rules.ballsPerOver)
        ).toFixed(2)
      : "0.00";
  const matchSchools = Array.from(
    new Map(
      matches
        .flatMap((saved) => [saved.home, saved.away])
        .map((team) => {
          const label = teamLabels(team, store.library().schools);
          return [team.schoolId ?? label.full, label.full] as const;
        }),
    ),
  ).sort((a, b) => a[1].localeCompare(b[1]));
  const matchAges = Array.from(
    new Set(
      matches
        .flatMap((saved) => [teamAge(saved.home), teamAge(saved.away)])
        .filter((age): age is number => typeof age === "number"),
    ),
  ).sort((a, b) => a - b);
  const matchYears = Array.from(new Set(matches.map((saved) => saved.date.slice(0, 4)).filter(Boolean))).sort((a, b) => b.localeCompare(a));
  const filteredMatches = matches.filter((saved) => {
    const homeLabel = teamLabels(saved.home, store.library().schools);
    const awayLabel = teamLabels(saved.away, store.library().schools);
    const words = `${homeLabel.full} ${awayLabel.full} ${saved.date}`.toLowerCase();
    const schoolMatches =
      matchSchool === "all" ||
      [saved.home, saved.away].some(
        (team) =>
          (team.schoolId ?? teamLabels(team, store.library().schools).full) ===
          matchSchool,
      );
    const ageMatches =
      matchAge === "all" ||
      [teamAge(saved.home), teamAge(saved.away)].some(
        (age) => String(age) === matchAge,
      );
    const yearMatches = matchYear === "all" || saved.date.startsWith(matchYear);
    return words.includes(matchSearch.trim().toLowerCase()) && schoolMatches && ageMatches && yearMatches;
  }).sort((a, b) => b.date.localeCompare(a.date));
  const activeHomeMatch = matches.find((candidate) => {
    const snapshot = replay(
      candidate,
      store.loadEvents(candidate.id).map((saved) => saved.event),
    );
    return !snapshot.result && !snapshot.current.ended;
  });
  const activeHomeState = activeHomeMatch
    ? replay(
        activeHomeMatch,
        store.loadEvents(activeHomeMatch.id).map((saved) => saved.event),
      )
    : null;
  const previewRuns = Number(runText) || 0,
    penalty =
      draft.kind === "wide"
        ? rules.widePenalty
        : draft.kind === "noBall"
          ? rules.noBallPenalty
          : 0;
  const counts =
    draft.kind === "wide"
      ? rules.widesCount
      : draft.kind === "noBall"
        ? rules.noBallsCount
        : true;
  const credited =
    draft.kind === "wide" && rules.creditWides
      ? previewRuns + penalty
      : (draft.kind === "noBall" && rules.creditNoBalls ? penalty : 0) +
        ((draft.kind === "bye" ||
          (draft.kind === "noBall" && draft.source === "bye")) &&
        rules.creditByes
          ? previewRuns
          : 0) +
        ((draft.kind === "legBye" ||
          (draft.kind === "noBall" && draft.source === "legBye")) &&
        rules.creditLegByes
          ? previewRuns
          : 0);
  const scoreLiveControl = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Live status"
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={() => openRootPanel("broadcast")}
      style={{
        minHeight: 36,
        maxWidth: 130,
        padding: 6,
        borderRadius: 10,
        backgroundColor: c.tint,
        justifyContent: "center",
      }}
    >
      <Text
        numberOfLines={2}
        style={{ color: c.ink, fontSize: 11, fontWeight: "700" }}
      >
        {broadcastStatus?.tone === "live" ? "● " : "○ "}
        {broadcastStatus?.label}
      </Text>
    </Pressable>
  );
  return (
    <SurfaceColor.Provider value={c.bg}>
      <Theme.Provider value={c}>
        <FontScale.Provider
          value={textScale(
            screen === "score" ? prefs.scoreScale : prefs.menuScale,
          )}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
            <StatusBar
              barStyle={
                readableText("#000000", modalVisible && !bottomSheet ? panelColors.bg : c.bg) === "#FFFFFF"
                  ? "light-content"
                  : "dark-content"
              }
              backgroundColor={modalVisible && !bottomSheet ? panelColors.bg : c.bg}
            />
            <View
              ref={headerRef}
              collapsable={false}
              onLayout={() =>
                headerRef.current?.measureInWindow((x, y, w, h) => {
                  if (h > 0 && Number.isFinite(y + h)) setHeaderBottom(y + h);
                })
              }
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                borderBottomWidth: 1,
                borderColor: c.line,
              }}
            >
              <View
                style={[
                  ui.flex,
                  { flexDirection: "row", alignItems: "center", gap: 2 },
                ]}
              >
                <Image
                  source={require("./assets/branding/app-logo-v2.png")}
                  accessibilityLabel="Boundary Cricket Scorer"
                  resizeMode="contain"
                  style={{
                    width: 36,
                    height: 36,
                  }}
                />
                {screen === "home" && (
                <>
                 <Image
                  source={require("./assets/branding/app-title-v2.png")}
                  accessibilityLabel="Boundary Cricket Scorer"
                  resizeMode="contain"
                  style={{ width: 172, height: 42, marginLeft: -5 }}
                 />

                  </>
                )}
                {screen === "setup" && (
                  <Text style={{ flex: 1, color: c.ink, fontWeight: "800", fontSize: 20 }}>
                    Match setup
                  </Text>
                )}
                {screen === "score" && match && (
                  <Text
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      color: c.ink,
                      fontWeight: "800",
                      fontSize: 18,
                    }}
                  >
                    {`${teamLabels(match.home, store.library().schools).short} vs ${teamLabels(match.away, store.library().schools).short}`}
                  </Text>
                )}
              </View>
              {screen === "home" && (
                <Text
                  style={{
                    color: c.muted,
                    fontSize: 11,
                    fontWeight: "700",
                    marginLeft: "auto",
                  }}
                >
                  Ver. {APP_VERSION}
                </Text>
              )}
            </View>
            {screen === "home" && (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={ui.content}>
                <HomeScreen
                  active={activeHomeMatch && activeHomeState ? {
                    title: `${teamLabels(activeHomeMatch.home, store.library().schools).short} vs ${teamLabels(activeHomeMatch.away, store.library().schools).short}`,
                    score: `${activeHomeState.current.runs}/${activeHomeState.current.wickets}`,
                    detail: `${inningsOvers(activeHomeState.current)} overs\n${activeHomeState.index === 0 ? "1st innings" : "2nd innings"}`,
                    status: live.records[activeHomeMatch.id]?.enabled
                      ? live.records[activeHomeMatch.id]?.paused
                        ? "Paused"
                        : "Live"
                      : "In progress",
                  } : undefined}
                  signedIn={live.signedIn}
                  restoring={live.restoring}
                  loginLabel={live.hasSavedLogin ? "Log in automatically" : "Log in or sign up"}
                  onLogin={() => {
                    if (live.hasSavedLogin) void live.restoreLogin();
                    else {
                      setAccountMode("login");
                      setPanel("account");
                    }
                  }}
                  onResume={() => {
                    if (!activeHomeMatch) return;
                    setMatchTab("Scoring");
                    openMatch(activeHomeMatch);
                  }}
                  onLive={() => setPanel("live")}
                  onShare={() => {
                    if (activeHomeMatch) {
                      openMatch(activeHomeMatch);
                      setPanel("share");
                    }
                  }}
                  onNew={startNewMatch}
                  onMatchSettings={() => {
                    setDefaultsDraft({ ...matchDefaults, rules: { ...matchDefaults.rules } });
                    openRootPanel("defaults");
                  }}
                  onMatches={() => openRootPanel("matches")}
                  onTeams={() => {
                    setTeamReturnRole(null);
                    setManagedGroup("own");
                    openRootPanel("teams");
                  }}
                  onStats={() => openRootPanel("leaders")}
                  onGuide={() => openRootPanel("guide")}
                  onBackup={() => openRootPanel("backup")}
                  onAppearance={() => openRootPanel("preferences")}
                />
              </ScrollView>
            )}
            {screen === "setup" && (
              <ScrollView
                style={{ flex: 1 }}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={ui.content}
              >
                <Label large>Set up your match</Label>
                <Card>
                  <Label>Teams</Label>
                  <Button
                    title={`Home · ${teams.find((t) => t.id === home)?.name ?? "Choose team"}`}
                    secondary
                    onPress={() => selectTeam("home")}
                  />
                  <Button
                    title={`Away · ${teams.find((t) => t.id === away)?.name ?? "Choose team"}`}
                    secondary
                    onPress={() => selectTeam("away")}
                  />
                  <Field
                    label="Match name"
                    value={matchName}
                    onChange={(value) => {
                      setMatchName(value);
                      setMatchNameEdited(true);
                    }}
                    placeholder="Generated after both teams are selected"
                  />
                  <Label muted>
                    Generated from the two team names. You can edit it for this match.
                  </Label>
                  <Info title="Scoring help">
                    Names can be added during play. Empty places get Home / Away
                    labels.
                  </Info>
                  <Field
                    label="Players per side"
                    value={size}
                    numeric
                    onChange={(v) => {
                      setSize(v);
                      if (Number(v) > 1)
                        setSetupRules({
                          ...setupRules,
                          wicketLimit: Number(v) - 1,
                        });
                    }}
                  />
                </Card>
                <Card>
                  <View style={ui.row}>
                    <Label large>Match type</Label>
                    <Info title="Match presets">
                      T10, T20 and 50-over presets use 10, 20 and 50 overs per
                      innings, six counting balls per over, one-run wide/no-ball
                      penalties and no delivery cap. Extras do not count as
                      legal balls. These basic scoring presets do not add
                      free-hit, powerplay, bowler-quota or D/L enforcement.
                      Review school rules before starting. Choosing a preset
                      resets junior extras credits; Custom overs keeps your
                      current settings.
                    </Info>
                  </View>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                  >
                    {matchPresets.map((p) => (
                      <Button
                        key={p.name}
                        title={p.name}
                        small
                        secondary={setupRules.overs !== p.overs}
                        onPress={() =>
                          setSetupRules(
                            presetRules(
                              setupRules,
                              p.overs,
                              Number(size) || 11,
                            ),
                          )
                        }
                      />
                    ))}
                  </View>
                  <Field
                    label="Custom overs per innings"
                    value={String(setupRules.overs)}
                    numeric
                    onChange={(v) =>
                      setSetupRules({ ...setupRules, overs: Number(v) })
                    }
                  />
                </Card>
                <Card>
                  <Field label="Venue" value={venue} onChange={setVenue} />
                  <Field
                    label="Date · YYYY-MM-DD"
                    value={date}
                    onChange={setDate}
                  />
                  <Label>Ball type</Label>
                  <View style={ui.row}>
                    {["Leather", "Tennis", "Other"].map((v) => (
                      <View key={v} style={ui.flex}>
                        <Button
                          title={v}
                          secondary={ballType !== v}
                          small
                          onPress={() => setBallType(v)}
                        />
                      </View>
                    ))}
                  </View>
                </Card>
                <Card>
                  <Label>Toss winner</Label>
                  {[home, away].filter(Boolean).map((id) => (
                    <Button
                      key={id}
                      title={`${toss === id ? "✓ " : ""}${teams.find((t) => t.id === id)?.name}`}
                      secondary={toss !== id}
                      onPress={() => setToss(id)}
                    />
                  ))}
                  <Label>Chose to</Label>
                  <View style={ui.row}>
                    {(["bat", "bowl"] as const).map((v) => (
                      <View key={v} style={ui.flex}>
                        <Button
                          title={v === "bat" ? "Bat" : "Bowl"}
                          secondary={decision !== v}
                          onPress={() => setDecision(v)}
                        />
                      </View>
                    ))}
                  </View>
                </Card>
                <Card>
                  <Label large>Confirm match settings</Label>
                  <Label>
                    {setupRules.overs} overs · {setupRules.ballsPerOver}{" "}
                    counting balls per over · {setupRules.wicketLimit} wickets
                  </Label>
                  <Label>
                    {size} players per side · {ballType} ball
                  </Label>
                  <Label>
                    {setupRules.maxDeliveries
                      ? `Maximum ${setupRules.maxDeliveries} total deliveries per over`
                      : "No maximum delivery cap"}
                  </Label>
                  <Label>
                    {setupRules.maxBowlerOvers
                      ? `Maximum ${setupRules.maxBowlerOvers} over${setupRules.maxBowlerOvers === 1 ? "" : "s"} per bowler`
                      : "No bowler over restriction"}
                  </Label>
                  <Label>
                    Wide penalty {setupRules.widePenalty} · No-ball penalty{" "}
                    {setupRules.noBallPenalty}
                  </Label>
                  <Label muted>
                    Count in over: wides {setupRules.widesCount ? "yes" : "no"},
                    no-balls {setupRules.noBallsCount ? "yes" : "no"}. Wides as
                    balls faced: {setupRules.wideBallsFaced ? "yes" : "no"}.
                  </Label>
                  <Label muted>
                    Junior extra credit:{" "}
                    {[
                      setupRules.creditWides && "wides",
                      setupRules.creditNoBalls && "no-ball penalties",
                      setupRules.creditByes && "byes",
                      setupRules.creditLegByes && "leg-byes",
                    ]
                      .filter(Boolean)
                      .join(", ") || "off"}
                    .
                  </Label>
                  <Button
                    title="Review / change for this match"
                    secondary
                    onPress={() => {
                      setRuleDraft({ ...setupRules });
                      setPanel("setupRules");
                    }}
                  />
                  <Toggle
                    label="I confirm these match settings"
                    value={settingsConfirmed}
                    onChange={setSettingsConfirmed}
                  />
                </Card>
                <Button
                  title="Create match & choose openers"
                  disabled={!settingsConfirmed}
                  onPress={createMatch}
                />
              </ScrollView>
            )}
            {screen === "score" && s && state && sides && (
              <View
                {...swipe.panHandlers}
                accessibilityLabel="Scoring screen"
                onTouchEnd={() => {
                  if (!playerOptions) return;
                  if (ignorePlayerOptionsRelease.current) {
                    ignorePlayerOptionsRelease.current = false;
                    return;
                  }
                  setPlayerOptions(null);
                }}
                style={{
                  flex: 1,
                  minHeight: 0,
                  paddingHorizontal: 12,
                  paddingTop: 8,
                  paddingBottom: 6,
                  gap: 6,
                }}
              >
                {matchTab === "Scoring" ? (
                  <>
                    <ScrollView
                      accessibilityLabel="Scoring information"
                      style={{ flex: 1, minHeight: 0 }}
                      scrollEnabled={false}
                      onLayout={(e) =>
                        setOverviewHeight(e.nativeEvent.layout.height)
                      }
                      onScroll={(e) =>
                        setScoreScrollOffset(e.nativeEvent.contentOffset.y)
                      }
                      scrollEventThrottle={32}
                      contentContainerStyle={{ gap: 4, paddingBottom: 4 }}
                    >
                      <FitScoringOverview enabled={isAdditionalScoringStyle(c.style)} height={overviewHeight}>
                      <View
                        onLayout={(e) =>
                          setSummaryHeight(e.nativeEvent.layout.height)
                        }
                      >
                        <LiveScoreSummary
                          partnership={
                            partnership
                              ? `Partnership ${partnership.runs} (${partnership.balls})`
                              : undefined
                          }
                          liveControl={scoreLiveControl}
                          scrollOffset={scoreScrollOffset}
                          onBottom={setScoreBottom}
                          innings={s}
                          school={
                            teamLabels(sides.batting, store.library().schools)
                              .full
                          }
                          number={state.index + 1}
                          rules={rules}
                          pendingRules={state.pendingOverRules}
                          runRate={runRate}
                          extras={extraTotal}
                          compact={compactOverview}
                          target={
                            state.index === 1
                              ? state.innings[0].runs + 1
                              : undefined
                          }
                        />
                      </View>
                      <View
                        onLayout={(e) =>
                          setPlayersHeight(e.nativeEvent.layout.height)
                        }
                      >
                        <LivePlayers
                          innings={s}
                          name={name}
                          compact={compactOverview}
                          canSwitch={!s.ended && !required}
                          onSwitchBatters={() => {
                            ignorePlayerOptionsRelease.current = true;
                            setPlayerOptions((current) =>
                              current === "batters" ? null : "batters",
                            );
                          }}
                          onSwitchBowler={() => {
                            ignorePlayerOptionsRelease.current = true;
                            setPlayerOptions((current) =>
                              current === "bowler" ? null : "bowler",
                            );
                          }}
                          batterOptions={
                            playerOptions === "batters" && !s.ended && !required ? (
                              <View
                                onTouchEnd={(event) => event.stopPropagation()}
                                style={{ flexDirection: "row", flexWrap: "wrap", gap: 5, paddingVertical: 4 }}
                              >
                                <Button title="Swap batters' ends" secondary small onPress={() => {
                                  commit({ type: "swap" });
                                  setPlayerOptions(null);
                                }} />
                                <Button title="Change batter" secondary small onPress={changeCurrentBatter} />
                                <Button title="Retire batter" secondary small onPress={() => {
                                  setPlayerOptions(null);
                                  openBetween("Retired not out", true);
                                }} />
                              </View>
                            ) : undefined
                          }
                          bowlerOptions={
                            playerOptions === "bowler" && !s.ended && !required ? (
                              <View
                                onTouchEnd={(event) => event.stopPropagation()}
                                style={{ flexDirection: "row", gap: 5, paddingVertical: 4 }}
                              >
                                <Button title="Change bowler" secondary small onPress={() =>
                                  playerChoices("Choose bowler", sides.bowling, chooseBowler)
                                } />
                              </View>
                            ) : undefined
                          }
                        />
                      </View>
                      <RecentOvers
                        innings={s}
                        zero={prefs.zero}
                        previous={0}
                        scrollOffset={scoreScrollOffset}
                        onLiveBottom={setOverBottom}
                        onEndOver={endOverEarly}
                        canEndOver={
                          s.overDeliveries > 0 && !required && !s.ended
                        }
                        rows={analysis?.innings[state.index]?.rows ?? []}
                        liveActions={
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 5,
                              width: Math.max(82, Math.min(94, (width - 36) / 4)),
                            }}
                          >
                            {!correction && (
                              <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel="Edit deliveries"
                                  hitSlop={{ top: 6, bottom: 6 }}
                                  style={{
                                    flex: 1,
                                    minHeight: 36,
                                    borderRadius: isAdditionalScoringStyle(c.style) ? 4 : 10,
                                    borderWidth: isAdditionalScoringStyle(c.style) ? 1 : 0,
                                    borderColor: c.line,
                                    backgroundColor: isAdditionalScoringStyle(c.style) ? c.bg : c.tint,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    paddingHorizontal: 3,
                                  }}
                                  onPress={() => {
                                    setReviewIndex(state.index);
                                    setMatchTab("Balls");
                                  }}
                                >
                                  <Text numberOfLines={1} style={{ color: c.ink, fontSize: 11, fontWeight: "700" }}>Edit</Text>
                                </Pressable>
                            )}
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={correction ? "Cancel correction" : "Undo last delivery"}
                                hitSlop={{ top: 6, bottom: 6 }}
                                style={{
                                  flex: 1,
                                  minHeight: 36,
                                  borderRadius: isAdditionalScoringStyle(c.style) ? 4 : 10,
                                  borderWidth: isAdditionalScoringStyle(c.style) ? 1 : 0,
                                  borderColor: c.line,
                                  backgroundColor: isAdditionalScoringStyle(c.style) ? c.bg : c.tint,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  paddingHorizontal: 3,
                                  opacity: !correction && !events.some((x) => ["ball", "dismissal", "endOver"].includes(x.event.type)) ? 0.4 : 1,
                                }}
                                disabled={
                                  !correction &&
                                  !events.some((x) =>
                                    ["ball", "dismissal", "endOver"].includes(
                                      x.event.type,
                                    ),
                                  )
                                }
                                onPress={() => {
                                  if (correction) {
                                    setCorrection(null);
                                    setPanel(null);
                                  } else undo();
                                }}
                              >
                                <Text numberOfLines={1} style={{ color: c.ink, fontSize: 11, fontWeight: "700" }}>{correction ? "Cancel" : "Undo"}</Text>
                              </Pressable>
                          </View>
                        }
                      />
                      {correction && (
                        <View
                          style={{
                            padding: 8,
                            backgroundColor: c.tint,
                            borderRadius: 8,
                          }}
                        >
                          <Text style={{ color: c.ink, fontWeight: "800" }}>
                            Correcting delivery {correction.sequence}
                          </Text>
                          <Text style={{ color: c.muted, fontSize: 12 }}>
                            Original: {deliveryLabel(correction.original)}. Enter
                            the replacement using the normal scoring buttons.
                          </Text>
                        </View>
                      )}
                      </FitScoringOverview>
                    </ScrollView>
                    <View
                      accessibilityLabel="Pinned scoring controls"
                      style={{ flexShrink: 0, gap: 6 }}
                    >
                      {s.ended && (
                          <View style={ui.row}>
                            <Button
                              title="Undo"
                              secondary
                              small
                              onPress={undo}
                            />
                            <Button
                              title="Match actions"
                              secondary
                              small
                              onPress={() => setPanel("more")}
                            />
                          </View>
                        )}
                      <FitButtonLabels.Provider value={true}>
                        {s.ended ? (
                          <View style={{ gap: 10 }}>
                            <Label large>
                              {state.result
                                ? [match!.home, match!.away].reduce(
                                    (text, t) =>
                                      text
                                        .split(t.name)
                                        .join(
                                          teamLabels(t, store.library().schools)
                                            .short,
                                        ),
                                    state.result,
                                  )
                                : "First innings complete"}
                            </Label>
                            {state.index === 0 && (
                              <Button
                                title="Start second innings"
                                onPress={() => {
                                  approveCorrections(() => {
                                    setOpener("");
                                    setPartner("");
                                    commit({ type: "innings" });
                                  });
                                }}
                              />
                            )}
                            {!!match &&
                              state.index === 1 &&
                              (pendingCorrections[match.id]?.length ?? 0) > 0 && (
                                <Button
                                  title={`Review & approve ${pendingCorrections[match.id].length} correction${pendingCorrections[match.id].length === 1 ? "" : "s"}`}
                                  onPress={() => approveCorrections()}
                                />
                              )}
                          </View>
                        ) : required ? (
                          <Button
                            title={requiredTitle}
                            onPress={() => setSuppressRequired(false)}
                          />
                        ) : isAdditionalScoringStyle(c.style) ? (
                          <AdditionalScoringControls
                            zero={prefs.zero}
                            onRun={(runs) => saveDelivery({ type: "ball", kind: "run", runs, boundary: runs === 4 || runs === 6 })}
                            onExtra={(kind) => startDelivery(kind)}
                            onWicket={() => startDelivery("run", true)}
                            onActions={() => setPanel("more")}
                          />
                        ) : (
                          <View style={{ gap: 8 }}>
                            <View style={ui.row}>
                              {[0, 1, 2, 3].map((n) => <ScoreKey key={n} title={n === 0 ? (prefs.zero ? "0" : "•") : String(n)} onPress={() => saveDelivery({ type: "ball", kind: "run", runs: n })} />)}
                            </View>
                            <View style={ui.row}>
                              {[4, 5, 6].map((n) => <ScoreKey key={n} title={String(n)} onPress={() => saveDelivery({ type: "ball", kind: "run", runs: n, boundary: n === 4 || n === 6 })} />)}
                              <ScoreKey title="+" accessibilityLabel="Other runs" onPress={() => startDelivery("run")} />
                            </View>
                            <View style={ui.row}>
                              {kinds
                                .filter((k) => k.id !== "run")
                                .map((k) => (
                                  <View key={k.id} style={ui.flex}>
                                    <Button
                                      title={
                                        k.id === "legBye"
                                          ? "Leg-bye"
                                          : k.id === "bye"
                                            ? "Bye"
                                            : k.name
                                      }
                                      secondary
                                      small
                                      onPress={() => startDelivery(k.id)}
                                    />
                                  </View>
                                ))}
                            </View>
                            <View style={ui.row}>
                              <View style={ui.flex}>
                                <Button
                                  title="Wicket"
                                  danger
                                  onPress={() => startDelivery("run", true)}
                                />
                              </View>
                              <View style={ui.flex}>
                                <Button
                                  title="Match actions"
                                  secondary
                                  onPress={() => setPanel("more")}
                                />
                              </View>
                            </View>
                          </View>
                        )}
                        {!!live.records[match?.id ?? ""]?.enabled && (
                          <Text
                            numberOfLines={1}
                            style={{
                              color: c.muted,
                              fontSize: 11,
                              textAlign: "center",
                            }}
                          >
                            {"Saved locally · " + live.message}
                          </Text>
                        )}
                        {!!match &&
                          (pendingCorrections[match.id]?.length ?? 0) > 0 && (
                            <Text style={{ color: c.red, fontSize: 11, textAlign: "center", fontWeight: "700" }}>
                              {pendingCorrections[match.id].length} score correction{pendingCorrections[match.id].length === 1 ? "" : "s"} pending innings approval
                            </Text>
                          )}
                      </FitButtonLabels.Provider>
                    </View>
                  </>
                ) : (
                  analysis && (
                    <MatchReview
                      analysis={analysis}
                      wagonPlayer={wagonPlayers[reviewIndex] ?? "all"}
                      onWagonPlayer={(id) =>
                        setWagonPlayers((values) => ({
                          ...values,
                          [reviewIndex]: id,
                        }))
                      }
                      tab={matchTab}
                      index={reviewIndex}
                      onIndex={setReviewIndex}
                      zero={prefs.zero}
                      onExport={() => setPanel("export")}
                      onCorrect={openCorrection}
                    />
                  )
                )}
                {s && sides && (
                  // Screen readers announce each new score without the scorer looking away.
                  <Text
                    accessibilityLiveRegion="polite"
                    style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
                  >
                    {`${sides.batting.name} ${s.runs} for ${s.wickets}, ${inningsOvers(s)} overs`}
                  </Text>
                )}
                <MatchTabs
                  selected={matchTab}
                  onSelect={setMatchTab}
                  onBack={() =>
                    correction
                      ? leaveCorrection()
                      : matchTab === "Scoring"
                        ? leaveMatch()
                        : setMatchTab("Scoring")
                  }
                  onMatch={() => prepareRules()}
                  onTeams={() => setPanel("matchTeams")}
                  onMore={() => setPanel("matchMenu")}
                />
              </View>
            )}
            {screen !== "score" && !modalVisible && (
              <AppBottomBar
                firstLabel={screen === "home" ? "Exit" : "Back"}
                firstIcon={screen === "home" ? "exit" : "back"}
                onFirst={screen === "home" ? confirmExit : goHome}
                onMatches={() => openRootPanel("matches")}
                onTeams={() => {
                  setTeamReturnRole(null);
                  setManagedGroup("own");
                  openRootPanel("teams");
                }}
                onStats={() => openRootPanel("leaders")}
                onLast={() => openRootPanel("menu")}
              />
            )}
            <Modal
              visible={modalVisible}
              animationType="slide"
              transparent={bottomSheet}
              onRequestClose={close}
            >
              <Theme.Provider value={panelColors}>
                <SurfaceColor.Provider value={panelColors.bg}>
                <FontScale.Provider value={textScale(prefs.menuScale)}>
                  <View
                    style={{
                      flex: 1,
                      justifyContent: bottomSheet ? "flex-end" : "flex-start",
                    }}
                  >
                    {bottomSheet && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={panel === "quickTheme" ? "Dismiss theme switcher" : "Cancel scoring panel"}
                        onPress={panel === "quickTheme" ? () => { panelParent.current = null; setPanel(null); } : close}
                        style={{ flex: 1 }}
                      />
                    )}
                    <SafeAreaView
                      style={
                        bottomSheet
                          ? {
                              height: sheetHeight,
                              backgroundColor: panelColors.bg,
                              borderTopLeftRadius: 18,
                              borderTopRightRadius: 18,
                              overflow: "hidden",
                              borderWidth: 1,
                              borderColor: panelColors.line,
                            }
                          : { flex: 1, backgroundColor: panelColors.bg }
                      }
                    >
                      <KeyboardAvoidingView
                        style={{ flex: 1 }}
                        behavior={Platform.OS === "ios" ? "padding" : undefined}
                      >
                        <View
                          style={{
                            padding: panel === "quickTheme" ? 4 : bottomSheet ? 6 : 12,
                            borderBottomWidth: 1,
                            borderColor: panelColors.line,
                            flexDirection: "row",
                            gap: 12,
                            alignItems: "center",
                          }}
                        >
                          {bottomSheet && panel !== "quickTheme" && (
                            <Button
                              title="‹ Back"
                              secondary
                              small
                              onPress={close}
                            />
                          )}
                          {panel === "quickTheme" && (
                            <Pressable accessibilityRole="button" accessibilityLabel="Back to Match actions" onPress={close} hitSlop={6} style={{ minWidth: 36, minHeight: 36, alignItems: "center", justifyContent: "center" }}>
                              <Text style={{ color: panelColors.ink, fontSize: 24 }}>‹</Text>
                            </Pressable>
                          )}
                          {!bottomSheet && (
                            <Image
                              source={require("./assets/branding/app-logo-v2.png")}
                              accessibilityLabel="Boundary Cricket Scorer"
                              resizeMode="contain"
                              style={{ width: 36, height: 36 }}
                            />
                          )}
                          <View style={ui.flex}>
                            {panel === "quickTheme" ? <Text style={{ color: panelColors.ink, fontSize: 16, fontWeight: "600" }}>Theme switcher</Text> : <Label large>
                              {editPlayer
                                ? "Player name"
                                : (picker?.title ??
                                  (autoVisible
                                    ? requiredTitle
                                    : panel === "live"
                                      ? "Live score"
                                    : panel === "broadcast"
                                      ? "My broadcasts"
                                    : panel === "liveTeams"
                                      ? "My teams"
                                    : panel === "liveWebsite"
                                      ? "Live scores website"
                                      : panel === "directories"
                                        ? "School & scorer links"
                                        : panel === "guide"
                                          ? "Help & umpiring guide"
                                            : panel === "matches"
                                              ? "Matches"
                                            : panel === "matchTeams"
                                              ? "Match teams"
                                            : panel === "leaders"
                                            ? "Season Leaders"
                                            : panel === "stars"
                                              ? "Match Stars"
                                              : panel === "connection"
                                                ? "Connection settings"
                                                : panel === "export"
                                                  ? "Export / share"
                                                  : panel === "account"
                                                    ? "Account & Premium"
                                                    : panel === "menu"
                                                      ? "Settings"
                                                      : panel === "defaults"
                                                        ? "Default match settings"
                                                        : panel === "setupRules"
                                                          ? "Settings for this match"
                                                          : panel === "rules"
                                                            ? "Match settings"
                                                            : panel ===
                                                                "preferences"
                                                              ? "Appearance & Display settings"
                                                              : panel === "shot"
                                                                ? "Shot direction"
                                                                : panel === "correction"
                                                                  ? "Correct delivery"
                                                                : panel ===
                                                                    "delivery"
                                                                  ? (kinds.find(
                                                                      (k) =>
                                                                        k.id ===
                                                                        draft.kind,
                                                                    )?.name ??
                                                                    "Runs & extras")
                                                                  : panel ===
                                                                      "wicket"
                                                                    ? "Record wicket"
                                                                    : panel ===
                                                                        "stats"
                                                                      ? "Stats"
                                                                      : panel ===
                                                                          "batters"
                                                                        ? "Switch batters"
                                                                        : panel ===
                                                                            "between"
                                                                          ? "Between-ball incident"
                                                                          : panel ===
                                                                              "backup"
                                                                            ? "Backup & restore"
                                                                            : panel ===
                                                                                "share"
                                                                              ? "Share & export match"
                                                                              : panel ===
                                                                                  "scorecard"
                                                                                ? "Scorecard"
                                                                                : panel ===
                                                                                    "teams"
                                                                                  ? teamPanelTitle
                                                                                  : panel ===
                                                                                      "matchMenu"
                                                                                    ? "Match menu"
                                                                                    : "Match actions"))}
                            </Label>}
                          </View>
                          {panel === "quickTheme" && <Pressable accessibilityRole="button" accessibilityLabel="Done with theme switcher" hitSlop={{ top: 6, bottom: 6 }} onPress={() => { panelParent.current = null; setPanel(null); }} style={{ minHeight: 36, minWidth: 44, alignItems: "center", justifyContent: "center" }}><Text style={{ color: panelColors.blue, fontSize: 12, fontWeight: "700" }}>Done</Text></Pressable>}
                          {panel === "shot" && (
                            <Info title="Shot direction">
                              Tap or drag on the field. Keeper is at the top and
                              bowler below. Touching outside the field places
                              the point on the boundary. Confirm or Skip saves
                              the ball; Cancel leaves the score unchanged.
                            </Info>
                          )}
                        </View>
                        {panel === "shot" && shotDraft ? (
                          <ShotEntry
                            key={JSON.stringify(shotDraft)}
                            compact={bottomSheet}
                            delivery={shotDraft}
                            batterName={shotBatter}
                            hand={shotHand}
                            onSave={finishDelivery}
                            onCancel={() => {
                              setShotDraft(null);
                              setPanel(null);
                            }}
                          />
                        ) : panel === "quickTheme" && !picker && !editPlayer ? (
                          <QuickThemeSwitcher value={prefs} onChange={changePrefs} />
                        ) : panel === "live" && !picker && !editPlayer ? (
                          <LiveScoreHub config={live.config} device={openLive.client} navigationRef={liveViewerNavigation} preferences={prefs} onPreferencesChange={changePrefs} onSetup={() => openChildPanel("broadcast")} onTeams={() => openChildPanel("liveTeams")} onWebsite={() => openChildPanel("liveWebsite")} backRef={liveViewerBack} />
                        ) : panel === "leaders" && !picker && !editPlayer ? (
                          <SeasonLeaders />
                        ) : panel === "preferences" && !picker && !editPlayer ? (
                          <DisplayPicker
                            value={prefs}
                            onChange={changePrefs}
                            onPreviewChange={setThemePreview}
                            editorBackRef={themeEditorBack}
                          />
                        ) : (
                          <CompactControls.Provider value={["rules", "setupRules", "defaults"].includes(panel ?? "")}><ScrollView
                            keyboardShouldPersistTaps="handled"
                            contentContainerStyle={
                              ["rules", "setupRules", "defaults"].includes(panel ?? "") ? { padding: 10, gap: 8, paddingBottom: 16 } : bottomSheet
                                ? { padding: 12, gap: 8, paddingBottom: 12 }
                                : ui.content
                            }
                          >
                            {editPlayer ? (
                              <>
                                <Field
                                  label="Name · typing replaces selected text"
                                  value={editPlayer.name}
                                  select
                                  onChange={(name) =>
                                    setEditPlayer({ ...editPlayer, name })
                                  }
                                />
                                <Button
                                  title="Save player name"
                                  onPress={updatePlayer}
                                />
                              </>
                            ) : picker ? (
                              <>
                                <Field
                                  label="Search"
                                  value={query}
                                  onChange={setQuery}
                                />
                                {pickerOptions
                                  .filter((o) =>
                                    o.name
                                      .toLowerCase()
                                      .includes(query.toLowerCase()),
                                  )
                                  .map((o) => (
                                    <ListRow
                                      key={o.id}
                                      title={o.name}
                                      detail={o.detail}
                                      selected={picker.selected === o.id}
                                      onPress={() => picker.choose(o.id)}
                                      edit={
                                        picker.teamId
                                          ? () =>
                                              setEditPlayer({
                                                team: picker.teamId!,
                                                id: o.id,
                                                name: o.name,
                                              })
                                          : undefined
                                      }
                                    />
                                  ))}
                                {!pickerOptions.length && (
                                  <Label muted>
                                    No entries yet. Add one below.
                                  </Label>
                                )}
                                {picker.teamId && (
                                  <Button
                                    title="+ Add player"
                                    onPress={() =>
                                      setEditPlayer({
                                        team: picker.teamId!,
                                        id: store.id(),
                                        name: `${picker.teamId === state?.match.home.id ? "Home" : "Away"} ${(activeTeam?.players.length ?? 0) + 1}`,
                                      })
                                    }
                                  />
                                )}
                                {picker.teamRole && (
                                  <Button
                                    title="Create school team"
                                    secondary
                                    onPress={() => {
                                      setTeamReturnRole(picker.teamRole!);
                                      setPicker(null);
                                      setPanel("teams");
                                    }}
                                  />
                                )}
                              </>
                            ) : autoVisible && requiredTeam ? (
                              <>
                                {required === "open" && (
                                  <Label muted>
                                    {opener
                                      ? `Facing: ${name(opener)}`
                                      : "Step 1 of 3"}
                                    {partner
                                      ? ` · Partner: ${name(partner)}`
                                      : ""}
                                  </Label>
                                )}
                                {required === "batter" && (
                                  <Button
                                    title="Incoming batter timed out"
                                    secondary
                                    onPress={() => openBetween("Timed out")}
                                  />
                                )}
                                {required === "bowler" && (
                                  <Label muted>
                                    Over {s?.completedOvers} saved. Select the
                                    bowler before the next ball.
                                  </Label>
                                )}
                                {required === "batter" && (
                                  <Label muted>
                                    Wicket saved. Choose the next batter to
                                    continue.
                                  </Label>
                                )}
                                <Field
                                  label="Search players"
                                  value={query}
                                  onChange={setQuery}
                                />
                                {requiredPlayers
                                  .filter((p) =>
                                    p.name
                                      .toLowerCase()
                                      .includes(query.toLowerCase()),
                                  )
                                  .map((p) => (
                                    <ListRow
                                      key={p.id}
                                      title={p.name}
                                      detail={
                                        s?.bowlers[p.id]
                                          ? `${bowlerOvers(s.bowlers[p.id])} overs · ${s.bowlers[p.id].runs} runs · ${s.bowlers[p.id].wickets} wickets`
                                          : undefined
                                      }
                                      onPress={() => {
                                        setQuery("");
                                        pickRequired(p.id);
                                      }}
                                      edit={() =>
                                        setEditPlayer({
                                          team: requiredTeam.id,
                                          id: p.id,
                                          name: p.name,
                                        })
                                      }
                                    />
                                  ))}
                                <Button
                                  title="+ Add player"
                                  onPress={() =>
                                    setEditPlayer({
                                      team: requiredTeam.id,
                                      id: store.id(),
                                      name: `${requiredTeam.id === state?.match.home.id ? "Home" : "Away"} ${requiredTeam.players.length + 1}`,
                                    })
                                  }
                                />
                                {required === "batter" &&
                                  requiredPlayers.every(
                                    (p) => s?.batters[p.id]?.retiredHurt,
                                  ) && (
                                    <>
                                      <Label muted>
                                        No batter is available to come in.
                                        If nobody else can bat, the innings is
                                        all out.
                                      </Label>
                                      <Button
                                        title="End innings · all out"
                                        danger
                                        onPress={() =>
                                          commit({ type: "end", reason: "allOut" })
                                        }
                                      />
                                    </>
                                  )}
                                {required === "open" && opener && (
                                  <Button
                                    title="Restart opening selection"
                                    secondary
                                    onPress={() => {
                                      setOpener("");
                                      setPartner("");
                                    }}
                                  />
                                )}
                              </>
                            ) : panel === "broadcast" ? (
                              <BroadcastPanel live={openLive} match={match} />
                            ) : panel === "liveTeams" ? (
                              <LiveTeams live={openLive} />
                            ) : panel === "liveWebsite" ? (
                              live.config ? <><Label>People without the app can search for teams on the website.</Label><ParentLink url={live.config.siteURL} /></> : <Label>Score service unavailable.</Label>
                            ) : panel === "directories" ? (
                              <DirectoryPanel
                                live={live}
                                team={directoryTeam}
                                onLinked={() => setPanel("broadcast")}
                                onAccount={() => setPanel("account")}
                              />
                            ) : panel === "connection" ? (
                              <LiveConnectionSettings
                                live={live}
                                match={match}
                              />
                            ) : panel === "matches" ? (
                              <>
                                <Button title="+ New match" onPress={startNewMatch} />
                                {!matches.length && (
                                  <Label muted>
                                    Your matches stay on this device. No account is required.
                                  </Label>
                                )}
                                {!!matches.length && (
                                  <>
                                    <Field
                                      label="Search matches"
                                      value={matchSearch}
                                      onChange={setMatchSearch}
                                      placeholder="School or date"
                                    />
                                    <View style={{ flexDirection: "row", gap: 6 }}>
                                      <View style={{ flex: 1 }}><Button title={`School · ${matchSchool === "all" ? "All" : matchSchools.find(([id]) => id === matchSchool)?.[1] ?? "All"} ▼`} displayTitle={`School\n${matchSchool === "all" ? "All" : matchSchools.find(([id]) => id === matchSchool)?.[1] ?? "All"} ▼`} small secondary onPress={() => showPicker({ title: "Filter by school", selected: matchSchool, options: [{ id: "all", name: "All schools" }, ...matchSchools.map(([id, name]) => ({ id, name }))], choose: (id) => { setMatchSchool(id); setPicker(null); } })} /></View>
                                      <View style={{ flex: 1 }}><Button title={`Age group · ${matchAge === "all" ? "All" : `U${matchAge}`} ▼`} displayTitle={`Age group\n${matchAge === "all" ? "All" : `U${matchAge}`} ▼`} small secondary onPress={() => showPicker({ title: "Filter by age group", selected: matchAge, options: [{ id: "all", name: "All age groups" }, ...matchAges.map((age) => ({ id: String(age), name: `U${age}` }))], choose: (id) => { setMatchAge(id); setPicker(null); } })} /></View>
                                      <View style={{ flex: 1 }}><Button title={`Year · ${matchYear === "all" ? "All" : matchYear} ▼`} displayTitle={`Year\n${matchYear === "all" ? "All" : matchYear} ▼`} small secondary onPress={() => showPicker({ title: "Filter by year", selected: matchYear, options: [{ id: "all", name: "All years" }, ...matchYears.map((year) => ({ id: year, name: year }))], choose: (id) => { setMatchYear(id); setPicker(null); } })} /></View>
                                    </View>
                                    <Label muted>Newest first · tap to open · hold for options</Label>
                                  </>
                                )}
                                {!!matches.length && !filteredMatches.length && (
                                  <Label muted>No matches meet these filters.</Label>
                                )}
                                {filteredMatches.map((savedMatch) => {
                                  const savedState = replay(
                                    savedMatch,
                                    store.loadEvents(savedMatch.id).map((saved) => saved.event),
                                  );
                                  const homeLabel = teamLabels(savedMatch.home, store.library().schools);
                                  const awayLabel = teamLabels(savedMatch.away, store.library().schools);
                                  const dateParts = matchDateParts(savedMatch.date);
                                  return (
                                    <Pressable
                                      key={savedMatch.id}
                                      accessibilityRole="button"
                                      accessibilityLabel={`${savedMatch.home.name} vs ${savedMatch.away.name} · ${savedMatch.date}`}
                                      delayLongPress={500}
                                      onLongPress={() => matchOptions(savedMatch)}
                                      onPress={() => {
                                        setPanel(null);
                                        openMatch(savedMatch);
                                      }}
                                      style={({ pressed }) => ({
                                        minHeight: 78,
                                        paddingVertical: 10,
                                        paddingHorizontal: 6,
                                        borderBottomWidth: 1,
                                        borderColor: panelColors.line,
                                        opacity: pressed ? 0.65 : 1,
                                      })}
                                    >
                                      <View style={{ flexDirection: "row", alignItems: "stretch", gap: 12 }}>
                                        <View style={{ width: 58, minHeight: 58, borderWidth: 1, borderColor: panelColors.line, borderRadius: 5, alignItems: "center", justifyContent: "center", backgroundColor: panelColors.card }}>
                                          <Text style={{ color: panelColors.ink, fontSize: 13, fontWeight: "800" }}>{dateParts.day}</Text>
                                          <Text style={{ color: panelColors.muted, fontSize: 12, marginTop: 3 }}>{dateParts.date}</Text>
                                        </View>
                                        <View style={{ flex: 1, gap: 3 }}>
                                          <Text style={{ color: panelColors.ink, fontSize: 15, fontWeight: "700" }}>
                                            {homeLabel.full}{teamAge(savedMatch.home) ? ` (U${teamAge(savedMatch.home)})` : ""} vs. {awayLabel.full}{teamAge(savedMatch.away) ? ` (U${teamAge(savedMatch.away)})` : ""}
                                          </Text>
                                          <Text style={{ color: panelColors.muted, fontSize: 12 }}>
                                            {savedState.result ?? (savedState.current.ended ? "Innings complete" : "In progress")}
                                          </Text>
                                          <Text style={{ color: panelColors.ink, fontSize: 15, fontWeight: "800" }}>
                                            Current score · {savedState.current.runs}/{savedState.current.wickets}
                                          </Text>
                                        </View>
                                      </View>
                                    </Pressable>
                                  );
                                })}
                              </>
                            ) : panel === "matchTeams" && state ? (
                              <>
                                <View style={ui.row}>
                                  {(["home", "away"] as const).map((role) => (
                                    <View style={ui.flex} key={role}>
                                      <Button title={teamLabels(state.match[role], store.library().schools).short} secondary={matchTeamRole !== role} onPress={() => setMatchTeamRole(role)} />
                                    </View>
                                  ))}
                                </View>
                                {store.library().teams.some((t) => t.id === state.match[matchTeamRole].id) ? <MyTeams
                                  key={`${matchTeamRole}-${state.match[matchTeamRole].id}`}
                                  ref={teamManager}
                                  group={state.match[matchTeamRole].group ?? "own"}
                                  initialTeamId={state.match[matchTeamRole].id}
                                  onTitleChange={() => {}}
                                  onChanged={refresh}
                                  defaultPlayers={matchDefaults.playersPerSide}
                                /> : <>
                                  <Label muted>This saved match uses a team snapshot that is no longer in Team management.</Label>
                                  {state.match[matchTeamRole].players.map((player) => (
                                    <ListRow key={player.id} title={player.name} detail={player.id === state.match[matchTeamRole].captainId ? "Captain" : undefined} onPress={() => setEditPlayer({ team: state.match[matchTeamRole].id, id: player.id, name: player.name })} />
                                  ))}
                                </>}
                              </>
                            ) : panel === "stars" && match ? (
                              <MatchStars
                                match={match}
                                events={events.map((x) => x.event)}
                              />
                            ) : panel === "guide" ? (
                              <Guide rules={rules} />
                            ) : panel === "export" && match ? (
                              <MatchExport
                                matchId={match.id}
                                onBackup={() => setPanel("share")}
                              />
                            ) : panel === "account" ? (
                              <AccountPanel
                                key={accountMode}
                                live={live}
                                initialMode={accountMode}
                                onDirectory={() => {
                                  setDirectoryTeam(null);
                                  setPanel("directories");
                                }}
                              />
                            ) : panel === "menu" ? (
                              <>
                                <Label muted>Account and live scoring</Label>
                                <MenuRow title="Account & Premium" detail="Sign in, account access and subscription" icon="account" onPress={() => openChildPanel("account")} />
                                <MenuRow title="Live score" detail="Follow matches and manage broadcasts" icon="live" onPress={() => openChildPanel("live")} />
                                <Label muted>Cricket and records</Label>
                                <MenuRow title="Season Leaders" detail="Batting, bowling, fielding and all-rounders" icon="stats" onPress={() => openChildPanel("leaders")} />
                                {match && <MenuRow title="Match Stars" detail="Review standout match performances" icon="star" onPress={() => openChildPanel("stars")} />}
                                <MenuRow title="Teams and players" detail="Our teams, opposition and player profiles" icon="teams" onPress={() => {
                                  setTeamReturnRole(null);
                                  openChildPanel("teams");
                                }} />
                                <MenuRow title="Default match settings" detail="Rules used when setting up a new match" icon="settings" onPress={() => {
                                    setDefaultsDraft({
                                      ...matchDefaults,
                                      rules: { ...matchDefaults.rules },
                                    });
                                    openChildPanel("defaults");
                                  }} />
                                <Label muted>App</Label>
                                <MenuRow title="Appearance & Display settings" detail="Scoring style, palette, accent and text size" icon="appearance" onPress={() => openChildPanel("preferences")} />
                                <MenuRow title="Backup & restore" detail="Import, export and protect local records" icon="backup" onPress={() => openChildPanel("backup")} />
                                <MenuRow title="Help & umpiring guide" detail="Scoring instructions, signals and decisions" icon="guide" onPress={() => openChildPanel("guide")} />
                              </>
                            ) : panel === "defaults" ? (
                              <>
                                <Toggle
                                  label="Show dot balls as 0"
                                  value={prefs.zero}
                                  onChange={(zero) =>
                                    changePrefs({ ...prefs, zero })
                                  }
                                  help="Switches delivery markers between 0 and •. Scores are unchanged."
                                />
                                <Label muted>
                                  Applies to new matches. Review before starting.
                                </Label>
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={{ flex: 1, color: panelColors.ink, fontSize: 13 }}>Default players per side</Text><AppTextInput accessibilityLabel="Default players per side" keyboardType="number-pad" selectTextOnFocus value={String(defaultsDraft.playersPerSide)} onChangeText={v => { const digits = v.replace(/[^0-9]/g, "").slice(0, 2); if (digits) setDefaultsDraft({ ...defaultsDraft, playersPerSide: Number(digits) }); }} style={{ width: 64, minHeight: 38, padding: 6, textAlign: "center", backgroundColor: panelColors.card, color: panelColors.ink, borderWidth: 1, borderColor: panelColors.line, borderRadius: 6 }} /></View>
                                <Label>Default ball type</Label>
                                <View style={ui.row}>
                                  {(
                                    ["Leather", "Tennis", "Other"] as const
                                  ).map((v) => (
                                    <View key={v} style={ui.flex}>
                                      <Button
                                        title={v}
                                        secondary={defaultsDraft.ballType !== v}
                                        onPress={() =>
                                          setDefaultsDraft({
                                            ...defaultsDraft,
                                            ballType: v,
                                          })
                                        }
                                      />
                                    </View>
                                  ))}
                                </View>
                                <RuleEditor
                                  value={defaultsDraft.rules}
                                  onChange={(rules) =>
                                    setDefaultsDraft({
                                      ...defaultsDraft,
                                      rules,
                                    })
                                  }
                                />
                                <Button
                                  title="Save default match settings"
                                  onPress={() =>
                                    perform(() => {
                                      validateMatchDefaults(defaultsDraft);
                                      store.setPreference(
                                        "matchDefaults",
                                        defaultsDraft,
                                      );
                                      setMatchDefaults({
                                        ...defaultsDraft,
                                        rules: { ...defaultsDraft.rules },
                                      });
                                      setPanel("menu");
                                    })
                                  }
                                />
                              </>
                            ) : panel === "setupRules" ? (
                              <>
                                <Toggle
                                  label="Show dot balls as 0"
                                  value={prefs.zero}
                                  onChange={(zero) =>
                                    changePrefs({ ...prefs, zero })
                                  }
                                  help="Switches delivery markers between 0 and •. Scores are unchanged."
                                />
                                <SectionHeading title="Scoring options">
                                  These changes apply only to the match you are
                                  setting up.
                                </SectionHeading>
                                <RuleEditor
                                  value={ruleDraft}
                                  onChange={setRuleDraft}
                                />
                                <Button
                                  title="Use these match settings"
                                  onPress={() =>
                                    perform(() => {
                                      validateRules(ruleDraft);
                                      if (ruleDraft.wicketLimit >= Number(size))
                                        throw Error(
                                          "Wicket limit must be below the players per side.",
                                        );
                                      setSetupRules({ ...ruleDraft });
                                      setPanel(null);
                                    })
                                  }
                                />
                              </>
                            ) : panel === "rules" ? (
                              <>
                                <Toggle
                                  label="Show dot balls as 0"
                                  value={prefs.zero}
                                  onChange={(zero) =>
                                    changePrefs({ ...prefs, zero })
                                  }
                                  help="Switches delivery markers between 0 and •. Scores are unchanged."
                                />
                                <Button
                                  title="Appearance & Display settings"
                                  secondary
                                  onPress={() => setPanel("preferences")}
                                />
                                <SectionHeading title="Scoring options">
                                  Scoring changes apply to future balls. Over
                                  length and delivery cap changes start next
                                  over if this over has begun. Previous figures
                                  stay unchanged.
                                </SectionHeading>
                                {state?.pendingOverRules && (
                                  <Label>
                                    Over length changes are waiting for the next
                                    over.
                                  </Label>
                                )}
                                <RuleEditor
                                  value={ruleDraft}
                                  onChange={setRuleDraft}
                                />
                                <Button
                                  title="Save match settings"
                                  onPress={() =>
                                    commit({ type: "rules", rules: ruleDraft })
                                  }
                                />
                              </>
                            ) : panel === "teams" ? (
                              <>
                                {!teamReturnRole &&
                                  (teamPanelTitle === "My Teams" ||
                                    teamPanelTitle === "Other Teams") && (
                                  <View style={{ flexDirection: "row", gap: 8 }}>
                                    <View style={{ flex: 1 }}>
                                      <Button title="My Teams" small secondary={managedGroup !== "own"} onPress={() => setManagedGroup("own")} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                      <Button title="Other Teams" small secondary={managedGroup !== "other"} onPress={() => setManagedGroup("other")} />
                                    </View>
                                  </View>
                                )}
                                <MyTeams
                                  key={managedGroup}
                                  ref={teamManager}
                                  group={managedGroup}
                                  onTitleChange={setTeamPanelTitle}
                                  onChanged={refresh}
                                  defaultPlayers={matchDefaults.playersPerSide}
                                  startNew={!!teamReturnRole}
                                  onSelectTeam={
                                    teamReturnRole
                                      ? (id) => {
                                          (teamReturnRole === "home"
                                            ? setHome
                                            : setAway)(id);
                                          setToss("");
                                          setTeamReturnRole(null);
                                          setPanel(null);
                                          refresh();
                                        }
                                      : undefined
                                  }
                                />
                              </>
                            ) : panel === "correction" && correction ? (
                              <>
                                <Label large>
                                  Review delivery {correction.sequence}
                                </Label>
                                <Label muted>
                                  Confirm the re-entered delivery, then approve any
                                  changes needed in the play that followed it.
                                </Label>
                                <Card>
                                  <Label muted>Recorded</Label>
                                  <Label>{deliveryLabel(correction.original)}</Label>
                                  <Label muted>Correction</Label>
                                  <Label>{deliveryLabel(correction.replacement)}</Label>
                                </Card>
                                {correctionPreview?.strikerChanged && (
                                  <Card>
                                    <Label large>Following batter needs confirmation</Label>
                                    <Label>
                                      The corrected run total changes ends. The score sequence expects {name(correctionPreview.correctedNext)}, while the original record has {name(correctionPreview.originalNext)} facing next.
                                    </Label>
                                    <Toggle
                                      label={`Keep ${name(correctionPreview.originalNext)} as the recorded next batter`}
                                      value={correction.preserveNextBatter}
                                      onChange={(preserveNextBatter) => setCorrection({ ...correction, preserveNextBatter })}
                                      help="Turn this off if the later balls were also assigned to the wrong batter. The app will then follow the corrected change of ends."
                                    />
                                  </Card>
                                )}
                                <Card>
                                  <Label large>Impact preview</Label>
                                  {correctionPreview?.error ? (
                                    <Label>{correctionPreview.error}</Label>
                                  ) : (
                                    <>
                                      <Label muted>Before · {correctionPreview?.before}</Label>
                                      <Label>After · {correctionPreview?.after}</Label>
                                      <Label muted>
                                        The original history is retained in the correction audit record.
                                      </Label>
                                    </>
                                  )}
                                </Card>
                                <View style={ui.row}>
                                  <View style={ui.flex}>
                                    <Button
                                      title="Re-enter delivery"
                                      secondary
                                      onPress={() => setPanel(null)}
                                    />
                                  </View>
                                  <View style={ui.flex}>
                                    <Button title="Approve correction" disabled={!!correctionPreview?.error} onPress={saveCorrection} />
                                  </View>
                                </View>
                              </>
                            ) : panel === "delivery" || panel === "wicket" ? (
                              <>
                                <Card>
                                  {panel === "wicket" && (
                                    <>
                                      <Label>Delivery type</Label>
                                      <View
                                        style={{
                                          flexDirection: "row",
                                          gap: 8,
                                          flexWrap: "wrap",
                                        }}
                                      >
                                        {kinds.map((k) => (
                                          <Button
                                            key={k.id}
                                            title={k.name}
                                            small
                                            secondary={draft.kind !== k.id}
                                            onPress={() => {
                                              setDraft({
                                                ...draft,
                                                kind: k.id,
                                                boundary: false,
                                              });
                                              if (panel === "wicket") {
                                                setDismissal(
                                                  k.id === "noBall"
                                                    ? "Run out"
                                                    : k.id === "wide"
                                                      ? "Stumped"
                                                      : "Bowled",
                                                );
                                                setOutPlayer(s?.striker ?? "");
                                                setFielder("");
                                              }
                                            }}
                                          />
                                        ))}
                                      </View>
                                    </>
                                  )}
                                  <View
                                    style={[
                                      ui.row,
                                      { justifyContent: "space-between" },
                                    ]}
                                  >
                                    <View style={{ flex: 1 }}>
                                      <Label>
                                        {draft.kind === "wide" ||
                                        draft.kind === "noBall"
                                          ? "Additional runs"
                                          : "Runs"}
                                      </Label>
                                    </View>
                                    <Button
                                      title="−"
                                      small
                                      secondary
                                      onPress={() =>
                                        setRunText(
                                          String(
                                            Math.max(
                                              0,
                                              (Number(runText) || 0) - 1,
                                            ),
                                          ),
                                        )
                                      }
                                    />
                                    <AppTextInput
                                      accessibilityLabel="Runs"
                                      value={runText}
                                      onChangeText={(v) => setRunText(v.replace(/[^0-9]/g, "").slice(0, 2))}
                                      keyboardType="number-pad"
                                      selectTextOnFocus
                                      style={{
                                        width: 60,
                                        minHeight: 44,
                                        padding: 8,
                                        textAlign: "center",
                                        backgroundColor: panelColors.card,
                                        color: panelColors.ink,
                                        borderWidth: 1,
                                        borderColor: panelColors.line,
                                        borderRadius: 8,
                                      }}
                                    />
                                    <Button
                                      title="+"
                                      small
                                      secondary
                                      onPress={() =>
                                        setRunText(
                                          String(
                                            Math.min(
                                              20,
                                              (Number(runText) || 0) + 1,
                                            ),
                                          ),
                                        )
                                      }
                                    />
                                  </View>
                                  {draft.kind === "noBall" && (
                                    <>
                                      <View style={ui.row}>
                                        {(
                                          ["bat", "bye", "legBye"] as const
                                        ).map((v) => (
                                          <View style={ui.flex} key={v}>
                                            <Button
                                              title={
                                                v === "bat"
                                                  ? "Bat"
                                                  : v === "bye"
                                                    ? "Byes"
                                                    : "Leg-byes"
                                              }
                                              small
                                              secondary={draft.source !== v}
                                              onPress={() =>
                                                setDraft({
                                                  ...draft,
                                                  source: v,
                                                  boundary: false,
                                                })
                                              }
                                            />
                                          </View>
                                        ))}
                                      </View>
                                    </>
                                  )}
                                  {(draft.kind === "run" ||
                                    (draft.kind === "noBall" &&
                                      draft.source === "bat")) &&
                                    [4, 6].includes(Number(runText)) && (
                                      <Toggle
                                        label="Boundary"
                                        value={!!draft.boundary}
                                        onChange={(boundary) =>
                                          setDraft({ ...draft, boundary })
                                        }
                                      />
                                    )}
                                </Card>
                                {panel === "wicket" && s && sides && (
                                  <Card>
                                    <Label large>Wicket details</Label>
                                    <View
                                      style={{
                                        flexDirection: "row",
                                        flexWrap: "wrap",
                                        gap: 8,
                                      }}
                                    >
                                      {legalDismissals(draft.kind).map((d) => (
                                        <Button
                                          key={d}
                                          title={d}
                                          small
                                          secondary={dismissal !== d}
                                          onPress={() => {
                                            setDismissal(d);
                                            setOutPlayer(s.striker ?? "");
                                            setSurvivorFaces(false);
                                            setFielder("");
                                          }}
                                        />
                                      ))}
                                    </View>
                                    <Button
                                      title={`Out · ${name(outPlayer)}`}
                                      secondary
                                      onPress={() =>
                                        playerChoices(
                                          "Dismissed batter",
                                          sides.batting,
                                          setOutPlayer,
                                          (p) =>
                                            p.id === s.striker ||
                                            p.id === s.nonStriker,
                                        )
                                      }
                                    />
                                    {["Caught", "Stumped", "Run out"].includes(
                                      dismissal,
                                    ) && (
                                      <>
                                        <Button
                                          title={`Fielder · ${fielder ? name(fielder) : "Unknown / skip"}`}
                                          secondary
                                          onPress={() =>
                                            playerChoices(
                                              dismissal === "Caught"
                                                ? "Caught by"
                                                : "Fielder",
                                              sides.bowling,
                                              setFielder,
                                            )
                                          }
                                        />
                                        {fielder && (
                                          <Button
                                            title="Clear fielder"
                                            secondary
                                            small
                                            onPress={() => setFielder("")}
                                          />
                                        )}
                                      </>
                                    )}
                                    {[
                                      "Run out",
                                      "Obstructing the field",
                                    ].includes(dismissal) && (
                                      <Toggle
                                        label="Surviving batter faces next"
                                        value={survivorFaces}
                                        onChange={setSurvivorFaces}
                                        help="Choose ends before the normal over-end swap. Completed runs must be entered above."
                                      />
                                    )}
                                    <Button
                                      title="Between-ball dismissal / retirement"
                                      secondary
                                      onPress={() =>
                                        openBetween("Retired hurt")
                                      }
                                    />
                                    <Button
                                      title="Mankad · non-striker run-out"
                                      secondary
                                      onPress={() =>
                                        openBetween(
                                          "Run out (non-striker before delivery)",
                                        )
                                      }
                                    />
                                    <Label muted>
                                      Officially recorded as a run-out of the
                                      non-striker before the delivery. It does
                                      not count as a ball and the bowler is not
                                      credited with a wicket.
                                    </Label>
                                    <Info title="Scoring help">
                                      For obstruction, enter only runs and ends
                                      awarded by the umpire. After confirming,
                                      choose the next batter. No replacement is
                                      required when the innings ends.
                                    </Info>
                                  </Card>
                                )}
                                <View
                                  style={{
                                    padding: 10,
                                    backgroundColor: panelColors.tint,
                                    borderRadius: 10,
                                    gap: 2,
                                  }}
                                >
                                  <Label>
                                    {draft.kind === "wide" ||
                                    draft.kind === "noBall"
                                      ? `${penalty} ${draft.kind === "wide" ? "wide" : "no-ball"} penalty + ${previewRuns} additional = ${penalty + previewRuns} team runs`
                                      : `${previewRuns} ${draft.kind === "run" ? "bat runs" : draft.kind === "bye" ? "byes" : "leg-byes"}`}
                                  </Label>
                                  <Label>
                                    {counts
                                      ? "Counts towards the over."
                                      : "Does not count towards the over."}{" "}
                                    {rules.maxDeliveries
                                      ? `Uses one of ${rules.maxDeliveries} delivery attempts.`
                                      : ""}
                                  </Label>
                                  {credited > 0 && (
                                    <Label>
                                      Also credits {credited} extra runs to the
                                      facing batter; extras remain recorded.
                                    </Label>
                                  )}
                                  {panel === "wicket" && (
                                    <Label>
                                      {name(outPlayer)} · {dismissal}
                                    </Label>
                                  )}
                                </View>
                              </>
                            ) : (panel === "more" || panel === "matchMenu") &&
                              sides &&
                              s ? (
                              <>
                                {panel === "matchMenu" && (
                                  <>
                                    <Label muted>Current match</Label>
                                    <MenuRow title="Match settings" detail="Rules and scoring options for this match" icon="settings" onPress={() => prepareRules("matchMenu")} />
                                    <MenuRow title="Appearance & Display settings" detail="Scoring style, palette, accent and text size" icon="appearance" onPress={() => openChildPanel("preferences")} />
                                    <MenuRow title="Live score" detail="Follow matches and manage broadcasts" icon="live" onPress={() => openChildPanel("live")} />
                                    <MenuRow title="Share & export match" detail="Scorecards, reports and sharing formats" icon="share" onPress={() => openChildPanel("export")} />
                                    <Label muted>Teams and performance</Label>
                                    <MenuRow title="Teams & player profiles" detail="Team lists and reusable player records" icon="teams" onPress={() => openChildPanel("teams")} />
                                    <MenuRow title="Season Leaders" detail="Batting, bowling, fielding and all-rounders" icon="stats" onPress={() => openChildPanel("leaders")} />
                                    {match && (
                                      <MenuRow title="Match Stars" detail="Review standout match performances" icon="star" onPress={() => openChildPanel("stars")} />
                                    )}
                                    <Label muted>App and records</Label>
                                    <MenuRow title="Backup & restore" detail="Import, export and protect local records" icon="backup" onPress={() => openChildPanel("backup")} />
                                    <MenuRow title="Help & umpiring guide" detail="Scoring instructions, signals and decisions" icon="guide" onPress={() => openChildPanel("guide")} />
                                    <MenuRow title="Manage batting players" detail="Rename players in the batting team" icon="teams" onPress={() =>
                                        playerChoices(
                                          "Batting players · tap to rename",
                                          sides.batting,
                                          (id) =>
                                            setEditPlayer({
                                              team: sides.batting.id,
                                              id,
                                              name: name(id),
                                            }),
                                        )
                                      } />
                                    <MenuRow title="Manage bowling players" detail="Rename players in the bowling team" icon="teams" onPress={() =>
                                        playerChoices(
                                          "Bowling players · tap to rename",
                                          sides.bowling,
                                          (id) =>
                                            setEditPlayer({
                                              team: sides.bowling.id,
                                              id,
                                              name: name(id),
                                            }),
                                        )
                                      } />
                                  </>
                                )}
                                {panel === "more" && (
                                  <View
                                    style={{
                                      flexDirection: "row",
                                      flexWrap: "wrap",
                                      gap: 10,
                                    }}
                                  >
                                    {!s.ended && !required && (
                                      <>
                                        <Button
                                          tile
                                          title="Swap batters' ends"
                                          secondary
                                          onPress={() =>
                                            commit({ type: "swap" })
                                          }
                                        />
                                        <Button
                                          tile
                                          title="Change batter"
                                          secondary
                                          onPress={changeCurrentBatter}
                                        />
                                        <Button
                                          tile
                                          title="Change bowler"
                                          secondary
                                          onPress={() =>
                                            playerChoices(
                                              "Choose bowler",
                                              sides.bowling,
                                              chooseBowler,
                                            )
                                          }
                                        />
                                      </>
                                    )}
                                    {!s.ended && s.bowler && (
                                      <Button
                                        tile
                                        title="Retire batter"
                                        secondary
                                        onPress={() =>
                                          openBetween("Retired not out", true)
                                        }
                                      />
                                    )}
                                    {!s.ended && s.bowler && (
                                      <Button
                                        tile
                                        title="Other between-ball incident"
                                        secondary
                                        onPress={() => openBetween("Timed out")}
                                      />
                                    )}
                                    <Button
                                      tile
                                      title="End over early"
                                      secondary
                                      disabled={
                                        s.ended ||
                                        !!required ||
                                        !s.overDeliveries
                                      }
                                      onPress={endOverEarly}
                                    />
                                    <View accessibilityLabel="Innings and theme actions" style={{ width: "100%", flexDirection: "row", gap: 10 }}>
                                    {!s.ended && s.bowler && (
                                      <Button
                                        tile
                                        title="End innings early"
                                        danger
                                        onPress={endInnings}
                                      />
                                    )}
                                    <Button tile title="Theme switcher" secondary onPress={() => setPanel("quickTheme")} />
                                    </View>
                                  </View>
                                )}
                                <Label muted>
                                  Saved on this device after each confirmed
                                  action.
                                </Label>
                              </>
                            ) : panel === "backup" || panel === "share" ? (
                              <BackupManager
                                matchId={
                                  panel === "share" ? match?.id : undefined
                                }
                                onRestored={() => {
                                  refresh();
                                  setPrefs(
                                    normalizeAppearance(
                                      store.getPreference(
                                        "display",
                                        defaultAppearance,
                                      ),
                                    ),
                                  );
                                  setMatchDefaults(
                                    store.getPreference(
                                      "matchDefaults",
                                      initialMatchDefaults,
                                    ),
                                  );
                                  setMatch(null);
                                  setEvents([]);
                                  setScreen("home");
                                  setPanel(null);
                                }}
                              />
                            ) : panel === "scorecard" && state ? (
                              <>
                                <Button
                                  title="Share scorecard / match summary"
                                  secondary
                                  onPress={() => setPanel("export")}
                                />
                                <Scorecard state={state} zero={prefs.zero} />
                              </>
                            ) : panel === "stats" && state ? (
                              <Stats state={state} />
                            ) : panel === "batters" && s && sides ? (
                              <>
                                <Label muted>
                                  Choose which position to switch. Each player
                                  keeps their figures, stays not out and may
                                  return. Tap an active name on the scoring
                                  screen to change who faces.
                                </Label>
                                {(["striker", "nonStriker"] as const).map(
                                  (slot) => (
                                    <Button
                                      key={slot}
                                      title={`Switch ${slot === "striker" ? "facing batter" : "partner"} · ${name(s[slot])}`}
                                      secondary
                                      onPress={() =>
                                        playerChoices(
                                          "Choose replacement batter",
                                          sides.batting,
                                          (id) =>
                                            commit({
                                              type: "replaceBatter",
                                              slot,
                                              player: id,
                                            }),
                                          (p) =>
                                            ![s.striker, s.nonStriker].includes(
                                              p.id,
                                            ) && !s.batters[p.id]?.out,
                                        )
                                      }
                                    />
                                  ),
                                )}
                              </>
                            ) : panel === "between" && s && sides ? (
                              <>
                                <Label muted>
                                  No delivery, run, ball faced or bowler wicket
                                  is added. Record only an umpire-confirmed
                                  decision.
                                </Label>
                                {(
                                  (retirementOnly ? [
                                    "Retired not out",
                                    "Retired out",
                                    "Retired hurt",
                                  ] : [
                                    "Run out (non-striker before delivery)",
                                    "Timed out",
                                    "Retired not out",
                                    "Retired out",
                                    "Retired hurt",
                                  ]) as BetweenBallKind[]
                                ).map((kind) => (
                                  <Button
                                    key={kind}
                                    title={
                                      kind ===
                                      "Run out (non-striker before delivery)"
                                        ? "Mankad · non-striker run-out"
                                        : kind
                                    }
                                    secondary={betweenKind !== kind}
                                    onPress={() => {
                                      setBetweenKind(kind);
                                      setBetweenPlayer(
                                        kind ===
                                          "Run out (non-striker before delivery)"
                                          ? (s.nonStriker ?? "")
                                          : kind === "Timed out"
                                            ? ""
                                            : (s.striker ?? ""),
                                      );
                                    }}
                                  />
                                ))}
                                <Button
                                  title={`Player · ${betweenPlayer ? name(betweenPlayer) : "Choose player"}`}
                                  secondary
                                  onPress={() =>
                                    playerChoices(
                                      "Choose incident player",
                                      sides.batting,
                                      setBetweenPlayer,
                                      (p) =>
                                        betweenKind === "Timed out"
                                          ? ![s.striker, s.nonStriker].includes(
                                              p.id,
                                            ) && !s.batters[p.id]?.out
                                          : betweenKind ===
                                              "Run out (non-striker before delivery)"
                                            ? p.id === s.nonStriker
                                            : [
                                                s.striker,
                                                s.nonStriker,
                                              ].includes(p.id),
                                    )
                                  }
                                />
                                <Label muted>
                                  {betweenKind === "Retired hurt"
                                    ? "Retired hurt · no wicket. The player may return at a permitted interruption."
                                    : betweenKind === "Retired not out"
                                      ? "Retired not out · no wicket. Use for an illness or other unavoidable cause that is not being described as an injury. The player may return at a permitted interruption."
                                    : betweenKind === "Timed out"
                                      ? "Use only while waiting for an incoming batter. No automatic timer is applied."
                                      : betweenKind === "Retired out"
                                        ? "Adds a team wicket, with no bowler credit. Use only for a confirmed retired-out decision."
                                        : "Commonly called a Mankad. Officially recorded as a run-out of the non-striker before the delivery. It does not count as a ball and the bowler is not credited with a wicket."}
                                </Label>
                                <Button
                                  title="Confirm incident"
                                  disabled={!betweenPlayer}
                                  onPress={() =>
                                    commit({
                                      type: "dismissal",
                                      kind: betweenKind,
                                      player: betweenPlayer,
                                    })
                                  }
                                />
                                <Label muted>
                                  Over the fence and one hand, one bounce are
                                  local rules. They are not enabled without your
                                  competition’s definition.
                                </Label>
                              </>
                            ) : null}
                          </ScrollView></CompactControls.Provider>
                        )}
                        {(panel === "delivery" || panel === "wicket") &&
                          !picker &&
                          !editPlayer && (
                            <View
                              style={{
                                padding: 10,
                                borderTopWidth: 1,
                                borderColor: panelColors.line,
                              }}
                            >
                              {" "}
                              <Button
                                title={
                                  panel === "wicket"
                                    ? "Confirm wicket"
                                    : "Confirm delivery"
                                }
                                disabled={!runText.trim()}
                                onPress={submitDelivery}
                              />
                            </View>
                          )}
                        {(picker?.teamId || (autoVisible && requiredTeam)) &&
                          !editPlayer && (
                            <View
                              style={{
                                padding: 12,
                                borderTopWidth: 1,
                                borderColor: panelColors.line,
                              }}
                            >
                              <Button
                                title="+ Add player"
                                onPress={() => {
                                  const t = activeTeam ?? requiredTeam;
                                  if (t)
                                    setEditPlayer({
                                      team: t.id,
                                      id: store.id(),
                                      name: `${t.id === state?.match.home.id ? "Home" : "Away"} ${t.players.length + 1}`,
                                    });
                                }}
                              />
                            </View>
                          )}
                      </KeyboardAvoidingView>
                      {!bottomSheet && screen !== "score" && (
                        <AppBottomBar
                          firstLabel="Back"
                          firstIcon="back"
                          onFirst={close}
                          onMatches={() => openRootPanel("matches")}
                          onTeams={() => {
                            setTeamReturnRole(null);
                            setManagedGroup("own");
                            openRootPanel("teams");
                          }}
                          onStats={() => openRootPanel("leaders")}
                          lastLabel="Menu"
                          onLast={() => openRootPanel("menu")}
                        />
                      )}
                      {!bottomSheet && screen === "score" && (
                        <MatchTabs
                          selected={matchTab}
                          onSelect={(tab) => {
                            setPanel(null);
                            setMatchTab(tab);
                          }}
                          onBack={close}
                          onMatch={() => prepareRules()}
                          onTeams={() => setPanel("matchTeams")}
                          onMore={() => setPanel("matchMenu")}
                        />
                      )}
                    </SafeAreaView>
                  </View>
                </FontScale.Provider>
                </SurfaceColor.Provider>
              </Theme.Provider>
            </Modal>
          </SafeAreaView>
        </FontScale.Provider>
      </Theme.Provider>
    </SurfaceColor.Provider>
  );
}
function ScoreKey({ title, onPress, accessibilityLabel }: { title: string; onPress: () => void; accessibilityLabel?: string }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (title === "•" ? "Dot ball" : `${title} runs`)}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 52,
        backgroundColor: c.style === "fieldside" ? c.tint : c.card,
        borderRadius: c.style === "scorebook" ? 6 : 12,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ color: c.ink, fontWeight: "700", fontSize: 26 }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
function ListRow({
  title,
  detail,
  selected,
  onPress,
  edit,
}: {
  title: string;
  detail?: string;
  selected?: boolean;
  onPress: () => void;
  edit?: () => void;
}) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: c.style === "scorebook" ? "transparent" : c.card,
        borderWidth: selected ? 1 : 0,
        borderBottomWidth: c.style === "scorebook" ? 1 : 0,
        borderColor: selected ? c.blue : c.line,
        borderRadius: c.style === "scorebook" ? 0 : 14,
        alignItems: "center",
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={detail}
        accessibilityState={{ selected: !!selected }}
        onPress={onPress}
        style={{ flex: 1, minHeight: 58, padding: 12 }}
      >
        <Text style={{ color: c.ink, fontWeight: "700", fontSize: 17 }}>
          {selected ? "✓ " : ""}
          {title}
        </Text>
        {detail && (
          <Text style={{ color: c.muted, fontSize: 13, marginTop: 3 }}>
            {detail}
          </Text>
        )}
      </Pressable>
      {edit && (
        <View style={{ padding: 4 }}>
          <Button title="Rename" secondary small onPress={edit} />
        </View>
      )}
    </View>
  );
}
