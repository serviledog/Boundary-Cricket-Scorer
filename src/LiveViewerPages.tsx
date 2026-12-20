import React, { useState } from "react";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import { AppText as Text } from "./Typography";
import { Button, Card, Label, useColors, ui } from "./ui";
import type { WatchedScore } from "./liveReader";
import { FieldDiagram } from "./WagonWheel";
import { LiveMoment } from "./LiveMoment";
import { sectorRuns } from "./wagonGeometry";
import { chartTopScale, manhattanLayout, smoothRunPath } from "./chartGeometry";
export const liveTabs = ["Live", "Scorecard", "Overs", "Comparison", "Balls", "Wagon wheel", "Match stars"] as const;
export type LiveTab = typeof liveTabs[number];
type Inn = WatchedScore["innings"][number];
type Row = NonNullable<WatchedScore["viewer"]>["innings"][number]["rows"][number];
function Metric({ children, large = false, accent = false }: { children: React.ReactNode; large?: boolean; accent?: boolean }) {
  const c = useColors();
  return <Text style={{ color: accent ? c.blue : c.ink, fontSize: large ? 34 : 14, fontWeight: "800" }}>{children}</Text>;
}
function Table({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  const c = useColors();
  return <View style={{ gap: 0 }}>
    {[headers, ...rows].map((row, n) => <View key={n} style={{ flexDirection: "row", gap: 4, borderBottomWidth: 1, borderColor: c.line, paddingVertical: 9, alignItems: "center" }}>
      {row.map((cell, j) => <Text key={j} style={{ flex: j ? 1 : 3, color: n ? c.ink : c.muted, fontSize: 12, fontWeight: n ? j ? "400" : "600" : "700", textAlign: j ? "right" : "left" }}>{cell}</Text>)}
    </View>)}
  </View>;
}
function Extras({ innings: i }: { innings: Inn }) {
  return <Label muted>Extras {Object.values(i.extras).reduce((a, b) => a + b, 0)} · Wd {i.extras.wide} · Nb {i.extras.noBall} · B {i.extras.bye} · Lb {i.extras.legBye}</Label>;
}
function Markers({ balls }: { balls: string[] }) {
  const c = useColors();
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{balls.map((ball, j) => <View key={j} style={{ minWidth: 32, minHeight: 32, paddingHorizontal: 5, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: ball.startsWith("W") && !ball.startsWith("Wd") ? c.red : c.tint }}><Text style={{ fontSize: 13, fontWeight: "800", color: ball.startsWith("W") && !ball.startsWith("Wd") ? "#FFFFFF" : c.ink }}>{ball === "W0" ? "W" : ball}</Text></View>)}</View>;
}
export function LiveCommentary({ rows, limit = 12 }: { rows: Row[]; limit?: number }) {
  const c = useColors();
  return <View style={{ gap: 10 }}>{[...rows].reverse().slice(0, limit).map((r) => <View key={r.sequence} style={{ flexDirection: "row", gap: 9, paddingVertical: 6, borderBottomWidth: 1, borderColor: c.line }}>
    <View style={{ width: 42 }}><Text style={{ color: c.blue, fontSize: 13, fontWeight: "800" }}>{r.reference}</Text><Text style={{ color: c.muted, fontSize: 10 }}>{r.attempt ? `#${r.attempt}` : ""}</Text></View>
    <View style={{ flex: 1, gap: 3 }}><Text style={{ color: c.ink, fontSize: 14, fontWeight: "700" }}>{r.incident ? r.label : `${r.bowler} to ${r.batter}`}</Text><Text style={{ color: c.muted, fontSize: 12 }}>{r.detail}{!r.incident && !r.counted ? " · extra delivery" : ""}</Text></View>
    <View style={{ alignItems: "flex-end", gap: 4 }}><Text style={{ fontSize: 15, color: r.wickets ? c.red : c.blue, fontWeight: "800" }}>{r.label === "0" ? "•" : r.label}</Text><Text style={{ color: c.muted, fontSize: 11 }}>{r.score}</Text></View>
  </View>)}</View>;
}
function LegacyNotice() { return <Label muted>Detailed commentary and partnerships appear when the scorer publishes with the updated app. Scorecards, overs and recorded shots remain available.</Label>; }
function Partnerships({ score, index }: { score: WatchedScore; index: number }) {
  const data = score.viewer?.innings[index];
  return <Card><Label large>Partnerships</Label>{data ? data.partnerships.map((p, n) => <View key={n} style={{ gap: 3 }}><Metric>{p.runs} runs · {p.balls} balls{!p.closed ? " · current" : ""}</Metric><Label muted>{p.players.join(" & ")} · {p.start} → {p.end}{p.reason ? ` · ${p.reason}` : ""}</Label><Label muted>{p.contributions.map((v) => `${v.name} ${v.runs}`).join(" · ")} · Extras {p.extras}</Label></View>) : <LegacyNotice />}</Card>;
}
export function LiveChart({ innings, comparison = false, oversLimit }: { innings: Inn[]; comparison?: boolean; oversLimit?: number }) {
  const c = useColors();
  const colors = [c.blue, c.red];
  const recorded = Math.max(0, ...innings.flatMap(i => i.oversDetail.map(o => o.number)));
  const layout = manhattanLayout(340, oversLimit ?? 0, recorded);
  const step = Math.ceil(layout.slots / 4), xMax = comparison ? Math.ceil(layout.slots / step) * step : layout.slots;
  const max = chartTopScale(Math.max(comparison ? 50 : 1, ...innings.flatMap((i) => i.oversDetail.map((o) => comparison ? o.cumulative : o.runs))));
  const left = 34, right = 326, bottom = 175, top = 32;
  const ticks = comparison ? Array.from({ length: Math.round(xMax / step) + 1 }, (_, n) => n * step) : layout.ticks;
  return <View accessible accessibilityLabel={comparison ? "Cumulative runs comparison chart" : "Runs per over chart"}>
    <Svg accessibilityLabel={`Horizontal axis: ${xMax} overs`} width="100%" height={210} viewBox="0 0 340 210">
      {[0, 0.25, 0.5, 0.75, 1].map(f => <React.Fragment key={f}><Line x1={left} x2={right} y1={bottom - f * (bottom - top)} y2={bottom - f * (bottom - top)} stroke={c.line} /><SvgText x={left - 7} y={bottom + 4 - f * (bottom - top)} textAnchor="end" fill={c.muted} fontSize={10}>{Math.round(max * f)}</SvgText></React.Fragment>)}
      {innings.map((i, n) => comparison ? <Path key={n} d={smoothRunPath([{ x: left, y: bottom }, ...i.oversDetail.map(o => ({ x: left + o.progress / xMax * (right - left), y: bottom - o.cumulative / max * (bottom - top) }))])} fill="none" stroke={colors[n]} strokeWidth={3} /> : i.oversDetail.map(o => {
        const space = layout.barSpace / innings.length, width = space * 0.55, x = left + (o.number - 1) * layout.barSpace + n * space + space * 0.2;
        const h = o.runs / max * (bottom - top), y = bottom - Math.max(1, h);
        return <React.Fragment key={`${n}-${o.number}`}><Rect x={x} y={y} width={width} height={Math.max(1, h)} rx={3} fill={o.complete ? colors[n] : c.tint} stroke={colors[n]} />{o.wickets > 0 && <><Circle cx={x + width / 2} cy={bottom - h - 10} r={5} fill={c.red} />{o.wickets > 1 && <SvgText x={x + width / 2} y={bottom - h - 17} textAnchor="middle" fill={c.ink} fontSize={9}>{o.wickets}</SvgText>}</>}</React.Fragment>;
      }))}
      {ticks.map(n => <SvgText key={n} x={comparison ? left + n / xMax * (right - left) : left + (n - 0.5) * layout.barSpace} y={bottom + 19} textAnchor="middle" fill={c.muted} fontSize={10}>{n}</SvgText>)}
      <SvgText x={right} y={208} textAnchor="end" fill={c.muted} fontSize={9}>Overs</SvgText>
    </Svg>
    {innings.map((i, n) => <View key={n} style={{ flexDirection: "row", gap: 6, alignItems: "center" }}><View style={{ width: 12, height: 4, backgroundColor: colors[n] }} /><Text style={{ color: c.muted, fontSize: 12 }}>{i.team}: {i.runs}/{i.wickets} ({i.overs})</Text></View>)}
  </View>;
}
export function LiveViewerPage({ score, index, tab }: { score: WatchedScore; index: number; tab: LiveTab }) {
  const i = score.innings[index], c = useColors();
  const data = score.viewer?.innings[index], latest = data?.rows.at(-1);
  const [shown, setShown] = useState(60);
  const [wagon, setWagon] = useState("all");
  const target = index === 1 ? score.innings[0].runs + 1 : null;
  if (tab === "Live") return <>
    <Card>
      <Text style={{ color: c.ink, fontSize: 18, fontWeight: "700" }}>{i.team}</Text>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <Text style={{ color: c.ink, fontSize: 62, fontWeight: "800" }}>{i.runs}<Text style={{ fontSize: 28, color: c.muted }}> / {i.wickets}</Text></Text>
        <View style={{ alignItems: "flex-end", gap: 5 }}><Metric>{i.overs} / {score.oversLimit} ov</Metric><Label muted>CRR {i.runRate.toFixed(2)}</Label></View>
      </View>
      <Label muted>Innings {index + 1}{data?.partnership ? ` · Partnership ${data.partnership.runs} (${data.partnership.balls})` : ""}</Label>
      {target !== null && <Metric accent>Target {target} · Need {Math.max(0, target - i.runs)}</Metric>}
      <Extras innings={i} />
      {!!score.result && <Metric accent>{score.result}</Metric>}
    </Card>
    <Card><Metric>BATTERS</Metric><Table headers={["Player", "R", "B", "4", "6"]} rows={i.batters.filter((b) => b.active).map((b) => [`${b.facing ? "▸ " : ""}${b.name}`, b.runs, b.balls, b.fours, b.sixes])} />
      <Metric>BOWLER</Metric>{i.bowlers.filter((b) => b.current).map((b, n) => <Label key={n}>{b.name} · {b.overs} ov · {b.runs}/{b.wickets}</Label>)}
      {!i.bowlers.some((b) => b.current) && <Label muted>{i.bowler === "Unknown player" ? "Awaiting bowler" : i.bowler}</Label>}
    </Card>
    <Card><Metric>This over · {i.oversDetail.at(-1)?.complete && !i.ended ? i.oversDetail.at(-1)!.number + 1 : i.oversDetail.at(-1)?.number ?? 1}</Metric><Markers balls={i.oversDetail.at(-1)?.complete && !i.ended ? [] : i.oversDetail.at(-1)?.balls ?? []} /></Card>
    {!!latest?.moment && <LiveMoment moment={latest.moment} />}
    {latest?.shot && <Card><Metric>Latest shot · {latest.reference}</Metric><FieldDiagram point={latest.shot} maxSize={220} /></Card>}
    <Card><Label large>Latest action</Label>{data ? data.rows.length ? <LiveCommentary rows={data.rows} /> : <Label muted>Waiting for the first delivery.</Label> : <LegacyNotice />}</Card>
  </>;
  if (tab === "Scorecard") return <>
    <Card><Label large>{i.team} · {i.runs}/{i.wickets}</Label><Label muted>{i.overs} overs · CRR {i.runRate.toFixed(2)}</Label>
      <Table headers={["Batting", "R", "B", "4", "6", "SR"]} rows={i.batters.map((b) => [b.name, b.runs, b.balls, b.fours, b.sixes, b.strikeRate.toFixed(1)])} />
      {i.batters.map((b, n) => <Text key={n} style={{ fontSize: 12, color: c.muted }}>{b.name}: {b.dismissal}{b.credit ? ` · Includes ${b.credit} junior extra credits` : ""}</Text>)}
      <Extras innings={i} /><Label muted>Yet to bat: {i.yetToBat.join(", ") || "—"}</Label>
    </Card>
    <Card><Label large>Bowling</Label><Table headers={["Bowler", "O", "M", "R", "W", "Econ"]} rows={i.bowlers.map((b) => [b.name, b.overs, b.maidens, b.runs, b.wickets, b.economy.toFixed(1)])} />{i.bowlers.map((b, n) => <Text key={n} style={{ fontSize: 12, color: c.muted }}>{b.name}: {b.wides} wides · {b.noBalls} no-balls</Text>)}</Card>
    <Card><Label large>Fall of wickets</Label>{i.falls.map((f, n) => <Label key={n}>{f.number}. {f.runs} · {f.batter} ({f.over}) · {f.kind}</Label>)}{!i.falls.length && <Label muted>No wickets yet.</Label>}</Card><Partnerships score={score} index={index} />
  </>;
  if (tab === "Overs") return <><Card><Label large>Runs per over</Label><LiveChart innings={[i]} oversLimit={score.oversLimit} /></Card>{[...i.oversDetail].reverse().map((o) => <Card key={o.number}><View style={ui.row}><View style={ui.flex}><Metric>Over {o.number} · {o.runs} runs · {o.wickets} wickets</Metric><Label muted>{o.complete ? o.endedEarly ? "Ended early" : "Complete" : "In progress"} · Total {o.cumulative}</Label></View></View><Markers balls={o.balls} /></Card>)}<Partnerships score={score} index={index} /></>;
  if (tab === "Comparison") return <><Card><Label large>Innings comparison</Label><LiveChart innings={score.innings} comparison oversLimit={score.oversLimit} /></Card><Card><Label large>Over by over</Label><Table headers={["Over", ...score.innings.map((s) => s.team)]} rows={Array.from({ length: Math.max(0, ...score.innings.map((s) => s.oversDetail.length)) }, (_, n) => [n + 1, ...score.innings.map((s) => { const o = s.oversDetail[n]; return o ? `${o.runs} (${o.cumulative})` : "—"; })])} /></Card><Card><Label large>Runs per over</Label><LiveChart innings={score.innings} oversLimit={score.oversLimit} /></Card></>;
  if (tab === "Balls") return <Card><Label large>Ball-by-ball · newest first</Label>{data ? <><LiveCommentary rows={data.rows} limit={shown} />{data.rows.length > shown && <Button secondary title="Show earlier deliveries" onPress={() => setShown((n) => n + 60)} />}{!data.rows.length && <Label muted>No deliveries yet.</Label>}</> : <>{[...i.oversDetail].reverse().map((o) => <View key={o.number} style={{ gap: 6 }}><Metric>Over {o.number}</Metric><Markers balls={[...o.balls].reverse()} /></View>)}<LegacyNotice /></>}</Card>;
  if (tab === "Wagon wheel") {
    const players = [...new Map(i.shots.map((s) => [s.batterKey, s.batter])).entries()];
    const shots = i.shots.filter((s) => wagon === "all" || s.batterKey === wagon);
    const sectors = sectorRuns(shots.map((s) => ({ runs: s.runs, point: { x: s.x, y: s.y } })));
    return <Card><Label large>Wagon wheel</Label><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}><Button title="All batters" small secondary={wagon !== "all"} onPress={() => setWagon("all")} />{players.map(([key, name]) => <Button key={key} title={name} small secondary={wagon !== key} onPress={() => setWagon(key)} />)}</View>
      <FieldDiagram shots={shots.map((s) => ({ batter: s.batterKey, bowler: "", runs: s.runs, point: { x: s.x, y: s.y } }))} maxSize={320} />
      <Label muted>{shots.length} recorded shots · {shots.reduce((n, s) => n + s.runs, 0)} bat runs. Only directions recorded by the scorer appear.</Label>
      <Label muted>1 grey · 2 blue · 3 purple · 4 gold · 6 pink</Label>
      <Table headers={["Sector · keeper at top", "Runs"]} rows={sectors.map((runs, n) => [["Keeper", "Upper right", "Right", "Lower right", "Bowler", "Lower left", "Left", "Upper left"][n], runs])} />
    </Card>;
  }
  return <Card><Label large>Match stars</Label><Label muted>Provisional performance rankings, calculated with the app’s match rating. This is not a confirmed player-of-the-match award.</Label>{score.viewer ? score.viewer.stars.filter((p) => p.points > 0).map((p, n) => <View key={n} style={{ borderBottomWidth: 1, borderColor: c.line, paddingVertical: 9, gap: 4 }}><Metric accent>{n + 1}. {p.name} · {p.points.toFixed(1)} pts</Metric><Label muted>{p.team} · {p.runs} ({p.balls}) · Bowling {p.wickets}/{p.conceded}</Label><Label muted>{p.catches} catches · {p.stumpings} stumpings · {p.runOuts} run-outs</Label></View>) : <LegacyNotice />}</Card>;
}
