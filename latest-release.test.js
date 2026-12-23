'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { makeLatestRelease } = require('./latest-release');

test('uses the stable release, coalesces calls and refreshes after cache expiry', async () => {
  let clock = 0, count = 0, tag = 'v1.4.1';
  const latest = makeLatestRelease({ now: () => clock, fetcher: async () => {
    count++;
    return { ok: true, json: async () => ({ tag_name: tag }) };
  } });
  assert.deepEqual(await Promise.all([latest(), latest()]), ['v1.4.1', 'v1.4.1']);
  assert.equal(count, 1);
  tag = 'v1.5.0';
  assert.equal(await latest(), 'v1.4.1');
  clock += 300001;
  assert.equal(await latest(), 'v1.5.0');
  assert.equal(count, 2);
});

test('keeps the last known version when the API fails or returns a prerelease', async () => {
  let clock = 0, response = { ok: false };
  const latest = makeLatestRelease({ now: () => clock, fetcher: async () => response });
  assert.equal(await latest(), 'v1.4.0');
  clock += 60001;
  response = { ok: true, json: async () => ({ tag_name: 'v1.4.2', prerelease: true }) };
  assert.equal(await latest(), 'v1.4.0');
  clock += 60001;
  response = { ok: true, json: async () => ({ tag_name: 'v1.4.1' }) };
  assert.equal(await latest(), 'v1.4.1');
});
