// One-time migration tool. Runs against the owner-controlled legacy checkout; never at NodeBB runtime.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from '../nodebb-plugin-mpn-docs/node_modules/yaml/dist/index.js';
const source = path.resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Usage: node scripts/import-landing.mjs /path/to/mpn-web');
const { LOCALES, textsFor, shotDir } = await import(pathToFileURL(path.join(source,'src/lib/locales.ts')));
const root=path.resolve(import.meta.dirname,'..','landing');
const srcDocs=path.join(source,'src/content/docs');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const files=new Set();
const known=new Set(LOCALES.map(l=>l.key==='root'?'en':l.key));
function route(href,locale) {
 if (!href.startsWith('/')) return href;
 const [pathname,anchor]=href.split('#');
 const parts=pathname.split('/').filter(Boolean);
 if(known.has(parts[0])) parts.shift();
 let slug=parts.join('/')||'intro';
 if(!/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(slug))throw new Error('Unexpected link '+href);
 const local=path.join(srcDocs,locale==='en'?'':locale,slug);
 const found=['.md','.mdx','/index.md','/index.mdx'].some(s=>fs.existsSync(local+s));
 if(!found) throw new Error('Missing docs target '+locale+'/'+slug);
 return '__MPN_BASE__/docs/'+locale+'/'+slug+(anchor?'#'+anchor:'');
}
for (const l of LOCALES) {
 const locale=l.key==='root'?'en':l.key;
 const p=path.join(srcDocs,l.key==='root'?'':l.key,'index.mdx');
 const sourceText=fs.readFileSync(p,'utf8');
 const m=/^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(sourceText);
 const fm=YAML.parse(m[1]);
 let body=sourceText.slice(m[0].length).replace(/^import .*;\s*$/m,'').trim();
 let gallery=[];
 body=body.replace(/<Tabs>([\s\S]*?)<\/Tabs>/,(_all,tabs)=>{
  for(const t of tabs.matchAll(/<TabItem label="([^"]+)">\s*!\[([^\]]+)\]\([^)]*assets\/screenshots\/([^\s)]+)\)\s*<\/TabItem>/g)){
   const [,label,alt,asset]=t;
   if(!/^[\w-]+\/[\w.-]+\.(png|webp|jpe?g)$/i.test(asset)||asset.includes('..')||!fs.existsSync(path.join(source,'src/assets/screenshots',asset))) throw new Error('Bad image '+asset);
   files.add(asset);gallery.push({label,alt,asset});
  }
  if(gallery.length!==12)throw new Error('Unexpected gallery size '+locale+': '+gallery.length);
  const list=gallery.map((g,i)=>'<li class="tab"><button type="button" id="mpn-shot-tab-'+i+'" role="tab" aria-selected="'+(i===0)+'" aria-controls="mpn-shot-panel-'+i+'" tabindex="'+(i===0?'0':'-1')+'">'+g.label+'</button></li>').join('');
  const panels=gallery.map((g,i)=>'<div id="mpn-shot-panel-'+i+'" role="tabpanel" aria-labelledby="mpn-shot-tab-'+i+'"'+(i?' hidden':'')+'><img '+(i?'data-mpn-src':'src')+'="__MPN_BASE__/docs-assets/'+esc(g.asset)+'" alt="'+g.alt.replace(/"/g,'&quot;')+'" loading="lazy" decoding="async"></div>').join('');
  return '<div class="lp-gallery"><div class="tablist-wrapper"><ul role="tablist">'+list+'</ul></div>'+panels+'</div>';
 });
 body=body.replace(/href="(\/[^"]*)"/g,(_,href)=>'href="'+route(href,locale)+'"');
 if(/<(?:script|iframe|Tabs|TabItem)\b|\bon[a-z]+\s*=|javascript:/i.test(body))throw new Error('Unexpected active content '+locale);
 const monitor=shotDir(l.lang)+'/monitor.png';
 files.add(monitor);
 const data={locale,lang:l.lang,label:l.label,title:fm.hero.title,tagline:fm.hero.tagline,description:fm.description,actions:fm.hero.actions.map(a=>({...a,link:route(a.link,locale)})),texts:textsFor(l.lang),monitor,body};
 fs.writeFileSync(path.join(root,locale+'.json'),JSON.stringify(data,null,2)+'\n');
}
fs.writeFileSync(path.join(root,'assets.json'),JSON.stringify([...files].sort(),null,2)+'\n');
console.log('Imported '+LOCALES.length+' landing translations and '+files.size+' screenshot paths');
