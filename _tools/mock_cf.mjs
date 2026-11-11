/* ===========================================================================
   _tools/mock_cf.mjs — 本地模拟 Cloudflare Pages（静态资源 + /api/ask Function）
   目的：在没有网络 Key 的情况下，把真实 handler 跑通（只把 DeepSeek 换成假流）。
   用法：node _tools/mock_cf.mjs [port]
   =========================================================================== */
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { onRequestPost, onRequestGet, onRequestOptions } from "../functions/api/ask.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "site");
const PORT = Number(process.argv[2] || 4400);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

/* ---- 把 DeepSeek 换成假流，验证 SSE 组装与前端渲染 ---- */
const realFetch = globalThis.fetch;
let upstreamCalls = 0;

globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : (input?.url || String(input));
  if (url.startsWith("https://api.deepseek.com")) {
    upstreamCalls += 1;
    const body = JSON.parse(init?.body || "{}");
    const sysLen = body.messages?.[0]?.content?.length || 0;
    const userLen = body.messages?.[1]?.content?.length || 0;
    console.log(`[mock] DeepSeek 调用 #${upstreamCalls}  model=${body.model} system=${sysLen}B user=${userLen}B`);

    const chunks = [
      "Chauvin 在 1971 年提出「金属亚烷基 + 金属杂环丁烷」循环[来源 1]，",
      "但当时还没有任何可分离的金属亚烷基，",
      "只能靠同位素分布间接证明[来源 2]。",
      "直到 1990 年 Schrock 组拿到可分离的 Mo 亚烷基，机理才由推断变成可检验的分子[来源 3]。",
    ];
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(c) {
        for (const ch of chunks) {
          c.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: ch } }] })}\n\n`));
          await new Promise((r) => setTimeout(r, 40));
        }
        c.enqueue(enc.encode("data: [DONE]\n\n"));
        c.close();
      },
    });
    return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
  }
  return realFetch(input, init);
};

/* ---- 构造 env：ASSETS 读本地 site/ 目录 ---- */
const env = {
  DEEPSEEK_API_KEY: "mock-key-for-local-test",
  DEEPSEEK_MODEL: "deepseek-chat",
  ASSETS: {
    async fetch(req) {
      const u = new URL(typeof req === "string" ? req : req.url);
      const rel = decodeURIComponent(u.pathname).replace(/^\/+/, "");
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT)) return new Response("forbidden", { status: 403 });
      try {
        const buf = await readFile(file);
        const ext = path.extname(file).toLowerCase();
        return new Response(buf, { status: 200, headers: { "content-type": MIME[ext] || "application/octet-stream" } });
      } catch {
        return new Response("not found", { status: 404 });
      }
    },
  },
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const parts = [];
    req.on("data", (c) => parts.push(c));
    req.on("end", () => resolve(Buffer.concat(parts)));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${req.headers.host}`);

  if (u.pathname === "/api/ask") {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (v) headers.set(k, Array.isArray(v) ? v[0] : v);
    const raw = req.method === "POST" ? await readBody(req) : undefined;
    const request = new Request(u.toString(), { method: req.method, headers, body: raw });

    let out;
    if (req.method === "POST") out = await onRequestPost({ request, env });
    else if (req.method === "OPTIONS") out = await onRequestOptions({ request, env });
    else out = await onRequestGet({ request, env });

    res.writeHead(out.status, Object.fromEntries(out.headers.entries()));
    if (out.body) {
      const reader = out.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
    }
    res.end();
    return;
  }

  /* 静态资源 */
  const rel = decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname).replace(/^\/+/, "");
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end("forbidden"); return; }
  try {
    const buf = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "content-type": MIME[ext] || "application/octet-stream" });
    res.end(buf);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("404 " + rel);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`mock Cloudflare Pages on http://127.0.0.1:${PORT}/  (deepseek 已打桩)`);
});
