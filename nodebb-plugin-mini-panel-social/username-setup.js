'use strict';

const root = id => require.main.require(id);
const nconf = root('nconf');
const meta = root('./src/meta');
const user = root('./src/user');
const routes = root('./src/routes/helpers');
const { generateToken } = root('./src/middleware/csrf');
const { redirect } = root('./src/controllers/helpers');

const route = '/sso-username';
const pendingKey = 'miniPanelSsoUsernamePending';
const doneKey = 'miniPanelSsoUsernameCompleted';
const destinations = new Map();
const base = () => nconf.get('relative_path') || '';
let pendingUpdates = Promise.resolve();

exports.prepare = async function (strategies) {
  destinations.clear();
  for (const strategy of strategies) {
    if (typeof strategy.callbackURL !== 'string' || !/^\/(?!\/)/.test(strategy.callbackURL)) continue;
    destinations.set(strategy.name, strategy.successUrl || '/');
    strategy.successUrl = route;
  }
  return strategies;
};

exports.validated = async function ({ user: account, strategy }) {
  const uid = Number(account?.uid);
  if (uid > 0 && destinations.has(strategy?.name) && !Number(await user.getUserField(uid, doneKey))) {
    await user.setUserField(uid, pendingKey, strategy.name);
  }
};

async function pending(req) {
  if (!req.loggedIn || !(req.uid > 0)) return null;
  const record = await user.getUserFields(req.uid, [pendingKey, doneKey]);
  return !Number(record[doneKey]) && destinations.has(record[pendingKey]) ? record[pendingKey] : null;
}

function finish(res, provider) {
  return redirect(res, destinations.get(provider) || '/');
}

async function render(req, res, error = '') {
  const username = await user.getUserField(req.uid, 'username');
  res.set('Cache-Control', 'no-store');
  return res.render('sso-username', {
    title: 'Choose your username',
    username,
    error,
    csrf: generateToken(req),
    formAction: base() + route,
    maximumLength: meta.config.maximumUsernameLength,
  });
}

const expectedErrors = new Set([
  '[[error:invalid-username]]', '[[error:username-too-short]]',
  '[[error:username-too-long]]', '[[error:username-taken]]',
]);

exports.setup = async function ({ router, middleware }) {
  routes.setupPageRoute(router, route, [middleware.ensureLoggedIn], async (req, res) => {
    if (!await pending(req)) return finish(res);
    return render(req, res);
  });

  router.post(route, middleware.ensureLoggedIn, middleware.applyCSRF, middleware.buildHeader,
    routes.tryRoute(async (req, res) => {
      const provider = await pending(req);
      if (!provider) return finish(res);

      // Serialize the one-time updates so duplicate submits cannot rename twice.
      const update = pendingUpdates.then(async () => {
        if (!await pending(req)) return;
        if (req.body?.choice !== 'keep') {
          const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
          if (!username) throw Error('[[error:invalid-username]]');
          await user.updateProfile(req.uid, { uid: req.uid, username });
        }
        await user.setUserField(req.uid, doneKey, 1);
      });
      pendingUpdates = update.catch(() => {});
      try {
        await update;
      } catch (err) {
        return render(req, res, expectedErrors.has(err.message) ? err.message : 'Unable to save the username. Please try another name.');
      }
      return finish(res, provider);
    }));
};
