import { Alert } from 'react-native';

// React Native Web's Alert is a no-op. Keep the existing app's confirmations
// (wickets, edits, deletes) accessible and functional in an installed web app.
Alert.alert = (title, message, buttons = [{ text: 'OK' }], options) => {
  const shade = document.createElement('div');
  shade.style.cssText='position:fixed;inset:0;background:#0009;z-index:100000;display:flex;align-items:center;justify-content:center;padding:20px';
  const box=document.createElement('div');
  box.setAttribute('role','alertdialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);
  box.style.cssText='background:#172532;color:#fff;border:1px solid #91a4b5;border-radius:16px;padding:24px;max-width:420px;max-height:85dvh;overflow:auto;font:16px system-ui;box-shadow:0 8px 30px #0008';
  const heading=document.createElement('h2');heading.textContent=title;heading.style.cssText='margin:0 0 12px;font-size:21px';
  const text=document.createElement('p');text.textContent=message || '';text.style.cssText='white-space:pre-wrap;line-height:1.5';
  box.append(heading,text);
  const previous=document.activeElement as HTMLElement | null;
  const close=()=>{shade.remove();previous?.focus();};
  for(const action of buttons) {
    const button=document.createElement('button');button.textContent=action.text || 'OK';
    button.style.cssText=`display:block;width:100%;padding:13px;margin-top:10px;border-radius:8px;border:1px solid #8ba2b5;background:${action.style==='destructive'?'#9f2038':'#294957'};color:white;cursor:pointer`;
    button.onclick=()=>{close();action.onPress?.();};box.append(button);
  }
  const dismiss=()=>{if(options?.cancelable){close();options.onDismiss?.();}};
  shade.onclick=e=>{if(e.target===shade)dismiss();};
  shade.onkeydown=e=>{
    if(e.key==='Escape') dismiss();
    if(e.key==='Tab') {
      const all=Array.from(box.querySelectorAll('button'));
      const i=all.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault();all[(i+(e.shiftKey?-1:1)+all.length)%all.length]?.focus();
    }
  };
  shade.append(box);document.body.append(shade);box.querySelector('button')?.focus();
};

if ('serviceWorker' in navigator && location.pathname.startsWith('/app')) {
  const bar=document.createElement('div');
  bar.id='boundary-web-status';bar.style.cssText='flex:none;background:#101923;color:#d9e7ef;padding:5px 9px;padding-top:max(5px,env(safe-area-inset-top));font:12px system-ui;display:flex;align-items:center;gap:10px;z-index:1000';
  const status=document.createElement('span');status.setAttribute('role','status');status.style.flex='1';
  const help=document.createElement('button');help.textContent='Install / help';help.style.cssText='background:transparent;color:#80ddd0;border:1px solid #526977;border-radius:5px;padding:5px 8px;cursor:pointer';
  help.onclick=()=>Alert.alert('Boundary on iPhone',
    'In Safari, open Share → Add to Home Screen, then launch Boundary from its new icon. Keep this page open online until it says “Offline ready”.\n\nScoring and saved matches work offline. Live broadcasts and following need internet and resume while the app is open.\n\nUse one scoring window. Export backups regularly using the app’s Backup options. Website data can be removed by browser settings; Private Browsing is not suitable for storing matches. Android matches can be transferred using a backup file.');
  const update=document.createElement('button');update.textContent='Update';update.hidden=true;update.style.cssText=help.style.cssText;
  let ready=false, failed=false;
  const render=()=>{status.textContent=failed?'Offline setup failed — reconnect and reopen':!ready?'Preparing offline use — stay connected':navigator.onLine?'Offline ready · Live needs internet':'Offline · scoring available';};
  document.body.style.display='flex';document.body.style.flexDirection='column';
  bar.append(status,help,update);document.body.prepend(bar);render();
  window.addEventListener('online',render);window.addEventListener('offline',render);
  navigator.serviceWorker.register('/app/sw.js',{scope:'/app/',updateViaCache:'none'}).then(reg=>{
    const offer=()=>{update.hidden=!reg.waiting;};offer();
    update.onclick=()=>Alert.alert('Update Boundary?', 'Finish the current delivery first. Your saved matches will be kept. The app will reopen on the new version.',[
      {text:'Later',style:'cancel'}, {text:'Update now',onPress:()=>{
        navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
        reg.waiting?.postMessage({type:'ACTIVATE_UPDATE'});
      }},
    ]);
    reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',offer));
    return navigator.serviceWorker.ready;
  }).then(reg=>{
    const channel=new MessageChannel();channel.port1.onmessage=e=>{ready=!!e.data.ready;render();channel.port1.close();};
    reg.active?.postMessage({type:'OFFLINE_READY'},[channel.port2]);
    navigator.storage?.persist?.().catch(()=>{});
  }).catch(()=>{failed=true;render();});
}
