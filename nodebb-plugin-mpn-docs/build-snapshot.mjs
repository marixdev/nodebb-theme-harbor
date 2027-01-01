import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Marked } from 'marked';
import YAML from 'yaml';
import GithubSlugger from 'github-slugger';
import safe from './safe-html.js';
const locales = ['en','vi','zh','ja','ko','de','fr','es','pt-br','id','ru','tr','th','fil'];
const localeSet = new Set(locales);
const slugRE = /^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/;
const assets = new Set();
const [docsArg,panelArg,outArg] = process.argv.slice(2);
if (!docsArg || !panelArg || !outArg) throw new Error('usage: npm run snapshot -- <mpn-docs checkout> <mini-panel checkout> <new output directory>');
const sourceRoot=path.resolve(docsArg), panel=path.resolve(panelArg), out=path.resolve(outArg);
const docs=path.join(sourceRoot,'src/content/docs');
const revision = repo => execFileSync('git',['-C',repo,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const files = await fs.readdir(docs,{recursive:true});
const pages = [];
for (const name of files.sort()) {
  if (!/\.mdx?$/.test(name)) continue;
  const parts=name.split(path.sep);
  const locale = localeSet.has(parts[0]) ? parts.shift() : 'en';
  const slug=parts.join('/').replace(/\.mdx?$/,'').replace(/\/index$/,'');
  if (slug==='index') continue; // the landing page belongs to the Harbor theme, not the documentation.
  if (!slugRE.test(slug)) throw new Error(`Unexpected documentation slug: ${name}`);
  const source=await fs.readFile(path.join(docs,name),'utf8');
  const match=/^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source);
  if (!match) throw new Error(`Missing front matter: ${name}`);
  const meta=YAML.parse(match[1]);
  if (typeof meta.title!=='string' || meta.title.length>200) throw new Error(`Invalid title: ${name}`);
  let body=source.slice(match[0].length);
  if (name.endsWith('.mdx')) {
    if (slug!=='changelog') throw new Error(`Unsupported MDX document: ${name}`);
    const translated=locale==='pt-br'?'pt':locale;
    const changelog=locale==='en'?'CHANGELOG.md':`translations/CHANGELOG.${translated}.md`;
    body=body.replace(/^import Changelog from .*;\s*$/m,'').replace(/<Changelog lang="[a-zA-Z-]+"\s*\/>/,()=> '');
    if (/^\s*(?:import|export)\s/m.test(body) || /<Changelog\b/.test(body)) throw new Error(`Unsupported MDX content: ${name}`);
    body += '\n\n'+await fs.readFile(path.join(panel,changelog),'utf8');
  }
  pages.push({ name,locale,slug,title:meta.title,description:typeof meta.description==='string'?meta.description:'',body });
}
const routes = new Set(pages.map(p=>`${p.locale}/${p.slug}`));
const legacy = {};
for (const p of pages) legacy[(p.locale==='en'?'':'/'+p.locale)+'/'+p.slug]=`/docs/${p.locale}/${p.slug}`;
function link(href,page) {
  if (!href || href.startsWith('#') || /^(https?:|mailto:)/i.test(href)) return href;
  if (href.startsWith('//')) return '#';
  const [url,...hash]=href.split('#');
  const suffix=hash.length?'#'+hash.join('#'):'';
  let target;
  if (url.startsWith('/')) target=url.replace(/\/$/,'');
  else {
    const root=(page.locale==='en'?'':'/'+page.locale)+'/'+page.slug+'/';
    target=new URL(url,'https://mpanel.biz'+root).pathname.replace(/\/$/,'');
  }
  if (legacy[target]) return legacy[target]+suffix;
  const p=target.split('/').filter(Boolean);
  if (localeSet.has(p[0])) p.shift();
  if (routes.has('en/'+p.join('/'))) return '/docs/en/'+p.join('/')+suffix;
  return href;
}
function image(href,page) {
  if (typeof href !== 'string' || /^(?:https?:|\/\/|data:)/i.test(href)) return '';
  const resolved=path.resolve(path.dirname(path.join(docs,page.name)),href);
  const rel=path.relative(path.join(sourceRoot,'src/assets/screenshots'),resolved).split(path.sep).join('/');
  if (!/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\.(png|jpe?g|webp)$/i.test(rel) || rel.includes('..')) throw new Error(`Unsafe image path: ${page.name}: ${href}`);
  assets.add(rel);
  return '/docs-assets/'+rel;
}
function admonitions(body) {
  let fenced=false, block=false;
  return body.split('\n').map(line=>{
    if (/^\s*(?:```|~~~)/.test(line)) { fenced=!fenced; return line; }
    if (fenced) return line;
    const opening=/^:::(note|tip|caution|danger)(?:\[(.*)\])?\s*$/.exec(line);
    if (opening) { block=true; return `> **${opening[2]||opening[1]}**`; }
    if (block && /^:::\s*$/.test(line)) { block=false; return ''; }
    return block ? '> '+line : line;
  }).join('\n');
}
const output=[];
for (const p of pages) {
  const slugger=new GithubSlugger(), toc=[];
  const marked=new Marked({gfm:true});
  marked.use({walkTokens(token) {
    if (token.type==='link') token.href=link(token.href,p);
    else if (token.type==='image') token.href=image(token.href,p);
  },renderer:{ heading({tokens,text,depth}) {
    const title=text.replace(/<[^>]+>/g,'');
    const id=slugger.slug(title);
    if(depth===2||depth===3) toc.push({id,title,depth});
    const safeId=id.replace(/[&"<>]/g,'');
    return `<h${depth} id="${safeId}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
  }}});
  const html=safe.clean(marked.parse(admonitions(p.body)));
  output.push({locale:p.locale,slug:p.slug,title:p.title,description:p.description,toc,html,search:p.body.slice(0,60000)});
}
for (const locale of locales) if (!output.some(p=>p.locale===locale&&p.slug==='intro')) throw new Error(`Missing locale: ${locale}`);
// Build into a NEW directory. Deploy by switching an atomic symlink, not overwriting the current snapshot.
// Include the independently maintained landing-page gallery as part of the same asset snapshot.
try {
  const gallery=JSON.parse(await fs.readFile(path.join(sourceRoot,'landing-screenshots.json'),'utf8'));
  if(!Array.isArray(gallery)||gallery.length>500) throw new Error('Invalid landing gallery manifest');
  for(const rel of gallery) {
    if(typeof rel!=='string'||!/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\.(png|jpe?g|webp)$/i.test(rel)||rel.includes('..')) throw new Error('Invalid landing screenshot');
    assets.add(rel);
  }
} catch(error) { if(error.code!=='ENOENT') throw error; }
await fs.mkdir(out,{recursive:false});
for(const rel of assets) {
  const src=path.join(sourceRoot,'src/assets/screenshots',rel), dest=path.join(out,'assets',rel);
  await fs.mkdir(path.dirname(dest),{recursive:true});
  await fs.copyFile(src,dest);
}
await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify({version:1,docsRevision:revision(sourceRoot),panelRevision:revision(panel),locales,assets:[...assets].sort(),legacy,pages:output}));
console.log(`Built ${output.length} documents in ${locales.length} languages; ${assets.size} screenshots.`);
