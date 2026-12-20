import * as Documents from "expo-document-picker";
import * as Files from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Library, serializeRosterFile } from "./rosters";
const fileName = () =>
  `Boundary-rosters-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
export async function chooseRosterFile(): Promise<string | null> {
  const picked = await Documents.getDocumentAsync({
    type: "*/*",
    multiple: false,
    copyToCacheDirectory: true,
  });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  const info = await Files.getInfoAsync(asset.uri);
  if (!info.exists || info.isDirectory)
    throw Error("Choose a roster JSON file.");
  if ((asset.size ?? info.size) > 2_000_000)
    throw Error("Roster file is too large (maximum 2 MB).");
  return Files.readAsStringAsync(asset.uri);
}
export async function exportRosterFile(
  library: Library,
): Promise<string | null> {
  const text = serializeRosterFile(library);
  const permission =
    await Files.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permission.granted) return null;
  const uri = await Files.StorageAccessFramework.createFileAsync(
    permission.directoryUri,
    fileName(),
    "application/json",
  );
  await Files.writeAsStringAsync(uri, text);
  return uri;
}
export async function shareRosterFile(library: Library): Promise<void> {
  if (!(await Sharing.isAvailableAsync()))
    throw Error("File sharing is unavailable. Use Export roster file instead.");
  if (!Files.cacheDirectory) throw Error("Local file storage is unavailable.");
  const file = Files.cacheDirectory + "Boundary-rosters.json";
  await Files.writeAsStringAsync(file, serializeRosterFile(library));
  await Sharing.shareAsync(file, {
    mimeType: "application/json",
    dialogTitle: "Share Boundary roster list",
    UTI: "public.json",
  });
}
