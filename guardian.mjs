#!/usr/bin/env node
// Drawdown Guardian local helper.
//  node guardian.mjs            -> serve dashboard at http://localhost:8787
//  MFP_API_KEY=fp_test_... node guardian.mjs
//                               -> same, plus a read-only proxy so the key
//                                  never enters browser code (Builders rule).
//  MFP_API_KEY=fp_test_... node guardian.mjs check
//                               -> print account risk snapshot in terminal.
//
// Live streaming: with a key set, the server also opens the MyFundedPerps
// account-stream WebSocket (sandbox: wss://account-stream.myfundedperpetuals.com
// /v1/sandbox/stream, Bearer auth in the upgrade header — browsers cannot set
// that header, which is why the stream terminates here) and relays updates to
// the dashboard over Server-Sent Events at /events, together with REST risk
// snapshots every 10s. The key never enters browser code.
import http from "node:http";
import https from "node:https";
import crypto from "node:crypto";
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

/* ---- live streaming relay (SSE) ---- */
const sseClients = new Set();
let upstream = null, upstreamState = KEY ? "connecting" : "no-key", pollBusy = false;
function broadcast(event, data) {
  const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) { try { res.write(frame); } catch { sseClients.delete(res); } }
}
async function pollSnapshot() {
  if (!KEY || pollBusy || !sseClients.size) return;
  pollBusy = true;
  try {
    const { data } = await api("/v1/accounts");
    if (data?.length) {
      const detail = await api("/v1/accounts/" + encodeURIComponent(data[0].id));
      broadcast("snapshot", detail.data || detail);
    }
  } catch (e) { broadcast("notice", { error: String(e.message || e) }); }
  pollBusy = false;
}
/* Minimal WebSocket client: Node's built-in WebSocket cannot be relied on to
   send the Authorization header, so do the RFC6455 upgrade by hand.
   Server frames are unmasked; we only need text + ping/pong + close. */
function connectUpstream(url, onFrame, onState) {
  const u = new URL(url);
  const wsKey = crypto.randomBytes(16).toString("base64");
  const req = https.request({
    hostname: u.hostname, port: 443, path: u.pathname + u.search, method: "GET",
    headers: { Authorization: "Bearer " + KEY, Connection: "Upgrade", Upgrade: "websocket",
      "Sec-WebSocket-Version": "13", "Sec-WebSocket-Key": wsKey },
  });
  req.on("upgrade", (res, socket) => {
    onState("connected");
    let buf = Buffer.alloc(0), frags = [];
    socket.on("data", chunk => {
      buf = Buffer.concat([buf, chunk]);
      for (;;) {
        if (buf.length < 2) return;
        const fin = buf[0] & 0x80, op = buf[0] & 0x0f;
        let len = buf[1] & 0x7f, off = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        if (buf.length < off + len) return;
        const payload = buf.subarray(off, off + len);
        buf = buf.subarray(off + len);
        if (op === 9) { // ping -> pong (client frames must be masked)
          const mask = crypto.randomBytes(4);
          const masked = Buffer.from(payload.map((b, i) => b ^ mask[i % 4]));
          socket.write(Buffer.concat([Buffer.from([0x8a, 0x80 | payload.length]), mask, masked]));
        } else if (op === 8) {
          onState("closed " + (payload.length >= 2 ? payload.readUInt16BE(0) : 1005));
          socket.end(); return;
        } else if (op === 1 || op === 0) {
          frags.push(payload);
          if (fin) { onFrame(Buffer.concat(frags).toString("utf8")); frags = []; }
        }
      }
    });
    socket.on("error", e => onState("error: " + e.message));
    socket.on("close", () => onState("closed"));
  });
  req.on("response", res => { // upgrade refused (401/403...)
    let body = ""; res.on("data", c => body += c);
    res.on("end", () => onState("refused HTTP " + res.statusCode + " " + body.slice(0, 120)));
  });
  req.on("error", e => onState("error: " + e.message));
  req.setTimeout(15000, () => { req.destroy(); onState("error: connect timeout"); });
  req.end();
}
function startUpstream() {
  if (!KEY || upstream) return;
  upstream = true;
  const url = KEY.startsWith("fp_live_")
    ? "wss://account-stream.myfundedperpetuals.com/v1/stream"
    : "wss://account-stream.myfundedperpetuals.com/v1/sandbox/stream";
  connectUpstream(url,
    text => {
      let frame; try { frame = JSON.parse(text); } catch { return; }
      broadcast("stream", frame);
      if (frame.type !== "heartbeat") pollSnapshot(); // push-triggered fresh risk snapshot
    },
    state => {
      upstreamState = state + (state === "connected" ? "" : " (REST snapshots continue)");
      if (state === "connected") console.log("account-stream connected:", url);
      if (state.startsWith("closed") || state.startsWith("refused") || state.startsWith("error")) {
        upstream = null;
        if (!state.includes("4001") && !state.includes("401") && !state.includes("403"))
          setTimeout(startUpstream, 30000); // revoked/expired key: do not retry
      }
    });
}
setInterval(pollSnapshot, 10000);
setInterval(() => broadcast("ping", { t: Date.now() }), 20000);
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, proxy: !!KEY, upstream: upstreamState,
      environment: KEY.startsWith("fp_live_") ? "live" : "sandbox" }));
  }
  if (url.pathname === "/events") {
    res.writeHead(200, { "content-type": "text/event-stream",
      "cache-control": "no-cache", connection: "keep-alive" });
    res.write(`event: notice\ndata: ${JSON.stringify({ upstream: upstreamState })}\n\n`);
    sseClients.add(res);
    startUpstream(); pollSnapshot();
    req.on("close", () => sseClients.delete(res));
    return;
  }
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
}).listen(8787, () => {
  console.log(`Drawdown Guardian at http://localhost:8787  (proxy ${KEY ? "ON, " + BASE : "off — demo mode"})`);
  if (KEY) startUpstream();
});
