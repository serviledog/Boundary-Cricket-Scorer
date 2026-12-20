import React, { useState } from "react";
import { Image, Linking } from "react-native";
import Svg, {
  Circle,
  Line,
  Path,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { AppText as Text } from "./Typography";
import { Button, Card, Field, Label, MenuRow, useColors } from "./ui";
import {
  LBWAnswers,
  Signal,
  lawTitles,
  lawSummaries,
  lawsSite,
  lbwDecision,
  lbwReasons,
  mccBook,
  signals,
  umpiringTopics,
} from "./umpiring";
function ReferenceRow({
  title,
  detail,
  expanded,
  onPress,
  children,
}: {
  title: string;
  detail?: string;
  expanded: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={{ borderBottomWidth: 1, borderColor: c.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded }}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 58,
          paddingVertical: 10,
          paddingHorizontal: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.ink, fontSize: 16, fontWeight: "600", textAlign: "left" }}>{title}</Text>
          {!!detail && <Text style={{ color: c.muted, fontSize: 13, marginTop: 3, textAlign: "left" }}>{detail}</Text>}
        </View>
        <Text style={{ color: c.blue, fontSize: 20 }}>{expanded ? "−" : "+"}</Text>
      </Pressable>
      {expanded && <View style={{ paddingLeft: 8, paddingRight: 28, paddingBottom: 15, gap: 9 }}>{children}</View>}
    </View>
  );
}
export function SignalFigure({ signal }: { signal: Signal }) {
  let arms = "M115 100L85 155 M165 100L195 155";
  if (signal === "wide") arms = "M115 100H45 M165 100H235";
  if (signal === "noBall") arms = "M115 100L85 155 M165 100H235";
  if (signal === "six") arms = "M115 100L95 35 M165 100L185 35";
  if (signal === "out" || signal === "bye")
    arms = "M115 100L85 155 M165 100L185 35";
  if (signal === "four") arms = "M115 100L85 155 M165 100L120 120L80 105";
  if (signal === "dead") arms = "M115 100L160 165 M165 100L120 165";
  if (signal === "short") arms = "M115 100L85 155 M165 100L192 90L162 84";
  if (signal === "penalty") arms = "M115 100L85 155 M165 100L135 120L115 88";
  if (signal === "revoke")
    arms = "M115 100L150 125L166 88 M165 100L130 125L114 88";
  if (signal === "legBye") arms = "M115 100L90 145 M165 100L175 174";
  return (
    <Svg
      width="100%"
      height={200}
      viewBox="0 0 280 260"
      accessibilityLabel={`Illustration: ${signal}`}
    >
      <Rect width={280} height={260} rx={10} fill="#EDF3F5" />
      <Circle cx={140} cy={60} r={22} fill="#D8A478" />
      <Path
        d="M110 42H170 M121 42V30H159V42"
        fill="#FFFFFF"
        stroke="#14283D"
        strokeWidth={3}
      />
      <Path
        d="M113 90Q140 80 167 90L174 166H106Z"
        fill="#FFFFFF"
        stroke="#14283D"
        strokeWidth={3}
      />
      <Path
        d={
          signal === "legBye"
            ? "M124 170L116 235 M154 170L184 175L170 225"
            : "M125 170L118 235 M155 170L162 235"
        }
        fill="none"
        stroke="#14283D"
        strokeWidth={16}
        strokeLinecap="round"
      />
      <Path
        d={arms}
        fill="none"
        stroke="#14283D"
        strokeWidth={9}
        strokeLinecap="round"
      />
      {signal === "out" && (
        <Line
          x1={185}
          y1={35}
          x2={185}
          y2={16}
          stroke="#14283D"
          strokeWidth={4}
        />
      )}
      {signal === "bye" && (
        <Path
          d="M181 37L173 20 M185 34V15 M189 35L196 19"
          stroke="#14283D"
          strokeWidth={3}
        />
      )}
      <SvgText x={140} y={254} textAnchor="middle" fontSize={12} fill="#14283D">
        Simplified illustration ·{" "}
        {["four", "dead", "penalty"].includes(signal)
          ? "movement described below"
          : "simplified pose"}
      </SvgText>
    </Svg>
  );
}
export function LBWDiagram({ answers: a }: { answers: LBWAnswers }) {
  const [left, setLeft] = useState(false);
  const leg = left ? 60 : 220,
    off = left ? 220 : 60,
    pitch = a.pitch === "leg" ? leg : a.pitch === "off" ? off : 140,
    impact = a.impact === "leg" ? leg : a.impact === "off" ? off : 140;
  return (
    <>
      <Button
        title={
          left ? "Left-handed batter diagram" : "Right-handed batter diagram"
        }
        secondary
        small
        onPress={() => setLeft(!left)}
      />
      <Svg
        width="100%"
        height={245}
        viewBox="0 0 280 245"
        accessibilityLabel="LBW pitch and impact schematic"
      >
        <Rect width={280} height={245} fill="#EDF3F5" rx={10} />
        <Rect x={120} y={28} width={40} height={195} fill="#B3DEE5" />
        <SvgText
          x={leg}
          y={20}
          textAnchor="middle"
          fill="#14283D"
          fontSize={13}
        >
          Leg side
        </SvgText>
        <SvgText
          x={off}
          y={20}
          textAnchor="middle"
          fill="#14283D"
          fontSize={13}
        >
          Off side
        </SvgText>
        <Line
          x1={120}
          y1={28}
          x2={120}
          y2={221}
          stroke="#64777B"
          strokeDasharray="4 4"
        />
        <Line
          x1={160}
          y1={28}
          x2={160}
          y2={221}
          stroke="#64777B"
          strokeDasharray="4 4"
        />
        {[128, 140, 152].map((x) => (
          <Line
            key={x}
            x1={x}
            y1={205}
            x2={x}
            y2={228}
            stroke="#14283D"
            strokeWidth={4}
          />
        ))}
        <Path
          d={`M140 35L${pitch} 90L${impact} 165`}
          stroke="#087F8C"
          strokeWidth={3}
          fill="none"
        />
        <Path
          d={`M${impact} 165L${a.hitting === false ? 230 : 140} 215`}
          stroke="#657780"
          strokeDasharray="5 5"
          strokeWidth={2}
          fill="none"
        />
        {a.pitch !== "full" && (
          <Circle cx={pitch} cy={90} r={7} fill="#D68020" />
        )}
        <Circle cx={impact} cy={165} r={7} fill="#A92640" />
        <SvgText x={12} y={80} fontSize={12} fill="#14283D">
          Pitch
        </SvgText>
        <SvgText x={12} y={155} fontSize={12} fill="#14283D">
          First impact
        </SvgText>
        <SvgText
          x={140}
          y={242}
          textAnchor="middle"
          fontSize={11}
          fill="#14283D"
        >
          Schematic only · no ball tracking or scale
        </SvgText>
      </Svg>
    </>
  );
}
function LBWChecklist() {
  const colors = useColors();
  const [a, setA] = useState<LBWAnswers>({}),
    [show, setShow] = useState(false);
  const reasons = lbwReasons(a);
  const choices = (
    label: string,
    key: keyof LBWAnswers,
    options: [string, any][],
  ) => (
    <View
      style={{
        gap: 6,
        borderLeftWidth: reasons.some((r) => r.fields.includes(key)) ? 3 : 0,
        borderLeftColor: colors.red,
        paddingLeft: reasons.some((r) => r.fields.includes(key)) ? 10 : 0,
      }}
    >
      <Label>{label}</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {options.map(([text, value]) => (
          <Button
            key={text}
            title={text}
            small
            secondary={a[key] !== value}
            danger={
              a[key] === value && reasons.some((r) => r.fields.includes(key))
            }
            onPress={() => setA({ ...a, [key]: value })}
          />
        ))}
        <Button
          title={`${label} · Unsure`}
          small
          secondary
          onPress={() => setA({ ...a, [key]: undefined })}
        />
      </View>
      {reasons
        .filter((r) => r.fields.includes(key))
        .map((r) => (
          <Label key={r.reference}>Decisive answer · {r.explanation}</Label>
        ))}
    </View>
  );
  return (
    <>
      <Button
        title={
          show ? "Close LBW learning checklist" : "Open LBW learning checklist"
        }
        secondary
        onPress={() => setShow(!show)}
      />
      {show && (
        <Card>
          <Label large>LBW learning checklist</Label>
          <Label muted>
            Enter only facts you can establish. This does not make a match
            decision or record a wicket.
          </Label>
          <LBWDiagram answers={a} />
          {choices("Match permits LBW?", "allowed", [
            ["LBW permitted", true],
            ["LBW disabled", false],
          ])}
          {choices("Has there been an appeal?", "appeal", [
            ["Appeal made", true],
            ["No appeal", false],
          ])}
          {choices("Was it a No ball?", "noBall", [
            ["No ball called", true],
            ["Not a No ball", false],
          ])}
          {choices(
            "Did bat contact occur first or simultaneously?",
            "batFirst",
            [
              ["Bat first / simultaneous", true],
              ["Body first", false],
            ],
          )}
          {choices("Where did it pitch?", "pitch", [
            ["Outside leg", "leg"],
            ["In line", "line"],
            ["Outside off", "off"],
            ["Full toss", "full"],
          ])}
          {choices("Where was first impact?", "impact", [
            ["Impact outside leg", "leg"],
            ["Impact in line", "line"],
            ["Impact outside off", "off"],
          ])}
          {a.impact === "off" &&
            choices("Genuine attempt to play?", "shot", [
              ["Genuine shot attempted", true],
              ["No genuine shot", false],
            ])}
          {choices("Would it hit the wicket?", "hitting", [
            ["Would hit", true],
            ["Would miss", false],
          ])}
          <Label large>{lbwDecision(a)}</Label>
          {!!reasons.length && (
            <View style={{ gap: 8 }}>
              <Label>Why LBW cannot be given</Label>
              {reasons.map((r) => (
                <View key={r.reference}>
                  <Label>{r.explanation}</Label>
                  <Label muted>{r.reference}</Label>
                </View>
              ))}
              <Label muted>
                Each reason above independently prevents an LBW dismissal on the
                answers entered. Changing one answer will not remove any other
                reason.
              </Label>
            </View>
          )}
          <Button
            title="Reset LBW checklist"
            secondary
            onPress={() => setA({})}
          />
        </Card>
      )}
    </>
  );
}
export function UmpiringGuide({ lawsOnly = false }: { lawsOnly?: boolean }) {
  const [query, setQuery] = useState(""),
    [open, setOpen] = useState<string | null>(null),
    [error, setError] = useState("");
  const link = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      setError("Could not open the reference. Reconnect and try again.");
    }
  };
  if (lawsOnly)
    return (
      <>
        <Label large>Official MCC references</Label>
        <Label muted>
          2017 Code · 4th edition, 2026. Formal references need internet.
          Boundary summaries are original concept explanations, not MCC-endorsed
          material. Match playing conditions may differ.
        </Label>
        <MenuRow title="Official MCC Laws website" detail="Open the MCC Laws website" icon="guide" onPress={() => void link(lawsSite)} />
        <MenuRow title="Formal 2026 MCC rulebook · PDF" detail="Open the complete official rulebook" icon="guide" onPress={() => void link(mccBook)} />
        {!!error && <Label>{error}</Label>}
        <Field label="Find a Law" value={query} onChange={setQuery} />
        {lawTitles
          .map((t, i) => ({ t, n: i + 1 }))
          .filter((x) =>
            `${x.n} ${x.t}`.toLowerCase().includes(query.toLowerCase()),
          )
          .map((x) => (
            <ReferenceRow
              key={x.n}
              title={`Law ${x.n} · ${x.t}`}
              detail="Open in-app explanation"
              expanded={open === `law-${x.n}`}
              onPress={() => setOpen(open === `law-${x.n}` ? null : `law-${x.n}`)}
            >
              <Label>{lawSummaries[x.n - 1]}</Label>
              <Label muted>Reference: MCC Laws of Cricket, 2017 Code, 4th edition (2026), Law {x.n}: {x.t}.</Label>
              <Label muted>This is an original plain-language explanation. Use the official rulebook above for the complete authoritative wording and any applicable playing conditions.</Label>
            </ReferenceRow>
          ))}
        <Label muted>
          Photo credit: “Umpire signalling a wide”, Dion Gillard, CC BY 2.0, via
          Wikimedia Commons. Bundled unchanged as a temporary reference photo.
          Diagrams are original simplified concept illustrations.
        </Label>
        <Button
          title="Photo source & attribution"
          secondary
          onPress={() =>
            void link(
              "https://commons.wikimedia.org/wiki/File:Umpire_signalling_a_wide.jpg",
            )
          }
        />
        <Button
          title="CC BY 2.0 licence"
          secondary
          onPress={() =>
            void link("https://creativecommons.org/licenses/by/2.0/")
          }
        />
      </>
    );
  return (
    <>
      <Label large>Umpiring Essentials</Label>
      <Label muted>
        Plain-language learning guide · summaries and diagrams work offline ·
        2026 MCC references. Confirm local junior conditions before play.
        Independent umpire review is still required.
      </Label>
      <Field label="Search umpiring guide" value={query} onChange={setQuery} />
      {!!error && <Label>{error}</Label>}
      {signals
        .filter((s) =>
          `${s.name} ${s.meaning}`.toLowerCase().includes(query.toLowerCase()),
        )
        .map((s) => (
          <ReferenceRow
            key={s.id}
            title={`Signal · ${s.name}`}
            detail={s.action}
            expanded={open === s.id}
            onPress={() => setOpen(open === s.id ? null : s.id)}
          >
            {open === s.id && (
              <>
                <SignalFigure signal={s.id} />
                <Label>{s.action}</Label>
                <Label>{s.meaning}</Label>
                {s.id === "wide" && (
                  <>
                    <Image
                      source={require("../assets/umpiring/wide-placeholder.jpg")}
                      resizeMode="contain"
                      style={{ width: "100%", height: 180 }}
                      accessibilityLabel="Reference photo: umpire signalling a wide"
                    />
                    <Label muted>
                      Temporary photo: Dion Gillard / Wikimedia Commons · CC BY
                      2.0 · unchanged.
                    </Label>
                  </>
                )}
                <Label muted>Reference: MCC Law 2.13, Signals.</Label>
              </>
            )}
          </ReferenceRow>
        ))}
      {umpiringTopics
        .filter((t) =>
          `${t.title} ${t.body}`.toLowerCase().includes(query.toLowerCase()),
        )
        .map((t) => (
          <ReferenceRow
            key={t.id}
            title={t.title}
            detail={`MCC Laws ${t.laws.join(", ")}`}
            expanded={open === t.id || !!query.trim()}
            onPress={() => setOpen(open === t.id ? null : t.id)}
          >
            {(open === t.id || !!query.trim()) && (
              <>
                <Label>{t.body}</Label>
                {t.id === "lbw" && <LBWChecklist />}
                <Label muted>
                  MCC Laws {t.laws.join(", ")} · local playing conditions may
                  vary.
                </Label>
              </>
            )}
          </ReferenceRow>
        ))}
      {!signals.some((s) =>
        `${s.name} ${s.meaning}`.toLowerCase().includes(query.toLowerCase()),
      ) &&
        !umpiringTopics.some((t) =>
          `${t.title} ${t.body}`.toLowerCase().includes(query.toLowerCase()),
        ) && <Label>No matching guide topics.</Label>}
    </>
  );
}
// PDF page numbers, not the printed book's two-page-spread numbering.
const lawPage: Record<number, number> = {
  1: 5,
  2: 6,
  3: 10,
  4: 10,
  5: 11,
  6: 13,
  7: 13,
  8: 14,
  9: 14,
  10: 16,
  11: 16,
  12: 19,
  13: 22,
  14: 23,
  15: 23,
  16: 23,
  17: 25,
  18: 27,
  19: 30,
  20: 33,
  21: 35,
  22: 38,
  23: 39,
  24: 40,
  25: 42,
  26: 45,
  27: 46,
  28: 47,
  29: 49,
  30: 50,
  31: 51,
  32: 52,
  33: 52,
  34: 53,
  35: 54,
  36: 55,
  37: 56,
  38: 57,
  39: 59,
  40: 59,
  41: 60,
  42: 70,
};
