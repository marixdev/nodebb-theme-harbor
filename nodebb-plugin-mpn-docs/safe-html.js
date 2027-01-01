'use strict';
const sanitize = require('sanitize-html');
const clean = html => sanitize(html, {
  allowedTags: [...sanitize.defaults.allowedTags, 'img', 'details', 'summary', 'del', 'kbd'],
  allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt', 'title'], code: ['class'], h1: ['id'], h2: ['id'], h3: ['id'], h4: ['id'], h5: ['id'], h6: ['id'], ol: ['start'], th: ['align'], td: ['align'] },
  allowedSchemes: ['http', 'https', 'mailto'], allowProtocolRelative: false,
  transformTags: { img: (tagName, attribs) => ({ tagName, attribs: attribs.src?.startsWith('/docs-assets/') ? attribs : { alt: attribs.alt || '' } }) },
});
module.exports = { clean };
