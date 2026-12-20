import { directoryPosterHTML } from './directoryPoster';
import { Backup, serializeBackup } from './backups';
import { matchSummary, reportHTML, ballReportHTML } from './reports';
import { chooseTextFile, downloadText, shareTextFile, printHTML } from './browserFiles';
const events=(b:Backup)=>b.matches[0].events.filter(e=>!e.undone).map(e=>e.event);
export const chooseBackupFile=()=>chooseTextFile(25_000_000);
export async function exportBackupFile(backup:Backup,share=false):Promise<boolean>{
  const name=`Boundary-${backup.scope}-backup-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;
  if(share)await shareTextFile(serializeBackup(backup),name);else downloadText(serializeBackup(backup),name);
  return true;
}
export async function shareSummaryText(backup:Backup){
  if(backup.matches.length!==1)throw Error('Choose one match.');
  const text=matchSummary(backup.matches[0].match,events(backup));
  if(navigator.share) {try{await navigator.share({title:'Match summary',text});}catch(e){if((e as Error).name!=='AbortError')throw e;}}
  else downloadText(text,'Boundary-match-summary.txt','text/plain');
}
export async function shareScorePDF(backup:Backup,summary=false,balls=false){
  if(backup.matches.length!==1)throw Error('Choose one match.');
  printHTML(balls?ballReportHTML(backup.matches[0].match,events(backup)):reportHTML(backup.matches[0].match,events(backup),summary));
}
export async function shareDirectoryPoster(code:string,png:string,format:'pdf'|'png'){
  if(format==='pdf')printHTML(directoryPosterHTML(png));
  else {
    const a=document.createElement('a');a.href=png.startsWith('data:')?png:`data:image/png;base64,${png}`;a.download=`Boundary-${code}-poster.png`;document.body.append(a);a.click();a.remove();
  }
}
