/* ===========================================================================
   functions/api/ask.js — Cloudflare Pages Function：站内问答代理
   ---------------------------------------------------------------------------
   浏览器只发问题；检索、命中判定、拼上下文、调用 DeepSeek 全部在这边完成。
   这样客户端既拿不到 Key，也无法伪造上下文去骗 Key。

   POST /api/ask   { q: string }
   200 application/json  → { ok:false, reason, suggestions:[{anchor,title}] }  未命中
   200 text/event-stream → event: meta {ok:true, sources:[…]}  +  data: {delta}
   4xx/5xx application/json → { ok:false, error, message }

   环境变量（Pages → Settings → Environment variables，加密）：
     DEEPSEEK_API_KEY  必填
     DEEPSEEK_MODEL    可选，默认 deepseek-chat
   =========================================================================== */

import { buildIndex, search, gate } from "../lib/search.mjs";
import { buildMessages } from "../lib/prompt.mjs";

const MAX_Q = 300;
const TOP_K = 5;
const UPSTREAM = "https://api.deepseek.com/chat/completions";

/* 索引缓存：每个 isolate 只从 ASSETS 取一次 rag-index.json */
let IDX = null;

async function loadIndex(env, request) {
  if (IDX) return IDX;
  const url = new URL("/data/rag-index.json", request.url);
  const res = await env.ASSETS.fetch(new Request(url.toString()));
  if (!res.ok) throw new Error("rag-index 读取失败 " + res.status);
  const data = await res.json();
  IDX = { chunks: data.chunks, idx: buildIndex(data.chunks) };
  return IDX;
}

/* 简易限流：同一 isolate 内按 IP 计数（跨 isolate 不共享，够用于小站） */
const HITS = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 30;

function rateLimited(ip) {
  const now = Date.now();
  const rec = HITS.get(ip);
  if (!rec || now - rec.start > WINDOW_MS) {
    HITS.set(ip, { start: now, n: 1 });
    return false;
  }
  rec.n += 1;
  if (HITS.size > 5000) HITS.clear();       // 防内存膨胀
  return rec.n > LIMIT;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export async function onRequestPost({ request, env }) {
  /* ---------- 1. 同源校验：只接受本站页面发起的请求 ---------- */
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) {
    return json({ ok: false, error: "origin", message: "跨站调用被拒绝" }, 403);
  }

  /* ---------- 2. 参数 ---------- */
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "bad-json", message: "请求体不是 JSON" }, 400);
  }
  const q = String(body?.q || "").trim().slice(0, MAX_Q);
  if (!q) return json({ ok: false, error: "empty", message: "问题为空" }, 400);

  /* ---------- 3. 限流 ---------- */
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (rateLimited(ip)) {
    return json({ ok: false, error: "rate", message: "请求太频繁，10 分钟后再试" }, 429);
  }

  /* ---------- 4. Key ---------- */
  const key = env.DEEPSEEK_API_KEY;
  if (!key) {
    return json({
      ok: false, error: "no-key",
      message: "服务端未配置 DEEPSEEK_API_KEY。请确认变量加在 Production 环境（不是 Preview），保存后必须 Redeploy。用 GET /api/health 可自检当前函数看到的变量。",
      health: "/api/health",
    }, 500);
  }

  /* ---------- 5. 检索 + 门控（未命中直接返回，不花 token） ---------- */
  let store;
  try {
    store = await loadIndex(env, request);
  } catch (e) {
    return json({ ok: false, error: "index", message: String(e.message || e) }, 500);
  }

  const hits = search(store.idx, q, TOP_K);
  const g = gate(hits);

  if (!g.ok) {
    return json({
      ok: false,
      reason: g.reason,
      question: q,
      suggestions: hits.slice(0, 3).map((h) => ({ anchor: h.doc.anchor, title: h.doc.title })),
    });
  }

  const sources = hits.map((h) => ({
    anchor: h.doc.anchor,
    title: h.doc.title,
    kind: h.doc.kind,
  }));

  /* ---------- 6. 调 DeepSeek（流式） ---------- */
  const payload = {
    model: env.DEEPSEEK_MODEL || "deepseek-chat",
    messages: buildMessages(q, hits),
    temperature: 0.1,
    stream: true,
    max_tokens: 700,
  };

  const upstream = await fetch(UPSTREAM, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(payload),
  });

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "");
    const map = {
      400: "请求被模型拒绝（400）",
      401: "服务端的 DeepSeek Key 无效或已过期（401）",
      402: "DeepSeek 账户余额不足（402）",
      429: "模型侧限流或额度用尽（429）",
    };
    return json({
      ok: false, error: "upstream",
      message: map[upstream.status] || `上游返回 ${upstream.status}：${text.slice(0, 160)}`,
    }, 502);
  }

  /* ---------- 7. SSE 透传：先发 sources，再发增量 ---------- */
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (s) => controller.enqueue(enc.encode(s));
      send(`event: meta\ndata: ${JSON.stringify({ ok: true, sources })}\n\n`);

      const reader = upstream.body.getReader();
      let buf = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            const t = line.trim();
            if (!t.startsWith("data:")) continue;
            const p = t.slice(5).trim();
            if (p === "[DONE]") { send("data: [DONE]\n\n"); continue; }
            try {
              const j = JSON.parse(p);
              const d = j?.choices?.[0]?.delta?.content;
              if (d) send(`data: ${JSON.stringify({ delta: d })}\n\n`);
            } catch { /* 跳过不完整行 */ }
          }
        }
      } catch (e) {
        send(`data: ${JSON.stringify({ error: String(e?.message || e) })}\n\n`);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no",
    },
  });
}

/* 预检与错误方法 */
export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: { allow: "POST, OPTIONS", "cache-control": "no-store" },
  });
}

export async function onRequestGet() {
  return json({ ok: false, error: "method", message: "请用 POST" }, 405);
}

