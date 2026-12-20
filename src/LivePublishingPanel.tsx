import { directoryLink } from "./directories";
import React, { useState } from "react";
import { Linking, Share } from "react-native";
import { ParentLink, parentMatchLink } from "./ParentLink";
import { SurfaceView as View } from "./Surface";
import { Button, Card, Label, Toggle } from "./ui";
import { Match, Event } from "./cricket";
import { useLivePublishing } from "./useLivePublishing";
import { publicScore } from "./liveScore";
import { liveStatus } from "./liveStatus";
export function LivePublishingPanel({
  live,
  match,
  events = [],
  onAccount,
  onAdvanced,
  onSchool,
}: {
  live: ReturnType<typeof useLivePublishing>;
  match: Match | null;
  events?: Event[];
  onAccount: () => void;
  onAdvanced: () => void;
  onSchool: (team: import("./cricket").Team) => void;
}) {
  const [linkChoice, setLinkChoice] = useState<
    "home" | "away" | "scorer" | "match"
  >("home");
  const record = match ? live.records[match.id] : undefined;
  const [initials, setInitials] = useState(record?.initials ?? true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const status = match
    ? liveStatus(
        record,
        live.signedIn,
        live.account,
        live.scoreFor(match, events, record?.initials ?? true),
      )
    : null;
  const action = async (fn: () => unknown) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const matchUrl =
    record && live.config
      ? parentMatchLink(live.config.siteURL, record)
      : undefined;
  const homeCode = match ? live.schoolForTeam(match.home) : undefined,
    awayCode = match ? live.schoolForTeam(match.away) : undefined;
  const code =
    linkChoice === "home"
      ? homeCode
      : linkChoice === "away"
        ? awayCode
        : linkChoice === "scorer"
          ? live.directoryProfile?.code
          : undefined;
  const url =
    code && live.config
      ? directoryLink(live.config.siteURL, code)
      : linkChoice === "match"
        ? matchUrl
        : live.directoryProfile && live.config
          ? directoryLink(live.config.siteURL, live.directoryProfile.code)
          : matchUrl;
  return (
    <>
      <Card>
        <Label large>{status?.label ?? "Live scoring for parents"}</Label>
        <Label>
          {status?.detail ??
            "Open a match to enable its broadcast and share a parent link."}
        </Label>
        {!!error && <Label>{error}</Label>}
        {!live.signedIn || !live.account?.premium ? (
          <Button
            title={
              !live.signedIn ? "Log in or sign up" : "Account & verification"
            }
            onPress={onAccount}
          />
        ) : (
          match && (
            <>
              <Button
                title={`Home school · ${live.schoolForTeam(match.home)?.toUpperCase() ?? "Link school"}`}
                secondary
                onPress={() => onSchool(match.home)}
              />
              <Button
                title={`Away school · ${live.schoolForTeam(match.away)?.toUpperCase() ?? "Link school"}`}
                secondary
                onPress={() => onSchool(match.away)}
              />
              <Toggle
                label="Broadcast this match"
                value={!!record?.enabled && !record.paused}
                onChange={(on) =>
                  void action(() =>
                    on
                      ? live.publish(match.id, initials)
                      : live.pause(match.id),
                  )
                }
              />
              <Toggle
                label="Use player initials online"
                value={initials}
                onChange={setInitials}
              />
              {record?.enabled &&
                !record.paused &&
                record.initials !== initials && (
                  <Button
                    title="Apply privacy choice"
                    disabled={busy}
                    onPress={() =>
                      void action(() => live.publish(match.id, initials))
                    }
                  />
                )}
              <Button
                title="Retry sending"
                secondary
                disabled={busy || !record?.enabled}
                onPress={() => void action(() => live.refreshMatch(match.id))}
              />
            </>
          )
        )}
        {!!record?.lastSent && (
          <Label muted>
            Last score sent: {new Date(record.lastSent).toLocaleString()}
          </Label>
        )}
        {!!record?.checkedAt && (
          <Label muted>
            Last connection checked:{" "}
            {new Date(record.checkedAt).toLocaleTimeString()}
          </Label>
        )}
      </Card>
      {url && (
        <Card>
          <Label large>Parent viewing link</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["home", "away", "scorer", "match"] as const).map((choice) => (
              <Button
                key={choice}
                title={
                  choice === "home"
                    ? "Home school"
                    : choice === "away"
                      ? "Away school"
                      : choice === "scorer"
                        ? "Scorer page"
                        : "This match"
                }
                small
                secondary={linkChoice !== choice}
                disabled={
                  choice === "home"
                    ? !homeCode
                    : choice === "away"
                      ? !awayCode
                      : choice === "scorer"
                        ? !live.directoryProfile
                        : !record?.lastSent
                }
                onPress={() => setLinkChoice(choice)}
              />
            ))}
          </View>
          <ParentLink url={url} />
          <Button
            title="Open parent view"
            secondary
            onPress={() => void action(() => Linking.openURL(url))}
          />
          <Button
            title="Share parent match link"
            onPress={() => void action(() => Share.share({ message: url }))}
          />
          <Label muted>
            School and scorer links keep working for future matches. Retry and
            resume do not change them.
          </Label>
        </Card>
      )}
      {record && (
        <Button
          title={
            record.removePending
              ? "Retry removing match online"
              : "Remove this match from website"
          }
          secondary
          disabled={busy}
          onPress={() => void action(() => match && live.remove(match.id))}
        />
      )}
      {live.config && (
        <Button
          title="All matches for parents"
          secondary
          onPress={() =>
            void action(() => Linking.openURL(live.config!.siteURL))
          }
        />
      )}
      <Button
        title="Connection settings & troubleshooting"
        secondary
        onPress={onAdvanced}
      />
    </>
  );
}
