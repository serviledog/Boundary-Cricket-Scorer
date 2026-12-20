import { UmpiringGuide } from "./UmpiringGuide";
import React, { useState } from "react";
import { Field, Label, useColors } from "./ui";
import { Rules } from "./cricket";
import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { AppText as Text } from "./Typography";

type GuideTopic = {
  title: string;
  intro?: string;
  steps?: string[];
  bullets?: string[];
  note?: string;
};

function topicText(topic: GuideTopic) {
  return [
    topic.title,
    topic.intro,
    ...(topic.steps ?? []),
    ...(topic.bullets ?? []),
    topic.note,
  ]
    .filter(Boolean)
    .join(" ");
}

function TopicRow({
  topic,
  expanded,
  onPress,
}: {
  topic: GuideTopic;
  expanded: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: c.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={topic.title}
        accessibilityState={{ expanded }}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 50,
          paddingVertical: 13,
          paddingHorizontal: 2,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <Text
          aria-hidden
          style={{ color: c.blue, width: 16, fontSize: 17, fontWeight: "700" }}
        >
          {expanded ? "−" : "+"}
        </Text>
        <Text
          style={{
            color: c.ink,
            flex: 1,
            fontSize: 17,
            lineHeight: 23,
            fontWeight: "600",
            textAlign: "left",
          }}
        >
          {topic.title}
        </Text>
      </Pressable>
      {expanded && (
        <View
          style={{
            paddingLeft: 30,
            paddingRight: 4,
            paddingBottom: 16,
            gap: 10,
          }}
        >
          {!!topic.intro && <Label>{topic.intro}</Label>}
          {topic.steps?.map((step, index) => (
            <View key={step} style={{ flexDirection: "row", gap: 10 }}>
              <Text
                style={{
                  color: c.blue,
                  width: 22,
                  fontSize: 16,
                  fontWeight: "700",
                }}
              >
                {index + 1}.
              </Text>
              <View style={{ flex: 1 }}>
                <Label>{step}</Label>
              </View>
            </View>
          ))}
          {topic.bullets?.map((item) => (
            <View key={item} style={{ flexDirection: "row", gap: 10 }}>
              <Text
                style={{
                  color: c.blue,
                  width: 22,
                  fontSize: 18,
                  lineHeight: 23,
                }}
              >
                •
              </Text>
              <View style={{ flex: 1 }}>
                <Label>{item}</Label>
              </View>
            </View>
          ))}
          {!!topic.note && (
            <View
              style={{
                borderLeftWidth: 3,
                borderLeftColor: c.blue,
                paddingLeft: 10,
                marginTop: 2,
              }}
            >
              <Label muted>{topic.note}</Label>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

export function Guide({ rules }: { rules: Rules }) {
  const [section, setSection] = useState<"app" | "umpiring" | "laws">("app");
  const c = useColors();
  const sectionRow = (
    id: "app" | "umpiring" | "laws",
    title: string,
    detail: string,
  ) => (
    <Pressable
      key={id}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: section === id }}
      onPress={() => setSection(id)}
      style={({ pressed }) => ({
        minHeight: 58,
        paddingHorizontal: 8,
        paddingVertical: 9,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderBottomWidth: 1,
        borderColor: c.line,
        borderLeftWidth: section === id ? 3 : 0,
        borderLeftColor: c.blue,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.ink, fontSize: 16, fontWeight: "600", textAlign: "left" }}>{title}</Text>
        <Text style={{ color: c.muted, fontSize: 13, marginTop: 3, textAlign: "left" }}>{detail}</Text>
      </View>
      <Text style={{ color: c.blue, fontSize: 22 }}>›</Text>
    </Pressable>
  );
  const tabs = (
    <View accessibilityLabel="Guide sections">
      {sectionRow("app", "Using Boundary Cricket", "Scoring, teams, publishing and backups")}
      {sectionRow("umpiring", "Umpiring essentials", "Signals, decisions and illustrated checklists")}
      {sectionRow("laws", "MCC Laws & references", "Offline explanations with formal references")}
    </View>
  );
  const [query, setQuery] = useState(""),
    [open, setOpen] = useState<string | null>(null);
  const topics: GuideTopic[] = [
    {
      title: "Quick start",
      steps: [
        "Choose Set up a match.",
        "Select both teams, the match format, venue and toss.",
        "Review and confirm the match settings.",
        "Choose the opening batters and bowler.",
        "Record each delivery and check its details before confirming.",
      ],
      note: "Confirmed actions are saved on this device.",
    },
    {
      title: "Runs and extras",
      intro:
        "Record what happened on the delivery, then check the total before confirming.",
      bullets: [
        "Tap 0, 1, 2, 3, 4 or 6 for ordinary bat runs. Four and six are recorded as boundaries.",
        "Use Other runs for unusual totals, or when the runs should not count as a boundary.",
        `For a Wide, enter only the additional runs. The ${rules.widePenalty}-run Wide penalty is added automatically. A wide with 2 additional runs adds ${rules.widePenalty + 2} team runs in total.`,
        `For a No-ball, choose whether the additional runs came from the bat, byes or leg-byes. The ${rules.noBallPenalty}-run No-ball penalty is added automatically. A No-ball with 4 bat runs therefore adds ${rules.noBallPenalty + 4} team runs.`,
        `Under the current match settings, Wides ${rules.widesCount ? "count" : "do not count"} as balls in the over and No-balls ${rules.noBallsCount ? "count" : "do not count"}.`,
      ],
    },
    {
      title: "Wickets and run-outs",
      steps: [
        "Choose Wicket, then select the type of dismissal.",
        "Select the batter who is out and name the fielder when known.",
        "For a run-out, enter any completed runs and check which batters are shown at each end.",
        "Review the full dismissal before confirming it.",
        "Choose the incoming batter when prompted.",
      ],
      note: "The dismissal choices change according to the delivery. For example, some dismissals cannot occur from a No-ball.",
    },
    {
      title: "Overs, strike and innings",
      bullets: [
        "At the end of an over, the app changes ends and asks you to choose the next bowler.",
        "To end an over early, press and hold the This Over area, or choose More → End over early. You will be asked to confirm the change.",
        "Use More to change the facing batter or bowler between deliveries.",
        "Use More → End innings when the innings is complete.",
        "When the second innings starts, the app asks for its opening batters and bowler.",
      ],
    },
    {
      title: "Retire and return",
      bullets: [
        "Use More to retire a batter or record an incident between deliveries.",
        "Retired not out or retired hurt does not add a wicket. Retired out adds a wicket without bowler credit.",
        "A returning batter keeps the runs and balls already recorded for them.",
        "Changing the facing batter changes the striker; it does not replace either batter.",
      ],
      note: "For an unusual dismissal or retirement, confirm the competition's playing conditions before recording it.",
    },
    {
      title: "Undo and checking deliveries",
      bullets: [
        "Undo reverses the most recent delivery or incident and restores any player selections that depended on it.",
        "Open the Balls tab to see every delivery in order, including extras and between-ball actions.",
        "Repeated Wides are shown as separate attempts, so each can be identified.",
      ],
      note: "This version cannot edit an older delivery directly. Undo the later actions first if an earlier entry must be corrected.",
    },
    {
      title: "Live scoring for parents",
      steps: [
        "Log in to a verified Boundary Cricket Account.",
        "Open Live control from the match screen.",
        "Turn on live scoring for that match.",
        "Share the match link or QR code with parents.",
      ],
      bullets: [
        "Starting: the first score update is still being sent.",
        "Live · up to date: the website has received the latest score.",
        "Update waiting: scoring is safe on the phone, but the online update needs attention. Choose Retry sending when connected.",
      ],
      note: "Keep the app open while scoring. The app does not send updates in the background.",
    },
    {
      title: "Permanent school and scorer codes",
      intro:
        "Permanent codes give parents one address they can reuse instead of requiring a new poster for every match.",
      bullets: [
        "SCR code: opens the matches published by one scorer's account.",
        "SCH code: opens the matches linked to one registered school.",
        "BC-LIVE: opens the main directory of published matches.",
        "Before first publishing, link each match team to its registered school. The match can then appear on the scorer page, both school pages and the main directory.",
        "Parents can scan a printed QR code or enter the code, then view the newest matches first or filter by age group.",
      ],
      note: "Linking your account to a school identifies your affiliation. It does not allow you to edit another scorer's matches, and public pages do not reveal private player profiles.",
    },
    {
      title: "Parent links, pausing and removing a live match",
      bullets: [
        "Share the match link or QR code. Parents do not need an account to open it.",
        "Retry sending or resuming a match keeps the same public address.",
        "Pause stops new score updates. The last shared score stays online and is marked as paused once the phone reconnects.",
        "Local scoring can continue while paused. Those later deliveries are not shown online until live scoring resumes.",
        "Remove published match hides the public copy. The phone must be connected to the internet for this to work.",
        "Logging out does not remove a match that is already online.",
      ],
      note: "Player initials are shown online by default. Review the match's privacy setting before publishing names.",
    },
    {
      title: "Match tabs, statistics and partnerships",
      bullets: [
        "Use the scoring bar for Back, Match, Teams, Stats and Menu. Back returns to scoring before leaving the match.",
        "Stats opens a second row for Scorecard, Overs, Comparison, Balls and Match stars. You can swipe between these analysis views from the screen edge.",
        "Choose an innings before reviewing its figures.",
        "A partnership includes extras in its total. Each batter's contribution shows only their actual bat runs, so junior extra credit is excluded.",
        "A partnership ends when the batting pair changes, a wicket falls or the innings ends.",
      ],
      note: "Ball counts follow the rules selected for this match.",
    },
    {
      title: "Wagon wheel and recorded shot coverage",
      steps: [
        "Turn on Record wagon-wheel directions in Match settings.",
        "After positive bat runs, tap or drag on the field to choose the shot direction.",
        "Check the marker, then choose Confirm. Choose Skip if the direction is not known.",
      ],
      bullets: [
        "The keeper is always at the top of the diagram.",
        "Left- and right-handed batters use the same field orientation, making different wagon wheels easy to compare.",
        "Coverage tells you how many scoring shots have a saved direction.",
        "Shots with no saved direction and all extras are omitted from the diagram.",
        "Each sector total includes only bat runs from shots recorded in that sector.",
      ],
    },
    {
      title: "Teams, players and captains",
      bullets: [
        "My Teams stores your school's reusable squads. Other Teams stores opposition squads.",
        "Use + at the top of a list to add a team or player.",
        "Tap a player to show their actions and profile.",
        "Each team can have one captain. If a captain already exists, the app asks before replacing them.",
        "Removing a player from a squad does not erase their results from saved matches.",
      ],
      note: "Player records are linked by their saved identity, not merely by two players having the same name.",
    },
    {
      title: "Exporting, sharing and backups",
      bullets: [
        "Short parent update: a concise score message for chat or social sharing.",
        "Full scorecard PDF: the batting and bowling scorecard at the time it is created.",
        "Ball-by-ball PDF: a detailed record of every saved delivery.",
        "Full backup: data that can be restored on another device.",
        "Match backup: restorable data for the selected match only.",
      ],
      note: "A PDF is a report, not a backup. Unfinished reports are marked In progress. Login details and ownership of live matches are not transferred by a backup.",
    },
    {
      title: "Display and school rules",
      bullets: [
        "Appearance & Display settings lets you choose the scoring-screen style, theme and accent colour. Other screens retain the Modern Scorebook layout.",
        "The scoring-screen text scale and other-screen text scale can be adjusted separately.",
        "Match presets provide basic scoring limits. Review the extras, delivery caps and junior-credit rules for your competition.",
        "Tap an information circle for an explanation. Close it with X or by tapping outside the message.",
      ],
      note: "A preset does not automatically implement every school or competition regulation.",
    },
  ];
  const search = query.trim().toLowerCase();
  const filtered = topics.filter((topic) =>
    topicText(topic).toLowerCase().includes(search),
  );
  if (section !== "app")
    return (
      <>
        {tabs}
        <UmpiringGuide key={section} lawsOnly={section === "laws"} />
      </>
    );
  return (
    <>
      {tabs}
      <Label large>Using Boundary Cricket</Label>
      <Label muted>Available offline</Label>
      <Field label="Search guide" value={query} onChange={setQuery} />
      {!filtered.length && (
        <Label>No matching topics. Try “wide”, “live” or “backup”.</Label>
      )}
      <View accessibilityLabel="Guide topics">
        {filtered.map((topic) => (
          <TopicRow
            key={topic.title}
            topic={topic}
            expanded={open === topic.title || !!search}
            onPress={() => setOpen(open === topic.title ? null : topic.title)}
          />
        ))}
      </View>
    </>
  );
}
