import { AccountPanel } from "./AccountPanel";
import React, { useEffect, useState } from "react";
import { ParentLink, parentMatchLink } from "./ParentLink";
import { Share } from "react-native";
import { AppTextInput as TextInput } from "./Typography";
import { Button, Card, Field, Label, Toggle, useColors } from "./ui";
import { Match } from "./cricket";
import { useLivePublishing } from "./useLivePublishing";
export function LiveConnectionSettings({
  live,
  match,
}: {
  live: ReturnType<typeof useLivePublishing>;
  match: Match | null;
}) {
  const c = useColors();
  const [apiKey, setKey] = useState(live.config?.apiKey ?? ""),
    [projectId, setProject] = useState(live.config?.projectId ?? ""),
    [databaseURL, setDatabase] = useState(live.config?.databaseURL ?? ""),
    [siteURL, setSite] = useState(live.config?.siteURL ?? ""),
    [error, setError] = useState(""),
    [waiting, setWaiting] = useState(false),
    [initials, setInitials] = useState(
      match ? (live.records[match.id]?.initials ?? true) : true,
    );
  useEffect(() => {
    if (!live.config) return;
    setKey(live.config.apiKey);
    setProject(live.config.projectId);
    setDatabase(live.config.databaseURL);
    setSite(live.config.siteURL);
  }, [live.config]);
  const action = async (fn: () => unknown) => {
    if (waiting) return;
    setWaiting(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setWaiting(false);
    }
  };
  const record = match ? live.records[match.id] : undefined;
  return (
    <>
      <Card>
        <Label large>Live score for parents</Label>
        <Label>{live.message}</Label>
        {!!error && <Label>{error}</Label>}
        <Label muted>
          Optional online publishing. Local scoring always works. Parents need
          only the website link.
        </Label>
      </Card>
      {live.updatedProject && (
        <Card>
          <Label large>Updated live-score connection</Label>
          <Label>
            The app now includes a different database connection. Switching
            preserves local matches and archives this device’s previous sharing
            settings. Any previously published online copies are not removed.
          </Label>
          <Button
            title="Use updated live-score connection"
            disabled={waiting}
            onPress={() => void action(live.useUpdatedProject)}
          />
        </Card>
      )}
      <Button
        title="Retry connection now"
        secondary
        disabled={waiting || !live.signedIn}
        onPress={() => void action(live.retry)}
      />
      <Card>
        <Label large>Firebase configuration</Label>
        <Label muted>
          One-time setup. Use Realtime Database and classic Hosting on Spark; no
          billing or Cloud Storage is needed.
        </Label>
        <Field
          label="Firebase project ID"
          value={projectId}
          onChange={setProject}
        />
        <Field
          label="Web app API key (public)"
          value={apiKey}
          onChange={setKey}
        />
        <Field
          label="Realtime Database URL"
          value={databaseURL}
          onChange={setDatabase}
        />
        <Field label="Parent website URL" value={siteURL} onChange={setSite} />
        <Button
          title="Save Firebase configuration"
          disabled={waiting}
          onPress={() =>
            void action(() =>
              live.configure({
                apiKey: apiKey.trim(),
                projectId: projectId.trim(),
                databaseURL: databaseURL.trim(),
                siteURL: siteURL.trim(),
              }),
            )
          }
        />
      </Card>
    </>
  );
}
