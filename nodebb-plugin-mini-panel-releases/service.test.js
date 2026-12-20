'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { section } = require('./github');
const { makeService } = require('./service');

test('selects only the requested changelog section, including an older version', () => {
  const source = '## [1.4.1] - 2026-12-22\r\nNew\r\n## [1.4.0] - 2026-12-21\r\n### Added\r\n- A note\r\n[1.4.0]: https://example.com';
  assert.equal(section(source, 'v1.4.0'), '### Added\n- A note');
  assert.equal(section(source, 'v1.4.2'), null);
});

function fixture() {
  const records = new Map();
  const posts = new Map();
  const release = { tag_name: 'v1.4.0', published_at: '2026-12-21T00:00:00Z', body: 'Original' };
  const github = {
    release: async () => release,
    translations: async () => ({ sha: 'a'.repeat(40), translations: { vi: 'Ghi chú' } }),
  };
  const topics = {
    find: async (_, title) => posts.get(title),
    async create(_, title, content) {
      const post = { tid: 52, mainPid: 53, content };
      posts.set(title, post);
      return post;
    },
  };
  const store = {
    byTag: async tag => records.get(tag),
    save: async record => records.set(record.tag, record),
  };
  return { posts, records, store, topics, release, github, service: makeService({
    github, topics, store, categoryId: 1, publishAfter: Date.parse('2026-12-20T00:00:00Z'),
  }) };
}

test('two simultaneous requests create one topic with the GitHub publication date', async () => {
  const { service, posts } = fixture();
  const [a, b] = await Promise.all([service.sync('v1.4.0'), service.sync('v1.4.0')]);
  assert.deepEqual(a, b);
  assert.equal(posts.size, 1);
  assert.match(posts.get('Mini Panel v1.4.0').content, /2026-12-21/);
});

test('recovers a topic after a failed database write without posting a duplicate', async () => {
  const { service, posts, records, store } = fixture();
  const save = store.save;
  store.save = async () => { throw new Error('unavailable'); };
  await assert.rejects(service.sync('v1.4.0'), /unavailable/);
  store.save = save;
  await service.sync('v1.4.0');
  assert.equal(records.size, 1);
  assert.equal(posts.size, 1);
});

test('administrator refresh only links existing topics and rejects empty translation sets', async () => {
  const { service, posts, github } = fixture();
  const refresh = { refresh: true, existingOnly: true, ref: 'c'.repeat(40) };
  await assert.rejects(service.sync('v1.4.0', refresh), /No existing/);
  await service.sync('v1.4.0');
  github.translations = async () => ({ translations: {} });
  await assert.rejects(service.sync('v1.4.0', refresh), /no translations/);
  assert.equal(posts.size, 1);
});

test('drafts and prereleases cannot be published', async () => {
  const { service, release, posts } = fixture();
  release.prerelease = true;
  await assert.rejects(service.sync('v1.4.0'), /published stable/);
  assert.equal(posts.size, 0);
});
