'use strict';

const { repo, tagPattern, shaPattern } = require('./github');

function stable(release) {
  return release && tagPattern.test(release.tag_name || '') && !release.draft && !release.prerelease &&
    Number.isFinite(Date.parse(release.published_at));
}

function makeService({ github, store, topics, categoryId, publishAfter }) {
  let queue = Promise.resolve();
  function serial(work) {
    const result = queue.then(work);
    queue = result.catch(() => {});
    return result;
  }

  async function sync(tag, { ref, refresh = false, existingOnly = false } = {}) {
    if (!tagPattern.test(tag || '') || (ref && !shaPattern.test(ref))) throw new Error('Invalid tag or commit SHA');
    return serial(async () => {
      const saved = await store.byTag(tag);
      // A withdrawn release can be republished after its old topic is deleted.
      // Explicit sync recovers only that release; polling still skips intentionally deleted topics.
      if (saved && !refresh) {
        const live = await topics.find(categoryId, 'Mini Panel ' + tag);
        if (live && Number(live.tid) === Number(saved.tid)) return saved;
      }
      const release = await github.release(tag);
      if (!stable(release) || release.tag_name !== tag) throw new Error('Expected a published stable Mini Panel release');
      if (!existingOnly && !saved && Date.parse(release.published_at) < publishAfter) {
        throw new Error('Release predates the publishing cutover');
      }

      let topic = await topics.find(categoryId, 'Mini Panel ' + tag);
      if (!topic && existingOnly) throw new Error('No existing forum topic for ' + tag);
      // A refresh deliberately reads the current main branch, not the immutable release tag.
      const data = await github.translations(tag, ref || (refresh ? 'main' : tag));
      if (refresh && !Object.keys(data.translations).length) {
        throw new Error('The selected source has no translations for ' + tag);
      }
      if (!topic) {
        const body = (typeof release.body === 'string' ? release.body.trim() : '') || data.english;
        if (!body) throw new Error('Release notes are empty');
        const url = 'https://github.com/' + repo + '/releases/tag/' + tag;
        topic = await topics.create(categoryId, 'Mini Panel ' + tag,
          '**Released on ' + release.published_at.slice(0, 10) + ' (UTC)**\n\n' + body +
          '\n\n[Release on GitHub](' + url + ') · `mpn update -apply`');
      }
      const record = { tag, tid: Number(topic.tid), pid: Number(topic.mainPid), sha: data.sha, translations: refresh ? { ...saved?.translations, ...data.translations } : data.translations };
      if (![record.tid, record.pid].every(n => Number.isSafeInteger(n) && n > 0)) throw new Error('Invalid release topic');
      await store.save(record);
      return record;
    });
  }

  async function poll() {
    const pending = [];
    for await (const release of github.releases()) {
      if (stable(release) && Date.parse(release.published_at) >= publishAfter && !await store.byTag(release.tag_name)) {
        pending.push(release);
      }
    }
    const errors = [];
    for (const release of pending.sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at))) {
      try {
        await sync(release.tag_name);
      } catch (err) {
        errors.push(release.tag_name + ': ' + err.message);
      }
    }
    if (errors.length) throw new Error(errors.join('; '));
  }

  return { sync, poll };
}

module.exports = { makeService };
