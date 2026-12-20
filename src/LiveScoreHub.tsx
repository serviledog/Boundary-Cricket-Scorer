import React, { useEffect, useMemo, useState } from "react";
import { Modal, ScrollView } from "react-native";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import { AppText as Text } from "./Typography";
import { Button, Card, Field, Label, useColors, ui } from "./ui";
import type { FirebaseConfig } from "./liveScore";
import { LiveReader, LiveListing, broadcastState } from "./liveReader";
import { useLiveReader, readViewerPreference, saveViewerPreference } from "./useLiveReader";
import { LiveTab, liveTabs, LiveViewerPage } from "./LiveViewerPages";
import type { OpenLive } from "./openLive";
import type { Preferences } from "./display";
import { LiveMatchScreen } from "./LiveMatchScreen";
import { QuickThemeSwitcher } from "./QuickThemeSwitcher";
export type LiveHubNavigation = { databaseURL: string; selected: string | null; tab: LiveTab; index: number | null; mode: string; summary: LiveListing | null; query: string; status: string };

export function LiveScoreHub({ config, onSetup, onTeams = () => {}, onWebsite = () => {}, device, backRef, readerOverride, preferences, onPreferencesChange, navigationRef }: {
  config: FirebaseConfig | null;
  onSetup: () => void;
  onTeams?: () => void;
  onWebsite?: () => void;
  device?: OpenLive | null;
  backRef: React.MutableRefObject<(() => boolean) | null>;
  readerOverride?: LiveReader;
  preferences?: Preferences;
  onPreferencesChange?: (value: Preferences) => void;
  navigationRef?: React.MutableRefObject<LiveHubNavigation | null>;
}) {
  const reader = useMemo(() => readerOverride ?? (config ? new LiveReader(config.databaseURL, undefined, device ? () => device.token() : undefined) : null), [config?.databaseURL, readerOverride, device]);
  return reader ? <LiveHub key={reader.databaseURL} reader={reader} onSetup={onSetup} onTeams={onTeams} onWebsite={onWebsite} backRef={backRef} preferences={preferences} onPreferencesChange={onPreferencesChange} navigationRef={navigationRef} /> : <View style={{ padding: 16, gap: 12 }}><Label>Connecting to live scores…</Label></View>;
}
function LiveHub({ reader, onSetup, onTeams, onWebsite, backRef, preferences, onPreferencesChange, navigationRef }: { reader: LiveReader; onSetup: () => void; onTeams: () => void; onWebsite: () => void; backRef: React.MutableRefObject<(() => boolean) | null>; preferences?: Preferences; onPreferencesChange?: (value: Preferences) => void; navigationRef?: React.MutableRefObject<LiveHubNavigation | null> }) {
  const c = useColors();
  const remembered = navigationRef?.current?.databaseURL === reader.databaseURL ? navigationRef.current : null;
  const [selected, setSelected] = useState<string | null>(remembered?.selected ?? null);
  const [tab, setTab] = useState<LiveTab>(remembered?.tab ?? "Live");
  const [index, setIndex] = useState<number | null>(remembered?.index ?? null);
  const [mode, setMode] = useState(remembered?.mode ?? "Find a game");
  const [summary, setSummary] = useState<LiveListing | null>(remembered?.summary ?? null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [query, setQuery] = useState(remembered?.query ?? "");
  const [status, setStatus] = useState(remembered?.status ?? "All");
  useEffect(() => { if (navigationRef) navigationRef.current = { databaseURL: reader.databaseURL, selected, tab, index, mode, summary, query, status }; }, [reader.databaseURL, selected, tab, index, mode, summary, query, status, navigationRef]);
  const key = `liveFollowing:${reader.databaseURL}`;
  const [following, setFollowing] = useState<LiveListing[]>(() => {
    const saved = readViewerPreference<LiveListing[]>(key, []);
    return Array.isArray(saved) ? saved.filter((m) => m && typeof m.id === "string" && typeof m.home === "string").slice(0, 50) : [];
  });
  const feed = useLiveReader(reader, selected, "");
  const score = feed.score;
  const currentIndex = score ? Math.min(index ?? score.index, score.innings.length - 1) : 0;
  const openMatch = (id: string) => { setSummary(feed.catalog.find((m) => m.id === id) ?? following.find((m) => m.id === id) ?? null); setSelected(id); setTab("Live"); setIndex(null); };
  const goBack = () => {
    if (appearanceOpen) { setAppearanceOpen(false); return true; }
    if (!selected) return false;
    if (tab !== "Live") { setTab("Live"); return true; }
    setSelected(null); return true;
  };
  useEffect(() => { backRef.current = goBack; return () => { backRef.current = null; }; }, [selected, tab, appearanceOpen]);
  const favourite = !!selected && following.some((m) => m.id === selected);
  const toggleFollowing = () => {
    if (!selected || !score) return;
    const i = score.innings[score.index];
    const listing: LiveListing = { id: selected, home: score.home, away: score.away, date: score.date, status: score.status, runs: i.runs, wickets: i.wickets, overs: i.overs, batting: i.team, updatedAt: score.updatedAt, broadcastPaused: !!score.broadcastPaused, result: score.result };
    const next = favourite ? following.filter((m) => m.id !== selected) : [listing, ...following].slice(0, 50);
    setFollowing(next); saveViewerPreference(key, next);
  };
  const chip = (title: string, action: () => void, active = false) => <Pressable key={title} accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected: active }} onPress={action} style={{ minHeight: 42, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, backgroundColor: active ? c.tint : "transparent", borderBottomWidth: 2, borderColor: active ? c.blue : "transparent" }}><Text style={{ fontSize: 12, fontWeight: "700", color: active ? c.blue : c.ink }}>{title}</Text></Pressable>;
  if (selected && score && !feed.unavailable && tab === "Live") return <View style={{ flex: 1, minHeight: 0 }}>
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8, gap: 6 }}>
      {chip("‹ Games", () => setSelected(null))}<View style={{ flex: 1 }} />
      {preferences && onPreferencesChange && <Pressable accessibilityRole="button" accessibilityLabel="Live appearance settings" onPress={() => setAppearanceOpen(true)} style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 6 }}><Text style={{ color: c.blue, fontSize: 11 }}>Appearance</Text></Pressable>}
      <Button small secondary title={favourite ? "Unfollow match" : "Follow match"} onPress={toggleFollowing} /><Button small secondary title={feed.loading ? "Checking…" : "Refresh"} disabled={feed.loading} onPress={feed.refresh} />
    </View>
    <LiveMatchScreen key={`${selected}-${currentIndex}`} score={score} index={currentIndex} scale={preferences?.scoreScale} status={broadcastState(score, feed.connected, feed.checkedAt || Date.now())} />
    <View style={{ borderTopWidth: 1, borderColor: c.line }}><ScrollView horizontal showsHorizontalScrollIndicator={false}>{liveTabs.map(name => chip(name, () => setTab(name), name === tab))}</ScrollView></View>
    {preferences && onPreferencesChange && <Modal visible={appearanceOpen} transparent animationType="slide" onRequestClose={() => setAppearanceOpen(false)}><View style={{ flex: 1, justifyContent: "flex-end" }}><Pressable accessibilityRole="button" accessibilityLabel="Dismiss live appearance" onPress={() => setAppearanceOpen(false)} style={{ flex: 1 }} /><View style={{ maxHeight: "75%", height: 390, backgroundColor: c.bg, borderTopWidth: 1, borderColor: c.line, borderTopLeftRadius: 14, borderTopRightRadius: 14 }}><Button title="Done with live appearance" small secondary onPress={() => setAppearanceOpen(false)} /><QuickThemeSwitcher value={preferences} onChange={onPreferencesChange} /></View></View></Modal>}
  </View>;
  return <View style={{ flex: 1, minHeight: 0 }}>
    <View style={{ flexDirection: "row", gap: 4, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: c.line }}>
      {selected ? chip("‹ Games", () => { setSelected(null); }) : <>{chip("Find a game", () => setMode("Find a game"), mode === "Find a game")}{chip("Following", () => setMode("Following"), mode === "Following")}</>}
      <View style={ui.flex} />{chip("My broadcasts", onSetup)}
    </View>
    <ScrollView key={`${selected ?? mode}-${selected ? tab : ""}`} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 24 }}>
      {!!feed.error && !feed.locked && <Card><Label>Connection interrupted</Label><Label muted>{feed.error}{score ? " Showing the last received score." : ""}</Label></Card>}
      {selected ? <>
        {score && !feed.unavailable && <>
          <Text style={{ fontSize: 18, fontWeight: "800", color: c.ink }}>{score.home} vs {score.away}</Text>
          <Text accessibilityLiveRegion="polite" style={{ color: feed.connected ? c.blue : c.muted, fontSize: 13, fontWeight: "700" }}>{broadcastState(score, feed.connected, feed.checkedAt || Date.now())}</Text>
          <Text style={{ color: c.muted, fontSize: 11 }}>{score.date} · {score.venue}{"\n"}Scorer updated: {new Date(score.updatedAt).toLocaleTimeString()}{feed.checkedAt ? ` · Checked ${new Date(feed.checkedAt).toLocaleTimeString()}` : ""}{feed.receivedAt ? `\nReceived ${new Date(feed.receivedAt).toLocaleString()}` : ""}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}><View style={ui.flex}><Button small secondary title={favourite ? "Unfollow match" : "Follow match"} onPress={toggleFollowing} /></View><Button small secondary title={feed.loading ? "Checking…" : "Refresh"} disabled={feed.loading} onPress={feed.refresh} /></View>
          {tab !== "Comparison" && tab !== "Match stars" && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{score.innings.map((i, n) => chip(`${n + 1} · ${i.team}`, () => setIndex(n), currentIndex === n))}</View>}
          <LiveViewerPage key={`${tab}-${currentIndex}`} score={score} index={currentIndex} tab={tab} />
        </>}
        {feed.unavailable && <Card><Label large>Match unavailable</Label><Label>The scorer has removed this broadcast or it has not been published.</Label><Button title="Return to matches" onPress={() => setSelected(null)} /></Card>}
        {feed.locked && <Card><Label large>{summary ? `${summary.home} vs ${summary.away}` : "Private game"}</Label>{summary && <Label large>{summary.runs}/{summary.wickets} · {summary.overs} overs</Label>}<Label>This game is private. Link to either team with the scorer’s invitation to see players and statistics.</Label><Button title="Link a team" onPress={onTeams} /><Button secondary title="Check access again" onPress={feed.refresh} /></Card>}
        {!score && !feed.unavailable && !feed.locked && <Card><Label>{feed.loading ? "Receiving match…" : "No saved score available."}</Label><Button title="Retry match" onPress={feed.refresh} /></Card>}
      </> : <>
        <Label large>{mode === "Following" ? "Your followed matches" : "Find a game"}</Label>
        <Field label="Search team names" value={query} onChange={setQuery} />
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>{["All", "Live", "Finished"].map((s) => chip(s, () => setStatus(s), status === s))}</View>
        <View style={{ flexDirection: "row", gap: 8 }}><View style={ui.flex}><Button secondary small title="My teams" onPress={onTeams} /></View><View style={ui.flex}><Button secondary small title="Website link" onPress={onWebsite} /></View></View>
        <Button secondary small title={feed.loading ? "Checking…" : "Refresh matches"} disabled={feed.loading} onPress={feed.refresh} />
        {(mode === "Following" ? following.map((m) => feed.catalog.find((x) => x.id === m.id) ?? m) : feed.catalog).filter((m) => `${m.home} ${m.away} ${m.date}`.toLowerCase().includes(query.trim().toLowerCase()) && (status === "All" || (status === "Finished" ? m.status === "completed" : m.status === "live"))).map((m) => <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Watch ${m.home} vs ${m.away}`} onPress={() => openMatch(m.id)} style={{ padding: 16, borderRadius: 12, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, gap: 6 }}>
          <Text style={{ color: c.blue, fontSize: 11, fontWeight: "800" }}>{m.visibility === "private" ? "PRIVATE · Score summary" : "PUBLIC"} · {m.status === "completed" ? "FINISHED" : m.broadcastPaused ? "PAUSED" : Date.now() - m.updatedAt > 120000 ? "AWAITING UPDATE" : "LIVE"} · {m.date}</Text>
          <Text style={{ color: c.ink, fontSize: 17, fontWeight: "700" }}>{m.home} vs {m.away}</Text>
          <Text style={{ color: c.ink, fontSize: 24, fontWeight: "800" }}>{m.runs}/{m.wickets} <Text style={{ fontSize: 13, color: c.muted }}>({m.overs} ov)</Text></Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>{m.result || m.batting}{mode === "Following" ? " · Saved following entry" : ""}</Text>
        </Pressable>)}
        {!feed.loading && (mode === "Following" ? !following.length : !feed.catalog.length) && <Label muted>{mode === "Following" ? "Open a match and tap Follow match to save it here." : "No published matches found. The scorer can start one in My broadcasts."}</Label>}
        <Label muted>Viewing is read-only. No login is needed to follow public matches.</Label>
      </>}
    </ScrollView>
    {selected && <View style={{ borderTopWidth: 1, borderColor: c.line }}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 4 }}>{liveTabs.map((name) => chip(name, () => setTab(name), name === tab))}</ScrollView></View>}
  </View>;
}
