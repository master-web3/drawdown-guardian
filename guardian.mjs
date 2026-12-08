#!/usr/bin/env node
// Drawdown Guardian local helper.
//  node guardian.mjs            -> serve dashboard at http://localhost:8787
//  MFP_API_KEY=fp_test_... node guardian.mjs
//                               -> same, plus a read-only proxy so the key
//                                  never enters browser code (Builders rule).
//  MFP_API_KEY=fp_test_... node guardian.mjs check
//                               -> print account risk snapshot in terminal.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const KEY = process.env.MFP_API_KEY || "";
const BASE = KEY.startsWith("fp_live_")
  ? "https://developers.myfundedperpetuals.com"
  : "https://sandbox.myfundedperpetuals.com";
const dir = path.dirname(fileURLToPath(import.meta.url));

async function api(p) {
  const r = await fetch(BASE + p, { headers: { Authorization: "Bearer " + KEY } });
  if (!r.ok) throw new Error(`HTTP ${r.status} on ${p}`);
  return r.json();
}

if (process.argv[2] === "check") {
  if (!KEY) { console.error("Set MFP_API_KEY=fp_test_... first."); process.exit(1); }
  const { data } = await api("/v1/accounts");
  for (const a of data) {
    const detail = await api("/v1/accounts/" + encodeURIComponent(a.id));
    const r = (detail.data || detail).risk || {};
    console.log(`${a.display_name || a.name}  equity=$${r.equity}  ` +
      `daily room=$${r.daily_loss_room}  drawdown room=$${r.max_drawdown_room}  ` +
      `remaining profit=$${r.remaining_profit_equity}`);
  }
  process.exit(0);
}

const ALLOWED = [/^\/v1\/accounts(\/[^/]+)?$/, /^\/v1\/fills$/, /^\/v1\/positions$/];
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/proxy/")) {
    const p = url.pathname.slice(6);
    if (req.method !== "GET" || !ALLOWED.some(re => re.test(p))) {
      res.writeHead(403, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: "read-only proxy: GET accounts/fills/positions only" }));
    }
    if (!KEY) { res.writeHead(401); return res.end('{"error":"MFP_API_KEY not set"}'); }
    try {
      const r = await fetch(BASE + p + url.search,
        { headers: { Authorization: "Bearer " + KEY } });
      res.writeHead(r.status, { "content-type": "application/json" });
      return res.end(await r.text());
    } catch (e) { res.writeHead(502); return res.end(JSON.stringify({ error: String(e) })); }
  }
  try {
    const html = await readFile(path.join(dir, "index.html"));
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  } catch { res.writeHead(404); res.end("index.html not found"); }
}).listen(8787, () => console.log(
  `Drawdown Guardian at http://localhost:8787  (proxy ${KEY ? "ON, " + BASE : "off — demo mode"})`));
