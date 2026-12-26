'use strict';

const url = 'https://api.github.com/repos/marixdev/mini-panel/releases/latest';
const tagPattern = /^v\d+\.\d+\.\d+$/;

// Keep the last verified stable release through a temporary API failure.
// Concurrent requests share a single lookup; normal traffic only checks every five minutes.
function makeLatestRelease({ fetcher = fetch, now = Date.now } = {}) {
  let current = 'v1.4.0'; // Verified stable release when this theme revision was prepared.
  let nextCheck = 0;
  let pending;
  return async function latestRelease() {
    if (now() < nextCheck) return current;
    if (!pending) {
      pending = (async () => {
        try {
          const response = await fetcher(url, {
            headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'nodebb-theme-harbor' },
            signal: AbortSignal.timeout(2500),
            redirect: 'error',
          });
          if (!response.ok) throw new Error('GitHub unavailable');
          const data = await response.json();
          if (!tagPattern.test(data.tag_name || '') || data.draft || data.prerelease) throw new Error('Invalid stable release');
          current = data.tag_name;
          nextCheck = now() + 5 * 60 * 1000;
        } catch {
          nextCheck = now() + 60 * 1000;
        }
        return current;
      })().finally(() => { pending = undefined; });
    }
    return pending;
  };
}

// Use the very same public count as the landing page. No credentials or invented fallback.
function makeInstallCount({ fetcher = fetch, now = Date.now } = {}) {
  let current = null;
  let verifiedAt = 0;
  let nextCheck = 0;
  let pending;
  const valid = () => now() - verifiedAt < 10 * 60 * 1000 ? current : null;
  return async function installCount() {
    if (now() < nextCheck) return valid();
    if (!pending) {
      pending = (async () => {
        try {
          const response = await fetcher('https://mpanel.biz/api/installations/count', {
            headers: { Accept: 'application/json', 'User-Agent': 'nodebb-theme-harbor' },
            signal: AbortSignal.timeout(2500),
            redirect: 'error',
          });
          if (!response.ok) throw new Error('Statistics unavailable');
          const { count } = await response.json();
          if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid installation count');
          current = count;
          verifiedAt = now();
          nextCheck = now() + 60 * 1000;
        } catch {
          nextCheck = now() + 30 * 1000;
        }
        return valid();
      })().finally(() => { pending = undefined; });
    }
    return pending;
  };
}

module.exports = { makeLatestRelease, makeInstallCount };
