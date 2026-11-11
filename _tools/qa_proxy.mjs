// 验证浏览器端走 /api/ask 代理：提问 → 流式答案 → 来源按钮 → 自动跳转；再验未命中
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9200 + Math.floor(Math.random() * 60);
const BASE = process.argv[2] || "http://127.0.0.1:4400/";
const OUT = process.argv[3] || "D:\\A清华\\现代化学创新思维训练\\_qa\\proxy";
mkdirSync(OUT, { recursive: true });

const profile = mkdtempSync(path.join(tmpdir(), "px-"));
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
    setTimeout(() => reject(new Error("t " + method)), 90000);
  });
}
const c = await jget(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" });
const ws = new WebSocket(c.json.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.addEventListener("open", r); ws.addEventListener("error", j); });
const send = mk(ws);
await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable");
const errs = [];
ws.addEventListener("message", (ev) => {
  let m; try { m = JSON.parse(ev.data); } catch { return; }
  if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errs.push(m.params.entry.text);
  if (m.method === "Runtime.exceptionThrown") errs.push(m.params.exceptionDetails.text);
});

async function ev(expr, awaitPromise = false) {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
}
async function shot(name) {
  const r = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(OUT, name + ".png"), Buffer.from(r.data, "base64"));
  console.log("shot", name);
}

await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: BASE });
for (let i = 0; i < 40; i++) {
  await sleep(300);
  if (await ev("!!(window.SITE && document.querySelectorAll('#pBody tr').length>40)")) break;
}
await sleep(700);

console.log("mode:", await ev("window.__ai.mode()"));

/* ---- 1. 站内问题 ---- */
await ev("document.querySelector('[data-ai-open]').click()");
await sleep(600);
await ev(`(() => {
  const t = document.getElementById('aiInput');
  t.value = 'Chauvin 的机理为什么难验证？';
  t.dispatchEvent(new Event('input', {bubbles:true}));
  document.getElementById('aiSend').click();
  return true;
})()`);

await sleep(4000);
const r1 = await ev(`(() => {
  const bots = document.querySelectorAll('.msg.bot');
  const last = bots[bots.length-1];
  return {
    bubbles: bots.length,
    text: (last.textContent || '').replace(/\\s+/g,' ').slice(0, 160),
    sources: last.querySelectorAll('.source-btn').length,
    chips: last.querySelectorAll('.cite-chip').length,
    hash: location.hash
  };
})()`);
console.log("ANSWER", JSON.stringify(r1, null, 1));
await shot("02-answer");

/* ---- 2. 点来源按钮应跳转 ---- */
await ev(`(() => {
  const bots = document.querySelectorAll('.msg.bot');
  const last = bots[bots.length-1];
  const b = last.querySelector('.source-btn');
  if (b) b.click();
  return true;
})()`);
await sleep(900);
console.log("after source click hash:", await ev("location.hash"));
await shot("03-jumped");

/* ---- 3. 未命中 ---- */
await ev(`(() => {
  const t = document.getElementById('aiInput');
  t.value = '今天天气怎么样？';
  t.dispatchEvent(new Event('input', {bubbles:true}));
  document.getElementById('aiSend').click();
  return true;
})()`);
await sleep(2500);
const r2 = await ev(`(() => {
  const bots = document.querySelectorAll('.msg.bot');
  const last = bots[bots.length-1];
  return {
    text: (last.textContent || '').replace(/\\s+/g,' ').slice(0, 120),
    hasMiss: !!last.querySelector('.miss')
  };
})()`);
console.log("NOHIT", JSON.stringify(r2, null, 1));
await shot("04-nohit");

/* ---- 4. 设置面板 ---- */
await ev("document.getElementById('aiCfg').click()");
await sleep(500);
console.log("settings mode select:", await ev("document.getElementById('setMode').value"));
console.log("directBox hidden in proxy:", await ev("getComputedStyle(document.getElementById('directBox')).display"));
await shot("05-settings");

console.log("console errors:", errs.length ? errs.slice(0, 5) : "none");
ws.close(); try { child.kill(); } catch {}
process.exit(0);
