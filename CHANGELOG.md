# Changelog

## 2026-12-08 — Live sandbox verified
- Builders application submitted (In Review); sandbox access granted.
- Created a read-only sandbox key and verified live mode end-to-end against
  `sandbox.myfundedperpetuals.com`: `GET /v1/accounts`,
  `GET /v1/accounts/{id}` (risk snapshot: equity $100,000, daily-loss room
  $4,000 at 4%, max-drawdown room $6,000 at 6%, profit target 8%),
  `GET /v1/fills` — all HTTP 200.
- Fixed `node guardian.mjs check`: the accounts list carries no `risk`
  block, so it now fetches each account detail (where `risk` lives) before
  printing. Output verified against the live sandbox account.
- Browser-direct connect from GitHub Pages is CORS-blocked (confirmed);
  the local `guardian.mjs` proxy route is the supported live path, which
  also keeps the key out of browser code per Builders rules.
