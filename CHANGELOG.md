# Changelog

## 2026-12-22 — Live streaming updates + pre-limit alerts (Builders feedback)
- Builders review: not approved yet — clean dashboard/sandbox liked, too
  similar to other risk tools; team asked for "live streaming updates or
  alerts before a limit is reached" and invited resubmission in 30 days
  (~2027-01-21). Sandbox access stays on.
- Live streaming: `guardian.mjs` now opens the account-stream WebSocket
  (hand-rolled RFC6455 upgrade so the Bearer header actually goes out),
  relays frames to the dashboard over SSE `/events`, plus REST risk
  snapshots every 10s and push-triggered snapshots on account events.
  Verified live against the sandbox 2026-12-22 (stream connected, heartbeat
  relayed, snapshots flowing; equity $100,000, daily room $4,000, DD room
  $6,000). Polling fallback with UI-adjustable interval.
- Dashboard: live status dot + last-updated timestamp + stale watchdog,
  equity tick flash/delta, burn-rate ($/min) and projected time-to-floor,
  adjustable demo tick / sandbox refresh intervals.
- Pre-limit alerts: configurable thresholds (default 50/75/90% of either
  limit), upward-crossing detection with automatic re-arm, toast + banner,
  optional browser notifications, persistent alert history, test-alert and
  "simulate a bad hour" demo shock. Settings/history in localStorage
  (API key never stored).
- Tests: alert crossing/re-arm + burn/ETA math added to `test.mjs`;
  headless DOM test exercised every button (shock fires 50% alert at 51.1%
  daily used, reset/pause/threshold persistence all pass, no page errors).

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
