import React, { useEffect, useState } from "react";
import { Share } from "react-native";
import { Button, Card, Field, Label, ui } from "./ui";
import { ParentLink } from "./ParentLink";
import { directoryLink, DirectoryEntry, mainCode } from "./directories";
import { useLivePublishing } from "./useLivePublishing";
import { SurfaceView as View } from "./Surface";
import { Team } from "./cricket";
import * as store from "./storage";
import { DirectoryPoster } from "./DirectoryPoster";
export function DirectoryPanel({
  live,
  team,
  onLinked,
  onAccount,
}: {
  live: ReturnType<typeof useLivePublishing>;
  team: Team | null;
  onLinked: () => void;
  onAccount: () => void;
}) {
  const [view, setView] = useState<"schools" | "scorer" | "main">(
    team ? "schools" : "scorer",
  );
  const [query, setQuery] = useState(""),
    [name, setName] = useState(""),
    [location, setLocation] = useState(""),
    [publicName, setPublicName] = useState(""),
    [selected, setSelected] = useState<DirectoryEntry | null>(null),
    [localTeam, setLocalTeam] = useState<Team | null>(team),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [limit, setLimit] = useState(30);
  const action = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (live.signedIn) void action(live.loadDirectories);
  }, [live.signedIn]);
  useEffect(() => {
    setPublicName(live.directoryProfile?.name ?? "");
  }, [live.directoryProfile?.code]);
  useEffect(() => {
    if (!selected && localTeam) {
      const code = live.schoolForTeam(localTeam);
      const school = live.schools.find((s) => s.code === code);
      if (school) setSelected(school);
    }
  }, [live.schools, localTeam, selected]);
  const [poster, setPoster] = useState<{
    title: string;
    code: string;
    url: string;
  } | null>(null);
  const linkCard = (title: string, code: string) =>
    live.config && (
      <Card>
        <Label large>{title}</Label>
        <Label>Code: {code.toUpperCase()}</Label>
        <ParentLink url={directoryLink(live.config.siteURL, code)} />
        <Button
          title={`Share ${code.toUpperCase()} link`}
          displayTitle="Share link"
          secondary
          disabled={busy}
          onPress={() =>
            void action(() =>
              Share.share({
                message: directoryLink(live.config!.siteURL, code),
              }),
            )
          }
        />
        <Button
          title={`Print ${code.toUpperCase()} QR poster`}
          displayTitle="Create QR poster · PDF / PNG"
          disabled={busy}
          onPress={() =>
            setPoster({
              title,
              code,
              url: directoryLink(live.config!.siteURL, code),
            })
          }
        />
      </Card>
    );
  if (!live.signedIn)
    return (
      <Card>
        <Label>Log in to reserve your scorer code or link a school.</Label>
        <Button title="Log in or sign up" onPress={onAccount} />
      </Card>
    );
  const matches = live.schools.filter((s) =>
    `${s.name} ${s.location ?? ""} ${s.code}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  if (poster)
    return <DirectoryPoster {...poster} onClose={() => setPoster(null)} />;
  return (
    <>
      <Label large>School & scorer links</Label>
      <View style={ui.row}>
        {(["scorer", "schools", "main"] as const).map((id) => (
          <View style={{ flex: 1 }} key={id}>
            <Button
              title={
                id === "scorer"
                  ? "Scorer"
                  : id === "schools"
                    ? "Schools"
                    : "Main website"
              }
              small
              secondary={view !== id}
              onPress={() => setView(id)}
            />
          </View>
        ))}
      </View>
      {!!error && <Label>{error}</Label>}
      {!!live.directoryError && <Label>{live.directoryError}</Label>}
      {view === "schools" && (
        <>
          <Button
            title={busy ? "Loading…" : "Refresh registered schools"}
            secondary
            disabled={busy}
            onPress={() => void action(live.loadDirectories)}
          />
          {localTeam && (
            <Card>
              <Label>Choose the registered school for {localTeam.name}</Label>
            </Card>
          )}
          {selected && (
            <>
              {linkCard(
                `${selected.name}${selected.location ? ` · ${selected.location}` : ""}`,
                selected.code,
              )}
              {localTeam && (
                <Button
                  title={`Use this school for ${localTeam.name}`}
                  disabled={busy}
                  onPress={() =>
                    void action(async () => {
                      await live.linkTeamSchool(localTeam, selected.code);
                      if (team) onLinked();
                      else setLocalTeam(null);
                    })
                  }
                />
              )}
              <Button
                title={
                  live.directoryProfile?.schoolCode === selected.code
                    ? "Linked to your account"
                    : "Link this school to my account"
                }
                secondary
                disabled={
                  busy || live.directoryProfile?.schoolCode === selected.code
                }
                onPress={() =>
                  void action(() =>
                    live.updatePublicScorer(undefined, selected.code),
                  )
                }
              />
            </>
          )}
          <Field
            label="Find a registered school · name, area or code"
            value={query}
            onChange={setQuery}
          />
          {matches.slice(0, limit).map((s) => (
            <Button
              key={s.code}
              title={`${s.name}${s.location ? ` · ${s.location}` : ""}`}
              secondary
              disabled={busy}
              onPress={() => setSelected(s)}
            />
          ))}
          {matches.length > limit && (
            <Button
              title="Show more schools"
              secondary
              onPress={() => setLimit((n) => n + 30)}
            />
          )}
          {!matches.length && (
            <Label muted>No matching registered schools.</Label>
          )}
          {!localTeam && (
            <Card>
              <Label>Connect a saved school or team</Label>
              {store.library().schools.map((s) => (
                <Button
                  key={s.id}
                  title={`Link ${s.name}`}
                  secondary
                  onPress={() => {
                    setSelected(null);
                    setLocalTeam({
                      id: "school",
                      schoolId: s.id,
                      name: s.name,
                      players: [],
                    });
                  }}
                />
              ))}
              {store
                .listTeams()
                .filter((t) => !t.schoolId)
                .map((t) => (
                  <Button
                    key={t.id}
                    title={`Link ${t.name}`}
                    secondary
                    onPress={() => {
                      setSelected(null);
                      setLocalTeam(t);
                    }}
                  />
                ))}
            </Card>
          )}
          <Card>
            <Label large>Register a school</Label>
            <Label muted>
              Search above first. Use a town or area to distinguish schools with
              the same name.
            </Label>
            <Field label="School name" value={name} onChange={setName} />
            <Field
              label="Town / area"
              value={location}
              onChange={setLocation}
            />
            <Button
              title="Register school & show its code"
              disabled={busy || !live.account?.verified}
              onPress={() =>
                void action(async () => {
                  const school = await live.registerSchool(name, location);
                  setSelected(school);
                  setQuery(school.name);
                })
              }
            />
            {!live.account?.verified && (
              <Label muted>
                Verify your account email before registering a school.
              </Label>
            )}
          </Card>
        </>
      )}
      {view === "scorer" && !live.directoryProfile && (
        <Button
          title="Retry loading permanent scorer link"
          disabled={busy}
          onPress={() => void action(live.loadDirectories)}
        />
      )}
      {view === "scorer" && live.directoryProfile && (
        <>
          {linkCard(live.directoryProfile.name, live.directoryProfile.code)}
          <Button
            title="Find / link a school"
            secondary
            onPress={() => setView("schools")}
          />
          <Card>
            <Field
              label="Public scorer name · never your email"
              value={publicName}
              onChange={setPublicName}
            />
            <Button
              title="Save public scorer name"
              disabled={busy}
              onPress={() =>
                void action(() => live.updatePublicScorer(publicName))
              }
            />
            <Label muted>
              {live.directoryProfile.schoolCode
                ? `Linked school code: ${live.directoryProfile.schoolCode.toUpperCase()}`
                : "No school linked to your account yet."}
            </Label>
            <Label muted>
              Linking a school adds an affiliation. It does not grant control of
              other scorers or their matches.
            </Label>
          </Card>
        </>
      )}
      {view === "main" && linkCard("All Boundary Cricket matches", mainCode)}
      <Label muted>
        These links stay the same across logins and new matches. Only published
        matches appear. Player profiles and dates of birth are not in this
        public directory.
      </Label>
    </>
  );
}
