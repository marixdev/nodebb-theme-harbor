'use strict';

const { createHmac, randomBytes, timingSafeEqual } = require('node:crypto');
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
  async tags() {
    const index = await db.getObject(indexKey) || {};
    return Object.keys(index).filter(tag => tagPattern.test(tag)).sort((a, b) => {
      const av = a.slice(1).split('.').map(Number);
      const bv = b.slice(1).split('.').map(Number);
      return bv[0] - av[0] || bv[1] - av[1] || bv[2] - av[2];
    });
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

const webhookKey = prefix + ':webhook';
const webhookPath = '/mini-panel-releases/github';
const adminPath = '/admin/plugins/mini-panel-releases';

async function webhookSecret() {
  return options.webhookSecret || await db.getObjectField(webhookKey, 'secret');
}

async function signed(req) {
  const signature = req.get('X-Hub-Signature-256') || '';
  if (!Buffer.isBuffer(req.rawBody) || !/^sha256=[a-f0-9]{64}$/.test(signature)) {
    return false;
  }
  const secret = await webhookSecret();
  if (!secret) return false;
  const expected = createHmac('sha256', secret).update(req.rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), 'hex'));
}

exports.init = async function ({ app, middleware }) {
  if (!configured) return;
  const base = nconf.get('relative_path') || '';
  app.post(base + webhookPath, async (req, res) => {
    try {
      if (!await signed(req)) return res.sendStatus(401);
    } catch (err) {
      winston.warn('[' + prefix + '] Could not verify webhook: ' + err.message);
      return res.sendStatus(503);
    }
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
    const { tag, commit, refresh } = req.body || {};
    if (refresh !== undefined && typeof refresh !== 'boolean') return res.sendStatus(400);
    const isRefresh = refresh === true || commit !== undefined;
    if (isRefresh) {
      if (!await user.isAdministrator(req.uid)) return res.sendStatus(403);
    } else if (Number(req.uid) !== authorUid && !await user.isAdministrator(req.uid)) {
      return res.sendStatus(403);
    }
    try {
      const record = await service.sync(tag, { ref: commit, refresh: isRefresh, existingOnly: isRefresh });
      return res.json({ tid: record.tid, tag: record.tag, languages: Object.keys(record.translations).length });
    } catch (err) {
      winston.warn('[' + prefix + '] Requested sync failed: ' + err.message);
      return res.sendStatus(503);
    }
  });
};

let generatingKey = false;
exports.adminRoutes = async function ({ router, middleware }) {
  if (!configured) return;
  const base = nconf.get('relative_path') || '';
  const authenticate = async req => req.uid > 0 && await user.isAdministrator(req.uid);
  async function render(req, res, extra = {}) {
    res.set('Cache-Control', 'no-store');
    return res.render('admin/plugins/mini-panel-releases', {
      csrf: generateToken(req),
      refreshUrl: base + adminPath + '/refresh',
      generateUrl: base + adminPath + '/webhook-key',
      webhookUrl: String(nconf.get('url')).replace(/\/$/, '') + webhookPath,
      webhookConfigured: Boolean(await webhookSecret()),
      releaseTags: (await store.tags()).map(tag => ({ tag })),
      refreshed: req.query.refreshed === '1',
      refreshedTag: tagPattern.test(req.query.tag || '') ? req.query.tag : '',
      ...extra,
    });
  }
  routeHelpers.setupAdminPageRoute(router, adminPath, [], async (req, res) => {
    if (!await authenticate(req)) return res.sendStatus(403);
    return render(req, res);
  });
  router.post(adminPath + '/webhook-key', middleware.applyCSRF, middleware.admin.buildHeader,
    middleware.admin.isAdminPage, routeHelpers.tryRoute(async (req, res) => {
      if (!await authenticate(req)) return res.sendStatus(403);
      if (generatingKey) return res.sendStatus(409);
      generatingKey = true;
      try {
        if (await webhookSecret()) return res.redirect(303, base + adminPath);
        const newSecret = randomBytes(32).toString('hex');
        await db.setObjectField(webhookKey, 'secret', newSecret);
        return await render(req, res, { newSecret });
      } finally {
        generatingKey = false;
      }
    }));
  router.post(adminPath + '/refresh', middleware.applyCSRF, middleware.admin.buildHeader,
    middleware.admin.isAdminPage, routeHelpers.tryRoute(async (req, res) => {
    if (!await authenticate(req)) return res.sendStatus(403);
    try {
      const record = await service.sync(req.body?.tag, { refresh: true, existingOnly: true });
      return res.redirect(303, base + adminPath + '?refreshed=1&tag=' + encodeURIComponent(record.tag));
    } catch (err) {
      winston.warn('[' + prefix + '] Translation refresh failed: ' + err.message);
      res.status(400);
      return render(req, res, { refreshFailed: true });
    }
  }));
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
  const lang = data.req.query.lang || data.res.locals.config?.userLang || 'en-GB';
  const code = typeof lang === 'string' && lang.toLowerCase().split('-')[0];
  const locale = Object.keys(languages).find(name => name.toLowerCase() === String(lang).toLowerCase()) ||
    Object.keys(languages).find(name => name.toLowerCase().split('-')[0] === code);
  const record = await store.byTopic(topic.tid);
  if (!record) return data;
  // Never mutate a potentially cached NodeBB post or topic in another request.
  data.templateData = { ...topic, releaseLocalizedByPlugin: true, posts: topic.posts.map(post => ({ ...post })) };
  if (!locale) return data;
  const post = data.templateData.posts.find(p => Number(p.pid) === record.pid);
  const markdown = record.translations[locale];
  if (!post || !markdown || typeof post.content !== 'string') return data;
  const translated = await hooks.fire('filter:parse.raw', markdown);
  if (typeof translated !== 'string' || translated.trim() === markdown.trim() || !translated.trim()) return data;
  post.content = '<div lang="' + locale + '">' + translated +
    '<p><a href="https://github.com/' + repo + '/releases/tag/' + record.tag + '">GitHub</a></p>' +
    '<details><summary>' + languages[locale][1] + '</summary><div lang="en">' + post.content + '</div></details></div>';
  return data;
};
