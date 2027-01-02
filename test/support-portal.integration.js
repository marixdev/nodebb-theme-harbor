'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const benchpress = require('benchpressjs');
const dir = process.env.MPN_SUPPORT_TEST_DIR || path.join(__dirname, '../mpn-support');
const { buildAccountPortal } = require(path.join(dir, 'lib/mpn-account-portal'));
const { portalLabels } = require(path.join(dir, 'lib/mpn-portal-labels'));
const { createService } = require(path.join(dir, 'lib/mpn-bridge-service'));
const template = fs.readFileSync(path.join(dir, 'templates/mpn-support.tpl'), 'utf8');
test('support portal renders private account groups, localized states, links and escaped titles', async () => {
	const a = 'a'.repeat(64), b = 'b'.repeat(64);
	const records = {
		1: { owner: 7, license: a, title: '<script>alert(1)</script>', status: 'new', private: true },
		2: { owner: 7, license: b, title: 'Alpine issue', status: 'inprogress', private: true },
		3: { owner: 8, license: a, title: 'OTHER ACCOUNT', status: 'closed', private: true },
	};
	const service = createService({
		list: async () => Object.keys(records), get: async tid => records[tid],
		posts: async () => [{ content: '<img src=x onerror=alert(1)>', bySupport: true }],
	});
	const input = {
		uid: 7, accountServers: [{id:a,os:'Debian',masked:'139.***.99',cdKey:'SECRET_KEY'}, {id:b,os:'Alpine',masked:'192.***.12'}],
		accountIdentity: async (uid,id) => ({uid,id}), service, base:'/forum/support', labels:portalLabels('vi'),
	};
	const html = await benchpress.compileRender(template, await buildAccountPortal(input));
	assert.match(html, /Phiếu hỗ trợ của tôi|Phiếu của tôi/);
	assert.match(html, /Alpine issue/);
	assert.match(html, /Đang thực hiện/);
	assert.match(html, /Xem tất cả/);
	assert.match(html, /\/forum\/support\/1\?server(?:=|&#x3D;)/);
	assert.match(html, /&lt;script&gt;/);
	assert.doesNotMatch(html, /<script>|OTHER ACCOUNT|SECRET_KEY/);
	const detail = await benchpress.compileRender(template, await buildAccountPortal({ ...input, tid:'1' }));
	assert.match(detail, /Đội ngũ hỗ trợ/);
	assert.match(detail, /&lt;img/);
	assert.doesNotMatch(detail, /<img src=x/);
	assert.match(detail, /\/forum\/support\/1\/reply/);
	const empty = await benchpress.compileRender(template, await buildAccountPortal({ ...input, accountServers: [] }));
	assert.match(empty, /Hãy kích hoạt VPS/);
});
