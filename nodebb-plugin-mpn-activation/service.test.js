'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync, randomBytes, createHash, verify } = require('node:crypto');
const { createService, ipInfo } = require('./service');
function fixture() {
  const data = new Map(), sets = new Map();
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  let now = 1_000_000;
  const service = createService({
    get: async key => data.get(key), put: async (key, value) => data.set(key, { ...data.get(key), ...value }),
    claim: async key => ++data.get(key).claimed || (data.get(key).claimed = 1),
    add: async (key, id) => { if (!sets.has(key)) sets.set(key, new Set()); sets.get(key).add(id); },
    members: async key => [...(sets.get(key) || [])],
    removeMember: async (key, value) => { sets.get(key)?.delete(value); },
    field: async (key, field, value) => { data.get(key)[field] = value; },
    remove: async key => { data.delete(key); sets.delete(key); },
    increment: async key => { const count = (data.get(key)?.count || 0) + 1; data.set(key, { count }); return count; },
  }, { secret: randomBytes(32), signingKey: privateKey, now: () => now });
  const begin = async (ip = '192.0.2.42', os = 'Alpine Linux 3.25') => {
    const secret = randomBytes(32).toString('hex');
    const proof = createHash('sha256').update(secret).digest('hex');
    return { ...await service.begin({ os, proof }, ip), secret };
  };
  return { service, begin, data, publicKey, expire: () => { now += 901_000; } };
}
test('IPv4 and IPv6 are masked and canonicalised', () => {
  assert.deepEqual(ipInfo('::ffff:192.0.2.42'), { ip: '192.0.2.42', masked: '192.***.***.42' });
  assert.equal(ipInfo('2001:0db8:0:0:0:0:0:01').ip, ipInfo('2001:db8::1').ip);
  assert.equal(ipInfo('2001:db8::1').masked, '2001:****:****:****:****:****:****:1');
  assert.throws(() => ipInfo('invalid'));
});
test('device proof and logged-in approval required; signed license and separate token', async () => {
  const { service, begin, data, publicKey } = fixture();
  const req = await begin();
  assert.deepEqual(await service.poll(req.code, req.secret), { status: 'pending' });
  await assert.rejects(service.approve(req.code, 0));
  await assert.rejects(service.poll(req.code, '0'.repeat(64)));
  assert.deepEqual(await service.preview(req.code), { masked: '192.***.***.42', os: 'Alpine Linux 3.25' });
  await service.approve(req.code, 7);
  const result = await service.poll(req.code, req.secret);
  const payload = Buffer.from(result.payload, 'base64url');
  assert.equal(result.status, 'active');
  assert.ok(verify(null, payload, publicKey, Buffer.from(result.signature, 'base64url')));
  assert.equal(JSON.parse(payload).uid, 7);
  assert.equal((await service.authenticate(result.token)).uid, 7);
  await assert.rejects(service.authenticate(JSON.parse(payload).cdKey));
  assert.ok(!JSON.stringify([...data]).includes('192.0.2.42'));
  assert.ok(!JSON.stringify([...data]).includes(req.secret));
  assert.ok(!JSON.stringify([...data]).includes(result.token));
});
test('reinstall reuses CD key for same account/IP, different account is isolated', async () => {
  const { service, begin } = fixture();
  for (const [uid, os] of [[7, 'Alpine Linux'], [7, 'Debian'], [8, 'Debian']]) {
    const req = await begin('192.0.2.42', os);
    await service.approve(req.code, uid);
  }
  const a = await service.servers(7), b = await service.servers(8);
  assert.equal(a.length, 1); assert.equal(b.length, 1);
  assert.equal(a[0].os, 'Debian'); assert.notEqual(a[0].cdKey, b[0].cdKey);
  await assert.rejects(service.servers(0));
});
test('expired and racing approvals cannot grant a second account access', async () => {
  const { service, begin, expire } = fixture();
  const req = await begin();
  const outcomes = await Promise.allSettled([service.approve(req.code, 7), service.approve(req.code, 8)]);
  assert.equal(outcomes.filter(x => x.status === 'fulfilled').length, 1);
  expire();
  await assert.rejects(service.poll(req.code, req.secret));
});

test('reinstall rotates support credential, retains CD key, and rejects stale polls', async () => {
  const { service, begin } = fixture();
  const a = await begin(); await service.approve(a.code, 7);
  const first = await service.poll(a.code, a.secret);
  const b = await begin(); await service.approve(b.code, 7);
  const second = await service.poll(b.code, b.secret);
  assert.notEqual(first.token, second.token);
  assert.equal(JSON.parse(Buffer.from(first.payload, 'base64url')).cdKey, JSON.parse(Buffer.from(second.payload, 'base64url')).cdKey);
  await assert.rejects(service.authenticate(first.token), {status: 401});
  await assert.rejects(service.poll(a.code, a.secret), {status: 409});
  assert.equal((await service.authenticate(second.token)).uid, 7);
  assert.equal((await service.poll(b.code, b.secret)).token, second.token);
});
test('owner alone can revoke support access; a revoked pending request cannot restore it', async () => {
  const { service, begin } = fixture();
  const req = await begin(); await service.approve(req.code, 7);
  const result = await service.poll(req.code, req.secret);
  const [{id,cdKey}] = await service.servers(7);
  await assert.rejects(service.revoke(8,id), {status:404});
  await service.revoke(7,id);
  await assert.rejects(service.authenticate(result.token), {status:401});
  await assert.rejects(service.poll(req.code,req.secret), {status:409});
  assert.equal((await service.servers(7))[0].cdKey,cdKey);
  assert.equal((await service.servers(7))[0].connected,false);
});
test('account deletion removes activation entries and device authentication', async () => {
  const { service, begin } = fixture();
  const req = await begin(); await service.approve(req.code, 7);
  const result = await service.poll(req.code,req.secret);
  await service.deleteAccount(7);
  assert.deepEqual(await service.servers(7),[]);
  await assert.rejects(service.authenticate(result.token),{status:401});
  const late = await begin();
  await assert.rejects(service.approve(late.code,7),{status:401});
});
test('rate limits share canonical IP buckets, reset with time, and never persist raw addresses', async () => {
  const { service, data, expire } = fixture();
  for(let i=0;i<12;i++) await service.limit('begin','192.0.2.42');
  await assert.rejects(service.limit('begin','::ffff:192.0.2.42'),{status:429});
  await service.limit('begin','192.0.2.43');
  assert.ok(!JSON.stringify([...data]).includes('192.0.2.42'));
  expire();
  await service.limit('begin','192.0.2.42');
});
