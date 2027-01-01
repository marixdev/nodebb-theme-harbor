'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
test('all translations describe the supported resource profiles and avoid claiming optional services are preinstalled', () => {
 const root = path.join(__dirname, '../languages');
 const dirs = fs.readdirSync(root).filter(dir => fs.existsSync(path.join(root, dir, 'mpanel.json')));
 assert.equal(dirs.length,15);
 for (const dir of dirs) {
  const copy = JSON.parse(fs.readFileSync(path.join(root,dir,'mpanel.json'),'utf8'));
  assert.match(copy['hero.lead'], /256 (MiB|Mio|МиБ)/, dir);
  assert.match(copy['hero.lead'], /512 (MiB|Mio|МиБ)/, dir);
  assert.doesNotMatch(copy['hero.lead'], /\b1\s*(GB|GiB|ГБ|ГиБ|Go|Gio)\b/, dir);
  assert.match(copy['term.checksum'], /SHA-256/, dir);
  assert.match(copy['term.service'], /systemd \/ OpenRC/, dir);
  assert.doesNotMatch(copy['term.stack'], /MariaDB|PHP-FPM/, dir);
 }
});
