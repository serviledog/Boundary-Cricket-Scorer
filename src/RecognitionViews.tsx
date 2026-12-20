import React, { useMemo, useState } from "react";
import { Alert, Modal, ScrollView } from "react-native";
import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { AppText as Text } from "./Typography";
import { Button, Card, Field, Label, MenuRow, Toggle, ui, useColors } from "./ui";
import { Match, Event } from "./cricket";
import * as store from "./storage";
import { validDate } from "./rosters";
import {
  Award,
  Performance,
  RecognitionSettings,
  allRoundScore,
  awardNeedsReview,
  matchPerformances,
  ratingVersion,
  validRecognitionSettings,
  recognitionPreference,
  seasonPerformances,
} from "./recognition";
const n = (v: number) => Number(v.toFixed(1));
function PlainRow({ title, detail, expanded = false, onPress, children }: { title: string; detail?: string; expanded?: boolean; onPress: () => void; children?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ borderBottomWidth: 1, borderColor: c.line }}>
      <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded }} onPress={onPress} style={({ pressed }) => ({ minHeight: 58, paddingVertical: 10, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", gap: 10, opacity: pressed ? 0.65 : 1 })}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.ink, fontSize: 16, fontWeight: "600" }}>{title}</Text>
          {!!detail && <Text style={{ color: c.muted, fontSize: 13, marginTop: 3 }}>{detail}</Text>}
        </View>
        <Text style={{ color: c.blue, fontSize: 20 }}>{children ? (expanded ? "−" : "+") : "›"}</Text>
      </Pressable>
      {expanded && children && <View style={{ paddingHorizontal: 8, paddingBottom: 14, gap: 8 }}>{children}</View>}
    </View>
  );
}
function Formula() {
  return (
    <Card>
      <Label>Experimental rating · {ratingVersion}</Label>
      <Label muted>
        Bat run 1 · bowling wicket 20 · catch 8 · stumping or credited run-out
        10. Junior extra credits are excluded. No penalties.
      </Label>
      <Label muted>
        Batting pace: at least 12 balls faced; up to 5 bonus points for scoring
        faster than the innings’ combined bat-run rate. Bowling economy: at
        least 12 legal deliveries; up to 5 bonus points for conceding less per
        recorded over than the innings’ combined bowling economy. Bonuses
        compare within the innings, not across teams. Shared run-out credit is
        not yet supported.
      </Label>
      <Label muted>
        These are experimental recognition points, not an official cricket
        rating. Recorded statistics cannot judge effort, opportunity or
        difficulty.
      </Label>
    </Card>
  );
}
function Breakdown({ p }: { p: Performance }) {
  return (
    <>
      <Label>
        {p.runs} bat runs ({p.balls}) · {p.wickets}/{p.conceded} bowling ·{" "}
        {p.catches} catches · {p.stumpings} stumpings · {p.runOuts} run-outs
      </Label>
      <Label muted>
        Bat {p.runs} + wickets {20 * p.wickets} + field {p.field} + pace{" "}
        {n(p.batBonus)} + economy {n(p.bowlBonus)} = {n(p.points)}
      </Label>
    </>
  );
}
export function MatchStars({
  match,
  events,
}: {
  match: Match;
  events: Event[];
}) {
  const r = useMemo(() => matchPerformances(match, events), [match, events]);
  const [excluded, setExcluded] = useState(() =>
    store.getPreference<string[]>("recognitionExcluded", []).includes(match.id),
  );
  const [awards, setAwards] = useState(() =>
      recognitionPreference(store.getPreference("recognitionAwards", {})),
    ),
    [chosen, setChosen] = useState<string[]>(awards[match.id]?.players ?? []),
    [note, setNote] = useState(awards[match.id]?.note ?? ""),
    [expanded, setExpanded] = useState<string | null>(null),
    [all, setAll] = useState(false),
    [formula, setFormula] = useState(false);
  const [category, setCategory] = useState("Overall"),
    [team, setTeam] = useState("");
  const metric = (p: Performance) =>
    category === "Batting"
      ? p.runs
      : category === "Bowling"
        ? p.wickets
        : category === "Fielding"
          ? p.field
          : category === "All-rounders"
            ? allRoundScore(p)
            : p.points;
  const ranked = r.players
    .filter((p) => (!team || p.teamId === team) && metric(p) > 0)
    .sort((a, b) => n(metric(b)) - n(metric(a)) || a.name.localeCompare(b.name));
  const award = awards[match.id],
    review = awardNeedsReview(award, r);
  const nominate = (key: string) =>
    setChosen(
      chosen.includes(key)
        ? chosen.filter((candidate) => candidate !== key)
        : [...chosen.slice(-1), key],
    );
  const confirm = () =>
    Alert.alert(
      "Confirm Player of the Match?",
      chosen.map((k) => r.players.find((p) => p.key === k)?.name).join(" & "),
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm award",
          onPress: () => {
            const current = recognitionPreference(
              store.getPreference("recognitionAwards", {}),
            );
            current[match.id] = {
              players: chosen,
              note: note.trim(),
              fingerprint: r.fingerprint,
              version: ratingVersion,
            };
            store.setPreference("recognitionAwards", current);
            setAwards(current);
          },
        },
      ],
    );
  return (
    <Card>
      <Label large>Match Stars</Label>
      <Label muted>
        {r.complete
          ? "Completed match · both teams"
          : "Provisional · match is still in progress"}
      </Label>
      {!!r.uncredited && (
        <Label>
          {r.uncredited} fielding dismissal(s) have no credited fielder.
          Fielding rankings are incomplete.
        </Label>
      )}
      {award && (
        <Card>
          <Label large>
            {review ? "Award needs review" : "Confirmed Player of the Match"}
          </Label>
          <Label>
            {award.players
              .map(
                (k) =>
                  r.players.find((p) => p.key === k)?.name ??
                  "Player no longer available",
              )
              .join(" & ")}
          </Label>
          {!!award.note && <Label>{award.note}</Label>}
          {review && (
            <Label muted>
              The match or rating version changed. Review and confirm the
              selection again.
            </Label>
          )}
        </Card>
      )}
      <Toggle
        label="Include in Season Leaders"
        value={!excluded}
        onChange={(v) => {
          const ids = store
            .getPreference<string[]>("recognitionExcluded", [])
            .filter((id) => id !== match.id);
          if (!v) ids.push(match.id);
          store.setPreference("recognitionExcluded", ids);
          setExcluded(!v);
        }}
      />
      <Label>Performance shortlist</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {["Overall", "Batting", "Bowling", "Fielding", "All-rounders"].map(
          (c) => (
            <Button
              key={c}
              title={`Match ${c}`}
              displayTitle={c}
              small
              secondary={category !== c}
              onPress={() => setCategory(c)}
            />
          ),
        )}
      </View>
      <Button
        title="Both teams"
        small
        secondary={!!team}
        onPress={() => setTeam("")}
      />
      {[match.home, match.away].map((t) => (
        <Button
          key={t.id}
          title={`Stars · ${t.name}`}
          displayTitle={t.name}
          secondary={team !== t.id}
          small
          onPress={() => setTeam(t.id)}
        />
      ))}
      {ranked.slice(0, all ? undefined : 5).map((p) => (
        <View key={p.key} style={{ gap: 5 }}>
          <Button
            title={`${chosen.includes(p.key) ? "✓ " : ""}${p.name} · ${n(metric(p))}${category === "Batting" ? " runs" : category === "Bowling" ? " wickets" : " points"}`}
            secondary={!chosen.includes(p.key)}
            small
            onPress={() => nominate(p.key)}
          />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Label muted>{p.team}</Label>
            </View>
            <Button
              title={expanded === p.key ? `Hide ${p.name} details` : `View ${p.name} details`}
              displayTitle={expanded === p.key ? "Hide details" : "Details"}
              secondary
              small
              onPress={() => setExpanded(expanded === p.key ? null : p.key)}
            />
          </View>
          {expanded === p.key && <Breakdown p={p} />}
        </View>
      ))}
      {!ranked.length && <Label muted>No recorded performance yet.</Label>}
      <Button
        title={all ? "Show shortlist" : "Choose from all players"}
        secondary
        small
        onPress={() => setAll(!all)}
      />
      {all &&
        r.players.map((p) => (
          <Button
            key={p.key}
            title={`${chosen.includes(p.key) ? "✓ " : ""}Nominate ${p.name} · ${p.team}`}
            secondary
            small
            onPress={() => nominate(p.key)}
          />
        ))}
      <Label muted>
        {chosen.length
          ? `Selected: ${chosen.map((k) => r.players.find((p) => p.key === k)?.name ?? "Unknown").join(" & ")}`
          : "Select one or two players. Joint awards are allowed; the suggestion never becomes an award automatically."}
      </Label>
      <Field
        label="Award reason (optional)"
        value={note}
        onChange={(s) => setNote(s.slice(0, 300))}
      />
      <Button
        title="Confirm Player of the Match"
        disabled={
          !r.complete ||
          !chosen.length ||
          chosen.some((k) => !r.players.some((p) => p.key === k))
        }
        onPress={confirm}
      />
      {award && (
        <Button
          title="Clear confirmed award"
          secondary
          onPress={() =>
            Alert.alert(
              "Clear this award?",
              "Match statistics stay unchanged.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Clear award",
                  onPress: () => {
                    const next = {
                      ...recognitionPreference(
                        store.getPreference("recognitionAwards", {}),
                      ),
                    };
                    delete next[match.id];
                    store.setPreference("recognitionAwards", next);
                    setAwards(next);
                    setChosen([]);
                    setNote("");
                  },
                },
              ],
            )
          }
        />
      )}
      <Label muted>
        Awards stay on this device and in full backups. They are not published
        to parent pages in this version.
      </Label>
      <Button
        title={
          formula ? "Hide rating calculation" : "How are points calculated?"
        }
        secondary
        small
        onPress={() => setFormula(!formula)}
      />
      {formula && <Formula />}
    </Card>
  );
}
export function SeasonLeaders() {
  const year = new Date().getFullYear();
  const fallback: RecognitionSettings = {
    seasons: [
      {
        id: `${year}`,
        name: `${year} season`,
        start: `${year}-01-01`,
        end: `${year}-12-31`,
      },
    ],
    active: `${year}`,
  };
  const [settings, setSettings] = useState(() => {
    const s = store.getPreference<RecognitionSettings>(
      "recognitionSeasons",
      fallback,
    );
    return validRecognitionSettings(s) ? s : fallback;
  });
  const active =
    settings.seasons.find((s) => s.id === settings.active) ??
    settings.seasons[0];
  const [name, setName] = useState(active.name),
    [start, setStart] = useState(active.start),
    [end, setEnd] = useState(active.end),
    [team, setTeam] = useState(""),
    [age, setAge] = useState(""),
    [category, setCategory] = useState<
      "Batting" | "Bowling" | "Fielding" | "All-rounders"
    >("Batting"),
    [edit, setEdit] = useState(false),
    [chooser, setChooser] = useState<"season" | "school" | "age" | "category" | null>(null),
    [limit, setLimit] = useState(20),
    [error, setError] = useState(""),
    [expanded, setExpanded] = useState<string | null>(null),
    [showMatches, setShowMatches] = useState(false);
  const archives = useMemo(() => store.snapshot().matches, []),
    library = store.library();
  const teams = Array.from(
    new Map(
      archives
        .flatMap((a) => [a.match.home, a.match.away])
        .map((t) => [t.id, t]),
    ).values(),
  ).sort((a, b) => a.name.localeCompare(b.name));
  const ages = [...new Set(teams.map((t) => t.ageGroup).filter(Boolean))].sort(
    (a, b) => a! - b!,
  );
  const result = useMemo(
    () =>
      seasonPerformances(
        archives.filter(
          (a) =>
            !store
              .getPreference<string[]>("recognitionExcluded", [])
              .includes(a.match.id),
        ),
        library,
        {
          start: active.start,
          end: active.end,
          team,
          age: Number(age) || undefined,
        },
      ),
    [archives, active.start, active.end, team, age],
  );
  const metric = (p: Performance) =>
    category === "Batting"
      ? p.runs
      : category === "Bowling"
        ? p.wickets
        : category === "Fielding"
          ? p.field
          : allRoundScore(p);
  const rows = [...result.players]
    .filter((p) => metric(p) > 0)
    .sort((a, b) => n(metric(b)) - n(metric(a)) || a.name.localeCompare(b.name));
  const save = () => {
    if (
      !name.trim() ||
      name.length > 60 ||
      !validDate(start) ||
      !validDate(end) ||
      start > end
    ) {
      setError(
        "Enter a season name and valid dates (YYYY-MM-DD), with the start before the end.",
      );
      return;
    }
    const id = store.id(),
      next = {
        active: id,
        seasons: [
          ...settings.seasons,
          { id, name: name.trim(), start, end },
        ].slice(-20),
      };
    store.setPreference("recognitionSeasons", next);
    setSettings(next);
    setEdit(false);
    setError("");
  };
  const c = useColors();
  const chooseSeason = (id: string) => {
    const chosen = settings.seasons.find((s) => s.id === id);
    if (!chosen) return;
    const next = { ...settings, active: id };
    setSettings(next);
    store.setPreference("recognitionSeasons", next);
    setName(chosen.name);
    setStart(chosen.start);
    setEnd(chosen.end);
    setChooser(null);
  };
  const metricLabel = category === "Batting" ? "Runs" : category === "Bowling" ? "Wkts" : "Points";
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 190 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
        <View>
          <Text style={{ color: c.ink, fontSize: 24, fontWeight: "800" }}>{category} leaders</Text>
          <Text style={{ color: c.muted, fontSize: 13, marginTop: 3 }}>{active.name} · {result.included} completed matches</Text>
        </View>
        <Text style={{ color: c.blue, fontSize: 13, fontWeight: "700" }}>{age ? `U${age}` : "All ages"}</Text>
      </View>
      <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 10, overflow: "hidden", backgroundColor: c.card }}>
        <View style={{ flexDirection: "row", paddingVertical: 9, paddingHorizontal: 10, backgroundColor: c.tint }}>
          <Text style={{ width: 42, color: c.muted, fontSize: 11, fontWeight: "800" }}>RANK</Text>
          <Text style={{ flex: 1, color: c.muted, fontSize: 11, fontWeight: "800" }}>PLAYER</Text>
          <Text style={{ width: 58, textAlign: "center", color: c.muted, fontSize: 11, fontWeight: "800" }}>MATCHES</Text>
          <Text style={{ width: 58, textAlign: "right", color: c.muted, fontSize: 11, fontWeight: "800" }}>{metricLabel.toUpperCase()}</Text>
        </View>
        {!rows.length && <View style={{ padding: 18 }}><Label>No qualifying recorded contributions in this selection.</Label></View>}
        {rows.slice(0, limit).map((p, i) => {
          const rank = rows.findIndex((x) => n(metric(x)) === n(metric(p))) + 1;
          const medal = rank === 1 ? "★" : rank === 2 ? "●" : rank === 3 ? "●" : String(rank);
          return <View key={p.key} style={{ borderTopWidth: i ? 1 : 0, borderColor: c.line }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${rank}. ${p.name} · ${n(metric(p))}${category === "Batting" ? " runs" : category === "Bowling" ? " wickets" : " points"}`} onPress={() => setExpanded(expanded === p.key ? null : p.key)} style={({pressed}) => ({ flexDirection: "row", alignItems: "center", minHeight: rank <= 3 ? 64 : 54, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: rank === 1 ? c.tint : c.card, opacity: pressed ? .7 : 1 })}>
              <View style={{ width: 42 }}><Text style={{ color: rank <= 3 ? c.blue : c.muted, fontSize: rank === 1 ? 23 : 16, fontWeight: "900" }}>{medal}</Text></View>
              <View style={{ flex: 1 }}><Text style={{ color: c.ink, fontSize: rank === 1 ? 18 : 15, fontWeight: rank <= 3 ? "800" : "600" }}>{p.name}</Text><Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>{p.team}{category === "All-rounders" ? p.innings >= 3 && p.legalBalls >= 36 ? " · Qualified" : " · Developing" : ""}</Text></View>
              <Text style={{ width: 58, textAlign: "center", color: c.ink, fontSize: 14 }}>{p.matches}</Text>
              <Text style={{ width: 58, textAlign: "right", color: c.blue, fontSize: rank === 1 ? 20 : 16, fontWeight: "900" }}>{n(metric(p))}</Text>
            </Pressable>
            {expanded === p.key && <View style={{ padding: 12, gap: 6, borderTopWidth: 1, borderColor: c.line }}><Breakdown p={p} /><Label>Bat average {p.outs ? n(p.runs / p.outs) : "—"} · SR {p.balls ? n((100 * p.runs) / p.balls) : "—"}{p.innings < 3 ? " · small sample" : ""}</Label><Label>Bowling average {p.wickets ? n(p.conceded / p.wickets) : "—"} · economy {p.overUnits ? n(p.conceded / p.overUnits) : "—"}{p.legalBalls < 36 ? " · small sample" : ""}</Label></View>}
          </View>;
        })}
      </View>
      {rows.length > limit && <Button title="Show more leaders" secondary onPress={() => setLimit(limit + 20)} />}
      <PlainRow title="Match records included" detail={`${result.included} completed matches`} expanded={showMatches} onPress={() => setShowMatches(!showMatches)}>
        <View />
      </PlainRow>
      {showMatches &&
        result.matches.map((m) => (
          <Label key={m.id}>
            {m.date} · {m.title}
          </Label>
        ))}
      <Label muted>
        {result.included} completed matches · totals reward contribution, not
        equal opportunity. Equal values share a rank. Unlinked players remain
        separate; names alone are never merged.
      </Label>
      {category === "All-rounders" && (
        <Label muted>
          Balanced score = 2 × bat runs × (20 × wickets) ÷ (bat runs + 20 ×
          wickets). Qualified after 3 batting innings and 36 legal deliveries;
          developing players remain visible.
        </Label>
      )}
      {!!result.uncredited && category === "Fielding" && (
        <Label>
          Some dismissals lack fielding attribution. This is recorded
          contribution, not a complete assessment of fielding.
        </Label>
      )}
      <Formula />
      </ScrollView>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 10, gap: 7, borderTopWidth: 1, borderColor: c.line, backgroundColor: c.bg }}>
        <Text style={{ color: c.muted, fontSize: 11, fontWeight: "700" }}>FILTER LEADERBOARD</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <View style={{ flex: 1 }}><Button title="Season" displayTitle={`Season\n${active.name} ▼`} small secondary onPress={() => setChooser("season")} /></View>
          <View style={{ flex: 1 }}><Button title="Dates" displayTitle={`Dates\n${active.start.slice(5)}–${active.end.slice(5)} ▼`} small secondary onPress={() => setEdit(true)} /></View>
          <View style={{ flex: 1 }}><Button title="School" displayTitle={`School\n${team ? teams.find(t => t.id === team)?.name ?? "All" : "All"} ▼`} small secondary onPress={() => setChooser("school")} /></View>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <View style={{ flex: 1 }}><Button title="Age" displayTitle={`Age\n${age ? `U${age}` : "All"} ▼`} small secondary onPress={() => setChooser("age")} /></View>
          <View style={{ flex: 2 }}><Button title="Category" displayTitle={`Category\n${category} ▼`} small secondary onPress={() => setChooser("category")} /></View>
        </View>
      </View>
      <Modal visible={!!chooser || edit} transparent animationType="slide" onRequestClose={() => { setChooser(null); setEdit(false); }}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.45)" }}>
          <View style={{ maxHeight: "72%", padding: 16, gap: 10, backgroundColor: c.bg, borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}><Text style={{ flex: 1, color: c.ink, fontSize: 20, fontWeight: "800" }}>{edit ? "Season dates" : chooser === "season" ? "Choose season" : chooser === "school" ? "Choose school" : chooser === "age" ? "Choose age group" : "Choose category"}</Text><Button title="Close" small secondary onPress={() => { setChooser(null); setEdit(false); }} /></View>
            <ScrollView contentContainerStyle={{ gap: 7 }}>
              {edit ? <><Field label="Season name" value={name} onChange={setName} /><Field label="Season start (YYYY-MM-DD)" value={start} onChange={setStart} /><Field label="Season end (YYYY-MM-DD)" value={end} onChange={setEnd} />{!!error && <Label>{error}</Label>}<Button title="Save new season" onPress={save} /></> : chooser === "season" ? <>{settings.seasons.map(s => <Button key={s.id} title={`${s.name} · ${s.start} to ${s.end}`} secondary={s.id !== active.id} onPress={() => chooseSeason(s.id)} />)}<Button title="Add season / date range" secondary onPress={() => { setChooser(null); setEdit(true); }} /></> : chooser === "school" ? <><Button title="All schools" secondary={!team} onPress={() => { setTeam(""); setChooser(null); }} />{teams.map(t => <Button key={t.id} title={`${t.name}${t.ageGroup ? ` · U${t.ageGroup}` : ""}`} secondary={team !== t.id} onPress={() => { setTeam(t.id); setChooser(null); }} />)}</> : chooser === "age" ? <><Button title="All ages" secondary={!age} onPress={() => { setAge(""); setChooser(null); }} />{ages.map(a => <Button key={a} title={`U${a}`} secondary={age !== String(a)} onPress={() => { setAge(String(a)); setChooser(null); }} />)}</> : <>{(["Batting", "Bowling", "Fielding", "All-rounders"] as const).map(item => <Button key={item} title={item} secondary={category !== item} onPress={() => { setCategory(item); setLimit(20); setChooser(null); }} />)}</>}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function ProfileAwards({ profileId }: { profileId: string }) {
  const awards = recognitionPreference(
      store.getPreference("recognitionAwards", {}),
    ),
    library = store.library();
  const entries = store.snapshot().matches.flatMap((a) => {
    const award = awards[a.match.id];
    if (!award) return [];
    const result = matchPerformances(
      a.match,
      a.events.filter((e) => !e.undone).map((e) => e.event),
    );
    const profile = library.profiles.find((p) => p.id === profileId);
    const owned = result.players.filter(
      (p) =>
        p.profileId === profileId ||
        profile?.legacyLinks?.some(
          (l) => l.teamId === p.teamId && l.playerId === p.playerId,
        ) ||
        library.teams.some(
          (t) =>
            t.id === p.teamId &&
            t.players.some(
              (x) => x.id === p.playerId && x.profileId === profileId,
            ),
        ),
    );
    return award.players.some((k) => owned.some((p) => p.key === k))
      ? [{ match: a.match, award, review: awardNeedsReview(award, result) }]
      : [];
  });
  return entries.length ? (
    <Card>
      <Label large>Match recognition</Label>
      {entries.map((e) => (
        <View key={e.match.id}>
          <Label>
            {e.match.date} · Player of the Match
            {e.award.players.length > 1 ? " (joint)" : ""}
            {e.review ? " · review required" : ""}
          </Label>
          <Label muted>
            {e.match.home.name} vs {e.match.away.name}
          </Label>
          {!!e.award.note && <Label>{e.award.note}</Label>}
        </View>
      ))}
    </Card>
  ) : null;
}
