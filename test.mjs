// Unit tests for the pure risk math embedded in index.html.
// Run: node test.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert";
const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const src = html.split("/* ===CALC-START===")[1].split("/* ===CALC-END=== */")[0]
  .replace(/^.*?\*\//s, "");
const { roomUsedPct, gaugeColor, positionSize, pace, alertLevel, crossedThresholds, burnRatePerMin, minutesToFloor } =
  new Function(src + ";return {roomUsedPct,gaugeColor,positionSize,pace,alertLevel,crossedThresholds,burnRatePerMin,minutesToFloor}")();

// $25k account, 3% daily limit = $750, floor at dayStart-$750.
assert.equal(roomUsedPct(25000, 24250, 750), 0);          // at start: nothing used
assert.equal(roomUsedPct(24625, 24250, 750), 50);         // halfway to floor
assert.equal(roomUsedPct(24250, 24250, 750), 100);        // at floor: breached
assert.equal(roomUsedPct(26000, 24250, 750), 0);          // in profit: clamped
assert.equal(gaugeColor(49), "green");
assert.equal(gaugeColor(50), "yellow");
assert.equal(gaugeColor(80), "red");

// Calculator: 0.5% of $25,000 = $125 risk; 1.5% stop -> $8,333 notional.
let c = positionSize({ equity: 25000, riskPct: 0.5, stopPct: 1.5, entry: 100000,
                       remainingRoom: 750, roomSharePct: 100 });
assert.ok(Math.abs(c.risk - 125) < 1e-9 && Math.abs(c.notional - 8333.33) < 0.01);
assert.ok(Math.abs(c.size - 0.083333) < 1e-6 && c.capped === false);

// Room cap: only $200 room left, max 25% per trade -> risk capped at $50.
c = positionSize({ equity: 24450, riskPct: 0.5, stopPct: 1.5, entry: 100000,
                   remainingRoom: 200, roomSharePct: 25 });
assert.equal(c.risk, 50); assert.equal(c.capped, true);
assert.ok(Math.abs(c.notional - 3333.33) < 0.01);

// Pace: $25k, 9% target = $27,250; equity $25,900 -> $1,350 left, 40% done.
const p = pace({ starting: 25000, equity: 25900, targetPct: 9, daysElapsed: 6, daysLeft: 14 });
assert.ok(Math.abs(p.target-27250)<1e-6); assert.ok(Math.abs(p.needed-1350)<1e-6);
assert.ok(Math.abs(p.progressPct - 40) < 1e-9);
assert.ok(Math.abs(p.requiredPerDay - 96.43) < 0.01);
assert.ok(Math.abs(p.actualPerDay - 150) < 1e-9);

// Pre-limit alerts: levels + upward-crossing detection (no repeat while above).
assert.equal(alertLevel(49,[50,75,90]),0);
assert.equal(alertLevel(50,[50,75,90]),50);
assert.equal(alertLevel(88,[50,75,90]),75);
assert.equal(alertLevel(97,[50,75,90]),90);
assert.deepEqual(crossedThresholds(40,55,[50,75,90]),[50]);
assert.deepEqual(crossedThresholds(40,92,[50,75,90]),[50,75,90]); // gap move fires all
assert.deepEqual(crossedThresholds(80,85,[50,75,90]),[]);          // already above: silent
assert.deepEqual(crossedThresholds(85,60,[50,75,90]),[]);          // recovery: re-arms
assert.deepEqual(crossedThresholds(60,76,[50,75,90]),[75]);        // fires again after re-arm

// Burn rate + time-to-floor projection.
assert.equal(burnRatePerMin([{t:0,eq:25000},{t:60000,eq:24900}]),-100);
assert.equal(burnRatePerMin([{t:0,eq:25000}]),0);
assert.equal(minutesToFloor(24700,24250,-100),4.5);
assert.equal(minutesToFloor(24700,24250,50),Infinity);  // recovering: no ETA
assert.equal(minutesToFloor(24250,24250,-100),0);

console.log("All Drawdown Guardian math tests passed.");
