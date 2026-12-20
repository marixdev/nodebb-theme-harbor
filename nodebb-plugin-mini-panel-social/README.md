# Mini Panel Social Sign-In

This NodeBB 4.16 plugin registers independent Telegram OpenID Connect and Discord OAuth 2.0 strategies with NodeBB. Set the provider application credentials in the private NodeBB configuration under `miniPanelSocial.telegram` and `miniPanelSocial.discord`. Each object accepts `clientId` and `clientSecret`. Missing credentials leave that provider disabled.

| Provider | Redirect URI on the Mini Panel forum |
| --- | --- |
| Telegram, BotFather → Bot Settings → Web Login | `https://forum.mpanel.biz/auth/mini-panel-telegram/callback` |
| Discord Developer Portal → OAuth2 → Redirects | `https://forum.mpanel.biz/auth/mini-panel-discord/callback` |

Install the package in the NodeBB directory, activate it, build assets, and restart NodeBB. Exercise both callbacks with provider test accounts before enabling them for public use. The integration uses only basic profile access. The NodeBB account is keyed by provider and provider subject, with no matching or merging by email. New accounts respect the forum's registration mode and approval queue. Existing password accounts still use the usual login. Use a single NodeBB app worker for social registration.
