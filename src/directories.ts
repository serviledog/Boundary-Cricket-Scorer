import type { Team } from "./cricket";
export type PublicDirectory = {
  kind: "school" | "scorer";
  name: string;
  location?: string;
  schoolCode?: string;
  registrationKey?: string;
};
export type DirectoryEntry = PublicDirectory & { code: string };
export type MatchDirectory = {
  scorerCode: string;
  homeSchoolCode?: string;
  awaySchoolCode?: string;
  homeAgeGroup?: number;
  awayAgeGroup?: number;
};
export const mainCode = "bc-live";
export const directoryCode = (value: string) => value.trim().toLowerCase();
export const validSchoolCode = (value: string) =>
  /^sch-[a-z2-9]{8}$/.test(value);
export const validScorerCode = (value: string) =>
  /^scr-[a-z2-9]{8}$/.test(value);
export function directoryLink(site: string, code: string) {
  code = directoryCode(code);
  if (code !== mainCode && !validSchoolCode(code) && !validScorerCode(code))
    throw Error("Enter a valid school or scorer code.");
  return `${site.replace(/\/$/, "")}/${code === mainCode ? "code" : validSchoolCode(code) ? "school" : "scorer"}/${code}`;
}
export const teamSchoolKey = (team: Team) => team.schoolId ?? `team:${team.id}`;
export function schoolRegistration(name: string, location: string) {
  const clean = (v: string) => v.normalize("NFC").trim().replace(/\s+/g, " ");
  name = clean(name);
  location = clean(location);
  if (name.length < 2 || name.length > 100 || location.length > 60)
    throw Error(
      "Use a school name of 2–100 characters and a town/area of up to 60 characters.",
    );
  const raw = JSON.stringify([name.toLowerCase(), location.toLowerCase()]);
  const registrationKey = Array.from({ length: raw.length }, (_, i) =>
    raw.charCodeAt(i).toString(16).padStart(4, "0"),
  ).join("");
  if (registrationKey.length > 740)
    throw Error("Shorten the school name or area slightly.");
  return { name, location, registrationKey };
}
export function indexCodes(directory?: MatchDirectory) {
  return [
    ...new Set(
      [directory?.homeSchoolCode, directory?.awaySchoolCode].filter(
        (c): c is string => !!c && validSchoolCode(c),
      ),
    ),
  ];
}
export function ageGroups(directory?: MatchDirectory) {
  return Object.fromEntries(
    [...new Set([directory?.homeAgeGroup, directory?.awayAgeGroup])]
      .filter((n): n is number => Number.isInteger(n) && n! >= 8 && n! <= 18)
      .map((n) => [`u${n}`, true]),
  );
}
export type DirectoryRequest = (
  path: string,
  method?: string,
  body?: unknown,
  query?: Record<string, string>,
) => Promise<any>;
export class DirectoryClient {
  private pending: Promise<DirectoryEntry> | null = null;
  private pendingUid = "";
  constructor(
    private uid: () => string,
    private request: DirectoryRequest,
    private random = Math.random,
  ) {}
  private code(kind: "school" | "scorer") {
    const chars = "abcdefghjkmnpqrstuvwxyz23456789";
    return `${kind === "school" ? "sch" : "scr"}-${Array.from({ length: 8 }, () => chars[Math.floor(this.random() * chars.length)]).join("")}`;
  }
  async get(code: string): Promise<DirectoryEntry | null> {
    code = directoryCode(code);
    if (!validSchoolCode(code) && !validScorerCode(code))
      throw Error("Invalid directory code.");
    const record = await this.request(`directory/${code}`);
    return record && ["school", "scorer"].includes(record.kind)
      ? { ...record, code }
      : null;
  }
  async ensureScorer(): Promise<DirectoryEntry> {
    const uid = this.uid();
    if (this.pending && this.pendingUid === uid) return this.pending;
    const pending = this.provision();
    this.pending = pending;
    this.pendingUid = uid;
    try {
      return await pending;
    } finally {
      if (this.pending === pending) this.pending = null;
    }
  }

  private async provision(): Promise<DirectoryEntry> {
    const uid = this.uid();
    const existing = await this.request(`accountCodes/${uid}`);
    if (existing) {
      const entry = await this.get(existing);
      if (entry?.kind === "scorer") return entry;
      throw Error(
        "Your scorer link needs attention. Retry or contact the administrator.",
      );
    }
    for (let i = 0; i < 5; i++) {
      const code = this.code("scorer"),
        record: PublicDirectory = { kind: "scorer", name: "Boundary scorer" };
      try {
        await this.request("", "PATCH", {
          [`directory/${code}`]: record,
          [`directoryOwners/${code}`]: uid,
          [`accountCodes/${uid}`]: code,
        });
        return { ...record, code };
      } catch (e) {
        const recovered = await this.request(`accountCodes/${uid}`);
        if (recovered) {
          const entry = await this.get(recovered);
          if (entry) return entry;
        }
        if (!(e instanceof Error) || !/permission|denied/i.test(e.message))
          throw e;
      }
    }
    throw Error("Could not reserve your scorer code. Retry shortly.");
  }
  async schools(): Promise<DirectoryEntry[]> {
    const records = await this.request("directory", "GET", undefined, {
      orderBy: JSON.stringify("kind"),
      equalTo: JSON.stringify("school"),
    });
    return Object.entries(records ?? {})
      .map(([code, r]) => ({ ...(r as PublicDirectory), code }))
      .filter((r) => r.kind === "school")
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name) ||
          String(a.location).localeCompare(String(b.location)),
      );
  }
  async registerSchool(
    name: string,
    location: string,
  ): Promise<DirectoryEntry> {
    const record = {
      kind: "school" as const,
      ...schoolRegistration(name, location),
    };
    const existing = await this.request(`schoolKeys/${record.registrationKey}`);
    if (existing) {
      const school = await this.get(existing);
      if (school) return school;
    }
    for (let i = 0; i < 5; i++) {
      const code = this.code("school");
      try {
        await this.request("", "PATCH", {
          [`directory/${code}`]: record,
          [`directoryOwners/${code}`]: this.uid(),
          [`schoolKeys/${record.registrationKey}`]: code,
        });
        return { ...record, code };
      } catch (e) {
        const recovered = await this.request(
          `schoolKeys/${record.registrationKey}`,
        );
        if (recovered) {
          const school = await this.get(recovered);
          if (school) return school;
        }
        if (!(e instanceof Error) || !/permission|denied/i.test(e.message))
          throw e;
      }
    }
    throw Error("Could not register this school. Retry shortly.");
  }
  async updateScorer(
    name?: string,
    schoolCode?: string,
  ): Promise<DirectoryEntry> {
    const entry = await this.ensureScorer(),
      update: Record<string, unknown> = {};
    if (name !== undefined) {
      name = name.trim();
      if (name.length < 2 || name.length > 100)
        throw Error("Use a public scorer name of 2–100 characters.");
      update.name = name;
    }
    if (schoolCode !== undefined) {
      if (schoolCode) {
        const school = await this.get(schoolCode);
        if (school?.kind !== "school")
          throw Error("Choose a registered school.");
      }
      update.schoolCode = schoolCode || null;
    }
    await this.request(`directory/${entry.code}`, "PATCH", update);
    return (await this.get(entry.code))!;
  }
}
