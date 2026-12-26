'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeInstallCount } = require('../latest-release');

test('uses the landing page API, caches and coalesces requests', async () => {
 let time = 100, calls = 0;
 const count = makeInstallCount({ now: () => time, fetcher: async (url) => {
  assert.equal(url, 'https://mpanel.biz/api/installations/count');
  calls++; return { ok: true, json: async () => ({ count: 1234 }) };
 } });
 assert.deepEqual(await Promise.all([count(),count()]), [1234,1234]);
 assert.equal(calls,1); time += 60001; assert.equal(await count(),1234); assert.equal(calls,2);
});
test('never invents a count; valid zero and transient failure handled', async () => {
 let time = 100, value = -1;
 const count = makeInstallCount({now: () => time, fetcher: async () => ({ok:true,json:async()=>({count:value})})});
 assert.equal(await count(),null); time += 30001; value=0; assert.equal(await count(),0);
 time += 60001; value='bad'; assert.equal(await count(),0);
 time += 600001; assert.equal(await count(),null);
});
