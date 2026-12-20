'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { languages } = require('./github');

async function read(root, file) {
  return JSON.parse(await fs.readFile(path.join(root, file), 'utf8'));
}

module.exports = async function importHarbor({ root, categoryId, topics, store }) {
  const bundles = Object.fromEntries(await Promise.all(Object.keys(languages).map(async locale =>
    [locale, await read(root, 'archive/' + locale + '.json')])));
  const pilot = await read(root, '1.3.9.json');
  const versions = Object.keys(bundles.vi).concat('1.3.9');
  let imported = 0;
  for (const version of versions) {
    const tag = 'v' + version;
    if (await store.byTag(tag)) continue;
    const topic = await topics.find(categoryId, 'Mini Panel ' + tag);
    if (!topic) throw new Error('Cannot find archive topic ' + tag);
    const translations = Object.fromEntries(Object.keys(languages).map(locale => {
      const note = pilot[locale];
      return [locale, version === '1.3.9'
        ? '### ' + note.added + '\n\n- ' + note.change + '\n\n`mpn update -apply`'
        : bundles[locale][version]];
    }));
    if (Object.values(translations).some(note => !note)) throw new Error('Incomplete archive for ' + tag);
    await store.save({ tag, tid: Number(topic.tid), pid: Number(topic.mainPid), sha: 'harbor-archive', translations });
    imported++;
  }
  return imported;
};
