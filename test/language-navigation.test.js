'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadTheme() {
 const module = { exports: {} };
 const stub = id => {
  if (id === './localize-release') return async () => {};
  if (id === './latest-release') return { makeLatestRelease: () => async () => 'v1.4.0', makeInstallCount: () => async () => 1234 };
  if (id === './category-translations.json') return { 'en-GB': ['News'], vi: ['Tin tức'], fil: ['Balita'] };
  if (id === './category-descriptions.json') return { 'en-GB': ['English'], vi: ['Vietnamese'], fil: ['Filipino'] };
  throw Error(id);
 };
 stub.main = { require(id) {
  if (id === 'nodebb-theme-harmony/library') return {};
  if (id === 'nconf') return { get: k => k === 'url' ? 'https://forum.mpanel.biz' : '' };
  if (id === './src/plugins') return { hooks: { fire: async () => '' } };
  throw Error(id);
 } };
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../library.js'),'utf8'), { require:stub, module, Intl });
 return module.exports;
}

test('explicit Vietnamese choice replaces stale Filipino cookie and carries into ajaxify', async () => {
 const theme=loadTheme();
 let cookie='fil';
 const req={ query:{lang:'vi'}, cookies:{'mp-lang':cookie}, method:'GET', path:'/' };
 const res={cookie:(key,value,opts)=>{assert.equal(key,'mp-lang'); assert.equal(opts.secure,true); cookie=value;}};
 await theme.applyLanguageCookie({req,res});
 assert.equal(req.query.lang,'vi'); assert.equal(cookie,'vi');
 const apiReq={query:{},cookies:{'mp-lang':cookie},method:'GET',path:'/api/topic/35'};
 await theme.applyLanguageCookie({req:apiReq,res});
 assert.equal(apiReq.query.lang,'vi');
 const data={req:apiReq,res:{locals:{config:{userLang:'fil'}}},templateData:{categories:[{cid:1,name:'News'}]}};
 await theme.localizeCategories(data);
 assert.equal(data.templateData.categories[0].name,'Tin tức');
 assert.equal(data.templateData.mpInstallCount, undefined);
 assert.equal(data.templateData.mpLatestRelease, undefined);
});

test('invalid URL language does not replace a valid cookie', async () => {
 const theme=loadTheme();
 const req={query:{lang:['vi','fil']},cookies:{'mp-lang':'vi'},method:'GET',path:'/'};
 await theme.applyLanguageCookie({req,res:{cookie:()=>assert.fail('invalid choice persisted')}});
 assert.equal(req.query.lang,'vi');
});

test('localized docs deep links update the shared forum language and URL lang wins', async () => {
 const theme=loadTheme();
 let saved;
 const res={cookie:(key,value)=>{saved=value;}};
 const req={query:{},cookies:{'mp-lang':'en-GB'},method:'GET',path:'/docs/vi/install'};
 await theme.applyLanguageCookie({req,res});
 assert.equal(req.query.lang,'vi'); assert.equal(saved,'vi');
 const apiReq={query:{lang:'fil'},cookies:{'mp-lang':'vi'},method:'GET',path:'/api/docs/vi/install'};
 await theme.applyLanguageCookie({req:apiReq,res});
 assert.equal(apiReq.query.lang,'fil'); assert.equal(saved,'fil');
});
