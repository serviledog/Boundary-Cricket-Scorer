const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,webkit}=require('/home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve('firebase/public');
const config=require('../firebase.json');
const csp=config.hosting.headers.find(h=>h.source==='/app/**').headers[0].value;
const mime={'.html':'text/html','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json','.json':'application/json','.wasm':'application/wasm'};
let nextVersion=false;
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  let file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
  if(!fs.existsSync(file)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  if(url.pathname.startsWith('/app/'))res.setHeader('Content-Security-Policy',csp);
  res.setHeader('Cache-Control','no-store');
  if(nextVersion && url.pathname==='/app/sw.js'){res.end(fs.readFileSync(file,'utf8').replace(/boundary-app-([a-f0-9]+)/,'boundary-app-$1-qa-update'));return;}
  fs.createReadStream(file).pipe(res);
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin=`http://127.0.0.1:${server.address().port}`;
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome-stable',headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  try{
    const errors=[];const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/app/');
    await page.getByRole('status').filter({hasText:'Offline ready'}).waitFor();
    await page.getByRole('button',{name:'Install / help',exact:true}).click();
    await page.getByRole('alertdialog',{name:'Boundary on iPhone'}).waitFor();
    await page.getByRole('button',{name:'OK',exact:true}).click();
    assert.equal(await page.evaluate(()=>document.querySelector('link[rel=manifest]').getAttribute('href')),'/app/manifest.webmanifest');
    assert.equal(await page.evaluate(()=>localStorage.getItem('boundary-web-db:boundary.db')?.includes('developmentTrialDataLoaded')??false),false);
    // Seed only a fictional local fixture; all subsequent scoring uses the actual UI.
    const match=require('../.local-build-tools/native-live-fixture.cjs').match;
    await page.evaluate(match=>{
      const preferences={lastMatch:match.id,display:{style:'linework',theme:'light',accent:'teal',zero:true,scoreScale:1,menuScale:1}};
      const events=[{type:'open',striker:'a1',nonStriker:'a2',bowler:'b1'},...[1,4,0].map(runs=>({type:'ball',kind:'run',runs,boundary:runs===4}))];
      localStorage.setItem('boundary-web-db:boundary.db',JSON.stringify({matches:[{id:match.id,data:JSON.stringify(match)}],events:events.map((e,i)=>({id:i+1,match_id:match.id,data:JSON.stringify(e),undone:0})),preferences:Object.entries(preferences).map(([key,value])=>({key,data:JSON.stringify(value)}))}));
    },match);
    await page.reload();await page.getByRole('button',{name:'Edit deliveries',exact:true}).waitFor();
    await context.setOffline(true);
    await page.getByRole('status').filter({hasText:'Offline · scoring available'}).waitFor();
    await page.getByRole('button',{name:'2 runs',exact:true}).click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('boundary-web-db:boundary.db')).events.length===5);
    const data=await page.evaluate(()=>localStorage.getItem('boundary-web-db:boundary.db'));
    assert.equal(JSON.parse(JSON.parse(data).events.at(-1).data).runs,2);
    await page.reload();await page.getByRole('button',{name:'Edit deliveries',exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('boundary-web-db:boundary.db')),data);
    await page.getByRole('button',{name:'Undo last delivery',exact:true}).click();
    // Depending on screen, Undo may ask for confirmation.
    if(await page.getByRole('alertdialog').count()) {
      const buttons=page.getByRole('alertdialog').getByRole('button');
      await buttons.last().click();
    }
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('boundary-web-db:boundary.db')).events.at(-1).undone===1);
    await page.screenshot({path:'artifacts/Web-iPhone-offline.png'});
    // Reopen in a new tab with the network still disabled.
    await page.close();const reopened=await context.newPage();await reopened.goto(origin+'/app/');
    await reopened.getByRole('button',{name:'Edit deliveries',exact:true}).waitFor();
    assert.equal(await reopened.evaluate(()=>JSON.parse(localStorage.getItem('boundary-web-db:boundary.db')).events.at(-1).undone),1);
    await context.setOffline(false);
    await reopened.getByRole('status').filter({hasText:'Offline ready'}).waitFor();
    // Download and reimport a real portable backup while offline.
    await context.setOffline(true);
    await reopened.getByRole('button',{name:'Menu',exact:true}).click();
    await reopened.getByRole('button',{name:/Backup & restore/}).click();
    const downloadPromise=reopened.waitForEvent('download');
    await reopened.getByRole('button',{name:'Export full backup',exact:true}).click();
    const download=await downloadPromise;
    const downloaded=await download.path();
    const backup=JSON.parse(fs.readFileSync(downloaded,'utf8'));
    assert.equal(backup.format,'boundary-school-backup');
    assert.equal(backup.matches[0].match.id,match.id);
    await reopened.getByRole('alertdialog').getByRole('button',{name:'OK',exact:true}).click();
    const chooserPromise=reopened.waitForEvent('filechooser');
    await reopened.getByRole('button',{name:'Choose backup file',exact:true}).click();
    await (await chooserPromise).setFiles({name:'Boundary-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
    await reopened.getByText('Restore preview',{exact:true}).waitFor();
    await reopened.getByRole('dialog').getByRole('button',{name:'Back',exact:true}).click();
    await reopened.getByRole('dialog').getByRole('button',{name:'Back',exact:true}).click();
    // New versions wait for an explicit update, keeping the scoring session intact.
    await context.setOffline(false);nextVersion=true;
    await reopened.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration('/app/');await reg.update();});
    await reopened.getByRole('button',{name:'Update',exact:true}).waitFor();
    const beforeUpdate=await reopened.evaluate(()=>localStorage.getItem('boundary-web-db:boundary.db'));
    await reopened.getByRole('button',{name:'Update',exact:true}).click();
    await reopened.getByRole('alertdialog').getByRole('button',{name:'Update now',exact:true}).click();
    await reopened.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
    await reopened.getByRole('button',{name:'Edit deliveries',exact:true}).waitFor();
    assert.equal(await reopened.evaluate(()=>localStorage.getItem('boundary-web-db:boundary.db')),beforeUpdate);
    await context.setOffline(true);await reopened.reload();
    await reopened.getByRole('button',{name:'Edit deliveries',exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS: installed shell, CSP, help dialog, offline delivery, durable reload, undo, offline tab reopen, backup download/import, safe update and reconnect.');
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
