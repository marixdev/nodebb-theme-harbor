'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const { clean }=require('./safe-html');
test('documentation preserves headings, code and local screenshots',()=>{
  const html=clean('<h2 id="setup">Setup</h2><pre><code class="language-sh">mpn version</code></pre><img src="/docs-assets/en/setup.png" alt="Setup">');
  assert.match(html,/id="setup"/); assert.match(html,/mpn version/); assert.match(html,/\/docs-assets\/en\/setup.png/);
});
test('active content and external image URLs are removed',()=>{
  const html=clean('<script>alert(1)</script><iframe src="https://example.org"></iframe><img src="https://example.org/track" onerror="alert(1)"><a href="javascript:alert(1)">click</a><img src="/docs-assets/en/setup.png" onload="alert(2)">');
  assert.doesNotMatch(html,/script|iframe|example\.org|onerror|onload|javascript|alert\(/);
  assert.match(html,/\/docs-assets\/en\/setup.png/);
});
