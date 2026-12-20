/** Browser file adapters: keep backups portable between Android and iPhone. */
export function downloadText(text: string, name: string, type = 'application/json'): string {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);return name;
}
export function chooseTextFile(max: number): Promise<string | null> {
  return new Promise((resolve,reject)=>{
    const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.style.display='none';document.body.append(input);
    const clean=()=>input.remove();
    input.oncancel=()=>{clean();resolve(null);};
    input.onchange=async()=>{
      const file=input.files?.[0];clean();
      if(!file){resolve(null);return;}
      if(file.size>max){reject(Error(`File is too large (maximum ${max/1000000} MB).`));return;}
      try{resolve(await file.text());}catch(e){reject(e);}
    };input.click();
  });
}
export async function shareTextFile(text: string, name: string) {
  const file=new File([text],name,{type:'application/json'});
  if(navigator.canShare?.({files:[file]})) {
    try{await navigator.share({files:[file]});}catch(e){if((e as Error).name!=='AbortError')throw e;}
  } else downloadText(text,name);
}
export function printHTML(html: string) {
  const tab=window.open('','_blank');
  if(!tab)throw Error('Allow pop-up windows to open the printable report.');
  tab.document.open();tab.document.write(html);tab.document.close();
  tab.addEventListener('load',()=>tab.print(),{once:true});
  // Safari users can use Share → Print → Save to Files if automatic print is suppressed.
}
