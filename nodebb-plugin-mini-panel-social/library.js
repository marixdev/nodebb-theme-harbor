'use strict';

const root = id => require.main.require(id);
const nconf = root('nconf');
const passport = root('passport');
const user = root('./src/user');
const meta = root('./src/meta');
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
    oidc.enableNonRepudiationChecks(config);
    return config;
  }
  return new oidc.Configuration({
    issuer: 'https://discord.com',
    authorization_endpoint: 'https://discord.com/oauth2/authorize',
    token_endpoint: 'https://discord.com/api/oauth2/token',
    token_endpoint_auth_methods_supported: ['client_secret_post'],
  }, settings.clientId, settings.clientSecret, oidc.ClientSecretPost(settings.clientSecret));
}

function installStrategy(oidc, config, provider, callback, definition) {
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
        const tokens = await oidc.authorizationCodeGrant(config, url, {
          expectedState: expected.state,
          ...(telegram ? { pkceCodeVerifier: expected.verifier, idTokenExpected: true } : {}),
        }, telegram ? { client_id: config.clientMetadata().client_id } : undefined);
        phase = 'provider-identity';
        let subject;
        if (telegram) {
          subject = tokens.claims()?.sub;
        } else {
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
          'OAUTH_JWT_TIMESTAMP_CHECK_FAILED', 'OAUTH_KEY_SELECTION_FAILED', 'OAUTH_UNSUPPORTED_OPERATION'];
        const code = [err?.error, err?.code].find(value => allowed.includes(value));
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
      installStrategy(oidc, config, provider, callback, definition);
      strategies.push({
        name: 'mini-panel-' + provider, url, callbackURL, scope: definition.scope.split(' '),
        icons: { normal: 'fa-brands fa-' + provider, square: 'fa-brands fa-' + provider },
        labels: { login: 'Log in with ' + definition.name, register: 'Register with ' + definition.name },
      });
    } catch {
      logger.warn('[mini-panel-social] Could not configure ' + definition.name);
    }
  }
  return strategies;
};
