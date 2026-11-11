import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { onRequestGet as health } from "../functions/api/health.js";
import { onRequestPost as ask } from "../functions/api/ask.js";

const ROOT = path.resolve("site");
const MIME = {".html":"text/html; charset=utf-8",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};

const env = {
  DEEPSEEK_API_KEY: "",            // 故意空着，模拟用户现在的状态
  ASSETS: { async fetch(req) {
    const u = new URL(typeof req === "string" ? req : req.url);
    const f = path.join(ROOT, decodeURIComponent(u.pathname).replace(/^\/+/, ""));
    try { const b = await readFile(f); return new Response(b, {headers:{"content-type": MIME[path.extname(f)] || "application/octet-stream"}}); }
    catch { return new Response("nf", {status:404}); }
  }},
};

const s = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/api/health") {
    const out = await health({ env, request: new Request(u.toString()) });
    res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(await out.text()); return;
  }
  if (u.pathname === "/api/ask") {
    const parts = []; for await (const c of req) parts.push(c);
    const request = new Request(u.toString(), { method: "POST", headers: { "content-type": "application/json" }, body: Buffer.concat(parts) });
    const out = await ask({ request, env });
    res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(await out.text()); return;
  }
  const f = path.join(ROOT, u.pathname === "/" ? "index.html" : u.pathname);
  try { const b = await readFile(f); res.writeHead(200,{"content-type": MIME[path.extname(f)]||"application/octet-stream"}); res.end(b); }
  catch { res.writeHead(404); res.end("404"); }
});
s.listen(4500, () => console.log("no-key mock on 4500"));
