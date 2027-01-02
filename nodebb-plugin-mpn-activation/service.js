'use strict';
const { createHmac, createHash, randomBytes, sign, timingSafeEqual } = require('node:crypto');
const { isIP, SocketAddress } = require('node:net');
const TTL = 900;
const hex = (value, n) => typeof value === 'string' && new RegExp(`^[a-f0-9]{${n}}$`).test(value);
const hash = value => createHash('sha256').update(value).digest('hex');
const equal = (a, b) => hex(a, 64) && hex(b, 64) && timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
const err = (status, message) => Object.assign(new Error(message), { status });
function ipInfo(raw) {
  if (typeof raw !== 'string' || !isIP(raw)) throw err(400, 'Invalid server address');
  if (raw.toLowerCase().startsWith('::ffff:') && isIP(raw.slice(7)) === 4) raw = raw.slice(7);
  const family = isIP(raw);
  const ip = new SocketAddress({ address: raw, family: family === 4 ? 'ipv4' : 'ipv6', port: 0 }).address;
  if (family === 6 && ip.startsWith('::ffff:') && isIP(ip.slice(7)) === 4) return ipInfo(ip.slice(7));
  if (family === 4) {
    const parts = ip.split('.');
    return { ip, masked: `${parts[0]}.***.***.${parts[3]}` };
  }
  // SocketAddress canonicalises IPv6; don't expose a full /64 or interface ID.
  const [left, right = ''] = ip.split('::');
  const a = left ? left.split(':') : [];
  const b = right ? right.split(':') : [];
  const parts = ip.includes('::') ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a;
  return { ip, masked: `${parts[0]}:****:****:****:****:****:****:${parts[7]}` };
}
function createService(store, { secret, signingKey, now = Date.now }) {
  if (!Buffer.isBuffer(secret) || secret.length !== 32 || signingKey?.asymmetricKeyType !== 'ed25519') throw new Error('Activation secrets not configured');
  const hmac = (purpose, value) => createHmac('sha256', secret).update(purpose + '\0' + value).digest('hex');
  const uidOK = uid => Number.isSafeInteger(uid) && uid > 0;
  async function pending(code) {
    if (!hex(code, 32)) throw err(404, 'Invalid or expired activation code');
    const record = await store.get(`pending:${hash(code)}`);
    if (!record || Number(record.expires) <= now()) throw err(404, 'Invalid or expired activation code');
    return record;
  }
  // Fixed windows are shared by all NodeBB workers. The global budget limits
  // database growth even if a client rotates addresses.
  async function limit(scope, rawIp, uid) {
    const policies = { begin: [12, 600], poll: [180, 3000], approve: [30, 600] };
    const [individual, global] = policies[scope];
    const window = Math.floor(now() / 60000);
    const consume = async (key, max) => {
      if (await store.increment(key, 120) > max) throw err(429, 'Too many activation requests; try again in a minute');
    };
    const { ip } = ipInfo(rawIp);
    await consume(`rate:${scope}:${window}:${hmac('rate-ip-v1', ip)}`, individual);
    if (uidOK(uid)) await consume(`rate:${scope}:${window}:uid:${uid}`, individual);
    await consume(`rate:${scope}:${window}:global`, global);
  }
  async function begin(body, rawIp) {
    const os = body?.os;
    const proof = body?.proof;
    if (typeof os !== 'string' || !/^[\p{L}\p{N} ._()+/-]{1,80}$/u.test(os) || !hex(proof, 64)) throw err(400, 'Invalid activation request');
    const { ip, masked } = ipInfo(rawIp);
    const fingerprint = hmac('ip-v1', ip);
    const code = randomBytes(16).toString('hex');
    const expires = now() + TTL * 1000;
    await store.put(`pending:${hash(code)}`, { fingerprint, masked, os, proof, expires, uid: 0 }, TTL);
    return { code, masked, expires };
  }
  async function preview(code) {
    const { masked, os, uid } = await pending(code);
    if (Number(uid)) throw err(409, 'Activation code already confirmed');
    return { masked, os };
  }
  async function approve(code, uid) {
    if (!uidOK(uid) || await store.get(`deleted:${uid}`)) throw err(401, 'Sign in required');
    const record = await pending(code);
    if (Number(record.uid) === uid) return;
    if (Number(record.uid)) throw err(409, 'Activation code already confirmed');
    // Atomic increment is shared between workers; if the winner crashes the client starts a fresh request.
    if (await store.claim(`pending:${hash(code)}`) !== 1) throw err(409, 'Activation code already claimed');
    const id = hmac('license-v1', `${uid}:${record.fingerprint}`);
    const key = 'MPN-' + hmac('cdkey-v1', id).slice(0, 20).toUpperCase().match(/.{5}/g).join('-');
    const previous = await store.get(`license:${id}`);
    // One current support credential per account/IP. Reinstalling rotates it
    // without changing the CD key or requiring existing hosted sites to stop.
    const token = hmac('device-v2', `${id}:${record.proof}`);
    const tokenHash = hash(token);
    const license = { id, uid, cdKey: key, masked: record.masked, os: record.os, created: previous?.created || now(), tokenHash };
    await store.put(`device:${tokenHash}`, { uid, id });

    await store.put(`license:${id}`, license);
    await store.add(`user:${uid}`, id);
    if (previous?.tokenHash && previous.tokenHash !== tokenHash) await store.remove(`device:${previous.tokenHash}`);
    if (await store.get(`deleted:${uid}`)) {
      await store.remove(`device:${tokenHash}`);
      await store.remove(`license:${id}`);
      await store.removeMember(`user:${uid}`, id);
      throw err(401, 'Account no longer available');
    }
    await store.put(`pending:${hash(code)}`, { ...record, uid, id }, Math.max(1, Math.ceil((Number(record.expires) - now()) / 1000)));
  }
  async function poll(code, secretValue) {
    const record = await pending(code);
    if (!hex(secretValue, 64) || !equal(hash(secretValue), record.proof)) throw err(401, 'Invalid device proof');
    if (!Number(record.uid)) return { status: 'pending' };
    const license = await store.get(`license:${record.id}`);
    if (!license || Number(license.uid) !== Number(record.uid)) throw err(409, 'Activation unavailable');
    // Per-installation support credential is distinct from the reusable CD Key and never stored raw.
    const token = hmac('device-v2', `${record.id}:${record.proof}`);
    if (!equal(hash(token), license.tokenHash)) throw err(409, 'Activation replaced or revoked; start again');
    const payload = Buffer.from(JSON.stringify({ version: 1, id: record.id, uid: Number(record.uid), cdKey: license.cdKey, proof: record.proof }));
    return { status: 'active', payload: payload.toString('base64url'), signature: sign(null, payload, signingKey).toString('base64url'), token };
  }
  async function servers(uid) {
    if (!uidOK(uid)) throw err(401, 'Sign in required');
    const ids = await store.members(`user:${uid}`);
    const records = await Promise.all(ids.map(id => store.get(`license:${id}`)));
    return records.filter(r => r && Number(r.uid) === uid).map(({ id, cdKey, masked, os, created, tokenHash }) => ({ id, cdKey, masked, os, created, connected: hex(tokenHash, 64) }));
  }
  async function authenticate(token) {
    if (!hex(token, 64)) throw err(401, 'Invalid device credential');
    const device = await store.get(`device:${hash(token)}`);
    if (!device || !uidOK(Number(device.uid))) throw err(401, 'Invalid device credential');
    const license = await store.get(`license:${device.id}`);
    if (!license || Number(license.uid) !== Number(device.uid) || !equal(hash(token), license.tokenHash)) throw err(401, 'Invalid device credential');
    return { uid: Number(device.uid), id: device.id };
  }
  async function accountIdentity(uid, id) {
    if (!uidOK(uid) || !hex(id, 64)) throw err(401, 'Invalid account');
    const license = await store.get(`license:${id}`);
    if (!license || Number(license.uid) !== uid) throw err(404, 'Server not found');
    return { uid, id };
  }
  async function revoke(uid, id) {
    await accountIdentity(uid, id);
    // Keep license/CD key: local receipt is still valid offline. Only support
    // authentication is revoked, and an old pending poll cannot restore it.
    const record = await store.get(`license:${id}`);
    await store.field(`license:${id}`, 'tokenHash', '');
    if (record?.tokenHash) await store.remove(`device:${record.tokenHash}`);
  }
  async function deleteAccount(uid) {
    if (!uidOK(uid)) throw err(401, 'Invalid account');
    // NodeBB fires the hook before deleting the account. Prevent late
    // approvals during account removal without keeping a permanent tombstone.
    await store.put(`deleted:${uid}`, { removed: 1 }, TTL * 2);
    for (const record of await servers(uid)) {
      const data = await store.get(`license:${record.id}`);
      if (data?.tokenHash) await store.remove(`device:${data.tokenHash}`);
      await store.remove(`license:${record.id}`);
    }
    await store.remove(`user:${uid}`);
  }
  return { begin, preview, approve, poll, servers, authenticate, accountIdentity, limit, revoke, deleteAccount };
}
module.exports = { createService, ipInfo, TTL };
