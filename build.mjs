import {readFile, writeFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
const [source='official',out='dist']=process.argv.slice(2);
const old='https://goldy-apps.github.io';
const pages=['index.html','privacy/index.html','terms/index.html','security/index.html','ip/index.html'];
const styles=['brand-site.css','website-layout.css','ip/ip.css','ip/ip.js'];
const publicRoutes=new Set(['/','/privacy/','/terms/','/security/','/ip/']);
const localAssets=new Set(styles.map(x=>'/'+x));
async function save(file,content){const dest=path.join(out,file);await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,content)}
for(const file of styles)await save(file,await readFile(path.join(source,file),'utf8'));
for(const file of pages){
  let html=await readFile(path.join(source,file),'utf8');
  const hasGem=html.includes('href="/gem/"');
  const prefix=file==='index.html'?'./':'../';
  // Never execute the account/onboarding shell or website worker on a new origin.
  html=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*\brel=["']manifest["'][^>]*>/gi,'');
  html=html.replace(/\s(?:src|href)=["'](\/[^"']*)["']/gi,(attr,url)=>{
    if(url.startsWith('//'))throw Error('Protocol-relative external link: '+url);
    const name=url.split(/[?#]/)[0],local=localAssets.has(name)||publicRoutes.has(name);
    const dest=local?prefix+url.slice(1):old+url;
    return attr.replace(url,dest);
  });
  // Gem is an internal module of the existing official site, not a second account origin.
  if(hasGem&&!html.includes('href="'+old+'/gem/"'))throw Error('Missing canonical Gem UI link in '+file);
  html=html.replace('</head>',`<link rel="stylesheet" href="${prefix}public-mirror.css"><script defer src="${prefix}public-mirror.js"></script>${file==='ip/index.html'?'<script defer src="../ip/ip.js"></script>':''}</head>`);
  html=html.replace('</header>','<div class="mirror-tools"><button type="button" id="mirror-lang">English</button></div></header>');
  // Keep the complete published policy and public IP content. Refuse new unexpected executable embeds.
  if(/<iframe\b|<object\b|<embed\b|\son[a-z]+\s*=|javascript\s*:/i.test(html))throw Error('Unexpected executable content in '+file);
  if(/(?:href|src)=["']\/(?!\/)/i.test(html))throw Error('Unexpected root-relative link in '+file);
  if(!html.includes('Goldy Apps')||!html.includes('goldyyangapps@gmail.com'))throw Error('Missing official brand/contact in '+file);
  await save(file,html);
}
await save('public-mirror.js',`(()=>{'use strict';let lang='zh';try{lang=localStorage.getItem('goldy.public.website.language')==='en'?'en':'zh'}catch{}const q=new URLSearchParams(location.search).get('lang');if(q==='zh'||q==='en')lang=q;const button=document.getElementById('mirror-lang');function apply(){document.documentElement.lang=lang==='en'?'en':'zh-CN';document.querySelectorAll('[data-zh][data-en]').forEach(e=>{e.textContent=e.dataset[lang]});if(button)button.textContent=lang==='en'?'中文':'English'}if(button)button.addEventListener('click',()=>{lang=lang==='en'?'zh':'en';try{localStorage.setItem('goldy.public.website.language',lang)}catch{}apply()});apply()})();`);
await save('public-mirror.css',`body>header{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;gap:8px;max-width:780px;margin:auto}.mirror-tools{display:flex;align-items:center}.mirror-tools button{color:#79521e;background:#fff;border:1px solid #b48127;border-radius:9px;padding:7px 14px;font:inherit;cursor:pointer}.website-home-series{max-width:780px;margin:0 auto;padding:12px}.website-app-grid .drive-shortcut{overflow:hidden;position:relative;border:1px solid #e8ddc8;border-radius:12px;background:#fff;display:flex!important;flex-direction:column}.website-app-grid .drive-shortcut-cover{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}.website-app-grid .drive-shortcut-cover img{display:block;width:100%;height:100%;max-width:100%;object-fit:contain!important}.website-app-grid .drive-shortcut-label{position:static!important;display:flex;flex:none}.website-app-grid .drive-shortcut-name{white-space:normal!important;overflow-wrap:anywhere}#app{overflow-wrap:anywhere}.website-footer a{color:inherit}#nav{padding-bottom:max(6px,env(safe-area-inset-bottom))!important}#nav a{min-width:0;text-align:center}`);
await save('.nojekyll','');
console.log('Built 5 official public pages; app/account links remain at original origin.');
