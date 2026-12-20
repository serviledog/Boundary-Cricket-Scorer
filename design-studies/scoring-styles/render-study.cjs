const { chromium } = require('/home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const path = require('node:path');
(async()=>{
  const browser = await chromium.launch({ executablePath:'/usr/bin/google-chrome-stable',headless:true,args:['--no-sandbox','--disable-dev-shm-usage'] });
  const page = await browser.newPage({viewport:{width:736,height:1000},deviceScaleFactor:2});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('file://'+path.join(__dirname,'preview.html'));
  const frame=page.frames().find(f=>f.parentFrame());
  await frame.waitForSelector('.bc-phone');
  await page.waitForTimeout(1800);
  const out=[];
  const names=['linework-dark','linework-light','scoreboard-dark','scoreboard-light','field-pad-dark','field-pad-light'];
  for(let i=0;i<6;i++){
    await frame.evaluate((index)=>{
      document.querySelectorAll('#boundary-style-study > section').forEach((s,j)=>s.hidden=j!==index);
    },i);
    const phone=frame.locator('.bc-phone').nth(i);
    out.push(await phone.evaluate(el=>{
      const box=el.getBoundingClientRect();
      const checks=[...el.querySelectorAll('button')].map(b=>({label:b.getAttribute('aria-label')||b.textContent,rect:b.getBoundingClientRect()}));
      return {name:el.getAttribute('aria-label'),width:box.width,height:box.height,scrollWidth:el.scrollWidth,scrollHeight:el.scrollHeight,icons:el.querySelectorAll('svg').length,
        overlaps:checks.filter((a,j)=>checks.some((b,k)=>j<k&&a.rect.left<b.rect.right&&a.rect.right>b.rect.left&&a.rect.top<b.rect.bottom&&a.rect.bottom>b.rect.top)).map(b=>b.label),
        bounds:[...el.querySelectorAll('.bc-hero,.bc-batters,.bc-player-pair,.bc-bowler,.bc-over,.bc-entry,.bc-nav')].map(n=>({class:n.className,top:n.getBoundingClientRect().top-box.top,bottom:n.getBoundingClientRect().bottom-box.top})),
        clipped:[...el.querySelectorAll('button,span,strong')].filter(n=>n.scrollWidth>n.clientWidth+1&&n.clientWidth>0).map(n=>n.textContent)
      };
    }));
    await phone.screenshot({path:path.join(__dirname,names[i]+'.png')});
  }
  await page.setViewportSize({width:320,height:950});
  const narrow=[];
  for(let i=0;i<6;i++){
    await frame.evaluate(index=>document.querySelectorAll('#boundary-style-study > section').forEach((s,j)=>s.hidden=j!==index),i);
    const phone=frame.locator('.bc-phone').nth(i);
    narrow.push(await phone.evaluate(el=>{
      const entry=el.querySelector('.bc-entry').getBoundingClientRect();
      const nav=el.querySelector('.bc-nav').getBoundingClientRect();
      const overflow=[...el.querySelectorAll('button,span,strong')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+1).map(n=>n.textContent);
      return {name:el.getAttribute('aria-label'),width:el.getBoundingClientRect().width,horizontalOverflow:el.scrollWidth>el.clientWidth,actionsBeforeNav:entry.bottom<=nav.top,clipped:overflow};
    }));
    await phone.screenshot({path:path.join(__dirname,names[i]+'-narrow.png')});
  }
  await page.setViewportSize({width:736,height:1000});
  const active=frame.locator('.bc-phone').nth(5);
  await active.locator('.bc-run').nth(2).click();
  const feedback=await active.locator('.bc-feedback').textContent();
  if(feedback!=='Preview: 2 runs')throw new Error('Preview feedback failed');
  if(errors.length||narrow.some(n=>n.horizontalOverflow||!n.actionsBeforeNav||n.clipped.length)||out.some(v=>v.overlaps.length||v.clipped.length))throw new Error('Render validation failed: '+JSON.stringify({errors,narrow,out}));
  console.log(JSON.stringify({errors,variants:out,narrow,interaction:feedback},null,2));
  await browser.close();
})();
