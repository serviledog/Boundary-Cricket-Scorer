import { listStyle } from "./listStyle";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import {
  PlayingDetails,
  CareerStats,
  PlayerSummary,
  ProfileOverview,
  ProfileChoice,
} from "./PlayerProfile";
import React, {
  forwardRef,
  useEffect,
  useMemo,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Alert } from "react-native";
import { Team } from "./cricket";
import {
  ageAtYearEnd,
  ageLabel,
  exportScope,
  Library,
  parseRosterFile,
  planImport,
  Profile,
  RosterFile,
  School,
  schoolInitials,
  schoolKey,
  sortedProfiles,
  teamDisplayName,
  validateProfile,
} from "./rosters";
import * as store from "./storage";
import { Button, Card, Field, Label, Toggle, ui, useColors } from "./ui";
import {
  chooseRosterFile,
  exportRosterFile,
  shareRosterFile,
} from "./rosterFiles";
import {
  TeamGroup,
  teamGroup,
  teamListLabel,
  teamOrder,
  removeTeamMember,
} from "./teamManagement";
import { playerStats } from "./playerStats";
import { roleNames } from "./profileDetails";
export type TeamManagerHandle = { back: () => boolean };
type Route =
  | "newPlayerSchool"
  | "profileView"
  | "addPlayer"
  | "home"
  | "team"
  | "school"
  | "age"
  | "roster"
  | "available"
  | "profiles"
  | "profile"
  | "transfer";
export const MyTeams = forwardRef<
  TeamManagerHandle,
  {
    onChanged: () => void;
    onSelectTeam?: (id: string) => void;
    startNew?: boolean;
    defaultPlayers: number;
    group?: TeamGroup;
    initialTeamId?: string;
    onTitleChange?: (title: string) => void;
  }
>(function MyTeams(
  {
    onChanged,
    onSelectTeam,
    startNew = false,
    defaultPlayers,
    group = "own",
    onTitleChange,
    initialTeamId,
  },
  ref,
) {
  const c = useColors();
  const [draftGroup, setDraftGroup] = useState<TeamGroup>(group);
  const [expandedPlayer, setExpandedPlayer] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<"overview" | "statistics">(
    "overview",
  );
  const archives = useMemo(() => store.snapshot().matches, []);
  const [library, setLibrary] = useState<Library>(() => store.library());
  const [stack, setStack] = useState<Route[]>(
    initialTeamId ? ["home", "roster"] : startNew ? ["home", "team"] : ["home"],
  );
  const route = stack.at(-1)!;
  const [year, setYear] = useState(String(new Date().getFullYear())),
    [query, setQuery] = useState("");
  const [schoolId, setSchoolId] = useState(""),
    [schoolSearch, setSchoolSearch] = useState(""),
    [initials, setInitials] = useState("");
  const [age, setAge] = useState<number | null>(11),
    [customName, setCustomName] = useState(""),
    [displayName, setDisplayName] = useState(""),
    [displayNameEdited, setDisplayNameEdited] = useState(false),
    [teamYear, setTeamYear] = useState(String(new Date().getFullYear()));
  const [teamId, setTeamId] = useState<string | null>(initialTeamId ?? null),
    [rosterId, setRosterId] = useState<string | null>(initialTeamId ?? null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [linkMember, setLinkMember] = useState<string | null>(null);
  const [profileReturn, setProfileReturn] = useState<
    "profiles" | "roster" | "available"
  >("profiles");
  const [selected, setSelected] = useState<string[]>([]);
  const [incoming, setIncoming] = useState<RosterFile | null>(null),
    [replace, setReplace] = useState(false),
    [fileText, setFileText] = useState("");
  const [scope, setScope] = useState<string | undefined>(),
    [busy, setBusy] = useState(false);
  const working = useRef(false);
  const go = (next: Route) => {
    setQuery("");
    setStack((s) => [...s, next]);
  };
  const back = () => {
    if (stack.length <= 1) return false;
    if (route === "roster") {
      setRosterId(null);
      setExpandedPlayer(null);
    }
    setStack((s) => s.slice(0, -1));
    setQuery("");
    return true;
  };
  useImperativeHandle(
    ref,
    () => ({ back }),
    [stack],
  );
  useEffect(() => {
    onTitleChange?.(
      route === "home"
        ? group === "own"
          ? "My Teams"
          : "Other Teams"
        : route === "roster"
          ? "Players"
          : route === "profileView"
            ? "Player profile"
            : route === "profile"
              ? "Edit profile"
              : route === "profiles"
                ? "Player profiles"
                : "Teams & players",
    );
  }, [route, group]);
  const run = (work: () => void) => {
    try {
      work();
    } catch (e) {
      Alert.alert("Could not save", e instanceof Error ? e.message : String(e));
    }
  };
  const asyncRun = async (work: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      await work();
    } catch (e) {
      Alert.alert(
        "File action failed",
        e instanceof Error ? e.message : String(e),
      );
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  const reload = () => {
    setLibrary(store.library());
    onChanged();
  };
  const school = library.schools.find((s) => s.id === schoolId);
  const team = library.teams.find((t) => t.id === rosterId);
  const profileSchool = library.schools.find((s) => s.id === profile?.schoolId);
  const newId = () =>
    `P-${store.id()}-${Math.random().toString(36).slice(2, 10)}`;
  const newProfile = (sid: string, position: number): Profile => {
    const sch = library.schools.find((s) => s.id === sid);
    return {
      id: newId(),
      schoolId: sid,
      fullName: `${sch?.initials ?? "SCH"} ${position}`,
      dateOfBirth: null,
      placeholder: true,
    };
  };
  const startTeam = (existing?: Team) => {
    setDraftGroup(
      teamGroup(existing ?? { id: "", name: "", players: [], group }),
    );
    setTeamId(existing?.id ?? null);
    setSchoolId(existing?.schoolId ?? "");
    setAge(existing?.ageGroup ?? null);
    setCustomName(
      existing?.customName ??
        (existing && !existing.schoolId ? existing.name : ""),
    );
    setDisplayName(existing?.name ?? "");
    setDisplayNameEdited(!!existing);
    setTeamYear(String(existing?.seasonYear ?? year));
    go("team");
  };
  useEffect(() => {
    if (school && !displayNameEdited)
      setDisplayName(teamDisplayName(school, age, customName));
  }, [schoolId, school?.name, age, customName, displayNameEdited]);
  const saveSchool = () =>
    run(() => {
      const name = schoolSearch.trim().replace(/\s+/g, " ");
      if (!name) throw Error("Enter a school name.");
      const existing = library.schools.find(
        (s) => schoolKey(s.name) === schoolKey(name),
      );
      if (existing) {
        setSchoolId(existing.id);
        back();
        return;
      }
      const s: School = {
        id: `S-${store.id()}`,
        name,
        initials: initials.trim().toUpperCase() || schoolInitials(name),
      };
      store.saveLibrary({ ...library, schools: [...library.schools, s] });
      reload();
      setSchoolId(s.id);
      back();
    });
  const saveTeam = () =>
    run(() => {
      if (!school) throw Error("Choose or add a school.");
      const season = Number(teamYear);
      if (!Number.isInteger(season) || season < 1900 || season > 2200)
        throw Error("Enter a valid season year.");
      const id = teamId ?? `T-${store.id()}`,
        existing = library.teams.find((t) => t.id === id);
      const generatedName = teamDisplayName(school, age, customName);
      const t: Team = {
        id,
        schoolId: school.id,
        ...(age ? { ageGroup: age } : {}),
        seasonYear: season,
        customName: customName.trim(),
        group: draftGroup,
        ...(existing?.captainId ? { captainId: existing.captainId } : {}),
        name: displayName.trim() || generatedName,
        players: existing?.players ?? [],
      };
      if (
        library.teams.some(
          (x) =>
            x.id !== id &&
            x.schoolId === school.id &&
            (x.ageGroup ?? null) === age &&
            x.seasonYear === season &&
            (x.customName ?? "").trim().toLowerCase() ===
              customName.trim().toLowerCase(),
        )
      )
        throw Error(
          "That school and team group already exists. Enter a different age group, grade or team name.",
        );
      let profiles = [...library.profiles];
      // Only brand-new school pools get unnamed profiles automatically. Existing pools offer selection.
      if (!existing && !profiles.some((p) => p.schoolId === school.id)) {
        const count = Math.min(30, Math.max(2, defaultPlayers));
        const placeholders = Array.from({ length: count }, (_, i) =>
          newProfile(school.id, i + 1),
        );
        profiles.push(...placeholders);
        t.players = placeholders.map((p) => ({
          id: p.id,
          profileId: p.id,
          name: p.fullName,
        }));
      }
      store.saveLibrary({
        ...library,
        profiles,
        teams: existing
          ? library.teams.map((x) => (x.id === id ? t : x))
          : [...library.teams, t],
      });
      reload();
      setRosterId(id);
      setTeamId(id);
      setStack(["home", "roster"]);
    });
  const deleteTeam = (t: Team) =>
    Alert.alert(
      "Delete team?",
      `Remove ${t.name} from My Teams? Saved matches, schools and player profiles are kept.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            run(() => {
              store.deleteTeam(t.id);
              setRosterId(null);
              setTeamId(null);
              setSelected([]);
              setStack(["home"]);
              reload();
            }),
        },
      ],
    );
  const editProfile = (
    p: Profile,
    from: "profiles" | "roster" | "available",
    memberId?: string,
  ) => {
    setLinkMember(memberId ?? null);
    setProfile({ ...p });
    setProfileReturn(from);
    go("profile");
  };
  const saveProfile = () =>
    run(() => {
      if (!profile) return;
      const p = {
        ...profile,
        fullName: profile.fullName.trim(),
        placeholder: profile.placeholder && !profile.dateOfBirth,
      };
      validateProfile(p, library.schools);
      const existing = library.profiles.some((x) => x.id === p.id);
      let teams = library.teams;
      if (linkMember && team) {
        teams = teams.map((t) =>
          t.id === team.id
            ? {
                ...t,
                players: t.players.map((member) =>
                  member.id === linkMember
                    ? { ...member, profileId: p.id, name: p.fullName }
                    : member,
                ),
              }
            : t,
        );
      } else if (!existing && profileReturn === "roster" && team) {
        teams = teams.map((t) =>
          t.id === team.id
            ? {
                ...t,
                players: [
                  ...t.players,
                  { id: p.id, profileId: p.id, name: p.fullName },
                ],
              }
            : t,
        );
      }
      store.saveLibrary({
        ...library,
        profiles: existing
          ? library.profiles.map((x) => (x.id === p.id ? p : x))
          : [...library.profiles, p],
        teams,
      });
      reload();
      if (stack.at(-2) === "profileView") back();
      else
        setStack([
          "home",
          ...(profileReturn === "roster"
            ? ["roster" as const]
            : profileReturn === "available"
              ? ["roster" as const, "available" as const]
              : ["profiles" as const]),
        ]);
    });
  const saveSelection = () =>
    run(() => {
      if (!team) return;
      const chosen = library.profiles.filter(
        (p) => !p.archived && selected.includes(p.id),
      );
      const additions = chosen
        .filter(
          (p) => !team.players.some((member) => member.profileId === p.id),
        )
        .map((p) => ({ id: p.id, profileId: p.id, name: p.fullName }));
      store.saveLibrary({
        ...library,
        teams: library.teams.map((t) =>
          t.id === team.id
            ? { ...t, players: [...t.players, ...additions] }
            : t,
        ),
      });
      reload();
      back();
    });
  const openAvailable = () => {
    setSelected([]);
    go("available");
  };
  const startTransfer = (id?: string) => {
    setScope(id);
    setIncoming(null);
    setReplace(false);
    setFileText("");
    go("transfer");
  };
  let importPlan: ReturnType<typeof planImport> | null = null;
  let importError = "";
  try {
    if (incoming) importPlan = planImport(library, incoming, replace);
  } catch (error) {
    importError = error instanceof Error ? error.message : String(error);
  }
  const displayYear =
    /^\d{4}$/.test(year) && Number(year) >= 1900 && Number(year) <= 2200
      ? Number(year)
      : new Date().getFullYear();
  const activeYear = team?.seasonYear ?? displayYear;
  const profileYear = profileReturn === "profiles" ? displayYear : activeYear;
  const listTitle = (t: Team) => teamListLabel(t, library);
  const row = (
    title: string,
    onPress: () => void,
    label = title,
    detail?: string,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        ...listStyle(c),
        paddingVertical: 14,
        paddingHorizontal: 10,
        minHeight: 52,
      }}
    >
      <Label>{title}</Label>
      {detail && <Label muted>{detail}</Label>}
    </Pressable>
  );
  const plus = (label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        minHeight: 44,
        minWidth: 44,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.tint,
        borderRadius: 10,
      }}
    >
      <Label large>+</Label>
    </Pressable>
  );
  const listHeading = (title: string, label: string, onPress: () => void) => (
    <View style={[ui.row, { justifyContent: "space-between" }]}>
      <View style={{ flex: 1 }}>
        <Label large>{title}</Label>
      </View>
      {plus(label, onPress)}
    </View>
  );
  const viewProfile = (
    p: Profile,
    from: "profiles" | "roster" | "available",
  ) => {
    setProfile({ ...p });
    setProfileReturn(from);
    setLinkMember(null);
    setProfileTab("overview");
    go("profileView");
  };
  const removePlayer = (memberId: string, name: string) =>
    team &&
    Alert.alert(
      "Delete player from team?",
      `Remove ${name} from ${listTitle(team)}? The player profile and saved matches are kept.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            run(() => {
              store.saveLibrary({
                ...store.library(),
                teams: store
                  .library()
                  .teams.map((t) =>
                    t.id === team.id ? removeTeamMember(t, memberId) : t,
                  ),
              });
              setExpandedPlayer(null);
              reload();
            }),
        },
      ],
    );
  const archiveProfile = (p: Profile) =>
    Alert.alert(
      "Delete player?",
      `${p.fullName} will be removed from player lists and saved teams. Saved matches and career records are retained.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            run(() => {
              const fresh = store.library();
              store.saveLibrary({
                ...fresh,
                profiles: fresh.profiles.map((x) =>
                  x.id === p.id ? { ...x, archived: true } : x,
                ),
                teams: fresh.teams.map((t) =>
                  t.players
                    .filter((m) => m.profileId === p.id)
                    .reduce((updated, m) => removeTeamMember(updated, m.id), t),
                ),
              });
              setExpandedPlayer(null);
              reload();
            }),
        },
      ],
    );
  const captain = (id: string) => {
    if (!team || team.captainId === id) return;
    const save = () =>
      run(() => {
        const fresh = store.library();
        store.saveLibrary({
          ...fresh,
          teams: fresh.teams.map((t) =>
            t.id === team.id ? { ...t, captainId: id } : t,
          ),
        });
        reload();
      });
    const current = team.players.find((p) => p.id === team.captainId),
      next = team.players.find((p) => p.id === id);
    if (current)
      Alert.alert(
        "Change captain?",
        `Replace ${current.name} with ${next?.name} as captain?`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Change captain", onPress: save },
        ],
      );
    else save();
  };
  const profileList = (items: Profile[], selection = false) =>
    sortedProfiles(
      items.filter((p) => !p.archived),
      selection ? activeYear : displayYear,
    )
      .filter((p) =>
        `${p.fullName} ${p.playerCode ?? ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
      .map((p) => (
        <View key={p.id}>
          {row(
            p.fullName,
            () => setExpandedPlayer(expandedPlayer === p.id ? null : p.id),
            `Player ${p.fullName}`,
            `${ageLabel(p, selection ? activeYear : displayYear)} · ${library.schools.find((s) => s.id === p.schoolId)?.name ?? ""}`,
          )}
          {selection && (
            <Toggle
              label={`Select ${p.fullName}`}
              value={selected.includes(p.id)}
              onChange={(yes) =>
                setSelected((ids) =>
                  yes ? [...ids, p.id] : ids.filter((id) => id !== p.id),
                )
              }
            />
          )}
          {expandedPlayer === p.id && (
            <View style={{ ...listStyle(c), padding: 10, gap: 8 }}>
              <PlayerSummary stats={playerStats(p.id, library, archives)} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Button
                  title={`Edit ${p.fullName}`}
                  displayTitle="Edit"
                  small
                  secondary
                  onPress={() =>
                    editProfile(p, selection ? "available" : "profiles")
                  }
                />
                <Button
                  title={`View profile ${p.fullName}`}
                  displayTitle="View profile"
                  small
                  secondary
                  onPress={() =>
                    viewProfile(p, selection ? "available" : "profiles")
                  }
                />
                <Button
                  title={`Delete player ${p.fullName}`}
                  displayTitle="Delete"
                  small
                  danger
                  onPress={() => archiveProfile(p)}
                />
              </View>
            </View>
          )}
        </View>
      ));
  const moveTeam = () =>
    team &&
    run(() => {
      const fresh = store.library();
      store.saveLibrary({
        ...fresh,
        teams: fresh.teams.map((t) =>
          t.id === team.id
            ? { ...t, group: teamGroup(t) === "own" ? "other" : "own" }
            : t,
        ),
      });
      reload();
      setStack(["home"]);
      setRosterId(null);
    });
  const memberProfile = (member: Team["players"][number]) =>
    library.profiles.find((p) => p.id === member.profileId);
  const editMember = (member: Team["players"][number]) => {
    const p = memberProfile(member);
    if (p) editProfile(p, "roster");
    else if (team?.schoolId)
      editProfile(
        {
          id: newId(),
          schoolId: team.schoolId,
          fullName: member.name,
          dateOfBirth: null,
          placeholder: false,
        },
        "roster",
        member.id,
      );
    else
      Alert.alert(
        "Choose a school",
        "Use the team menu to choose this team's school before adding a player profile.",
      );
  };
  return (
    <View style={{ gap: 16 }}>
      {route === "home" ? (
        <>
          {listHeading("Schools & teams", "Create school team", () =>
            startTeam(),
          )}
          {!library.teams.some((t) => teamGroup(t) === group) && (
            <Label muted>
              No teams yet. Tap + to add a school and age group.
            </Label>
          )}
          {library.teams
            .filter((t) => teamGroup(t) === group)
            .sort((a, b) => teamOrder(a, b, library))
            .map((t) => (
              <View key={t.id}>
                {row(
                  listTitle(t),
                  () => {
                    setRosterId(t.id);
                    setExpandedPlayer(null);
                    go("roster");
                  },
                  `Open ${t.name}`,
                  `${t.players.length} ${t.players.length === 1 ? "player" : "players"}`,
                )}
              </View>
            ))}
          <Button
            title="Import / export team lists"
            secondary
            onPress={() => startTransfer()}
          />
        </>
      ) : route === "team" ? (
        <>
          <Label large>{teamId ? "Edit team" : "New school team"}</Label>
          <Button
            title={`School · ${school?.name ?? "Select or add school"}`}
            secondary
            onPress={() => {
              setSchoolSearch("");
              setInitials("");
              go("school");
            }}
          />
          <Button
            title={`Age group · ${age ? `Under ${age}` : "Not set"}`}
            secondary
            onPress={() => go("age")}
          />
          <Field
            label="Season year"
            numeric
            value={teamYear}
            onChange={setTeamYear}
          />
          <Field
            label="Other grade or team · optional"
            value={customName}
            onChange={setCustomName}
            placeholder="e.g. 1st, 2nd or Colts"
          />
          <Field
            label="Displayed team name"
            value={displayName}
            onChange={(value) => {
              setDisplayName(value);
              setDisplayNameEdited(true);
            }}
            placeholder={school ? teamDisplayName(school, age, customName) : "Choose a school first"}
          />
          <Label muted>
            Generated from the school and age or grade. You can edit it above.
          </Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <ProfileChoice
              title="My Teams"
              selected={draftGroup === "own"}
              onPress={() => setDraftGroup("own")}
            />
            <ProfileChoice
              title="Other Teams"
              selected={draftGroup === "other"}
              onPress={() => setDraftGroup("other")}
            />
          </View>
          <Button title="Save team & open players" onPress={saveTeam} />
        </>
      ) : route === "school" ? (
        <>
          <Label large>Choose school</Label>
          <Field
            label="Search or type a new school"
            value={schoolSearch}
            onChange={(name) => {
              setSchoolSearch(name);
              setInitials(schoolInitials(name));
            }}
          />
          {library.schools
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .filter((s) => schoolKey(s.name).includes(schoolKey(schoolSearch)))
            .map((s) => (
              <Button
                key={s.id}
                title={s.name}
                secondary
                onPress={() => {
                  setSchoolId(s.id);
                  back();
                }}
              />
            ))}
          <Field
            label="School initials"
            value={initials}
            onChange={setInitials}
          />
          <Button title="Save & select school" onPress={saveSchool} />
        </>
      ) : route === "age" ? (
        <>
          <Label large>Choose age group</Label>
          <Button
            title="No age group"
            secondary={age !== null}
            onPress={() => {
              setAge(null);
              back();
            }}
          />
          {Array.from({ length: 11 }, (_, i) => i + 8).map((n) => (
            <Button
              key={n}
              title={`Under ${n}`}
              secondary={age !== n}
              onPress={() => {
                setAge(n);
                back();
              }}
            />
          ))}
        </>
      ) : route === "roster" && team ? (
        <>
          <Label large>{listTitle(team)}</Label>
          {listHeading(`${team.players.length} players`, "Add player", () =>
            go("addPlayer"),
          )}
          {onSelectTeam && (
            <Button
              title="Use this team for match"
              onPress={() => onSelectTeam(team.id)}
            />
          )}
          {team.players.map((p, i) => {
            const prof = memberProfile(p),
              expanded = expandedPlayer === p.id;
            return (
              <View key={p.id}>
                {row(
                  `${i + 1}. ${p.name}${team.captainId === p.id ? " (C)" : ""}`,
                  () => setExpandedPlayer(expanded ? null : p.id),
                  `Player ${p.name}`,
                  prof?.roles?.map((r) => roleNames[r]).join(" · "),
                )}
                {expanded && (
                  <View style={{ ...listStyle(c), padding: 10, gap: 10 }}>
                    {prof && (
                      <PlayerSummary
                        stats={playerStats(prof.id, library, archives)}
                      />
                    )}
                    <View
                      style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                    >
                      <Button
                        title={`Edit ${p.name}`}
                        displayTitle="Edit"
                        small
                        secondary
                        onPress={() => editMember(p)}
                      />
                      <Button
                        title={`Remove ${p.name} from team`}
                        displayTitle="Delete"
                        small
                        danger
                        onPress={() => removePlayer(p.id, p.name)}
                      />
                      <Button
                        title={`View profile ${p.name}`}
                        displayTitle="View profile"
                        small
                        secondary
                        onPress={() =>
                          prof ? viewProfile(prof, "roster") : editMember(p)
                        }
                      />
                      <ProfileChoice
                        title="Captain"
                        selected={team.captainId === p.id}
                        onPress={() => captain(p.id)}
                      />
                    </View>
                  </View>
                )}
              </View>
            );
          })}
          <Label large>Team options</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button title="Edit team" small secondary onPress={() => startTeam(team)} />
            <Button title="Export / share" small secondary onPress={() => startTransfer(team.id)} />
            <Button title={teamGroup(team) === "own" ? "Move to Other Teams" : "Move to My Teams"} small secondary onPress={moveTeam} />
            <Button title="Delete team" small danger onPress={() => deleteTeam(team)} />
          </View>
        </>
      ) : route === "addPlayer" && team ? (
        <>
          <Button
            title="Add from school player list"
            onPress={() => {
              back();
              openAvailable();
            }}
          />
          <Button
            title="Create player for this team"
            secondary
            onPress={() => {
              back();
              if (team.schoolId)
                editProfile(
                  newProfile(team.schoolId, team.players.length + 1),
                  "roster",
                );
              else {
                Alert.alert(
                  "Choose a school",
                  "Choose the team's school first.",
                );
                startTeam(team);
              }
            }}
          />
        </>
      ) : route === "available" && team ? (
        <>
          {listHeading(
            "School player list",
            "Create player profile",
            () =>
              team.schoolId &&
              editProfile(
                newProfile(team.schoolId, library.profiles.length + 1),
                "available",
              ),
          )}
          <Label muted>
            Ages on 31 December {activeYear}. Selection is manual; players are
            not moved between teams automatically.
          </Label>
          {!team.schoolId ? (
            <Label muted>Choose the team’s school first.</Label>
          ) : (
            <>
              <Field
                label="Search players / profile ID"
                value={query}
                onChange={setQuery}
              />
              {profileList(
                library.profiles.filter(
                  (p) =>
                    p.schoolId === team.schoolId &&
                    !team.players.some((member) => member.profileId === p.id),
                ),
                true,
              )}
              <Button title="Add selected players" onPress={saveSelection} />
            </>
          )}
        </>
      ) : route === "profiles" ? (
        <>
          {listHeading("Player profiles", "Add player profile", () =>
            go("newPlayerSchool"),
          )}
          <Field label="Search players" value={query} onChange={setQuery} />
          {profileList(
            library.profiles.filter((p) => {
              const squads = library.teams.filter(
                (t) => t.schoolId === p.schoolId,
              );
              return squads.length
                ? squads.some((t) => teamGroup(t) === group)
                : group === "own";
            }),
          )}
        </>
      ) : route === "newPlayerSchool" ? (
        <>
          <Label large>Choose school</Label>
          {library.schools
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((s) => (
              <View key={s.id}>
                {row(s.name, () =>
                  editProfile(
                    newProfile(s.id, library.profiles.length + 1),
                    "profiles",
                  ),
                )}
              </View>
            ))}
          {!library.schools.length && (
            <Button title="Create school team" onPress={() => startTeam()} />
          )}
        </>
      ) : route === "profileView" && profile ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <ProfileChoice
              title="Overview"
              selected={profileTab === "overview"}
              onPress={() => setProfileTab("overview")}
            />
            <ProfileChoice
              title="Statistics"
              selected={profileTab === "statistics"}
              onPress={() => setProfileTab("statistics")}
            />
          </View>
          {profileTab === "overview" ? (
            <ProfileOverview profile={profile} library={library} />
          ) : (
            <CareerStats profile={profile} library={library} />
          )}
          <Button
            title={`Edit ${profile.fullName}`}
            displayTitle="Edit profile"
            secondary
            onPress={() => editProfile(profile, profileReturn)}
          />
        </>
      ) : route === "profile" && profile ? (
        <>
          <Label large>Player profile</Label>
          <Label>School: {profileSchool?.name}</Label>
          <Label muted>
            Player ID: {profile.playerCode ?? "Assigned when saved"}
          </Label>
          <Field
            label="Full name"
            select
            value={profile.fullName}
            onChange={(fullName) =>
              setProfile({ ...profile, fullName, placeholder: false })
            }
          />
          <Field
            label="Date of birth · YYYY-MM-DD (optional if unknown)"
            value={profile.dateOfBirth ?? ""}
            onChange={(dob) =>
              setProfile({ ...profile, dateOfBirth: dob || null })
            }
          />
          <Label muted>
            {ageLabel(profile, profileYear)} at year end {profileYear}. A name
            change keeps the same profile ID.
          </Label>
          <PlayingDetails
            key={profile.id}
            value={profile}
            onChange={setProfile}
          />
          <Button title="Save player profile" onPress={saveProfile} />
        </>
      ) : route === "transfer" ? (
        <>
          <Label large>Import, export & share</Label>
          <Label>
            Export scope:{" "}
            {scope
              ? library.teams.find((t) => t.id === scope)?.name
              : "All schools, teams and players"}
          </Label>
          <Label muted>
            Files include full names, dates of birth, stable profile IDs and
            team memberships. Only roster data is included.
          </Label>
          <Button
            title="Export roster file"
            disabled={busy}
            onPress={() =>
              asyncRun(async () => {
                const uri = await exportRosterFile(
                  exportScope(store.library(), scope),
                );
                if (uri)
                  Alert.alert(
                    "Roster exported",
                    "Your roster file was saved to the folder you selected.",
                  );
              })
            }
          />
          <Button
            title="Share roster file"
            secondary
            disabled={busy}
            onPress={() =>
              asyncRun(async () => {
                await shareRosterFile(exportScope(store.library(), scope));
              })
            }
          />
          <Button
            title="Choose file to import"
            secondary
            disabled={busy}
            onPress={() =>
              asyncRun(async () => {
                const text = await chooseRosterFile();
                if (text !== null) {
                  const file = parseRosterFile(text);
                  planImport(store.library(), file);
                  setIncoming(file);
                  setReplace(false);
                }
              })
            }
          />
          <Field
            label="Or paste Boundary roster JSON"
            multiline
            value={fileText}
            onChange={setFileText}
          />
          <Button
            title="Preview pasted roster"
            secondary
            onPress={() =>
              run(() => {
                const file = parseRosterFile(fileText);
                planImport(store.library(), file);
                setIncoming(file);
                setReplace(false);
              })
            }
          />
          {importError && <Label>{importError}</Label>}
          {incoming && importPlan && (
            <Card>
              <Label large>Import preview</Label>
              <Label>
                New schools: {importPlan.added.schools} · New profiles:{" "}
                {importPlan.added.profiles} · New teams:{" "}
                {importPlan.added.teams}
              </Label>
              <Label>
                Conflicting saved IDs: {importPlan.conflicts.length}
              </Label>
              {importPlan.conflicts.map((x, i) => (
                <Label key={i}>
                  {x.kind}: {x.existing} → {x.incoming} · {x.id}
                </Label>
              ))}
              <Toggle
                label="Use incoming details for conflicting IDs"
                value={replace}
                onChange={setReplace}
                help="Off keeps your saved details. Different profile IDs remain separate players."
              />
              <Button
                title="Confirm roster import"
                onPress={() =>
                  run(() => {
                    const plan = planImport(store.library(), incoming, replace);
                    store.saveLibrary(plan.library);
                    reload();
                    setIncoming(null);
                    setFileText("");
                    Alert.alert(
                      "Roster imported",
                      "The selected roster changes have been saved. Existing matches are unchanged.",
                    );
                  })
                }
              />
            </Card>
          )}
        </>
      ) : null}
    </View>
  );
});
