import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9150 + Math.floor(Math.random() * 40);
const profile = mkdtempSync(path.join(tmpdir(), "np-"));
const child = spawn(CHROME, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  "--headless=new", "--hide-scrollbars", "--disable-gpu", "--window-size=1440,1000", "--no-first-run"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function jget(u, o = {}, t = 60) { let last;
  for (let i = 0; i < t; i++) { try { const r = await fetch(u, o); return { json: await r.json() }; } catch (e) { last = e; await sleep(250); } }
  throw new Error("cdp " + last?.message); }
await jget(`http://127.0.0.1:${PORT}/json/version`);
let seq = 0;
function mk(ws) { const p = new Map();
  ws.addEventListener("message", (ev) => { let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.id && p.has(m.id)) { const { resolve, reject } = p.get(m.id); p.delete(m.id); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); } });
  return (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; p.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params })); setTimeout(() => reject(new Error("t " + method)), 60000); }); }
const c = await jget(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" });
const ws = new WebSocket(c.json.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.addEventListener("open", r); ws.addEventListener("error", j); });
const send = mk(ws);
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: process.argv[2] });
await sleep(4000);
const ev = async (e, a=false) => (await send("Runtime.evaluate", {expression:e, returnByValue:true, awaitPromise:a})).result.value;
await ev("document.querySelector('[data-ai-open]').click()");
await sleep(600);
await ev(`(() => { const t=document.getElementById('aiInput'); t.value='烯烃复分解是什么'; document.getElementById('aiSend').click(); return true; })()`);
await sleep(2500);
console.log(await ev(`(() => { const b=document.querySelectorAll('.msg.bot'); const l=b[b.length-1]; return (l.textContent||'').replace(/\\s+/g,' ').slice(0,180); })()`));
const r = await send("Page.captureScreenshot", {format:"png"});
writeFileSync(process.argv[3], Buffer.from(r.data,"base64"));
ws.close(); try { child.kill(); } catch {}
process.exit(0);
