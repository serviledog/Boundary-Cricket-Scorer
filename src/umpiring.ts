export const mccBook =
  "https://www.lords.org/getmedia/a4ef9f77-2a25-4f5b-a286-4601f08e6334/Laws-of-Cricket-2017-Code-4th-Edition-%282026%29_5.pdf";
export const lawsSite = "https://lawsofcricket.lords.org/";
export const lawTitles = [
  "The players",
  "The umpires",
  "The scorers",
  "The ball",
  "The bat",
  "The pitch",
  "The creases",
  "The wickets",
  "Preparation and maintenance of the playing area",
  "Covering the pitch",
  "Intervals",
  "Start of play; cessation of play",
  "Innings",
  "The follow-on",
  "Declaration and forfeiture",
  "The result",
  "The over",
  "Scoring runs",
  "Boundaries",
  "Dead ball",
  "No ball",
  "Wide ball",
  "Bye and Leg bye",
  "Fielder’s absence; substitutes",
  "Batter’s innings; runners",
  "Practice on the field",
  "The wicket-keeper",
  "The fielder",
  "The wicket is broken",
  "Batter out of their ground",
  "Appeals",
  "Bowled",
  "Caught",
  "Hit the ball twice",
  "Hit wicket",
  "Leg before wicket",
  "Obstructing the field",
  "Run out",
  "Stumped",
  "Timed out",
  "Unfair play",
  "Players’ conduct",
];
// Original plain-language summaries for offline study. These identify the subject
// of each MCC Law; the official 2026 Code remains the authoritative wording.
export const lawSummaries = [
  "Defines team size, nomination of players, captaincy responsibilities and when a player may be replaced.",
  "Sets the umpires’ duties before, during and after play, including decisions, signals, consultation and fitness for play.",
  "Requires scorers to accept the umpires’ signals, agree the record and regularly check the score with each other.",
  "Specifies approved cricket-ball sizes, condition, replacement and the circumstances in which a new ball may be used.",
  "Defines the permitted material, dimensions, covering and grading of a cricket bat.",
  "Defines the pitch dimensions and assigns responsibility for its selection, suitability and use.",
  "Specifies the bowling, popping and return creases and how each must be marked.",
  "Defines the size, placement and components of each wicket, including stumps and bails.",
  "Controls rolling, sweeping, mowing, foothole treatment and other preparation or maintenance of the playing area.",
  "Explains when the pitch may be covered and who controls the covers before and during the match.",
  "Defines intervals, their duration and when they may be changed, delayed or taken early.",
  "Controls calls of Play and Time and the circumstances in which play starts, stops or continues.",
  "Defines the number and order of innings and how an innings may be completed.",
  "Explains when the side batting first may require the other side to follow on.",
  "Allows a captain to declare an innings closed or forfeit an innings, subject to the stated timing requirements.",
  "Defines wins, ties, draws, concessions and how the result is agreed or corrected.",
  "Defines an over, which deliveries count, how it ends and what happens if the umpire miscounts.",
  "Explains how runs are completed, disallowed, short, awarded or scored when a boundary or penalty is involved.",
  "Requires the boundary to be identified and explains boundary allowances, fielding contact and overthrows or misfields.",
  "Lists when the ball becomes dead, when an umpire calls Dead ball and which later actions are disregarded.",
  "Defines No ball offences, the call and signal, the penalty, which dismissals remain possible and whether the ball counts.",
  "Defines a Wide, including when it is judged, when the call is revoked, its penalty and how resulting runs are scored.",
  "Distinguishes Byes from Leg byes and states when body-contact runs may be awarded or disallowed.",
  "Regulates absent fielders, substitutes, penalty time and who may act as captain, wicket-keeper or runner.",
  "Covers the start and continuation of a batter’s innings, restrictions on runners and when a batter may retire or return.",
  "Controls practice on the pitch and outfield and sets penalties for prohibited practice.",
  "Defines the wicket-keeper’s position, gloves, movement and actions and the consequences of unfair interference.",
  "Limits fielders’ positions and movement and deals with protective helmets, deliberate distraction and other restrictions.",
  "Explains when a wicket is put down fairly and the special requirements when a fielder uses a hand or arm holding the ball.",
  "Defines when a batter is in or out of their ground, including grounding behind the popping crease.",
  "Requires an appeal for most dismissals and explains its timing, withdrawal and the umpire’s response.",
  "The striker is Bowled when a fair delivery puts down the wicket, subject to the Law’s stated exceptions.",
  "Defines a fair catch, including bat contact, control of the ball and fielder, ground contact and boundary restrictions.",
  "Restricts a striker from wilfully hitting the ball twice, while preserving limited actions to guard the wicket.",
  "Defines when the striker is Hit wicket during the delivery action and lists situations that do not qualify.",
  "LBW requires every stated condition: a legal ball, permitted pitch and impact, body interception before the bat, and a path that would hit the wicket.",
  "A batter may be out for wilfully obstructing or distracting the fielding side, subject to the Law’s exceptions and consent provisions.",
  "Defines Run out when a batter is out of their ground and the wicket is fairly broken while the ball is in play.",
  "Defines Stumped when the striker is out of their ground, not attempting a run, and the wicket-keeper fairly breaks the wicket.",
  "Requires an incoming batter to be ready within the permitted time after a dismissal or retirement.",
  "Groups unfair-play duties and penalties, including dangerous bowling, deliberate distraction, time wasting and penalty runs.",
  "Provides escalating sanctions for player misconduct, from warnings and penalty runs to temporary or permanent removal.",
];
export type Signal =
  | "wide"
  | "noBall"
  | "four"
  | "six"
  | "out"
  | "bye"
  | "legBye"
  | "dead"
  | "short"
  | "penalty"
  | "revoke";
export const signals: {
  id: Signal;
  name: string;
  action: string;
  meaning: string;
}[] = [
  {
    id: "wide",
    name: "Wide",
    action: "Extend both arms sideways, horizontally.",
    meaning:
      "The delivery is called Wide. Wait for any running and other events to finish before completing the scorer signals. A No ball takes precedence over a Wide.",
  },
  {
    id: "noBall",
    name: "No-ball",
    action: "Extend one arm sideways, horizontally.",
    meaning:
      "Call No ball for the relevant infringement. It is not automatically a dead ball: running and some dismissals can still occur.",
  },
  {
    id: "four",
    name: "Boundary four",
    action: "Sweep one arm from side to side, ending across the chest.",
    meaning:
      "Signal the boundary allowance. A four can be credited to the batter or extras, depending on how the ball was played.",
  },
  {
    id: "six",
    name: "Boundary six",
    action: "Raise both arms above the head.",
    meaning:
      "Use for a qualifying six-run boundary, not simply whenever six runs have been completed.",
  },
  {
    id: "out",
    name: "Out",
    action: "Raise an index finger above the head.",
    meaning:
      "Give a decision after a valid appeal and the relevant checks. Not out is called verbally; it has no equivalent raised-finger signal.",
  },
  {
    id: "bye",
    name: "Bye",
    action: "Raise one open hand above the head.",
    meaning:
      "The runs were not struck by the bat and did not touch the batter. Check whether a No ball or Wide affects their classification.",
  },
  {
    id: "legBye",
    name: "Leg-bye",
    action: "Touch a raised knee with one hand.",
    meaning:
      "The ball touched the batter’s body rather than the bat. Leg-byes need an attempt to play the ball or avoid being hit; body contact alone is not enough.",
  },
  {
    id: "dead",
    name: "Dead ball",
    action: "Cross and re-cross the wrists below the waist.",
    meaning:
      "Play from this delivery has stopped. Whether it counts in the over and whether runs stand depends on why and when it became dead.",
  },
  {
    id: "short",
    name: "Short run",
    action:
      "Bend one arm upwards and touch the nearer shoulder with the fingertips.",
    meaning:
      "A batter did not complete the required ground before turning. Tell the scorers how many runs are short.",
  },
  {
    id: "penalty",
    name: "Five penalty runs awarded",
    action: "Repeatedly tap one shoulder with the opposite hand.",
    meaning:
      "Use when five penalty runs are awarded to the batting side. Holding the opposite shoulder indicates an award to the fielding side; the communication must be unambiguous.",
  },
  {
    id: "revoke",
    name: "Revoke a signal",
    action: "Touch both shoulders with the opposite hands.",
    meaning:
      "Cancel the earlier signal and clearly communicate the replacement. Check the scorer has corrected the record.",
  },
];
export const umpiringTopics = [
  {
    id: "before",
    title: "Before play: agree the match conditions",
    laws: [1, 2, 3, 12, 17],
    body: "Meet the other umpire and captains. Agree the format, pitch and boundary, intervals, ball, scoring arrangements and local junior conditions before the toss. Check retirement, maximum bowling spells, delivery caps and any LBW restrictions. A school adaptation is a playing condition; do not describe it as the standard MCC Law. Make sure the app settings agree with the conditions actually being used.",
  },
  {
    id: "position",
    title: "Positioning, communication and appeals",
    laws: [2, 3, 31],
    body: "Choose a position with a clear view without interfering with play. The bowler’s-end umpire needs to observe the delivery and follow the ball; the colleague watches the matters at their end. Consult when needed. Do not give a batter out without an appeal, except the special provisions in the Laws for leaving the wicket under a misapprehension. Once the ball is dead, communicate clearly and wait for each scorer acknowledgement before allowing play to continue.",
  },
  {
    id: "lbw",
    title: "LBW: work through the evidence",
    laws: [31, 36],
    body: "First check the match conditions allow LBW and that there is an appeal. A No ball cannot result in LBW. If the ball touched the bat before the body, it is not LBW; simultaneous contact is treated as bat first. If the ball pitched, pitching outside leg rules LBW out. Next consider the first impact: it must be in line with the wickets, unless no genuine attempt was made to play the ball, when impact outside off may qualify. Impact outside leg does not qualify. Finally, be satisfied that the ball would have hit the wicket. A full toss may qualify without pitching. Uncertainty about a required condition is not evidence for Out. The ball need not hit a pad: body contact can qualify. The app diagram is explanatory, not ball tracking.",
  },
  {
    id: "extras",
    title: "No-ball, wide, bye or leg-bye?",
    laws: [21, 22, 23],
    body: "Identify the infringement and what the ball touched before deciding how to record runs. No ball overrides Wide. Runs hit with the bat from a No ball belong to the batter, with the penalty separately recorded. If a No ball misses the bat and runs are taken after no contact or body contact, apply the relevant bye/leg-bye provisions. A delivery that touched the bat or batter cannot remain a Wide. For a leg-bye, look for an attempt to play the ball or avoid being hit. The configured junior credits shown in Boundary are an additional school scoring treatment, not a change to these standard categories.",
  },
  {
    id: "feet",
    title: "No-ball: checking the feet",
    laws: [21],
    body: "Assess the feet at landing during the delivery stride. Some part of the front foot, grounded or raised, must be behind the popping crease. The back foot must land within, without touching, the return crease for the stated delivery mode. Do not judge a front foot only by where it slides afterwards. Foot placement is only one No-ball check: height, action and other infringements also matter.",
  },
  {
    id: "runout",
    title: "Run-out or stumped?",
    laws: [27, 29, 30, 38, 39],
    body: "Check whether the batter was out of their ground when the wicket was fairly broken and whether the ball was still in play. For Stumped, the striker must not be attempting a run, the delivery must not be a No ball, and the wicket-keeper must act without another fielder’s intervention. A Wide can permit Stumped. An attempted run normally points to Run out, but special protections and exceptions still matter: do not classify using ground position alone. Check bat or body grounding and whether the wicket was broken correctly.",
  },
  {
    id: "caught",
    title: "Caught: control, ground and boundary",
    laws: [19, 32, 33],
    body: "Check the delivery is not a No ball, the ball touched the bat, and it did not subsequently touch the ground before the catch was completed. The fielder must obtain control of both the ball and their movement. Boundary contact and a fielder’s position can turn an apparent catch into a boundary. Relay catches need the specific current boundary provisions: use the formal reference rather than assuming an airborne catch is legal. A fair catch normally takes precedence over a run-out decision, subject to the Laws.",
  },
  {
    id: "over",
    title: "Counting an over and handling dead ball",
    laws: [17, 20, 21, 22],
    body: "Under standard six-ball conditions, Wides and No balls do not count as valid balls. Some Dead balls also do not count; the reason for the call matters. Keep a deliberate count and agree it with the scorer when needed. If an umpire miscounts, the umpire’s over as counted stands under the Law; do not silently rewrite the record. A school delivery cap may end an over earlier and should be agreed in advance. In Boundary, hold This Over to open the early-end confirmation.",
  },
  {
    id: "boundary",
    title: "Boundaries, overthrows and short runs",
    laws: [18, 19],
    body: "Agree the boundary before play. Follow the ball and the fielder’s contact with the ground or boundary objects. When an overthrow reaches the boundary, the allowance and completed/crossing runs depend on the Law’s timing test at the throw or act; do not automatically add every run visible afterwards. Identify short runs separately. Use Other runs only after establishing the correct award with the umpires and scorers.",
  },
  {
    id: "safety",
    title: "Safety, fairness and junior cricket",
    laws: [2, 41, 42],
    body: "Watch playing conditions, behaviour and dangerous bowling as well as dismissals. Apply the relevant Laws and the school or competition’s safety arrangements. Stop and involve the responsible adults when conditions are unsafe or an injury needs attention. This guide explains cricket decisions; it does not replace the school’s safeguarding, medical or emergency procedures. Encourage calm explanations, respect and learning.",
  },
];
export type LBWAnswers = {
  allowed?: boolean;
  appeal?: boolean;
  noBall?: boolean;
  batFirst?: boolean;
  pitch?: "leg" | "line" | "off" | "full";
  impact?: "leg" | "line" | "off";
  shot?: boolean;
  hitting?: boolean;
};
export type LBWReason = {
  fields: (keyof LBWAnswers)[];
  explanation: string;
  reference: string;
};
export function lbwReasons(a: LBWAnswers): LBWReason[] {
  const reasons: LBWReason[] = [];
  if (a.allowed === false)
    reasons.push({
      fields: ["allowed"],
      explanation: "The agreed match conditions do not allow LBW dismissals.",
      reference: "Match playing conditions",
    });
  if (a.appeal === false)
    reasons.push({
      fields: ["appeal"],
      explanation:
        "There has been no appeal, so the umpire must not give Out LBW.",
      reference: "MCC Law 31.1",
    });
  if (a.noBall === true)
    reasons.push({
      fields: ["noBall"],
      explanation:
        "The delivery was a No ball. A batter cannot be out LBW from a No ball.",
      reference: "MCC Law 36.1.1",
    });
  if (a.batFirst === true)
    reasons.push({
      fields: ["batFirst"],
      explanation:
        "The ball touched the bat before the body, or both simultaneously. Simultaneous contact is treated as bat first, so this cannot be LBW.",
      reference: "MCC Laws 36.1.3 and 36.2.2",
    });
  if (a.pitch === "leg")
    reasons.push({
      fields: ["pitch"],
      explanation:
        "The ball pitched outside leg stump. It cannot be LBW, even if it would have gone on to hit the wicket.",
      reference: "MCC Law 36.1.2",
    });
  if (a.impact === "leg")
    reasons.push({
      fields: ["impact"],
      explanation:
        "The first impact was outside leg stump. LBW requires impact in line, or outside off when no genuine shot was attempted.",
      reference: "MCC Law 36.1.4",
    });
  if (a.impact === "off" && a.shot === true)
    reasons.push({
      fields: ["impact", "shot"],
      explanation:
        "Impact was outside off stump while a genuine attempt was made to play the ball. In this situation, impact must be in line for LBW.",
      reference: "MCC Law 36.1.4",
    });
  if (a.hitting === false)
    reasons.push({
      fields: ["hitting"],
      explanation:
        "The ball would have missed the wicket. It must have gone on to hit the wicket for LBW.",
      reference: "MCC Law 36.1.5",
    });
  return reasons;
}
export function lbwDecision(a: LBWAnswers) {
  if (a.allowed === false)
    return "Use the agreed match conditions: LBW is disabled.";
  if (a.appeal === false) return "No appeal: do not give Out LBW.";
  if (lbwReasons(a).length) return "Not out LBW on the facts entered.";
  if (
    a.allowed === true &&
    a.appeal === true &&
    a.noBall === false &&
    a.batFirst === false &&
    a.pitch &&
    a.impact &&
    a.hitting === true &&
    (a.impact === "line" || (a.impact === "off" && a.shot === false))
  )
    return "The entered facts meet the LBW conditions. The umpire must be satisfied of each fact; this is a learning checklist, not an automatic decision.";
  return "Work through every required check. If you are unsure, do not treat it as a confirmed fact.";
}
