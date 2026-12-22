# 🛡 Drawdown Guardian

**Real-time loss-limit protection for MyFundedPerps challenge accounts.**

Most challenge accounts don't fail because the strategy is bad — they fail because
one bad hour eats the daily loss limit before the trader notices how close the
floor was. Drawdown Guardian watches the two numbers that end accounts
(daily-loss room and max-drawdown room), shows them as traffic-light gauges,
configurable pre-limit alerts (default 50% / 75% / 90% of a limit used), and
sizes your next trade so a
stop-out can never take more than a safe slice of the room you have left.

Built for the [MyFundedPerps Builders Program](https://myfundedperpetuals.com/builders).
Independent community tool — not official MyFundedPerps software. **Read-only:
it never places, modifies or cancels orders**, and it promises no profits or
guaranteed passes.

## What you see

- **Equity curve** with both breach floors drawn as red dashed lines
- **Loss-limit gauges** — dollars of room left, % of limit used, green <50%,
  yellow 50–80%, red ≥80% (same thresholds the platform itself uses)
- **Live streaming updates** — equity/P&L/room tick continuously with a
  last-updated timestamp, tick delta, burn-rate and projected time-to-floor;
  stale-data watchdog if updates stop. Demo tick and sandbox refresh intervals
  are adjustable in the UI
- **Pre-limit alerts** — configurable thresholds (default 50% / 75% / 90% of
  either limit used) fire the moment usage crosses them: in-app toast +
  banner with concrete guidance (halve risk / reduce / close), optional
  browser notifications, persistent alert history, test-alert button, and a
  "simulate a bad hour" demo shock so you can watch them fire. Alerts re-arm
  automatically when room recovers
- **Challenge pace** — profit-target progress, remaining profit (equity basis),
  required $/day vs your actual pace
- **Position-size calculator** — risk % + stop distance → notional and size,
  hard-capped by remaining drawdown room
- **Open positions + trade journal** auto-filled from fills (fees, realized P&L)

## Run it (30 seconds, no key needed)

Demo mode works immediately with realistic simulated data ticking every 1.2s:

```bash
# option A: just open the file
open index.html            # or double-click it

# option B: local server (recommended; enables the key-safe proxy)
node guardian.mjs          # http://localhost:8787
```

## Connect a real sandbox account

1. In MyFundedPerps → API Key settings, create a **Test (Sandbox)**,
   **Read Only** key (`fp_test_…`). Sandbox accounts start at $100,000 simulated.
2. Recommended: keep the key out of the browser entirely —

   ```bash
   MFP_API_KEY=fp_test_... node guardian.mjs
   ```

   then open http://localhost:8787 and paste the key once; requests go through
   the local read-only proxy (GET accounts/fills/positions only, everything
   else is refused). Or check from the terminal:

   ```bash
   MFP_API_KEY=fp_test_... node guardian.mjs check
   ```

3. Direct paste also works; the key is held **in memory only** — never written
   to localStorage, disk, or this repo (Builders rule: no keys in browser code).

Live mode streams: `guardian.mjs` opens the MyFundedPerps account-stream
WebSocket (`wss://account-stream.myfundedperpetuals.com/v1/sandbox/stream`,
Bearer auth in the upgrade header — browsers cannot set that header, so the
stream terminates in the local proxy) and relays updates to the dashboard
over Server-Sent Events (`/events`), together with REST risk snapshots every
10s and a push-triggered snapshot on every account event. Polling fallback
(interval adjustable in the UI, default 15s) stays inside the sandbox budget
of 30 GET/min per key. Behind an HTTP proxy, start it with
`node --use-env-proxy guardian.mjs`.

## MyFundedPerps integration points (verified against docs, 2026-12-08)

| Surface | Use in Guardian |
|---|---|
| `GET /v1/accounts`, `GET /v1/accounts/{id}` | `risk` snapshot: equity, unrealized P&L, gross exposure, `daily_loss_floor/room`, `max_drawdown_floor/room`, `remaining_profit_equity`, `requirements` (daily/DD/target %) |
| `GET /v1/fills?account_id=…` | trade journal (price, size, notional, fee, realized P&L) |
| Bearer auth, `fp_test_` → `sandbox.myfundedperpetuals.com`, `fp_live_` → `developers.myfundedperpetuals.com` | environment isolation; Guardian refuses live keys in the browser |
| `wss://account-stream.myfundedperpetuals.com/v1/sandbox/stream` | live account stream, terminated in `guardian.mjs` and relayed to the dashboard via SSE (verified connected 2026-12-22) |
| MCP `https://mcp.myfundedperpetuals.com`, CLI `fperp` | roadmap: "how much room do I have?" as an MCP tool / terminal command |

Docs: <https://docs.myfundedperpetuals.com/quickstart> ·
<https://docs.myfundedperpetuals.com/sandbox> ·
<https://docs.myfundedperpetuals.com/trading-with-api>

## Architecture

- `index.html` — the whole dashboard, zero dependencies, no build step.
  Pure risk math (`roomUsedPct`, `positionSize`, `pace`) is isolated between
  `CALC-START/END` markers and unit-tested.
- `guardian.mjs` — optional Node helper: static server + read-only API proxy
  + account-stream WebSocket client with SSE relay (`/events`, `/health`)
  + terminal risk check. No npm installs.
- `test.mjs` — `node test.mjs` verifies gauge thresholds, pre-limit alert
  crossing/re-arm logic, burn-rate/time-to-floor math, calculator math
  (including the drawdown-room cap) and pace math.

Demo rules model a $25,000 Select-style account (9% target, 3% daily loss,
3% static drawdown). In live mode every figure comes from the account's own
`risk.requirements`, so other plans render correctly.

## Roadmap

1. Telegram/Discord delivery of the pre-limit alerts (in-app + browser
   notifications shipped 2026-12-22)
2. Live-environment stream verification with a funded-stage account
3. "Breach-at price" per open position (price where the account hits its floor)
4. MCP tool + `fperp`-style CLI command: `guardian room`
5. Multi-account view sorted by tightest room; weekly risk report export
6. Public hosted demo + build-in-public thread

## License

MIT — see [LICENSE](LICENSE).
