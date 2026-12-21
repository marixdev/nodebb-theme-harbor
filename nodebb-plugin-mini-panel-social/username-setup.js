'use strict';

const root = id => require.main.require(id);
const nconf = root('nconf');
const meta = root('./src/meta');
const user = root('./src/user');
const routes = root('./src/routes/helpers');
const { generateToken } = root('./src/middleware/csrf');
const { redirect } = root('./src/controllers/helpers');

const route = '/sso-username';
const sessionKey = 'miniPanelSsoUsername';
const doneKey = 'miniPanelSsoUsernameCompleted';
const destinations = new Map();
const base = () => nconf.get('relative_path') || '';
let pendingUpdates = Promise.resolve();

exports.prepare = async function (strategies) {
  destinations.clear();
  for (const strategy of strategies) {
    if (typeof strategy.callbackURL !== 'string' || !/^\/(?!\/)/.test(strategy.callbackURL)) continue;
    const path = base() + strategy.callbackURL;
    destinations.set(path, strategy.successUrl || '/');
    strategy.successUrl = route;
  }
  return strategies;
};

exports.loggedIn = function ({ req, uid }) {
  const callback = req.originalUrl?.split('?')[0];
  if (req.session && destinations.has(callback)) {
    req.session[sessionKey] = { uid: Number(uid), callback, expires: Date.now() + 15 * 60 * 1000 };
  }
};

function eligible(req) {
  const claim = req.session?.[sessionKey];
  return req.loggedIn && req.uid > 0 && claim?.uid === Number(req.uid) &&
    claim.expires > Date.now() && destinations.has(claim.callback);
}

function finish(req, res) {
  const next = destinations.get(req.session?.[sessionKey]?.callback) || '/';
  if (req.session) delete req.session[sessionKey];
  return redirect(res, next);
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
    if (!eligible(req) || meta.config['username:disableEdit'] || Number(await user.getUserField(req.uid, doneKey))) {
      return finish(req, res);
    }
    return render(req, res);
  });

  router.post(route, middleware.ensureLoggedIn, middleware.applyCSRF, middleware.buildHeader,
    routes.tryRoute(async (req, res) => {
      if (!eligible(req)) return res.sendStatus(403);

      // Serialize the one-time updates so duplicate submits cannot rename twice.
      const update = pendingUpdates.then(async () => {
        if (!eligible(req) || meta.config['username:disableEdit'] || Number(await user.getUserField(req.uid, doneKey))) return;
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
      return finish(req, res);
    }));
};
