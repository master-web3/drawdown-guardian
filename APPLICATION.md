# MyFundedPerps Builders — application draft (Drawdown Guardian)

> For Master to review and submit at https://myfundedperpetuals.com/builders
> (nothing has been submitted yet). Fill the two bracketed links after the
> GitHub push / demo deploy.

**Builder:** masterweb3 (X: @masterweb3_) · GitHub: elvismapozi
**Project:** Drawdown Guardian
**Repo:** [https://github.com/elvismapozi/drawdown-guardian]
**Live demo:** [demo URL — works instantly, no key needed]

## What I built

Drawdown Guardian is a read-only risk dashboard for MyFundedPerps challenge
accounts. Traders usually fail evaluations by drifting into the daily loss
limit or max drawdown without noticing how close the floor is. Guardian makes
that distance impossible to miss:

- Equity curve with both breach floors drawn on the chart
- Traffic-light gauges for daily-loss room and max-drawdown room
  (green <50% used, yellow 50–80%, red ≥80%), with alerts at 50/80/95%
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
- Sandbox-first: built and tested against `sandbox.myfundedperpetuals.com`
  with `fp_test_` keys; polling (15s) stays inside the 30 GET/min budget
- Keys never touch browser storage: in-memory only, or via the included local
  read-only proxy (`guardian.mjs`) so the key stays out of browser code
- Zero dependencies, MIT licensed, unit-tested risk math (`node test.mjs`)

## Roadmap

1. Account WebSocket stream instead of polling
2. Telegram/Discord alerts at 50/80/95% of a loss limit used
3. Breach-at price per open position
4. MCP tool + CLI command ("how much room do I have?")
5. Multi-account view, weekly risk reports, build-in-public updates

## Why me

I trade prop-style challenges myself and kept losing accounts to limit
breaches, not bad strategy. I build in public (GitHub: elvismapozi) and will
keep shipping Guardian weekly, offering it to MyFundedPerps traders first.
