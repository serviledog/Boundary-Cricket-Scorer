import React, { useState } from "react";
import { Share } from "react-native";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import { AppText as Text } from "./Typography";
import { Button, Card, Field, Label, useColors } from "./ui";
import * as store from "./storage";
import { useOpenLive } from "./useOpenLive";
import type { Match } from "./cricket";
import type { LinkedTeam } from "./openLive";
import type { BroadcastMode, NameFormat } from "./openLive";

export function BroadcastPanel({ live, match }: { live: ReturnType<typeof useOpenLive>; match: Match | null }) {
  const c = useColors(), matches = store.listMatches();
  const [id, setId] = useState(match?.id ?? matches[0]?.id ?? "");
  const [error, setError] = useState("");
  const selected = matches.find((m) => m.id === id);
  const record = live.records[id];
  const changeMatch = async (matchId: string, mode: BroadcastMode, names: NameFormat) => {
    setError(""); try { await live.change(matchId, mode, names); } catch (e) { setError(e instanceof Error ? e.message : "Could not change broadcast."); }
  };
  const change = (mode = record?.requested ?? "off", names = record?.names ?? "surname") => changeMatch(id, mode, names);
  const modes = ["off", "private", "public"] as const;
  const label = (mode: BroadcastMode) => ({ off: "Off", private: "Private", public: "Public" })[mode];
  if (!selected) return <Card><Label>Create or open a match first, then choose how to broadcast it.</Label></Card>;
  return <>
    <Label large>{selected.home.name} vs {selected.away.name}</Label>
    <Card><Label large>Who can follow this game?</Label>
      {([
        ["off", "Broadcast off", "Keep the game on this device."],
        ["private", "Private broadcast", "Everyone sees the team score. People linked to either team can see players and statistics."],
        ["public", "Public broadcast", "Anyone can find the teams and open the full live game."],
      ] as const).map(([mode, title, detail]) => <Pressable key={mode} accessibilityRole="radio" accessibilityLabel={title} accessibilityState={{ checked: (record?.requested ?? "off") === mode, disabled: live.syncing }} disabled={live.syncing} onPress={() => void change(mode)} style={{ padding: 13, gap: 5, borderRadius: 10, backgroundColor: (record?.requested ?? "off") === mode ? c.tint : c.card, borderWidth: 1, borderColor: (record?.requested ?? "off") === mode ? c.blue : c.line }}><Text style={{ color: c.ink, fontSize: 17, fontWeight: "700" }}>{(record?.requested ?? "off") === mode ? "● " : "○ "}{title}</Text><Label muted>{detail}</Label></Pressable>)}
    </Card>
    <Card><Label>Player names</Label>{([["full", "Full name"], ["surname", "Initial + surname"]] as const).map(([value, label]) => <Button key={value} secondary={(record?.names ?? "surname") !== value} title={label} disabled={live.syncing} onPress={() => void change(record?.requested ?? "off", value)} />)}<Label muted>Initial + surname is recommended for junior cricket. Personal profile details are never included in the live feed.</Label></Card>
    <Card><Label large>{live.syncing ? "Sending your choice…" : record && !record.actual ? "Checking broadcast…" : record?.actual === "public" ? "Broadcasting publicly" : record?.actual === "private" ? "Broadcasting privately" : "Broadcast off"}</Label>
      {record?.requested !== record?.actual && <Label>Requested: {record?.requested === "off" ? "Off" : record?.requested === "private" ? "Private" : "Public"}. Waiting for the score service to confirm.</Label>}
      {!!(error || record?.error) && <Label>{error || record?.error}</Label>}
      {!!record?.sent && <Label muted>Last confirmed: {new Date(record.sent).toLocaleTimeString()}</Label>}
      {!!record?.actual && record.actual !== "off" && <Label>Viewers can find this game by searching either team’s name.</Label>}
      {(record?.error || error) && <Button title="Retry connection" disabled={live.syncing} onPress={() => void live.retry()} />}
    </Card>
    <Label muted>No sign-in or school registration is needed. The app connects this device automatically.</Label>
    <Card><Label large>Matches on this device</Label><Label muted>Tap a match to show its options above. Tap its mode button to cycle Off → Private → Public.</Label>
      {matches.map(m => {
        const r = live.records[m.id];
        const requested = r?.requested ?? "off";
        const actual = r ? r.actual : "off";
        const next = modes[(modes.indexOf(requested) + 1) % modes.length];
        const title = `${m.home.name} vs ${m.away.name}`;
        const pending = actual !== requested;
        return <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderColor: c.line, paddingVertical: 7 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Broadcast options for ${title} · ${m.date}`} accessibilityState={{ selected: id === m.id }} onPress={() => setId(m.id)} style={{ flex: 1, alignItems: "flex-start", minHeight: 44, justifyContent: "center", gap: 3 }}><Text style={{ color: id === m.id ? c.blue : c.ink, fontWeight: "700", fontSize: 13, textAlign: "left" }}>{title}</Text><Text style={{ color: c.muted, fontSize: 11 }}>{m.date}</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Broadcast mode for ${title} · ${m.date}: ${actual ? label(actual) : "Checking"}. Change to ${label(next)}`} accessibilityState={{ disabled: live.syncing }} disabled={live.syncing} onPress={() => void changeMatch(m.id, next, r?.names ?? "full")} style={{ minWidth: 88, maxWidth: 116, minHeight: 44, padding: 6, borderRadius: 8, backgroundColor: c.tint, borderWidth: 1, borderColor: actual === "public" ? c.blue : c.line, alignItems: "center", justifyContent: "center", opacity: live.syncing ? 0.5 : 1 }}><Text style={{ color: c.ink, fontWeight: "700", fontSize: 12 }}>{actual === "public" ? "◉" : actual === "private" ? "▣" : "○"} {actual ? label(actual) : "Checking…"}</Text>{pending && <Text style={{ color: c.muted, fontSize: 10 }}>→ {label(requested)}…</Text>}{r?.error && <Text style={{ color: c.red, fontSize: 10 }}>Retry needed</Text>}</Pressable>
        </View>;
      })}
    </Card>
  </>;
}

export function LiveTeams({ live }: { live: ReturnType<typeof useOpenLive> }) {
  const [teams, setTeams] = useState<LinkedTeam[]>([]), [code, setCode] = useState(""), [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const action = async (work: () => Promise<void>) => {
    if (busy) return; setBusy(true); setMessage("");
    try { await work(); } catch (e) { setMessage(e instanceof Error ? e.message : "Could not link team."); }
    finally { setBusy(false); }
  };
  React.useEffect(() => { let alive = true; if (live.client) void live.client.teams().then((data) => { if (alive) setTeams(data); }).catch((e) => { if (alive) setMessage(e.message); }); return () => { alive = false; }; }, [live.client]);
  return <>
    <Label large>My linked teams</Label><Label>Link once with an invitation from the scorer. Then search for the team to follow its private games.</Label>
    <Card><Field label="Team invitation code" value={code} onChange={setCode} /><Button title={busy ? "Connecting…" : "Link team"} disabled={busy || !code.trim()} onPress={() => void action(async () => { if (!live.client) throw Error("Score service unavailable."); const name = await live.client.join(code); setTeams(await live.client.teams()); setCode(""); setMessage(`Linked to ${name}. Find the team under Find a game.`); })} /></Card>
    {!!message && <Label>{message}</Label>}
    {teams.map((team) => <Card key={team.id}><Label large>{team.name}</Label>{team.owner ? <><Label muted>Scoring device · share an invitation for private games.</Label><Button title={`Share invitation for ${team.name}`} disabled={busy} onPress={() => void action(async () => { const code = await live.client!.invite(team); const formatted = code.match(/.{1,4}/g)!.join("-").toUpperCase(); await Share.share({ message: `Follow ${team.name} in Boundary Cricket. Open Live score → My teams → Link team. Invitation: ${formatted}` }); })} /></> : <Button title={`Unlink ${team.name}`} secondary onPress={() => void action(async () => { await live.client!.unlink(team.id); setTeams(await live.client!.teams()); })} />}</Card>)}
    {!teams.length && <Label muted>Broadcasting registers your match teams automatically. Their invitations will appear here.</Label>}
  </>;
}
