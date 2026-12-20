import { defaultRules, type Event, type Match } from "../../src/cricket";
export const styleMatch: Match = {
  id: "style-trial",
  home: { id: "school-a", name: "Hillcrest Primary u11", players: ["Liam Nkosi", "Mason Reddy", "Ben Jacobs", "Kai Williams", "Aiden Naidoo"].map((name,i) => ({ id: `a${i+1}`, name })) },
  away: { id: "school-b", name: "Lakeside Academy u11", players: ["Daniel Smith", "Finn Botha", "Sam Cole", "Noah Dube", "Alex King"].map((name,i) => ({ id: `b${i+1}`, name })) },
  venue: "School Oval", date: "2026-10-29", ballType: "Leather", toss: "school-a", decision: "bat", rules: { ...defaultRules, overs: 5, wicketLimit: 4 },
};
export const styleOpening: Event = { type: "open", striker: "a1", nonStriker: "a2", bowler: "b1" };
export const styleEvents: Event[] = [styleOpening, { type: "ball", kind: "run", runs: 1 }];
