'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { clean } = require('./safe-html');
const nconf = nodebb.require('nconf');
const helpers = nodebb.require('./src/routes/helpers');
const base = nconf.get('relative_path') || '';
const snapshotPath = process.env.MPN_DOCS_SNAPSHOT;
const { locales,tags,selectLocale,strings,sidebar,decorate } = require('./presentation');
const slugRE = /^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/;
const assetRE = /^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\.(png|jpe?g|webp)$/i;
let current;
let refreshed = 0;
const href = (locale,slug) => `${base}/docs/${locale}/${slug}`;
async function snapshot() {
  if (!snapshotPath || !path.isAbsolute(snapshotPath)) return null;
  // Read only a deployment-controlled snapshot. Keep the previous complete snapshot on a failed update.
  if (current && Date.now()-refreshed<30000) return current;
  refreshed=Date.now();
  try {
    const root=await fs.realpath(snapshotPath);
    if (root===current?.root) return current;
    const file=path.join(root,'manifest.json');
    if ((await fs.stat(file)).size>32*1024*1024) throw new Error('Snapshot too large');
    const raw=JSON.parse(await fs.readFile(file,'utf8'));
    if (raw.version!==1 || !Array.isArray(raw.pages) || raw.pages.length>2000 || !Array.isArray(raw.assets)) throw new Error('Invalid documentation snapshot');
    const pages=new Map();
    for(const p of raw.pages) {
      if (!locales.includes(p.locale)||!slugRE.test(p.slug)||typeof p.title!=='string'||typeof p.html!=='string'||!Array.isArray(p.toc)||typeof p.search!=='string') throw new Error('Invalid documentation entry');
      const id=p.locale+'/'+p.slug;
      if (pages.has(id)) throw new Error('Duplicate documentation entry');
      pages.set(id,{...p,html:clean(p.html)});
    }
    if(locales.some(locale=>!pages.has(locale+'/intro'))) throw new Error('Incomplete snapshot');
    const assets=new Set(raw.assets);
    if ([...assets].some(a=>typeof a!=='string'||!assetRE.test(a)||a.includes('..'))) throw new Error('Invalid asset path');
    current={root,pages,assets};
  } catch (error) {
    // A bad bundle is not allowed to replace the previous verified snapshot.
    nodebb.require('winston').warn('[mpn-docs] Invalid or unavailable documentation snapshot');
  }
  return current||null;
}
async function render(req,res) {
  const data=await snapshot();
  if(!data) return res.status(503).send('Documentation temporarily unavailable');
  if(req.params.locale&&!locales.includes(req.params.locale)) return res.sendStatus(404);
  const locale=selectLocale(req.query.lang,req.params.locale,res.locals.config?.userLang);
  const slug=[req.params.section,req.params.page].filter(Boolean).join('/')||'intro';
  if(!slugRE.test(slug)) return res.sendStatus(404);
  const query=typeof req.query.q==='string'?req.query.q.trim().slice(0,100):'';
  const page=data.pages.get(locale+'/'+slug)||data.pages.get('en/'+slug);
  if(!page) return res.sendStatus(404);
  const groups=sidebar(data.pages,locale,slug,href);
  const list=groups.flatMap(group=>group.items);
  const text=strings(locale);
  const index=list.findIndex(p=>p.selected);
  const queryLower=query.toLocaleLowerCase();
  const results=query?[...data.pages.values()].filter(p=>p.locale===locale).map(p=>({p,rank:(p.title.toLocaleLowerCase().includes(queryLower)?2:0)+(p.search.toLocaleLowerCase().includes(queryLower)?1:0)})).filter(x=>x.rank>0).sort((a,b)=>b.rank-a.rank).slice(0,30).map(({p})=>({title:p.title,href:href(locale,p.slug),description:p.description})):[];
  res.render('mpn-docs',{ title:query?text.results:page.title,description:page.description,locale,docLang:tags[locale],docSlug:slug,searchUrl:`${base}/docs/${locale}`,query,results,searching:!!query,groups,text,
    previous:index>0?list[index-1]:null,next:index>=0&&index<list.length-1?list[index+1]:null,
    fallback:page.locale!==locale,articleLang:tags[page.locale],html:decorate(page.html,locale),
    toc:page.toc.map(item=>({...item,child:item.depth===3})) });
}
exports.init=async ({router})=>{
  helpers.setupPageRoute(router,'/docs',[],render);
  helpers.setupPageRoute(router,'/docs/:locale/:section?/:page?',[],render);
  router.get('/docs-assets/:locale/:name',helpers.tryRoute(async(req,res)=>{
    const data=await snapshot();
    const rel=req.params.locale+'/'+req.params.name;
    if(!data||!data.assets.has(rel)||!assetRE.test(rel)||rel.includes('..')) return res.sendStatus(404);
    res.set('X-Content-Type-Options','nosniff');
    // Assets are immutable within a snapshot, but the path can be reused for an updated screenshot.
    return res.sendFile(rel,{root:path.join(data.root,'assets'),maxAge:3600000});
  }));
  router.get('/docs-sitemap.xml',helpers.tryRoute(async(req,res)=>{
    const data=await snapshot();if(!data)return res.sendStatus(503);
    const origin=String(nconf.get('url')).replace(/\/$/,'');
    const urls=[...data.pages.values()].map(p=>`<url><loc>${origin}/docs/${p.locale}/${p.slug}</loc></url>`).join('');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  }));
};
exports.navigation=menu=>menu.concat([{route:'/docs',title:'Documentation',text:'Documentation',iconClass:'fa-book',textClass:'visible-xs-inline'}]);
