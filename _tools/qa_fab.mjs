import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9950 + Math.floor(Math.random() * 40);
const profile = mkdtempSync(path.join(tmpdir(), "dbg-"));
const child = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  "--headless=new", "--hide-scrollbars", "--disable-gpu",
  "--window-size=1440,1000", "--no-first-run",
], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function jget(u, o = {}, t = 60) {
  let last;
  for (let i = 0; i < t; i++) {
    try { const r = await fetch(u, o); return { json: await r.json() }; } catch (e) { last = e; await sleep(250); }
  }
  throw new Error("cdp " + last?.message);
}
await jget(`http://127.0.0.1:${PORT}/json/version`);
let seq = 0;
function mk(ws) {
  const p = new Map();
  ws.addEventListener("message", (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.id && p.has(m.id)) { const { resolve, reject } = p.get(m.id); p.delete(m.id); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); }
  });
  return (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq; p.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => reject(new Error("t " + method)), 60000);
  });
}
const c = await jget(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" });
const ws = new WebSocket(c.json.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.addEventListener("open", r); ws.addEventListener("error", j); });
const send = mk(ws);
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "http://127.0.0.1:4321/" });
await sleep(3500);
const r = await send("Runtime.evaluate", {
  returnByValue: true,
  expression: `(() => {
    const out = {};
    const fab = document.querySelector('.fab');
    out.exists = !!fab;
    if (fab) {
      const cs = getComputedStyle(fab);
      const b = fab.getBoundingClientRect();
      out.rect = {x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height)};
      out.style = {opacity: cs.opacity, display: cs.display, visibility: cs.visibility,
                   zIndex: cs.zIndex, position: cs.position, animation: cs.animationName,
                   bg: cs.backgroundImage.slice(0, 60)};
      const pt = document.elementFromPoint(b.x + b.width/2, b.y + b.height/2);
      out.topElementAtFab = pt ? (pt.className || pt.tagName) : null;
    }
    out.aiButtons = document.querySelectorAll('[data-ai-open]').length;
    out.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return out;
  })()`,
});
console.log(JSON.stringify(r.result.value, null, 1));
ws.close(); try { child.kill(); } catch {}
process.exit(0);
