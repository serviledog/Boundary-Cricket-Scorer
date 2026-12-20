import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
const out = 'firebase/public/app';
const staging = 'artifacts/web-export';
const result = spawnSync(process.execPath, ['node_modules/expo/bin/cli', 'export', '--platform', 'web', '--output-dir', staging], {
  stdio: 'inherit', env: { ...process.env, BOUNDARY_WEB_EXPORT: '1', EXPO_PUBLIC_BOUNDARY_DEVELOPMENT: '0' },
});
if (result.status !== 0) process.exit(result.status || 1);
function files(dir) { return readdirSync(dir).flatMap(n => { const p=join(dir,n); return statSync(p).isDirectory()?files(p):[p]; }); }
rmSync(out, { recursive: true, force: true });
for (const file of files(staging)) { const target=join(out,relative(staging,file)); mkdirSync(join(target,'..'),{recursive:true}); copyFileSync(file,target); }
mkdirSync(join(out,'icons'),{recursive:true});
// Supplied square artwork; use Pillow once to prepare the install icon sizes.
const python = process.env.PYTHON || '/home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3';
const icons=spawnSync(python,['-c',`from PIL import Image
im=Image.open('assets/branding/app-logo-v2.png').convert('RGBA')
for size in (180,192,512):
 bg=Image.new('RGBA',(size,size),'#101923')
 logo=im.copy(); logo.thumbnail((int(size*.82),int(size*.82)))
 bg.alpha_composite(logo,((size-logo.width)//2,(size-logo.height)//2))
 bg.convert('RGB').save('firebase/public/app/icons/icon-%d.png'%size)
`],{stdio:'inherit'});
if (icons.status !== 0) process.exit(1);
copyFileSync('web/manifest.webmanifest',join(out,'manifest.webmanifest'));
let html=readFileSync(join(out,'index.html'),'utf8');
html=html.replace('</head>',`<link rel="manifest" href="/app/manifest.webmanifest"><link rel="apple-touch-icon" href="/app/icons/icon-180.png"><meta name="theme-color" content="#101923"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Boundary"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><style>html,body{height:100%;height:100dvh}#root{min-height:0}button,input{font:inherit}</style></head>`);
writeFileSync(join(out,'index.html'),html);
const list=files(out).map(p=>'/app/'+relative(out,p).replaceAll('\\','/')).sort();
const hash=createHash('sha256');
for(const url of list) hash.update(readFileSync('firebase/public'+url));
const version=hash.digest('hex').slice(0,16);
writeFileSync(join(out,'sw.js'),readFileSync('web/sw.js','utf8').replace('__VERSION__',version).replace('__PRECACHE__',JSON.stringify(list)));
writeFileSync('artifacts/WEB-BUILD.txt',`Boundary Cricket ${JSON.parse(readFileSync('app.json')).expo.version}\nOffline web build: ${version}\nInstall URL: https://boundary-cricket-scorer.web.app/app/\nBuilt: ${new Date().toISOString()}\n`);
console.log(`Offline web app built: ${out} (${list.length} files; ${version}).`);
