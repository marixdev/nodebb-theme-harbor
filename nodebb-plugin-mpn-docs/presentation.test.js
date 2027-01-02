'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {locales,tags,strings,selectLocale,sidebar,decorate}=require('./presentation');
test('shared language selection covers all 14 locales with NodeBB aliases',()=>{
 for(const locale of locales){
  assert.equal(selectLocale(tags[locale],'vi','en-GB'),locale);
  for(const value of Object.values(strings(locale)))assert.ok(value);
 }
 assert.equal(selectLocale(null,'vi','en-GB'),'vi');
 assert.equal(selectLocale(null,null,'pt-BR'),'pt-br');
 assert.equal(selectLocale(['vi'],'zh','fr'),'zh');
});
test('sidebar reproduces original group order, fallback and selected article',()=>{
 const pages=new Map([['en/intro',{slug:'intro',title:'Introduction',locale:'en'}],['vi/intro',{slug:'intro',title:'Giới thiệu',locale:'vi'}],['en/install',{slug:'install',title:'Install',locale:'en'}],['vi/websites',{slug:'websites',title:'Website',locale:'vi'}],['vi/extra',{slug:'extra',title:'Extra',locale:'vi'}]]);
 const groups=sidebar(pages,'vi','install',(locale,slug)=>'/docs/'+locale+'/'+slug);
 assert.deepEqual(groups.map(g=>g.label),['Bắt đầu','Website','Khác']);
 assert.equal(groups[0].items[1].href,'/docs/vi/install');
 assert.equal(groups[0].items[1].selected,true);
});
test('known admonitions render localized styled notes; ordinary quotes stay intact',()=>{
 const html=decorate('<blockquote><p><strong>note</strong> Example</p></blockquote><blockquote><p>Quote</p></blockquote>','vi');
 assert.match(html,/mpn-doc-note/); assert.match(html,/Ghi chú/); assert.match(html,/Example/);assert.match(html,/<blockquote><p>Quote/);
});
