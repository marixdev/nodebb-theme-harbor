'use strict';

const root = id => require.main.require(id);
const nconf = root('nconf');
const passport = root('passport');
const user = root('./src/user');
const meta = root('./src/meta');
const privileges = root('./src/privileges');
const routes = root('./src/routes/helpers');
const { generateToken } = root('./src/middleware/csrf');
const db = root('./src/database');
const logger = root('winston');
const { createHmac, randomBytes, timingSafeEqual } = require('node:crypto');

const providers = {
  telegram: { name: 'Telegram', scope: 'openid profile' },
  discord: { name: 'Discord', scope: 'identify' },
};

const identityKey = provider => 'mini-panel-social:' + provider + ':uids';
const inFlight = new Map();

function identityFrom(data) {
  const raw = data.miniPanelSocialIdentity;
  if (typeof raw !== 'string') return null;
  const match = /^(telegram|discord):([0-9]{1,32})$/.exec(raw);
  return match && { raw, provider: match[1], subject: match[2] };
}

function assertion(username, identity) {
  return createHmac('sha256', nconf.get('secret'))
    .update(JSON.stringify(['mini-panel-social:registration', username, identity])).digest();
}

function verifiedIdentity(data) {
  const identity = identityFrom(data);
  if (!identity || typeof data.username !== 'string' || !/^[a-f0-9]{64}$/.test(data.miniPanelSocialProof || '')) return null;
  return timingSafeEqual(assertion(data.username, identity.raw), Buffer.from(data.miniPanelSocialProof, 'hex'))
    ? identity : null;
}

exports.queueIdentity = async function (data) {
  const identity = verifiedIdentity(data.userData);
  if (identity) {
    data.data.miniPanelSocialIdentity = identity.raw;
    data.data.miniPanelSocialProof = data.userData.miniPanelSocialProof;
  }
  return data;
};

exports.saveIdentity = async function (data) {
  const identity = verifiedIdentity(data.data);
  if (identity) data.user.miniPanelSocialIdentity = identity.raw;
  return data;
};

exports.indexIdentity = async function ({ user: account }) {
  const identity = identityFrom(account);
  if (identity) await db.setObjectField(identityKey(identity.provider), identity.subject, account.uid);
};

async function accountFor(req, provider, subject) {
  if (typeof subject !== 'string' || !/^[0-9]{1,32}$/.test(subject)) throw Error('Invalid provider identity');
  const identity = provider + ':' + subject;
  if (inFlight.has(identity)) return inFlight.get(identity);
  const work = (async () => {
    const known = Number(await db.getObjectField(identityKey(provider), subject));
    if (known > 0 && await user.getUserField(known, 'miniPanelSocialIdentity') === identity) return { uid: known };
    if ((meta.config.registrationType || 'normal') !== 'normal') return {};
    // No provider email or display name is trusted for account linking.
    const username = provider.slice(0, 2) + '-' + randomBytes(6).toString('hex');
    const created = await user.createOrQueue(req, {
      username, email: '', miniPanelSocialIdentity: identity,
      miniPanelSocialProof: assertion(username, identity).toString('hex'),
    });
    if (created.uid) await db.setObjectField(identityKey(provider), subject, created.uid);
    return created;
  })();
  inFlight.set(identity, work);
  try {
    return await work;
  } finally {
    inFlight.delete(identity);
  }
}

async function providerConfig(oidc, provider, settings) {
  if (provider === 'telegram') {
    const config = await oidc.discovery(new URL('https://oauth.telegram.org'), settings.clientId,
      settings.clientSecret, oidc.ClientSecretBasic(settings.clientSecret));
    return config;
  }
  return new oidc.Configuration({
    issuer: 'https://discord.com',
    authorization_endpoint: 'https://discord.com/oauth2/authorize',
    token_endpoint: 'https://discord.com/api/oauth2/token',
    token_endpoint_auth_methods_supported: ['client_secret_post'],
  }, settings.clientId, settings.clientSecret, oidc.ClientSecretPost(settings.clientSecret));
}

async function telegramSubject(url, callback, expected, config, credentials) {
  const params = url.searchParams;
  const codes = params.getAll('code');
  const states = params.getAll('state');
  const issuers = params.getAll('iss');
  const issuer = 'https://oauth.telegram.org';
  if (params.has('error') || codes.length !== 1 || !codes[0] || states.length !== 1 ||
      states[0] !== expected.state || issuers.length > 1 || (issuers.length && issuers[0] !== issuer)) {
    throw Object.assign(Error('Invalid Telegram callback'), { code: 'TELEGRAM_CALLBACK_REJECTED' });
  }
  const { clientId, clientSecret, jwks, verify } = credentials;
  const response = await fetch(config.serverMetadata().token_endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64'),
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: codes[0],
      redirect_uri: callback,
      client_id: clientId,
      code_verifier: expected.verifier,
    }),
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    throw Object.assign(Error('Telegram token endpoint returned an error'), { code: 'TELEGRAM_TOKEN_HTTP_' + response.status });
  }
  const token = (await response.json()).id_token;
  if (typeof token !== 'string' || !token) {
    throw Object.assign(Error('Telegram did not return an ID token'), { code: 'TELEGRAM_MISSING_ID_TOKEN' });
  }
  const { payload } = await verify(token, jwks, {
    issuer,
    algorithms: ['RS256', 'ES256', 'EdDSA'],
    requiredClaims: ['aud', 'exp', 'iat', 'sub'],
    maxTokenAge: '10m',
    clockTolerance: 15,
  });
  const audience = typeof payload.aud === 'number' && Number.isSafeInteger(payload.aud) ? String(payload.aud) : payload.aud;
  if (audience !== clientId) throw Object.assign(Error('Unexpected Telegram audience'), { code: 'TELEGRAM_AUDIENCE_MISMATCH' });
  return payload.sub;
}

const telegramIcon = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style="flex-shrink:0"><circle cx="12" cy="12" r="12" fill="#229ED9"/><path fill="#fff" d="m5.4 11.7 12.4-4.8c.6-.2 1 .2.8.9l-2.1 9.6c-.1.7-.6.8-1.1.5l-3.2-2.4-1.6 1.5c-.2.2-.3.3-.6.3l.2-3.2 5.9-5.3c.3-.2-.1-.3-.4-.1l-7.3 4.6-3.1-1c-.7-.2-.7-.6.1-.9Z"/></svg>';

function installStrategy(oidc, config, provider, callback, definition, credentials) {
  const moduleName = 'mini-panel-' + provider;
  const sessionKey = 'miniPanelSocial:' + provider;
  const telegram = provider === 'telegram';
  passport.use(moduleName, {
    name: moduleName,
    authenticate(req, options) {
      const strategy = this;
      let phase = 'authorize';
      (async () => {
        if (options.state) {
          const verifier = oidc.randomPKCECodeVerifier();
          const params = {
            redirect_uri: callback,
            scope: definition.scope,
            state: options.state,
          };
          if (telegram) {
            params.code_challenge = await oidc.calculatePKCECodeChallenge(verifier);
            params.code_challenge_method = 'S256';
          }
          req.session[sessionKey] = { state: params.state, verifier, time: Date.now() };
          return strategy.redirect(oidc.buildAuthorizationUrl(config, params).href);
        }

        phase = 'callback-session';
        const expected = req.session[sessionKey];
        delete req.session[sessionKey];
        if (!expected || Date.now() - expected.time > 600000) throw Error('Expired authorization session');
        const url = new URL(callback);
        url.search = new URL(req.originalUrl, callback).search;
        phase = 'exchange-and-verify';
        let subject;
        if (telegram) {
          subject = await telegramSubject(url, callback, expected, config, credentials);
        } else {
          const tokens = await oidc.authorizationCodeGrant(config, url, { expectedState: expected.state });
          phase = 'provider-identity';
          const profile = await oidc.fetchProtectedResource(config, tokens.access_token,
            new URL('https://discord.com/api/v10/users/@me'), 'GET');
          if (!profile.ok) return strategy.fail();
          subject = (await profile.json()).id;
        }
        phase = 'forum-account';
        await meta.blacklist.test(req.ip);
        const { uid, queued, message } = await accountFor(req, provider, subject);
        if (queued) return strategy.fail({ message });
        if (!uid) throw Error('Forum account unavailable');
        return strategy.success({ uid });
      })().catch(err => {
        const allowed = ['invalid_client', 'invalid_grant', 'invalid_request', 'access_denied',
          'OAUTH_INVALID_RESPONSE', 'OAUTH_INVALID_REQUEST', 'OAUTH_JWT_CLAIM_COMPARISON_FAILED',
          'OAUTH_JWT_TIMESTAMP_CHECK_FAILED', 'OAUTH_KEY_SELECTION_FAILED', 'OAUTH_UNSUPPORTED_OPERATION',
          'ERR_JWT_CLAIM_VALIDATION_FAILED', 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED', 'ERR_JWT_EXPIRED',
          'ERR_JWKS_NO_MATCHING_KEY', 'TELEGRAM_CALLBACK_REJECTED', 'TELEGRAM_MISSING_ID_TOKEN',
          'TELEGRAM_AUDIENCE_MISMATCH'];
        const code = [err?.error, err?.code].find(value => allowed.includes(value) || (typeof value === 'string' && /^TELEGRAM_TOKEN_HTTP_[45][0-9]{2}$/.test(value)));
        logger.warn('[mini-panel-social] ' + definition.name + ' failed at ' + phase + (code ? ' (' + code + ')' : ''));
        strategy.fail();
      });
    },
  });
}

exports.initialize = async function (strategies) {
  const settings = nconf.get('miniPanelSocial') || {};
  for (const [provider, definition] of Object.entries(providers)) {
    const current = settings[provider];
    if (!current?.clientId || !current.clientSecret) continue;
    try {
      const oidc = await import('openid-client');
      const config = await providerConfig(oidc, provider, current);
      const url = '/auth/mini-panel-' + provider;
      const callbackURL = url + '/callback';
      const callback = nconf.get('url').replace(/\/$/, '') + callbackURL;
      let credentials;
      if (provider === 'telegram') {
        const { createRemoteJWKSet, jwtVerify } = await import('jose');
        credentials = {
          clientId: String(current.clientId), clientSecret: current.clientSecret,
          jwks: createRemoteJWKSet(new URL('https://oauth.telegram.org/.well-known/jwks.json')),
          verify: jwtVerify,
        };
      }
      installStrategy(oidc, config, provider, callback, definition, credentials);
      strategies.push({
        name: 'mini-panel-' + provider, url, callbackURL, scope: definition.scope.split(' '),
        icons: provider === 'telegram' ? { svg: telegramIcon } :
          { normal: 'fa-brands fa-discord', square: 'fa-brands fa-discord' },
        labels: { login: 'Log in with ' + definition.name, register: 'Register with ' + definition.name },
      });
    } catch {
      logger.warn('[mini-panel-social] Could not configure ' + definition.name);
    }
  }
  return usernameSetup.prepare(strategies);
};

const usernameSetup = require('./username-setup');
exports.markSsoLogin = usernameSetup.validated;
exports.listAssociations = async function (data) {
  const identity = identityFrom({ miniPanelSocialIdentity: await user.getUserField(data.uid, 'miniPanelSocialIdentity') });
  if (identity && Number(await db.getObjectField(identityKey(identity.provider), identity.subject)) === Number(data.uid)) {
    data.associations.push({
      associated: true, url: '#', name: providers[identity.provider].name,
      icon: 'fa-brands fa-' + identity.provider,
      deauthUrl: nconf.get('url').replace(/\/$/, '') + '/deauth/mini-panel-social',
    });
  }
  return data;
};

exports.setupUsernameRoutes = async function (params) {
  await usernameSetup.setup(params);
  const { router, middleware } = params;
  const route = '/deauth/mini-panel-social';
  const base = nconf.get('relative_path') || '';
  async function canUnlink(uid) {
    return await user.hasPassword(uid) && await privileges.global.can('local:login', uid);
  }
  routes.setupPageRoute(router, route, [middleware.ensureLoggedIn], async (req, res) => {
    const identity = identityFrom({ miniPanelSocialIdentity: await user.getUserField(req.uid, 'miniPanelSocialIdentity') });
    if (!identity) return res.redirect(base + '/me/edit');
    return res.render('mini-panel-social-deauth', {
      title: 'Disconnect sign-in provider', provider: providers[identity.provider].name,
      canUnlink: await canUnlink(req.uid), csrf: generateToken(req), action: base + route,
    });
  });
  router.post(route, middleware.ensureLoggedIn, middleware.applyCSRF, middleware.requirePasswordAuth,
    routes.tryRoute(async (req, res) => {
      const uid = Number(req.uid);
      if (!await canUnlink(uid)) return res.sendStatus(403);
      const identity = identityFrom({ miniPanelSocialIdentity: await user.getUserField(uid, 'miniPanelSocialIdentity') });
      if (identity) {
        if (Number(await db.getObjectField(identityKey(identity.provider), identity.subject)) === uid) {
          await db.deleteObjectField(identityKey(identity.provider), identity.subject);
        }
        await user.setUserField(uid, 'miniPanelSocialIdentity', '');
      }
      return res.redirect(303, base + '/me/edit');
    }));
};
