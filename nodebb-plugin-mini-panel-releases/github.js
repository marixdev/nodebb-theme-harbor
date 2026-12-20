'use strict';

const repo = 'marixdev/mini-panel';
const tagPattern = /^v\d+\.\d+\.\d+$/;
const shaPattern = /^[a-f0-9]{40}$/;
const languages = {
  vi: ['vi', 'Xem bản gốc tiếng Anh'],
  'zh-CN': ['zh', '查看英文原文'],
  ja: ['ja', '英語の原文を表示'],
  ko: ['ko', '영어 원문 보기'],
  de: ['de', 'Englischen Originaltext anzeigen'],
  fr: ['fr', 'Voir le texte original en anglais'],
  es: ['es', 'Ver el original en inglés'],
  'pt-BR': ['pt', 'Ver o original em inglês'],
  id: ['id', 'Lihat teks asli dalam bahasa Inggris'],
  ru: ['ru', 'Показать оригинал на английском'],
  tr: ['tr', 'İngilizce özgün metni göster'],
  th: ['th', 'ดูต้นฉบับภาษาอังกฤษ'],
  fil: ['fil', 'Tingnan ang orihinal sa Ingles'],
};

function section(markdown, tag) {
  const version = tag.slice(1);
  const lines = markdown.replaceAll('\r\n', '\n').split('\n');
  const start = lines.findIndex(line => line.startsWith('## [' + version + ']') ||
    line.startsWith('## ' + version + ' -'));
  if (start === -1) return null;
  const end = lines.findIndex((line, i) => i > start && (/^##\s/.test(line) || /^\[[\d.]+\]:/.test(line)));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n').trim() || null;
}

function makeGitHub({ token, fetcher = fetch } = {}) {
  async function get(url, { optional = false, api = true } = {}) {
    const headers = { 'User-Agent': 'nodebb-plugin-mini-panel-releases' };
    if (api && token) headers.Authorization = 'Bearer ' + token;
    const result = await fetcher(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (optional && result.status === 404) return null;
    if (!result.ok) throw new Error('GitHub returned HTTP ' + result.status);
    return api ? result.json() : result.text();
  }

  const api = path => get('https://api.github.com/repos/' + repo + path);
  return {
    release: tag => api('/releases/tags/' + encodeURIComponent(tag)),
    async *releases() {
      for (let page = 1; ; page++) {
        const releases = await api('/releases?per_page=30&page=' + page);
        yield* releases;
        if (releases.length < 30) return;
      }
    },
    async translations(tag, ref) {
      const { sha } = await api('/commits/' + encodeURIComponent(ref || tag));
      if (!shaPattern.test(sha || '')) throw new Error('Invalid source commit');
      const root = 'https://raw.githubusercontent.com/' + repo + '/' + sha + '/';
      const items = await Promise.all(Object.entries(languages).map(async ([locale, [file]]) => {
        const md = await get(root + 'translations/CHANGELOG.' + file + '.md', { optional: true, api: false });
        return [locale, md ? section(md, tag) : null];
      }));
      const english = await get(root + 'CHANGELOG.md', { optional: true, api: false });
      return { sha, english: english && section(english, tag), translations: Object.fromEntries(items.filter(([, note]) => note)) };
    },
  };
}

module.exports = { repo, tagPattern, shaPattern, languages, section, makeGitHub };
