'use strict';
const { createPrivateKey } = require('node:crypto');
const { createService } = require('./service');
const nconf = nodebb.require('nconf');
const db = nodebb.require('./src/database');
const user = nodebb.require('./src/user');
const routes = nodebb.require('./src/routes/helpers');
const { generateToken } = nodebb.require('./src/middleware/csrf');
const prefix = 'mpn:activation:';
const base = nconf.get('relative_path') || '';
const store = {
  get: key => db.getObject(prefix + key),
  async put(key, value, ttl) {
    await db.setObject(prefix + key, value);
    if (ttl) await db.expire(prefix + key, ttl);
  },
  claim: key => db.incrObjectField(prefix + key, 'claimed'),
  add: (key, value) => db.setAdd(prefix + key, value),
  members: key => db.getSetMembers(prefix + key),
};
let service;
function configured() {
  if (service) return service;
  if (!process.env.MPN_ACTIVATION_HMAC_KEY || !process.env.MPN_ACTIVATION_SIGNING_KEY) return null;
  service = createService(store, {
    secret: Buffer.from(process.env.MPN_ACTIVATION_HMAC_KEY, 'hex'),
    signingKey: createPrivateKey({ key: Buffer.from(process.env.MPN_ACTIVATION_SIGNING_KEY, 'base64'), type: 'pkcs8', format: 'der' }),
  });
  return service;
}
function machine(handler) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!req.is('application/json') || !req.body || typeof req.body !== 'object') return res.sendStatus(415);
    try {
      if (!configured()) return res.sendStatus(503);
      return res.json(await handler(req));
    } catch (error) {
      // Never include raw IP, request bodies, credentials or DB error details in responses/logs.
      return res.status(error.status || 503).json({ error: error.status ? error.message : 'Activation unavailable' });
    }
  };
}
exports.machineRoutes = async ({ app }) => {
  const root = base + '/api/mpn/v1/activation';
  app.post(root + '/begin', machine(req => configured().begin(req.body, req.ip)));
  app.post(root + '/poll', machine(req => configured().poll(req.body.code, req.body.secret)));
};
exports.pageRoutes = async ({ router, middleware }) => {
  function render(req, res, extra = {}) {
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    return res.render('mpn-activate', { title: 'Activate Mini Panel', csrf: generateToken(req), action: base + '/activate', disabled: !configured(), ...extra });
  }
  routes.setupPageRoute(router, '/activate', [], async (req, res) => render(req, res, { signedIn: !!req.loggedIn }));
  const protect = [middleware.authenticateRequest, middleware.redirectToHomeIfBanned, middleware.maintenanceMode, middleware.pluginHooks, middleware.registrationComplete, middleware.ensureLoggedIn, middleware.applyCSRF];
  router.post('/activate', ...protect, routes.tryRoute(async (req, res) => {
    if (!configured()) return res.sendStatus(503);
    if (!req.loggedIn || !(Number(req.uid) > 0) || await user.bans.isBanned(req.uid)) return res.sendStatus(403);
    try {
      if (req.body.confirm === 'yes') {
        await configured().approve(req.body.code, Number(req.uid));
        return res.redirect(303, base + '/my-servers');
      }
      const preview = await configured().preview(req.body.code);
      return render(req, res, { ...preview, code: req.body.code, signedIn: true, preview: true });
    } catch (error) {
      res.status(error.status || 503);
      return render(req, res, { signedIn: true, error: error.status ? error.message : 'Activation unavailable' });
    }
  }));
  routes.setupPageRoute(router, '/my-servers', [middleware.ensureLoggedIn], async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const servers = configured() ? await configured().servers(Number(req.uid)) : [];
    return res.render('mpn-servers', { title: 'My Servers', servers, unavailable: !configured() });
  });
};
exports.navigation = menu => menu.concat([{ route: '/my-servers', title: 'My Servers', text: 'My Servers', iconClass: 'fa-server', textClass: 'visible-xs-inline' }]);
exports.authenticateDevice = async token => {
  if (!configured()) throw Object.assign(new Error('Activation unavailable'), { status: 503 });
  const identity = await configured().authenticate(token);
  if (await user.bans.isBanned(identity.uid) || !await user.exists(identity.uid)) throw Object.assign(new Error('Invalid account'), { status: 401 });
  return identity;
};

exports.accountIdentity = async (uid, id) => {
  if (!configured()) throw Object.assign(new Error('Activation unavailable'), { status: 503 });
  if (await user.bans.isBanned(uid) || !await user.exists(uid)) throw Object.assign(new Error('Invalid account'), { status: 401 });
  return configured().accountIdentity(Number(uid), id);
};
exports.accountServers = async uid => {
  if (!configured()) throw Object.assign(new Error('Activation unavailable'), { status: 503 });
  return configured().servers(Number(uid));
};
