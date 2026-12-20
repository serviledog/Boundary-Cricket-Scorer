import { DirectoryEntry, MatchDirectory, teamSchoolKey } from "./directories";
import { Event, Match, Team } from "./cricket";
import { clearSavedLogin, readSavedLogin, saveLogin } from "./savedLogin";
import { AccountAccess } from "./subscription";
import { firebaseProject } from "./firebaseProject";
import { useEffect, useRef, useState } from "react";
import * as store from "./storage";
import {
  FirebaseConfig,
  FirebasePublisher,
  SessionExpiredError,
  publicScore,
  validateFirebaseConfig,
} from "./liveScore";
import { Publications, syncPublications } from "./liveSync";
export function useLivePublishing(ready: boolean, revision: unknown, legacyPublishingEnabled = true) {
  const [config, setConfig] = useState<FirebaseConfig | null>(null),
    [records, setRecords] = useState<Publications>({}),
    [message, setMessage] = useState("Live publishing is not configured."),
    [signedIn, setSignedIn] = useState(false);
  const [directoryProfile, setDirectoryProfile] =
    useState<DirectoryEntry | null>(null);
  const [schools, setSchools] = useState<DirectoryEntry[]>([]);
  const [directoryError, setDirectoryError] = useState("");
  const directoryRef = useRef<DirectoryEntry | null>(null);
  const schoolLinks = useRef<Record<string, Record<string, string>>>({});
  const ensureDirectory = async () => {
    const active = client.current,
      generation = epoch.current,
      uid = client.current?.session?.uid;
    if (!active?.session) throw Error("Log in to manage your permanent links.");
    try {
      const profile = await active.directories.ensureScorer();
      if (
        active !== client.current ||
        !alive.current ||
        generation !== epoch.current ||
        uid !== active.session?.uid
      )
        throw Error("Account changed. Please try again.");
      directoryRef.current = profile;
      setDirectoryProfile(profile);
      setDirectoryError("");
      return profile;
    } catch (e) {
      if (
        alive.current &&
        generation === epoch.current &&
        active === client.current &&
        uid === active.session?.uid
      )
        setDirectoryError(
          e instanceof Error ? e.message : "Could not load permanent links.",
        );
      throw e;
    }
  };
  const schoolForTeam = (team: Team) =>
    schoolLinks.current[client.current?.config.projectId ?? ""]?.[
      teamSchoolKey(team)
    ];
  const scoreFor = (match: Match, events: Event[], initials: boolean) => {
    const score: ReturnType<typeof publicScore> & {
      directory?: MatchDirectory;
    } = publicScore(match, events, initials);
    if (directoryRef.current)
      score.directory = {
        scorerCode: directoryRef.current.code,
        ...(schoolForTeam(match.home)
          ? { homeSchoolCode: schoolForTeam(match.home) }
          : {}),
        ...(schoolForTeam(match.away)
          ? { awaySchoolCode: schoolForTeam(match.away) }
          : {}),
        ...(match.home.ageGroup ? { homeAgeGroup: match.home.ageGroup } : {}),
        ...(match.away.ageGroup ? { awayAgeGroup: match.away.ageGroup } : {}),
      };
    return score;
  };
  const [hasSavedLogin, setHasSavedLogin] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const epoch = useRef(0);
  const remember = async () => {
    const active = client.current,
      generation = epoch.current;
    if (!active?.session) return;
    try {
      const saved = await saveLogin(
        active.config,
        active.session,
        () =>
          alive.current &&
          client.current === active &&
          epoch.current === generation &&
          !!active.session,
      );
      if (saved && alive.current && epoch.current === generation)
        setHasSavedLogin(true);
    } catch {
      if (alive.current) setHasSavedLogin(false);
    }
  };
  const [account, setAccount] = useState<AccountAccess | null>(null);
  const accountRef = useRef<AccountAccess | null>(null),
    checkedAt = useRef(0);
  const updateAccess = async (refresh = false) => {
    const active = client.current;
    if (!active?.session) return null;
    const access = await active.access(refresh);
    if (active !== client.current || active.session?.uid !== access.uid)
      return null;
    accountRef.current = access;
    checkedAt.current = Date.now();
    if (alive.current) setAccount(access);
    await remember();
    try {
      await ensureDirectory();
    } catch {}
    return access;
  };
  const client = useRef<FirebasePublisher | null>(null),
    saved = useRef<Publications>({}),
    busy = useRef(false),
    alive = useRef(true),
    signingIn = useRef(false);
  const persist = () => {
    store.setPreference("livePublications", saved.current);
    if (alive.current) setRecords({ ...saved.current });
  };
  const sync = async () => {
    if (
      busy.current ||
      (signingIn.current && !accountRef.current) ||
      !client.current?.session
    )
      return;
    busy.current = true;
    try {
      const access =
        !accountRef.current || Date.now() - checkedAt.current > 60000
          ? await updateAccess()
          : accountRef.current;
      if (legacyPublishingEnabled && access?.premium && !directoryRef.current) await ensureDirectory();
      const allowed = legacyPublishingEnabled && access?.premium
        ? saved.current
        : Object.fromEntries(
            Object.entries(saved.current).filter(([, r]) => r.removePending),
          );
      await syncPublications(
        client.current,
        allowed,
        (id, initials) => {
          const m = store.listMatches().find((x) => x.id === id);
          return m
            ? scoreFor(
                m,
                store.loadEvents(id).map((e) => e.event),
                initials,
              )
            : undefined;
        },
        persist,
      );
      await remember();
      if (alive.current)
        setMessage(
          access?.premium
            ? "Connected · all selected matches up to date."
            : access && !access.verified
              ? "Verify your email, then refresh account status to enable live publishing."
              : "Account connected. Live publishing awaits Premium access.",
        );
    } catch (e) {
      if (alive.current)
        setMessage(
          (e instanceof Error ? e.message : "Could not connect.") +
            " Local scores are safe; publishing will retry.",
        );
    } finally {
      busy.current = false;
    }
  };
  const restoreLogin = async () => {
    const active = client.current,
      generation = epoch.current;
    if (!active || signingIn.current || busy.current) return;
    let locked = false;
    const current = () =>
      alive.current &&
      client.current === active &&
      epoch.current === generation;
    try {
      const login = await readSavedLogin(active.config);
      if (!current() || !login || signingIn.current || busy.current) return;
      locked = true;
      signingIn.current = true;
      setRestoring(true);
      setHasSavedLogin(true);
      setMessage("Logging in automatically…");
      await active.restoreLogin(login.uid, login.refreshToken);
      if (!current()) return;
      setSignedIn(true);
      await remember();
      await updateAccess();
      await sync();
    } catch (e) {
      if (!current()) return;
      if (e instanceof SessionExpiredError) {
        active.session = null;
        await clearSavedLogin();
        if (!current()) return;
        setHasSavedLogin(false);
        setSignedIn(false);
      }
      setMessage(
        e instanceof SessionExpiredError
          ? e.message
          : "Could not reconnect. Check your internet connection and try automatic login again.",
      );
    } finally {
      if (current() && locked) {
        signingIn.current = false;
        setRestoring(false);
      }
    }
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      epoch.current++;
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const c = store.getPreference<FirebaseConfig | null>(
      "liveConfig",
      firebaseProject,
    );
    schoolLinks.current = store.getPreference("liveSchoolLinks", {});
    saved.current = store.getPreference<Publications>("livePublications", {});
    for (const r of Object.values(saved.current)) r.syncing = false;
    setRecords({ ...saved.current });
    if (c) {
      try {
        validateFirebaseConfig(c);
        setConfig(c);
        client.current = new FirebasePublisher(c);
        setMessage("Sign in to resume live publishing.");
        void restoreLogin();
      } catch {
        setMessage("Review Firebase configuration.");
      }
    }
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    void sync();
    const timer = setInterval(() => void sync(), 10000);
    return () => clearInterval(timer);
  }, [ready, revision, signedIn]);
  return {
    config,
    records: Object.fromEntries(
      Object.entries(records).filter(
        ([, r]) => !config || r.project === config.projectId,
      ),
    ),
    message,
    signedIn,
    account,
    directoryProfile,
    schools,
    directoryError,
    schoolForTeam,
    scoreFor,
    async loadDirectories() {
      await ensureDirectory();
      const active = client.current;
      if (!active) throw Error("Log in first.");
      const list = await active.directories.schools();
      if (active === client.current && alive.current) setSchools(list);
    },
    async registerSchool(name: string, location: string) {
      if (!client.current) throw Error("Log in first.");
      const school = await client.current.directories.registerSchool(
        name,
        location,
      );
      setSchools((list) => [
        ...list.filter((s) => s.code !== school.code),
        school,
      ]);
      return school;
    },
    async updatePublicScorer(name?: string, schoolCode?: string) {
      if (!client.current) throw Error("Log in first.");
      const profile = await client.current.directories.updateScorer(
        name,
        schoolCode,
      );
      directoryRef.current = profile;
      setDirectoryProfile(profile);
      return profile;
    },
    async linkTeamSchool(team: Team, code: string) {
      const active = client.current;
      if (!active) throw Error("Log in first.");
      const school = await active.directories.get(code);
      if (school?.kind !== "school") throw Error("Choose a registered school.");
      const project = active.config.projectId;
      schoolLinks.current[project] ??= {};
      schoolLinks.current[project][teamSchoolKey(team)] = school.code;
      store.setPreference("liveSchoolLinks", schoolLinks.current);
      setRecords({ ...saved.current });
      void sync();
    },
    hasSavedLogin,
    restoring,
    restoreLogin,
    async refreshAccount() {
      await updateAccess(true);
      await sync();
    },
    async sendVerification() {
      if (!client.current?.session) throw Error("Log in first.");
      await client.current.sendVerification();
    },
    async resetPassword(email: string) {
      if (!client.current) throw Error("Account service is not configured.");
      await client.current.resetPassword(email);
    },
    async signUp(email: string, password: string) {
      if (!client.current) throw Error("Account service is not configured.");
      if (signingIn.current) return;
      signingIn.current = true;
      try {
        await client.current.signUp(email, password);
        await remember();
        try {
          await ensureDirectory();
        } catch {}
        setSignedIn(true);
        accountRef.current = null;
        setAccount(null);
        await client.current.sendVerification();
        await updateAccess();
        setMessage(
          "Account created. Check your email to verify it, then refresh account status.",
        );
      } finally {
        signingIn.current = false;
      }
    },
    updatedProject:
      firebaseProject &&
      config &&
      (firebaseProject.projectId !== config.projectId ||
        firebaseProject.databaseURL !== config.databaseURL)
        ? firebaseProject
        : null,
    useUpdatedProject() {
      if (!firebaseProject)
        throw Error("No updated connection is included in this app.");
      if (busy.current || signingIn.current)
        throw Error("Wait for the current connection request to finish.");
      const value = validateFirebaseConfig(firebaseProject);
      const previous = store.getPreference<unknown[]>(
        "livePreviousProjects",
        [],
      );
      store.setPreference("livePreviousProjects", [
        ...previous,
        {
          config,
          records: saved.current,
          archivedAt: new Date().toISOString(),
        },
      ]);
      saved.current = {};
      persist();
      store.setPreference("liveConfig", value);
      epoch.current++;
      void clearSavedLogin().catch(() => {});
      setHasSavedLogin(false);
      directoryRef.current = null;
      setDirectoryProfile(null);
      setSchools([]);
      client.current = new FirebasePublisher(value);
      setConfig(value);
      accountRef.current = null;
      setAccount(null);
      setSignedIn(false);
      setMessage(
        "Updated connection selected. Sign in with the scorer account for this project, then publish your match again.",
      );
    },
    configure(c: FirebaseConfig) {
      if (busy.current || signingIn.current)
        throw Error("Wait for the current connection request to finish.");
      const value = validateFirebaseConfig(c);
      if (
        config &&
        config.projectId !== value.projectId &&
        Object.values(saved.current).some((r) => r.enabled || r.removePending)
      )
        throw Error("Remove published matches before changing projects.");
      if (config && config.databaseURL !== value.databaseURL) {
        for (const r of Object.values(saved.current)) r.fingerprint = undefined;
        persist();
      }
      store.setPreference("liveConfig", value);
      epoch.current++;
      void clearSavedLogin().catch(() => {});
      setHasSavedLogin(false);
      directoryRef.current = null;
      setDirectoryProfile(null);
      setSchools([]);
      client.current = new FirebasePublisher(value);
      setConfig(value);
      accountRef.current = null;
      setAccount(null);
      setSignedIn(false);
      setMessage("Configuration saved. Sign in with your scorer account.");
    },
    async signIn(email: string, password: string) {
      if (!client.current) throw Error("Save Firebase configuration first.");
      if (signingIn.current) return;
      signingIn.current = true;
      try {
        await client.current.signIn(email, password);
        await remember();
        accountRef.current = null;
        setAccount(null);
        setSignedIn(true);
        await updateAccess();
        setMessage("Signed in. Connecting…");
        await sync();
      } finally {
        signingIn.current = false;
      }
    },
    async signOut() {
      if (busy.current || signingIn.current)
        throw Error("Wait for the current connection request to finish.");
      epoch.current++;
      if (client.current)
        client.current = new FirebasePublisher(client.current.config);
      directoryRef.current = null;
      setDirectoryProfile(null);
      setSchools([]);
      await clearSavedLogin();
      setHasSavedLogin(false);
      accountRef.current = null;
      setAccount(null);
      setSignedIn(false);
      setMessage("Signed out. Local scoring continues; publishing is paused.");
    },
    publish(id: string, initials: boolean) {
      if (!config) throw Error("Configure Firebase first.");
      const localMatch = store.listMatches().find((m) => m.id === id);
      if (!directoryRef.current)
        throw Error(
          "Open School & scorer links to finish reserving your permanent scorer code.",
        );
      if (
        !saved.current[id]?.lastSent &&
        localMatch &&
        (!schoolForTeam(localMatch.home) || !schoolForTeam(localMatch.away))
      )
        throw Error(
          "Link both teams to registered schools before publishing this new match.",
        );
      const prior = saved.current[id];
      if (prior && prior.project !== config.projectId) {
        const history = store.getPreference<unknown[]>(
          "livePreviousProjects",
          [],
        );
        store.setPreference("livePreviousProjects", [
          ...history,
          { records: { [id]: prior }, archivedAt: new Date().toISOString() },
        ]);
      }
      const r = prior?.project === config.projectId ? prior : undefined;
      saved.current[id] = {
        ...r,
        id: r?.id ?? store.id() + "-" + store.id(),
        project: config.projectId,
        enabled: true,
        initials,
        removePending: false,
        paused: false,
        pauseAcknowledged: false,
        lastError: undefined,
      };
      persist();
      void sync();
    },
    pause(id: string) {
      const r = saved.current[id];
      if (!r?.enabled) return;
      r.paused = true;
      r.pauseAcknowledged = false;
      persist();
      void sync();
    },
    async refreshMatch(id: string) {
      const r = saved.current[id];
      if (r) {
        r.checkedAt = 0;
        if (!r.paused) r.fingerprint = undefined;
      }
      await sync();
    },
    remove(id: string) {
      const r = saved.current[id];
      if (!r) return;
      r.enabled = false;
      r.removePending = true;
      persist();
      void sync();
    },
    reload() {
      saved.current = store.getPreference<Publications>("livePublications", {});
      setRecords({ ...saved.current });
      void sync();
    },
    retry: sync,
    async retireLegacy(id: string) {
      const record = saved.current[id];
      if (!record || !record.enabled && !record.removePending) return;
      const hadPublicCopy = !!(record.lastSent || record.removePending || record.enabled);
      record.enabled = false; record.removePending = hadPublicCopy;
      persist();
      // Let an in-flight legacy upload finish before removing its public copy.
      for (let attempt = 0; (busy.current || signingIn.current) && attempt < 150; attempt++) await new Promise((resolve) => setTimeout(resolve, 100));
      if (busy.current || signingIn.current) throw Error("Finishing the previous broadcast. Please retry shortly.");
      if (hadPublicCopy) {
        let publisher = client.current;
        if (!publisher) throw Error("The older broadcast connection is unavailable.");
        if (!record.lastSent && !await publisher.checkPublished(record.id)) {
          record.removePending = false; record.paused = false; persist(); return;
        }
        if (!publisher.session) {
          const login = await readSavedLogin(publisher.config);
          if (!login) throw Error("An older public copy still exists. Remove it from the original scoring device before changing its privacy.");
          await publisher.restoreLogin(login.uid, login.refreshToken);
        }
        await publisher.publish(record.id, null);
      }
      record.enabled = false; record.removePending = false; record.paused = false;
      persist();
    },
  };
}
