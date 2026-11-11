/* ===========================================================================
   functions/api/health.js — 部署自检（不泄露任何密钥内容）
   GET /api/health
   用来回答一个问题：这个正在运行的函数，到底看见了哪些环境变量？
   =========================================================================== */

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function onRequestGet({ env, request }) {
  const key = env.DEEPSEEK_API_KEY;
  const names = Object.keys(env).filter((k) => k !== "ASSETS").sort();

  return json({
    ok: true,
    service: "olefin-metathesis /api/ask",
    // 只报告「有没有、多长、像不像 sk- 开头」，绝不返回内容
    key: {
      present: Boolean(key),
      length: key ? String(key).length : 0,
      looksLikeDeepSeek: key ? String(key).startsWith("sk-") : false,
      hasWhitespace: key ? /\s/.test(String(key)) : false,
    },
    model: env.DEEPSEEK_MODEL || "deepseek-chat",
    // 排查环境用：Production / Preview 的变量是两套
    branch: env.CF_PAGES_BRANCH || null,
    commit: env.CF_PAGES_COMMIT_SHA ? String(env.CF_PAGES_COMMIT_SHA).slice(0, 7) : null,
    url: env.CF_PAGES_URL || null,
    envVarNames: names.slice(0, 40),
    hint: key
      ? "Key 已注入。若仍报错，检查是否 401（Key 失效）或 402（余额不足）。"
      : "当前运行环境没有 DEEPSEEK_API_KEY。请确认变量加在 Production（不是 Preview），保存后必须 Redeploy。",
  });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { allow: "GET, OPTIONS" } });
}
