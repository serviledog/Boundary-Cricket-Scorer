import { AccountAccess } from "./subscription";
import { Publication } from "./liveSync";
import { PublicScore } from "./liveScore";
export function liveStatus(
  record: Publication | undefined,
  signedIn: boolean,
  account: AccountAccess | null,
  score: PublicScore,
  now = Date.now(),
) {
  if (record?.removePending)
    return {
      label: "Removal waiting",
      detail: "The public copy stays available until removal is acknowledged.",
      tone: "warning",
    };
  if (!record?.enabled)
    return {
      label: "Live off",
      detail: "Enable broadcasting to share this match with parents.",
      tone: "muted",
    };
  if (!signedIn)
    return {
      label: "Log in to go live",
      detail:
        "Local scoring continues. Any previously shared score stays online.",
      tone: "warning",
    };
  if (!account)
    return {
      label: "Checking access…",
      detail: "Your account access is being checked.",
      tone: "muted",
    };
  if (!account.premium)
    return {
      label: account.verified ? "Access needed" : "Verify email",
      detail: account.verified
        ? "Live publishing is awaiting account access."
        : "Verify your email, then refresh account status.",
      tone: "warning",
    };
  if (record.paused)
    return {
      label:
        record.lastSent && !record.pauseAcknowledged
          ? "Pause waiting"
          : "Paused",
      detail: record.lastSent
        ? record.pauseAcknowledged
          ? "Parents see the last shared score, labelled paused."
          : "The last score remains online. Sending the paused label needs a connection."
        : "This match has not been shared. Resume to publish it.",
      tone: "muted",
    };
  if (record.lastError)
    return {
      label:
        record.lastErrorKind === "link"
          ? "Score shared · link pending"
          : "Update waiting",
      detail:
        record.lastErrorKind === "link"
          ? "The score was shared. The shorter link will retry; the existing parent address still works."
          : record.lastError + " Scores are safe on this device.",
      tone: "warning",
    };
  if (record.syncing)
    return {
      label: record.lastSent ? "Updating…" : "Starting…",
      detail: "Checking this match with the website.",
      tone: "muted",
    };
  if (!record.lastSent)
    return {
      label: "Starting…",
      detail: "The first score has not yet been acknowledged.",
      tone: "muted",
    };
  if (record.fingerprint !== JSON.stringify(score))
    return {
      label: "Updating…",
      detail: "A newer score is waiting to be sent.",
      tone: "muted",
    };
  if (now - (record.checkedAt ?? record.lastSent) > 45000)
    return {
      label: "Check connection",
      detail: "Retry sending to check this match's connection.",
      tone: "warning",
    };
  return {
    label:
      score.status === "completed" ? "Finished · shared" : "Live · up to date",
    detail: "The latest score for this match has reached the website.",
    tone: "live",
  };
}
