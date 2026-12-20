import { directoryPosterHTML } from "./directoryPoster";
import { Share } from "react-native";
import * as Documents from "expo-document-picker";
import * as Files from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Print from "expo-print";
import { Backup, serializeBackup } from "./backups";
import { matchSummary, reportHTML, ballReportHTML, reportFileName } from "./reports";
const activeEvents = (backup: Backup) =>
  backup.matches[0].events.filter((e) => !e.undone).map((e) => e.event);
export async function chooseBackupFile(): Promise<string | null> {
  const picked = await Documents.getDocumentAsync({
    type: "*/*",
    multiple: false,
    copyToCacheDirectory: true,
  });
  if (picked.canceled) return null;
  const asset = picked.assets[0],
    info = await Files.getInfoAsync(asset.uri);
  if (!info.exists || info.isDirectory)
    throw Error("Choose a Boundary backup JSON file.");
  if ((asset.size ?? info.size) > 25_000_000)
    throw Error("Backup exceeds 25 MB.");
  return Files.readAsStringAsync(asset.uri);
}
export async function exportBackupFile(
  backup: Backup,
  share = false,
): Promise<boolean> {
  const text = serializeBackup(backup),
    fileName = `Boundary-${backup.scope}-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  if (share) {
    if (!Files.cacheDirectory || !(await Sharing.isAvailableAsync()))
      throw Error("File sharing is unavailable. Use Export instead.");
    const file = Files.cacheDirectory + `Boundary-${backup.scope}-backup.json`;
    await Files.writeAsStringAsync(file, text);
    await Sharing.shareAsync(file, {
      mimeType: "application/json",
      dialogTitle: "Share Boundary backup",
      UTI: "public.json",
    });
    return true;
  }
  const permission =
    await Files.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permission.granted) return false;
  const uri = await Files.StorageAccessFramework.createFileAsync(
    permission.directoryUri,
    fileName,
    "application/json",
  );
  await Files.writeAsStringAsync(uri, text);
  return true;
}
export async function shareSummaryText(backup: Backup): Promise<void> {
  if (backup.matches.length !== 1) throw Error("Choose one match.");
  await Share.share({
    message: matchSummary(backup.matches[0].match, activeEvents(backup)),
    title: "Match summary",
  });
}
export async function shareScorePDF(
  backup: Backup,
  summary = false,
  balls = false,
): Promise<void> {
  if (backup.matches.length !== 1) throw Error("Choose one match.");
  if (!(await Sharing.isAvailableAsync()))
    throw Error("File sharing is unavailable.");
  const result = await Print.printToFileAsync({
    html: balls
      ? ballReportHTML(backup.matches[0].match, activeEvents(backup))
      : reportHTML(backup.matches[0].match, activeEvents(backup), summary),
    width: 595,
    height: 842,
  });
  if (!Files.cacheDirectory) throw Error("Local file storage is unavailable.");
  // Named after the match so recipients can tell shared reports apart.
  const uri =
    Files.cacheDirectory +
    reportFileName(
      backup.matches[0].match,
      balls ? "ball-by-ball" : summary ? "summary" : "scorecard",
    );
  try {
    await Files.deleteAsync(uri, { idempotent: true });
    await Files.copyAsync({ from: result.uri, to: uri });
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: balls
        ? "Share ball-by-ball report"
        : summary
          ? "Share match summary"
          : "Share full scorecard",
      UTI: "com.adobe.pdf",
    });
  } finally {
    await Files.deleteAsync(result.uri, { idempotent: true });
  }
}

export async function shareDirectoryPoster(
  code: string,
  png: string,
  format: "pdf" | "png",
) {
  if (!(await Sharing.isAvailableAsync()) || !Files.cacheDirectory)
    throw Error("File sharing is unavailable.");
  const uri =
    Files.cacheDirectory + `Boundary-${code.toUpperCase()}-poster.${format}`;
  let temporary: string | undefined;
  try {
    if (format === "pdf") {
      const result = await Print.printToFileAsync({
        html: directoryPosterHTML(png),
        width: 595,
        height: 842,
      });
      temporary = result.uri;
      await Files.copyAsync({ from: result.uri, to: uri });
    } else
      await Files.writeAsStringAsync(uri, png, {
        encoding: Files.EncodingType.Base64,
      });
    await Sharing.shareAsync(uri, {
      mimeType: format === "pdf" ? "application/pdf" : "image/png",
      dialogTitle: "Share Boundary Cricket poster",
      UTI: format === "pdf" ? "com.adobe.pdf" : "public.png",
    });
  } finally {
    if (temporary) await Files.deleteAsync(temporary, { idempotent: true });
    await Files.deleteAsync(uri, { idempotent: true });
  }
}
