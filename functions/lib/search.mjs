/* ===========================================================================
   functions/lib/search.mjs — 与服务端共用的 BM25 检索（Node / Workers 通用）
   与 site/assets/search.js 同算法；这里只导出函数，不挂 window。
   =========================================================================== */

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

const STOP_PHRASES = [
  "为什么", "是什么", "什么样", "什么", "怎么样", "怎么", "怎样", "如何",
  "哪些", "哪张", "哪个", "哪里", "哪儿", "是不是", "有没有", "可不可以",
  "能不能", "可以", "能否", "请问", "告诉", "介绍", "解释", "具体",
  "一下", "多少", "几个", "谁", "吗", "呢", "吧", "啊", "呀",
];
const STOP_CHARS = /[的了吗呢吧啊呀哦嗯]/g;

export function norm(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[\s\u3000]+/g, "")
    .replace(/[·・\-–—_/、，,。.；;：:！!？?（）()\[\]【】"“”'‘’《》<>|+*=~`^$#@%&\\]/g, "");
}

export function clean(q) {
  let s = norm(q);
  for (const p of STOP_PHRASES) s = s.split(p).join("");
  return s.replace(STOP_CHARS, "");
}

export function tokenize(text) {
  const s = String(text || "").toLowerCase();
  const out = [];
  const rest = s.replace(/[a-z0-9]+/g, (w) => {
    if (w.length > 1) out.push(w);
    return " ";
  });
  const pushCjk = (str) => {
    for (let j = 0; j < str.length; j++) {
      out.push(str[j]);
      if (j + 1 < str.length) out.push(str[j] + str[j + 1]);
    }
  };
  let run = "";
  for (const ch of rest) {
    if (CJK.test(ch)) run += ch;
    else if (run) { pushCjk(run); run = ""; }
  }
  if (run) pushCjk(run);
  return out;
}

const TITLE_W = 3;
const KEY_W = 1.4;

export function buildIndex(docs) {
  const df = Object.create(null);
  const items = docs.map((d) => {
    const tf = Object.create(null);
    let len = 0;
    const feed = (text, w) => {
      if (!text) return;
      const toks = tokenize(text);
      len += toks.length;
      for (const t of toks) tf[t] = (tf[t] || 0) + w;
    };
    feed(d.title, TITLE_W);
    feed(d.text, 1);
    feed(d.keys, KEY_W);
    for (const t of Object.keys(tf)) df[t] = (df[t] || 0) + 1;
    return { doc: d, tf, len };
  });
  let total = 0;
  for (const it of items) total += it.len;
  return { docs: items, df, N: items.length, avgdl: items.length ? total / items.length : 1 };
}

const PRIOR = { phase: 0.9, gap: 0.7, overview: 0.5, catalyst: 0.3, figure: 0.15, method: 0.2, paper: 0 };

export function search(idx, query, limit = 8) {
  const q = tokenize(clean(query));
  if (!q.length) return [];
  const counts = Object.create(null);
  for (const t of q) counts[t] = (counts[t] || 0) + 1;

  const scored = [];
  for (const it of idx.docs) {
    let score = PRIOR[it.doc.kind] || 0;
    let strong = 0;
    for (const t of Object.keys(counts)) {
      const tf = it.tf[t];
      if (!tf) continue;
      const dfv = idx.df[t] || 0;
      const idf = Math.log(1 + (idx.N - dfv + 0.5) / (dfv + 0.5));
      const denom = tf + 1.4 * (1 - 0.72 + 0.72 * it.len / idx.avgdl);
      score += (idf * (tf * 2.4)) / denom * (1 + 0.25 * (counts[t] - 1));
      if (t.length >= 2) strong++;
    }
    if (score > (PRIOR[it.doc.kind] || 0)) scored.push({ doc: it.doc, score, strong });
  }
  scored.sort((a, b) => (b.score + b.strong * 1.2) - (a.score + a.strong * 1.2));
  return scored.slice(0, limit);
}

/** 命中判定：必须有 ≥2 字的实词重叠，且够强 */
export function gate(results) {
  if (!results.length) return { ok: false, reason: "empty" };
  const top = results[0];
  if (!top.strong) return { ok: false, reason: "no-content-term", top };
  if (top.strong >= 2 || top.score >= 6) return { ok: true, top };
  return { ok: false, reason: "weak", top };
}
