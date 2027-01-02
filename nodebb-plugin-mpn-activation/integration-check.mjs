// Run only against the disposable NodeBB instance started by CI.
import assert from 'node:assert/strict';
import { createHash, createPrivateKey, createPublicKey, randomBytes, verify } from 'node:crypto';
const origin = 'http://127.0.0.1:4599';
const cookies = new Map();
async function request(path, {body, form, authenticated = false, csrf, ...options} = {}) {
  const headers = {};
  if (body) headers['content-type'] = 'application/json';
  if (form) headers['content-type'] = 'application/x-www-form-urlencoded';
  if (csrf) headers['x-csrf-token'] = csrf;
  if (authenticated) headers.cookie = [...cookies].map(([k,v])=>k+'='+v).join('; ');
  const response = await fetch(origin+path,{redirect:'manual',...options,headers,body:body?JSON.stringify(body):form?new URLSearchParams(form):undefined,method:body||form?'POST':options.method||'GET'});
  if (authenticated) for (const line of response.headers.getSetCookie()) {
    const [key,...value] = line.split(';')[0].split('=');
    cookies.set(key,value.join('='));
  }
  return response;
}
async function json(path, options) {
  const res = await request(path,options);
  assert.equal(res.status,200,path);
  return res.json();
}
const secret = randomBytes(32).toString('hex');
const proof = createHash('sha256').update(secret).digest('hex');
const pending = await json('/api/mpn/v1/activation/begin',{body:{os:'Alpine Linux',proof}});
assert.match(pending.masked,/\*/);
assert.deepEqual(await json('/api/mpn/v1/activation/poll',{body:{code:pending.code,secret}}),{status:'pending'});
const guest = await request('/activate',{authenticated:true});
assert.equal(guest.status,200);
assert.match(await guest.text(),/Create account/);
const config = await json('/api/config',{authenticated:true});
const login = await request('/login',{form:{username:'admin',password:process.env.ADMIN_PASSWORD,_csrf:config.csrf_token},authenticated:true});
assert.equal(login.status,200,'native login');
const signedLanding = await request('/landing?lang=vi',{authenticated:true});
assert.equal(signedLanding.status,200);
const signedLandingHTML = await signedLanding.text();
assert.match(signedLandingHTML,/href="\/my-servers">\s*VPS của tôi\s*<\/a>/u);
assert.match(signedLandingHTML,/href="\/me">\s*Hồ sơ\s*<\/a>/u);
assert.doesNotMatch(signedLandingHTML,/>\s*(?:global:profile|mpanel:profile|mpanel:my-servers)\s*</u);
const signedCategories = await request('/categories?lang=vi',{authenticated:true});
assert.equal(signedCategories.status,200);
assert.match(await signedCategories.text(),/href="\/my-servers">\s*VPS của tôi\s*<\/a>/u);
const page = await request('/activate',{authenticated:true});
assert.equal(page.status,200);
const html = await page.text();
const csrf = html.match(/name="_csrf" value="([^"]+)"/)?.[1];
assert.ok(csrf,'authenticated activation form');
const preview = await request('/activate',{form:{_csrf:csrf,code:pending.code},authenticated:true});
assert.equal(preview.status,200);
assert.match(await preview.text(),/Confirm activation/);
const approved = await request('/activate',{form:{_csrf:csrf,code:pending.code,confirm:'yes'},authenticated:true});
assert.equal(approved.status,303);
const receipt = await json('/api/mpn/v1/activation/poll',{body:{code:pending.code,secret}});
assert.equal(receipt.status,'active');
const pub = createPublicKey(createPrivateKey({key:Buffer.from(process.env.MPN_ACTIVATION_SIGNING_KEY,'base64'),format:'der',type:'pkcs8'}));
const payload = Buffer.from(receipt.payload,'base64url');
assert.ok(verify(null,payload,pub,Buffer.from(receipt.signature,'base64url')));
const license = JSON.parse(payload);
assert.equal(license.proof,proof);
const servers = await request('/my-servers',{authenticated:true});
assert.equal(servers.status,200);
const linked = await servers.text();
assert.ok(linked.includes(license.cdKey));
const revokeCsrf = linked.match(/name="_csrf" value="([^"]+)"/)?.[1];
assert.ok(revokeCsrf,'revoke CSRF token');
assert.equal((await request('/my-servers/revoke',{form:{_csrf:revokeCsrf,id:license.id},authenticated:true})).status,303);
assert.equal((await request('/api/mpn/v1/activation/poll',{body:{code:pending.code,secret}})).status,409);
console.log('Activation integration passed');
