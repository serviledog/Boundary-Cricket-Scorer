import { directoryLink } from "./directories";
import { ParentLink } from "./ParentLink";
import React, { useState } from "react";
import { AppTextInput as TextInput } from "./Typography";
import { SurfaceView as View } from "./Surface";
import { Button, Card, Label, useColors, ui } from "./ui";
import { useLivePublishing } from "./useLivePublishing";
export function AccountPanel({
  live,
  initialMode = "login",
  onDirectory,
}: {
  live: ReturnType<typeof useLivePublishing>;
  initialMode?: "login" | "signup";
  onDirectory?: () => void;
}) {
  const c = useColors(),
    [mode, setMode] = useState(initialMode),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const action = async (fn: () => Promise<unknown>, success = "") => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await fn();
      setPassword("");
      setConfirm("");
      setMessage(success);
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Could not connect. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Card>
        <Label large>Boundary account</Label>
        <Label muted>
          Offline scoring stays free. Live publishing uses your verified
          account.
        </Label>
        {!!message && <Label>{message}</Label>}
        {live.signedIn ? (
          <>
            <Label>{live.account?.email || "Logged in"}</Label>
            <Label>
              {live.account?.verified
                ? "Email verified"
                : "Email verification pending"}
            </Label>
            {!live.account?.verified && (
              <Button
                title="Send verification email"
                secondary
                disabled={busy || live.restoring}
                onPress={() =>
                  void action(
                    live.sendVerification,
                    "Verification email sent. Check your inbox and spam folder.",
                  )
                }
              />
            )}
            <Button
              title="Refresh account status"
              disabled={busy || live.restoring}
              onPress={() =>
                void action(live.refreshAccount, "Account status refreshed.")
              }
            />
            <Button
              title="Log out"
              secondary
              disabled={busy || live.restoring}
              onPress={() => void action(live.signOut)}
            />
            <Label muted>
              {live.hasSavedLogin
                ? "You’ll be logged in automatically on this device. Log out to stop automatic login. Your password is not saved."
                : "Logged in for this session. Automatic login could not be saved on this device."}
            </Label>
          </>
        ) : (
          <>
            <View style={ui.row}>
              <View style={{ flex: 1 }}>
                <Button
                  title="Log in"
                  secondary={mode !== "login"}
                  onPress={() => {
                    setMode("login");
                    setMessage("");
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title="Sign up"
                  secondary={mode !== "signup"}
                  onPress={() => {
                    setMode("signup");
                    setMessage("");
                  }}
                />
              </View>
            </View>
            {live.hasSavedLogin && (
              <Button
                title="Log in automatically"
                disabled={busy || live.restoring}
                onPress={() => void action(live.restoreLogin)}
              />
            )}
            <Label>Email</Label>
            <TextInput
              accessibilityLabel="Account email"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
              style={{
                color: c.ink,
                borderWidth: 1,
                borderColor: c.line,
                borderRadius: 10,
                padding: 12,
                minHeight: 48,
              }}
            />
            <Label>Password</Label>
            <TextInput
              accessibilityLabel="Account password"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              value={password}
              onChangeText={setPassword}
              style={{
                color: c.ink,
                borderWidth: 1,
                borderColor: c.line,
                borderRadius: 10,
                padding: 12,
                minHeight: 48,
              }}
            />
            {mode === "signup" && (
              <>
                <Label>Confirm password</Label>
                <TextInput
                  accessibilityLabel="Confirm account password"
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={confirm}
                  onChangeText={setConfirm}
                  style={{
                    color: c.ink,
                    borderWidth: 1,
                    borderColor: c.line,
                    borderRadius: 10,
                    padding: 12,
                    minHeight: 48,
                  }}
                />
              </>
            )}
            <Button
              title={
                busy
                  ? "Connecting…"
                  : mode === "signup"
                    ? "Create account"
                    : "Log in to account"
              }
              disabled={busy || live.restoring}
              onPress={() =>
                void action(
                  async () => {
                    if (mode === "signup") {
                      if (password !== confirm)
                        throw Error("The passwords do not match.");
                      await live.signUp(email.trim(), password);
                    } else await live.signIn(email.trim(), password);
                  },
                  mode === "signup"
                    ? "Account created. Verify the email link, then refresh account status."
                    : "Logged in.",
                )
              }
            />
            <Label muted>
              We’ll keep you logged in securely on this device. You can log out
              at any time.
            </Label>
            <Button
              title="Forgot password"
              secondary
              disabled={busy || live.restoring}
              onPress={() =>
                void action(
                  () => live.resetPassword(email.trim()),
                  "If an account exists for that email, a password-reset link has been sent.",
                )
              }
            />
          </>
        )}
      </Card>
      {live.signedIn && (
        <Card>
          <Label large>Your permanent scorer code</Label>
          {live.directoryProfile && live.config ? (
            <>
              <Label>{live.directoryProfile.code.toUpperCase()}</Label>
              <ParentLink
                url={directoryLink(
                  live.config.siteURL,
                  live.directoryProfile.code,
                )}
              />
            </>
          ) : (
            <Label>
              {live.directoryError || "Reserving your permanent scorer code…"}
            </Label>
          )}
          {onDirectory && (
            <Button
              title="School & scorer links"
              secondary
              onPress={onDirectory}
            />
          )}
        </Card>
      )}
      <Card>
        <Label large>Premium · annual plan</Label>
        <Label>
          {live.account?.source === "annual"
            ? `Active until ${new Date(live.account.expiresAt!).toLocaleDateString()}`
            : "Complimentary during the trial"}
        </Label>
        <Label muted>
          Live publishing, all three styles and all accent colours.
          Complimentary while we test Premium. No payment details required.
        </Label>
        {live.signedIn && (
          <Label>
            {live.account?.premium
              ? "Live publishing enabled"
              : !live.account?.verified
                ? "Verify your email to enable complimentary live publishing."
                : "Live publishing is awaiting account access."}
          </Label>
        )}
      </Card>
    </>
  );
}
