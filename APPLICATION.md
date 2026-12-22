# MyFundedPerps Builders — application draft (Drawdown Guardian)

> Resubmission draft. First submission reviewed 2026-12-22: not approved
> yet — team liked the clean dashboard/sandbox, said it covered similar
> ground to other risk tools, and asked for "live streaming updates or
> alerts before a limit is reached", inviting a new submission in 30 days
> (~2027-01-21). Both features shipped 2026-12-22 (see below). Do not
> resubmit before ~2027-01-21, and only on Master's word.

**Builder:** masterweb3 (X: @masterweb3_) · GitHub: master-web3
**Project:** Drawdown Guardian
**Repo:** https://github.com/master-web3/drawdown-guardian
**Live demo:** https://master-web3.github.io/drawdown-guardian/ (works instantly, no key needed)

## What I built

Drawdown Guardian is a read-only risk dashboard for MyFundedPerps challenge
accounts. Traders usually fail evaluations by drifting into the daily loss
limit or max drawdown without noticing how close the floor is. Guardian makes
that distance impossible to miss:

- Equity curve with both breach floors drawn on the chart
- Traffic-light gauges for daily-loss room and max-drawdown room
  (green <50% used, yellow 50–80%, red ≥80%)
- **Live streaming updates** (new since review): account-stream WebSocket
  relayed to the dashboard, last-updated timestamp, burn-rate and projected
  time-to-floor, stale-data watchdog
- **Pre-limit alerts** (new since review): configurable 50/75/90% thresholds
  on either limit, toast + banner + optional browser notifications,
  persistent alert history, test alert and a demo "bad hour" shock
- Challenge pace: profit-target progress and required $/day vs actual pace
- Position-size calculator (risk % + stop distance → size) hard-capped by
  remaining drawdown room, so one stop-out can't end the account
- Trade journal auto-filled from fills

It runs today: open the demo and it ticks with simulated data; connect a
read-only sandbox key (`fp_test_`) and it renders the real account risk
snapshot. It never places orders and promises no profits or passes.

## How it uses MyFundedPerps

- REST `GET /v1/accounts/{id}` risk snapshot (equity, loss floors/room,
  remaining profit, requirements) and `GET /v1/fills` for the journal
- Account-stream WebSocket (`/v1/sandbox/stream`) terminated in the local
  proxy and relayed via SSE, verified connected against the sandbox
  2026-12-22; REST snapshot fallback stays inside the 30 GET/min budget
- Sandbox-first: built and tested against `sandbox.myfundedperpetuals.com`
  with `fp_test_` keys
- Keys never touch browser storage: in-memory only, or via the included local
  read-only proxy (`guardian.mjs`) so the key stays out of browser code
- Zero dependencies, MIT licensed, unit-tested risk math (`node test.mjs`)

## Roadmap

1. Telegram/Discord delivery of pre-limit alerts
2. Live-environment stream verification
3. Breach-at price per open position
4. MCP tool + CLI command ("how much room do I have?")
5. Multi-account view, weekly risk reports, build-in-public updates

## Why me

I trade prop-style challenges myself and kept losing accounts to limit
breaches, not bad strategy. I build in public (GitHub: master-web3) and will
keep shipping Guardian weekly, offering it to MyFundedPerps traders first.
