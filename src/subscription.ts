export type Membership = {
  plan?: "annual";
  status?: "active" | "expired" | "suspended";
  expiresAt?: number;
};
export type AccountAccess = {
  uid: string;
  email: string;
  verified: boolean;
  premium: boolean;
  source: "trial" | "approved" | "annual" | "none";
  expiresAt?: number;
};
export function accountAccess(
  uid: string,
  email: string,
  verified: boolean,
  approved: unknown,
  trialEnabled: unknown,
  membership: Membership | null,
  now = Date.now(),
): AccountAccess {
  const base: AccountAccess = {
    uid,
    email,
    verified,
    premium: false,
    source: "none",
  };
  if (membership?.status === "suspended") return base;
  if (approved === true) return { ...base, premium: true, source: "approved" };
  if (!verified) return base;
  if (
    membership?.plan === "annual" &&
    membership.status === "active" &&
    typeof membership.expiresAt === "number" &&
    Number.isFinite(membership.expiresAt) &&
    membership.expiresAt > now
  )
    return {
      ...base,
      premium: true,
      source: "annual",
      expiresAt: membership.expiresAt,
    };
  return trialEnabled === true
    ? { ...base, premium: true, source: "trial" }
    : base;
}
