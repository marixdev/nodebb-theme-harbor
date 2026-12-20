'use strict';

const { createHmac, timingSafeEqual } = require('node:crypto');
const { makeGitHub, repo, tagPattern, languages } = require('./github');
const { makeService } = require('./service');
const importHarbor = require('./import-harbor');

const root = id => require.main.require(id);
const nconf = root('nconf');
const db = root('./src/database');
const topics = root('./src/topics');
const user = root('./src/user');
const api = root('./src/api');
const privileges = root('./src/privileges');
const routeHelpers = root('./src/routes/helpers');
const { hooks } = root('./src/plugins');
const { generateToken } = root('./src/middleware/csrf');
const winston = root('winston');

const options = nconf.get('miniPanelReleases') || {};
const categoryId = Number(options.categoryId || 1);
const authorUid = Number(options.authorUid);
const publishAfter = Date.parse(options.publishAfter || '');
const configured = Number.isSafeInteger(categoryId) && categoryId > 0 &&
  Number.isSafeInteger(authorUid) && authorUid > 0 && Number.isFinite(publishAfter);
const singleWorker = nconf.get('isPrimary') !== false && nconf.get('runJobs') !== false;

const prefix = 'mini-panel-releases';
const indexKey = prefix + ':tags';
const key = tid => prefix + ':topic:' + tid;
const store = {
  async byTopic(tid) {
    const value = await db.getObjectField(key(tid), 'json');
    return value ? JSON.parse(value) : null;
  },
  async byTag(tag) {
    const tid = await db.getObjectField(indexKey, tag);
    return tid ? this.byTopic(tid) : null;
  },
  async save(record) {
    await db.setObjectField(key(record.tid), 'json', JSON.stringify(record));
    await db.setObjectField(indexKey, record.tag, record.tid);
  },
};

const forum = {
  async find(cid, title) {
    const pageSize = 100;
    for (let offset = 0; ; offset += pageSize) {
      const ids = await db.getSortedSetRange('cid:' + cid + ':tids', offset, offset + pageSize - 1);
      if (!ids.length) return null;
      const rows = await topics.getTopicsFields(ids, ['tid', 'mainPid', 'title', 'deleted']);
      const match = rows.find(topic => topic && !Number(topic.deleted) && topic.title === title);
      if (match) return match;
      if (ids.length < pageSize) return null;
    }
  },
  async create(cid, title, content) {
    if (!await privileges.categories.can('topics:create', cid, authorUid)) {
      throw new Error('Release account cannot create topics in the configured category');
    }
    return api.topics.create({ uid: authorUid, ip: '127.0.0.1' }, { cid, title, content });
  },
};

const service = makeService({ github: makeGitHub({ token: options.githubToken }), store, topics: forum, categoryId, publishAfter });
let polling = false;
async function runPoll() {
  if (polling) return;
  polling = true;
  try {
    await service.poll();
  } catch (err) {
    winston.warn('[' + prefix + '] Poll failed: ' + err.message);
  } finally {
    polling = false;
  }
}

function signed(req) {
  const secret = options.webhookSecret;
  const signature = req.get('X-Hub-Signature-256') || '';
  if (typeof secret !== 'string' || !secret || !Buffer.isBuffer(req.rawBody) || !/^sha256=[a-f0-9]{64}$/.test(signature)) {
    return false;
  }
  const expected = createHmac('sha256', secret).update(req.rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), 'hex'));
}

exports.init = async function ({ app, middleware }) {
  if (!configured) return;
  const base = nconf.get('relative_path') || '';
  const adminPath = '/admin/plugins/mini-panel-releases';
  routeHelpers.setupAdminPageRoute(app, adminPath, [], async (req, res) => {
    if (!await user.isAdministrator(req.uid)) return res.sendStatus(403);
    return res.render('admin/plugins/mini-panel-releases', {
      refreshUrl: base + adminPath + '/refresh',
      csrf: generateToken(req),
      refreshed: req.query.refreshed === '1',
    });
  });
  app.post(base + adminPath + '/refresh', middleware.admin.checkPrivileges, middleware.applyCSRF, async (req, res) => {
    if (!await user.isAdministrator(req.uid)) return res.sendStatus(403);
    try {
      await service.sync(req.body?.tag, { ref: req.body?.commit, refresh: true, existingOnly: true });
      return res.redirect(303, base + adminPath + '?refreshed=1');
    } catch (err) {
      winston.warn('[' + prefix + '] Translation refresh failed: ' + err.message);
      return res.status(400).send('Translation refresh failed. Check the tag, commit and NodeBB logs.');
    }
  });
  app.post(base + '/mini-panel-releases/github', async (req, res) => {
    if (!signed(req)) return res.sendStatus(401);
    if (req.get('X-GitHub-Event') === 'ping') return res.sendStatus(204);
    const body = req.body || {};
    const tag = body.release?.tag_name;
    if (req.get('X-GitHub-Event') !== 'release' || body.action !== 'published' ||
      body.repository?.full_name !== repo || !tagPattern.test(tag || '') || body.release.prerelease || body.release.draft) {
      return res.sendStatus(204);
    }
    try {
      const record = await service.sync(tag);
      return res.json({ tid: record.tid });
    } catch (err) {
      winston.warn('[' + prefix + '] Webhook sync failed: ' + err.message);
      return res.sendStatus(503);
    }
  });

  routeHelpers.setupApiRoute(app, 'post', base + '/api/v3/plugins/mini-panel-releases/sync', [], async (req, res) => {
    if (!/^Bearer\s+\S+$/i.test(req.get('Authorization') || '') || !req.uid) return res.sendStatus(401);
    const { tag, commit } = req.body || {};
    if (commit !== undefined) {
      if (!await user.isAdministrator(req.uid)) return res.sendStatus(403);
    } else if (Number(req.uid) !== authorUid && !await user.isAdministrator(req.uid)) {
      return res.sendStatus(403);
    }
    try {
      const record = await service.sync(tag, { ref: commit, refresh: Boolean(commit), existingOnly: Boolean(commit) });
      return res.json({ tid: record.tid, tag: record.tag });
    } catch (err) {
      winston.warn('[' + prefix + '] Requested sync failed: ' + err.message);
      return res.sendStatus(503);
    }
  });
};

exports.adminMenu = async function (header) {
  if (configured) header.plugins.push({
    route: '/plugins/mini-panel-releases',
    icon: 'fa-language',
    name: 'Mini Panel Releases',
  });
  return header;
};

exports.start = async function () {
  if (!configured) {
    winston.warn('[' + prefix + '] Disabled: set authorUid and publishAfter in NodeBB config');
    return;
  }
  if (!singleWorker) return;
  try {
    if (options.harborArchive) {
      const count = await importHarbor({ root: options.harborArchive, categoryId, topics: forum, store });
      if (count) winston.info('[' + prefix + '] Imported ' + count + ' release topics');
    }
  } catch (err) {
    winston.error('[' + prefix + '] Archive import failed: ' + err.message);
    return;
  }
  if (options.poll !== false) {
    const timer = setInterval(runPoll, 5 * 60 * 1000);
    timer.unref();
    await runPoll();
  }
};

exports.localize = async function (data) {
  const topic = data.templateData;
  if (!configured || Number(topic?.cid) !== categoryId || !Array.isArray(topic.posts) || !topic.tid) return data;
  const lang = data.req.query.lang || data.res.locals.config?.userLang;
  const code = typeof lang === 'string' && lang.toLowerCase().split('-')[0];
  const locale = Object.keys(languages).find(name => name.toLowerCase().split('-')[0] === code);
  if (!locale) return data;
  const record = await store.byTopic(topic.tid);
  if (!record) return data;
  // An imported/published topic belongs to this plugin even if this locale falls back to English.
  topic.releaseLocalizedByPlugin = true;
  const post = topic.posts.find(p => Number(p.pid) === record.pid);
  const markdown = record.translations[locale];
  if (!post || !markdown || typeof post.content !== 'string') return data;
  const translated = await hooks.fire('filter:parse.raw', markdown);
  if (typeof translated !== 'string' || translated.trim() === markdown.trim() || !translated.trim()) return data;
  post.content = '<div lang="' + locale + '">' + translated +
    '<p><a href="https://github.com/' + repo + '/releases/tag/' + record.tag + '">GitHub</a></p>' +
    '<details><summary>' + languages[locale][1] + '</summary><div lang="en">' + post.content + '</div></details></div>';
  return data;
};
