import { Library, serializeRosterFile } from './rosters';
import { chooseTextFile, downloadText, shareTextFile } from './browserFiles';
export const chooseRosterFile=()=>chooseTextFile(2_000_000);
export async function exportRosterFile(library:Library):Promise<string|null>{return downloadText(serializeRosterFile(library),`Boundary-rosters-${Date.now()}.json`);}
export async function shareRosterFile(library:Library){await shareTextFile(serializeRosterFile(library),'Boundary-rosters.json');}
