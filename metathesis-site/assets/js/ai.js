/* ===========================================================================
   ai.js — 站内智能体问答
   Modes:
     auto    默认。优先同源代理；无代理时，有 Key 用浏览器直连，否则站内抽取。
     extract 仅站内抽取。无需 Key，直接从本页文本中返回原文片段和来源。
     direct  浏览器直连，用户自备 API Key（兼容 OpenAI 接口）。
     proxy   同源服务端代理（Cloudflare Pages Functions）。
   =========================================================================== */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LS_SET = "metathesis.ai.settings.v1";
  var LS_HIS = "metathesis.ai.history.v1";
  var LS_MODE = "metathesis.ai.mode.v1";
  var MAX_HISTORY = 120;
  var TOP_K = 10;

  var PROVIDERS = {
    deepseek: { label: "DeepSeek", url: "https://api.deepseek.com/chat/completions", model: "deepseek-reasoner" },
    openai: { label: "OpenAI", url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
    moonshot: { label: "Moonshot", url: "https://api.moonshot.cn/v1/chat/completions", model: "moonshot-v1-8k" },
    zhipu: { label: "Zhipu", url: "https://open.bigmodel.cn/api/paas/v4/chat/completions", model: "glm-4-flash" }
  };

  var DEFAULT_SETTINGS = {
    mode: "auto",
    proxyUrl: "/api/ask",
    apiKey: "",
    provider: "deepseek",
    model: "deepseek-reasoner",
    directUrl: "https://api.deepseek.com/chat/completions",
    autoJump: true
  };


  /* 临时内置 Key（AES-GCM 密文；仅作为本地演示兜底，用户自己填写的 Key 优先） */
  var EMBEDDED_KEY_PACK = { k: "4WNPVW6PMdguR/uPUiTQp7biVev6Bkc46Jh58ubdAlg=", iv: "WqD/kiwmTUhtOlwV", ct: "zrWvaOEnrBWFIn0PT3lQ26PWb1zHz+RhpyjQGBpJ6y8Vhf+3h1JGQ5uuZt0wnsJNuy6B" };
  var embeddedKeyCache = null;
  var embeddedKeyPromise = null;
  function b64ToU8(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function hasEmbeddedKey() { return !!(EMBEDDED_KEY_PACK && EMBEDDED_KEY_PACK.ct); }
  function decryptEmbeddedKey() {
    if (embeddedKeyCache !== null) return Promise.resolve(embeddedKeyCache);
    if (embeddedKeyPromise) return embeddedKeyPromise;
    if (!window.crypto || !window.crypto.subtle) { embeddedKeyCache = ""; return Promise.resolve(""); }
    embeddedKeyPromise = window.crypto.subtle
      .importKey("raw", b64ToU8(EMBEDDED_KEY_PACK.k), { name: "AES-GCM" }, false, ["decrypt"])
      .then(function (key) {
        return window.crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToU8(EMBEDDED_KEY_PACK.iv) }, key, b64ToU8(EMBEDDED_KEY_PACK.ct));
      })
      .then(function (buf) { embeddedKeyCache = new TextDecoder().decode(buf); return embeddedKeyCache; })
      .catch(function () { embeddedKeyCache = ""; return ""; });
    return embeddedKeyPromise;
  }
  function hasDirectKey() { return !!String(settings.apiKey || "").trim() || hasEmbeddedKey(); }
  function effectiveKey() {
    var own = String(settings.apiKey || "").trim();
    if (own) return Promise.resolve(own);
    return decryptEmbeddedKey();
  }
  function selectedModel() {
    var model = String(settings.model || "deepseek-reasoner");
    /* 使用内置临时 Key 时默认走推理模型；用户自带 Key 时尊重其模型选择 */
    if (!String(settings.apiKey || "").trim() && /deepseek/i.test(settings.provider || "deepseek") && model === "deepseek-chat") return "deepseek-reasoner";
    return model;
  }

  var settings = loadSettings();
  var history = loadHistory();
  var ragIndex = null;
  var busy = false;
  var lastSources = [];
  var modeNote = "";
  var proxyUnavailable = false;
  var aiMode = loadAiMode();

  /* ---------------------------------------------------------------- 存储 */
  function loadSettings() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(LS_SET) || "null") || {}; } catch (e) { s = {}; }
    return Object.assign({}, DEFAULT_SETTINGS, s);
  }
  function saveSettings() {
    try { localStorage.setItem(LS_SET, JSON.stringify(settings)); } catch (e) {}
  }
  function loadHistory() {
    try {
      var h = JSON.parse(localStorage.getItem(LS_HIS) || "[]");
      return Array.isArray(h) ? h : [];
    } catch (e) { return []; }
  }
  function loadAiMode() {
    try {
      var m = localStorage.getItem(LS_MODE);
      return m === "full" || m === "float" ? m : "drawer";
    } catch (e) { return "drawer"; }
  }
  function saveHistory() {
    try {
      if (history.length > MAX_HISTORY) history = history.slice(0, MAX_HISTORY);
      localStorage.setItem(LS_HIS, JSON.stringify(history));
    } catch (e) { console.warn("[ai] 历史写入失败", e); }
  }

  /* ---------------------------------------------------------------- 直连/抽取共用的本地检索 */
  function loadRag() {
    if (ragIndex) return Promise.resolve(ragIndex);
    var ready = window.__RAG__ ? Promise.resolve(window.__RAG__)
      : fetch("data/rag-index.json", { cache: "force-cache" }).then(function (r) { return r.json(); });
    return ready.then(function (d) {
      ragIndex = { chunks: d.chunks, idx: Search.buildIndex(d.chunks) };
      return ragIndex;
    });
  }
  function retrieveLocal(q) {
    var res = Search.search(ragIndex.idx, q, TOP_K);
    if (res.length > 1) {
      var cut = res[0].score * 0.18;
      res = res.filter(function (r, i) { return i === 0 || r.score >= cut; });
    }
    return res;
  }

  function modeLabel() {
    if (settings.mode === "extract") return "站内抽取";
    if (settings.mode === "direct") return "浏览器直连";
    if (settings.mode === "proxy") return "站内代理";
    return hasDirectKey() ? "自动（可直连）" : "自动（站内抽取）";
  }

  function updateBadge() {
    var b = $("#aiBadge");
    if (b) b.textContent = modeLabel();
  }

  function proxyAllowed() {
    if (proxyUnavailable) return false;
    if (/\.github\.io$/i.test(location.hostname)) return false;
    if (location.protocol === "file:" && !/^https?:/i.test(settings.proxyUrl)) return false;
    return true;
  }

  function makeExcerpt(text, q, maxLen) {
    var s = String(text || "");
    var n = Search.norm(q);
    var pos = -1;
    for (var i = 0; i + 2 <= n.length && pos < 0; i++) pos = s.indexOf(n.slice(i, i + 2));
    var start = pos > 48 ? pos - 48 : 0;
    var piece = s.slice(start, start + (maxLen || 260));
    var lead = start > 0 ? "…" : "";
    var tail = s.length > start + (maxLen || 260) ? "…" : "";
    return lead + Search.highlight(piece, q) + tail;
  }

  /* ---------------------------------------------------------------- 渲染 */
  function renderRich(text) {
    var s = esc(text);
    s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\[来源\s*(\d+)\]/g, function (m, n) {
      return '<button class="cite-chip" type="button" data-cite="' + n + '">来源 ' + n + "</button>";
    });
    s = s.replace(/\[文献\s*([^\]]+)\]/g, '<span class="lit-cite">文献 $1</span>');
    var lines = s.split(/\r?\n/), out = [], para = [], list = null;
    function flushPara() { if (para.length) { out.push("<p>" + para.join("<br>") + "</p>"); para = []; } }
    function closeList() { if (list) { out.push("</" + list + ">"); list = null; } }
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) { flushPara(); closeList(); return; }
      var h = line.match(/^#{1,3}\s+(.*)$/);
      if (h) { flushPara(); closeList(); out.push("<h4>" + h[1] + "</h4>"); return; }
      var b = line.match(/^[-*]\s+(.*)$/);
      if (b) { flushPara(); if (list !== "ul") { closeList(); list = "ul"; out.push("<ul>"); } out.push("<li>" + b[1] + "</li>"); return; }
      var n = line.match(/^\d+[.)]\s+(.*)$/);
      if (n) { flushPara(); if (list !== "ol") { closeList(); list = "ol"; out.push("<ol>"); } out.push("<li>" + n[1] + "</li>"); return; }
      if (list) closeList();
      para.push(line);
    });
    flushPara(); closeList();
    return out.join("");
  }

  function addMsg(role, html) {
    var wrap = document.createElement("div");
    wrap.className = "msg " + role;
    wrap.innerHTML = '<div class="who">' + (role === "user" ? "你" : "智能体") + "</div>"
      + '<div class="bubble"' + (role === "user" ? ' style="background:#1d3557;color:#fff"' : '') + '>' + html + "</div>";
    $("#aiBody").appendChild(wrap);
    scrollBottom();
    return wrap;
  }

  function scrollBottom() {
    var el = $("#aiScroll");
    el.scrollTop = el.scrollHeight;
  }

  function sourcesHtml(list) {
    return '<div class="sources">' + list.map(function (s, i) {
      var t = s.title || "";
      return '<button class="source-btn" type="button" data-anchor="' + s.anchor + '" title="'
        + esc(t) + '">' + (i + 1) + " · " + esc(t.length > 26 ? t.slice(0, 26) + "…" : t) + "</button>";
    }).join("") + "</div>";
  }

  function noHitHtml(sugs) {
    var near = (sugs || []).slice(0, 3).map(function (s) {
      return '<button class="source-btn" type="button" data-anchor="' + s.anchor + '">'
        + esc(s.title) + "</button>";
    }).join("");
    return '<div class="miss"><b>站内资料中未找到足够的依据。</b><br>'
      + "站内抽取模式下没有找到足够的原文片段。可以换用更具体的术语，或查看下列可能的入口。"
      + (near ? "<br><br>可能相关：" + near : "") + "</div>";
  }

  function renderIntro() {
    var body = $("#aiBody");
    var how = "";
    if (settings.mode === "extract") {
      how = "当前是<b>站内抽取</b>模式：不调用语言模型，直接返回与问题最相关的原文片段。";
    } else if (settings.mode === "direct") {
      how = "当前是<b>浏览器直连</b>模式：检索在浏览器完成，回答由本机 API Key 所连接的模型生成。";
    } else if (settings.mode === "proxy") {
      how = "当前是<b>站内代理</b>模式：检索与模型调用在服务端完成，浏览器不持有 Key。";
    } else {
      how = "当前是<b>自动</b>模式：优先使用站内代理；没有可用代理时，若已填 API Key 则直连模型，否则自动使用站内抽取。";
    }
    body.innerHTML = ""
      + '<div class="qa-intro">'
      + "<p>本智能体的检索范围为全站正文（五个部分）、35 幅图版、全部 45 篇主文献与正文补充引用（共 92 条文献条目），并已加入 4 篇关键综述/论文的全文。</p>"
      + "<p>" + how + "</p>"
      + '<div class="rule">回答中的 <b>[来源 n]</b> 可点击跳转到对应章节或图版。'
      + "研究模式：站内正文 + 全部文献 + 4 篇全文；可结合化学推理作答，并标注来源或推断。</div>"
      + '<div class="sugg">'
      + ["Chauvin 机理的关键实验证据是什么？",
         "Schrock 催化剂中 OR 配体的电子效应如何影响活性？",
         "Z-选择性为什么随反应时间下降？",
         "Ru、Os、Fe、Ni、Co 的催化循环闭合性如何比较？",
         "ROMP 与乙烯基加成聚合的骨架差异是什么？"].map(function (q) {
          return '<button type="button" data-ask="' + esc(q) + '">' + esc(q) + "</button>";
        }).join("")
      + "</div></div>";
    if (modeNote) {
      body.insertAdjacentHTML("beforeend",
        '<div class="msg bot" style="margin-top:14px"><div class="bubble">' + modeNote + "</div></div>");
    }
  }

  function renderHistoryPanel() {
    var body = $("#aiBody");
    if (!history.length) {
      body.innerHTML = '<div class="qa-intro">还没有记录。问过的每个问题与回答都会存在本机浏览器里。</div>';
      return;
    }
    var html = '<div class="qa-intro"><p>共 ' + history.length + " 条记录（仅存本机）。点任一条回看并跳转。</p></div>";
    html += history.map(function (h) {
      var t = new Date(h.ts);
      var tm = (t.getMonth() + 1) + "/" + t.getDate() + " "
        + String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0");
      return '<div class="hist-item" data-hid="' + h.id + '">'
        + '<span class="q" title="' + esc(h.q) + '">' + esc(h.q) + "</span>"
        + "<time>" + tm + "</time>"
        + '<button class="del" type="button" data-del="' + h.id + '" aria-label="删除">✕</button>'
        + "</div>";
    }).join("");
    html += '<div class="settings"><div class="row2">'
      + '<button class="btn" type="button" id="expHist">导出 JSON</button>'
      + '<button class="btn" type="button" id="clrHist">清空全部</button></div></div>';
    body.innerHTML = html;
  }

  function renderSettings() {
    var body = $("#aiBody");
    body.innerHTML = ""
      + '<div class="settings">'
      + '<label for="setMode">运行模式</label>'
      + '<select id="setMode">'
      + '<option value="auto">自动（优先代理；无代理时按 Key / 抽取）</option>'
      + '<option value="extract">仅站内抽取（无需 Key）</option>'
      + '<option value="direct">浏览器直连（需 API Key）</option>'
      + '<option value="proxy">站内代理（同源 /api/ask）</option>'
      + "</select>"
      + '<div class="hint">“自动”会优先使用同源代理。代理不可用时，如果已填写 Key 则直连模型，否则使用无需 Key 的站内原文抽取。</div>'
      + '<div id="proxyBox">'
      + '<label for="setProxy">代理地址</label>'
      + '<input id="setProxy" value="' + esc(settings.proxyUrl) + '">'
      + '<div class="hint">同源部署时保持 /api/ask；若代理在别处，请填写完整 URL。</div>'
      + "</div>"
      + '<div id="directBox">'
      + '<label for="setProvider">服务商预设</label>'
      + '<select id="setProvider">'
      + '<option value="deepseek">DeepSeek</option>'
      + '<option value="openai">OpenAI</option>'
      + '<option value="moonshot">Moonshot</option>'
      + '<option value="zhipu">Zhipu</option>'
      + '<option value="custom">自定义</option>'
      + "</select>"
      + '<label for="setKey">API Key（仅直连/自动模式用）</label>'
      + '<input id="setKey" type="password" placeholder="sk-..." value="' + esc(settings.apiKey) + '" autocomplete="off">'
      + '<label for="setModel">模型</label>'
      + '<input id="setModel" value="' + esc(settings.model) + '" autocomplete="off">'
      + '<label for="setDirect">接口地址（Chat Completions）</label>'
      + '<input id="setDirect" value="' + esc(settings.directUrl) + '">'
      + '<div class="hint">仅保存到本机浏览器。接口需兼容 OpenAI Chat Completions；部分服务商可能受浏览器跨域策略限制。</div>'
      + "</div>"
      + '<label style="display:flex;gap:8px;align-items:center;font-weight:400;margin-top:16px">'
      + '<input type="checkbox" id="setJump" style="width:auto;height:auto"'
      + (settings.autoJump ? " checked" : "") + "> 回答或检索时自动跳转到最相关章节</label>"
      + '<div class="row2">'
      + '<button class="btn primary" type="button" id="saveCfg">保存</button>'
      + '<button class="btn" type="button" id="testCfg">测试连接</button>'
      + '<button class="btn" type="button" id="backCfg">返回</button>'
      + "</div>"
      + '<div class="hint" id="cfgMsg" style="margin-top:10px"></div>'
      + "</div>";

    $("#setMode").value = settings.mode;
    var provider = settings.provider || "deepseek";
    if (provider !== "custom" && !PROVIDERS[provider]) provider = "custom";
    $("#setProvider").value = provider;
    $("#setModel").value = settings.model;
    syncMode();
    $("#setMode").addEventListener("change", syncMode);
    $("#setProvider").addEventListener("change", function () {
      var p = PROVIDERS[this.value];
      if (p) {
        $("#setDirect").value = p.url;
        $("#setModel").value = p.model;
      }
    });

    function syncMode() {
      var mode = $("#setMode").value;
      $("#directBox").style.display = (mode === "direct" || mode === "auto") ? "" : "none";
      $("#proxyBox").style.display = (mode === "proxy" || mode === "auto") ? "" : "none";
    }
  }

  /* ---------------------------------------------------------------- 代理模式 */
  function askProxy(q, bubble) {
    return fetch(settings.proxyUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ q: q })
    }).then(function (res) {
      var ct = res.headers.get("content-type") || "";
      // 没有 Functions 的静态托管：404 / 405 / 501，或直接回了 HTML
      if (res.status === 404 || res.status === 405 || res.status === 501
          || (ct.indexOf("text/html") >= 0 && res.status !== 200)) {
        proxyUnavailable = true;
        var e = new Error("NO_PROXY");
        e.code = "NO_PROXY";
        throw e;
      }
      if (ct.indexOf("application/json") >= 0) {
        return res.json().then(function (j) {
          if (j && j.ok === false && j.reason) {
            bubble.innerHTML = noHitHtml(j.suggestions);
            pushHistory(q, "站内暂无相关内容。", []);
            return;
          }
          var e2 = new Error((j && j.message) ? j.message : ("代理返回 " + res.status));
          e2.serverCode = j && j.error;
          throw e2;
        });
      }
      if (ct.indexOf("text/event-stream") < 0) {
        throw new Error("代理返回了意外的内容类型：" + ct);
      }
      return readSSE(res, q, bubble);
    });
  }

  function readSSE(res, q, bubble) {
    var reader = res.body.getReader();
    var dec = new TextDecoder("utf-8");
    var buf = "";
    var acc = "";
    var sources = [];

    function handle(line) {
      var t = line.trim();
      if (!t || t.indexOf("event:") === 0) return;
      if (t.indexOf("data:") !== 0) return;
      var p = t.slice(5).trim();
      if (p === "[DONE]") return;
      var j;
      try { j = JSON.parse(p); } catch (e) { return; }
      if (j && j.sources) {
        sources = j.sources;
        lastSources = sources;
        if (settings.autoJump && sources[0]) window.Jump(sources[0].anchor, { quiet: true });
        return;
      }
      if (j && j.delta) {
        acc += j.delta;
        bubble.innerHTML = renderRich(acc) + (sources.length ? sourcesHtml(sources) : "");
        scrollBottom();
        return;
      }
      if (j && j.error) {
        bubble.innerHTML = '<div class="miss">模型流中断：' + esc(j.error) + "</div>";
      }
    }

    function pump() {
      return reader.read().then(function (r) {
        if (r.done) {
          if (!acc) bubble.innerHTML = '<div class="miss">代理没有返回内容。</div>';
          pushHistory(q, acc, sources);
          return;
        }
        buf += dec.decode(r.value, { stream: true });
        var lines = buf.split("\n");
        buf = lines.pop() || "";
        lines.forEach(handle);
        return pump();
      });
    }
    return pump();
  }

  /* ---------------------------------------------------------------- 直连模式 */
  function askModel(messages, onDelta) {
    return effectiveKey().then(function (key) {
      if (!key) throw new Error("NO_KEY");
      return askModelWithKey(messages, onDelta, key);
    });
  }
  function askModelWithKey(messages, onDelta, key) {
    var model = selectedModel();
    var payload = { model: model, messages: messages, stream: true, max_tokens: 16384 };
    if (!/reasoner/i.test(model)) payload.temperature = 0.1;
    return fetch(settings.directUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          var err = new Error("HTTP " + res.status + " " + t.slice(0, 200));
          err.status = res.status;
          throw err;
        });
      }
      var ctype = res.headers.get("content-type") || "";
      if (ctype.indexOf("text/event-stream") < 0) {
        return res.json().then(function (j) {
          var content = (j && j.choices && j.choices[0] && j.choices[0].message
            && j.choices[0].message.content) || "";
          if (!content) throw new Error("模型返回了空内容。");
          onDelta(content, true);
          return content;
        });
      }
      if (!res.body) throw new Error("当前浏览器不支持流式响应。");
      var reader = res.body.getReader();
      var dec = new TextDecoder("utf-8");
      var buf = "";
      var full = "";
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) { onDelta("", true); return full; }
          buf += dec.decode(r.value, { stream: true });
          var lines = buf.split("\n");
          buf = lines.pop();
          lines.forEach(function (line) {
            line = line.trim();
            if (!line || line.indexOf("data:") !== 0) return;
            var p = line.slice(5).trim();
            if (p === "[DONE]") return;
            try {
              var j = JSON.parse(p);
              var d = j.choices && j.choices[0] && j.choices[0].delta;
              if (d && d.content) { full += d.content; onDelta(d.content, false); }
            } catch (e) {}
          });
          return pump();
        });
      }
      return pump();
    });
  }

  var SYSTEM_PROMPT = [
    "你是「烯烃复分解反应：五份课程报告专题」的研究型智能体，面向正在学习该专题的读者。",
    "",
    "【工作方式】",
    "1. 先拆解问题的核心概念、对象和论证目标，再在 <站内资料> 与 <全部文献> 中找证据；必要时用化学通识和逻辑推理补充。",
    "2. 不要因为检索到的片段少、没有逐字答案就拒绝。至少先判断问题是否属于烯烃复分解及其有机金属、机理、选择性、催化或合成应用，再给出领域内最合理的解释、依据与不确定性。",
    "3. 站内资料用于本站观点和展开；全部文献用于核对作者、年份、原始工作与背景。两者冲突时，以原始文献的明确结论为准，并说明冲突。",
    "4. 只有问题明显与上述主题无关时，才用一句话说明超出范围，并给出 2–3 个可问的相关方向。与主题相关但资料不完整时，不得只回复“不知道”。",
    "",
    "【证据、引用与边界】",
    "5. 来自 <站内资料> 的论断标 [来源 N]；来自 <全部文献> 的文献标 [文献 P13] 或 [文献 lit-...]；来自模型通识或推断的句子标 [推断]。",
    "6. 不得编造文献中不存在的产率、温度、选择性、实验条件、DOI 或页码。文献条目若只有题录，只能据此说明其主题，不能臆造实验细节。",
    "7. 对数字要区分：站内资料给出 vs 文献给出 vs 推断。原始文献只提供题目/摘要/题录时，要明确说明证据粒度。",
    "",
    "【回答结构】",
    "8. 使用学术中文，按「结论」「证据与推理」「出处」组织；先给 2–4 句结论，再给 3–6 条证据/机制分析，最后列引用。",
    "9. 对复杂问题可深入比较不同催化剂、机理或选择性来源，但要明确证据和推断的边界。内部推理保持精炼，最终回答控制在约 1200–1800 字，避免重复；不要输出隐藏的思维链，只给可核查的推理摘要。",
    "10. 避免“我无法”“根据资料”等套话；不要只回一句“不知道”。"
  ].join("\n");

  function litLabel(c) { return String(c.id || "").replace(/^paper-/, ""); }
  function allLiterature() {
    if (!ragIndex) return [];
    return ragIndex.chunks.filter(function (c) { return c.kind === "文献"; });
  }
  function buildMessages(question, hits) {
    var blocks = hits.map(function (h, i) {
      return "[来源 " + (i + 1) + "] " + h.doc.title + "（锚点：" + h.doc.anchor + "）\n" + h.doc.text;
    }).join("\n\n");
    var lit = allLiterature().map(function (c) {
      return "[" + litLabel(c) + "] " + c.title + "\n" + c.text;
    }).join("\n");
    return [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: "<站内资料>\n" + blocks + "\n</站内资料>\n\n<全部文献>\n" + lit + "\n</全部文献>\n\n问题：" + question }
    ];
  }

  function describeError(err) {
    if (err.message === "NO_KEY") {
      return "当前为浏览器直连，但尚未填写 API Key。请在设置中填写 Key，或将运行模式改为“仅站内抽取”。";
    }
    if (err.message === "NO_PROXY" || err.code === "NO_PROXY") {
      return "未检测到同源代理 /api/ask。可将模式改为“仅站内抽取”，或在设置中填写 API Key 后使用浏览器直连。";
    }
    if (err.status === 401) return "API Key 无效或已过期（401）。";
    if (err.status === 402) return "账户余额不足（402）。";
    if (err.status === 429) return "请求频率过高或额度已用尽（429）。";
    if (/Failed to fetch|NetworkError|Load failed/i.test(err.message || "")) {
      return "模型接口请求失败：可能是网络限制、跨域策略或代理地址不可用。";
    }
    if (err.serverCode === "no-key") {
      return "服务端代理已部署，但未配置模型 API Key。可使用“仅站内抽取”，或在客户端使用 API Key 直连。";
    }
    return esc(String(err.message || err).slice(0, 220));
  }

  function askDirect(q, bubble) {
    return loadRag().then(function () {
      var hits = retrieveLocal(q);
      lastSources = hits.map(function (h) {
        return { anchor: h.doc.anchor, title: h.doc.title, kind: h.doc.kind };
      });
      if (settings.autoJump && hits[0]) window.Jump(hits[0].doc.anchor, { quiet: true });

      var acc = "";
      bubble.innerHTML = "";
      return askModel(buildMessages(q, hits), function (piece, done) {
        acc += piece;
        bubble.innerHTML = renderRich(acc) + (done ? sourcesHtml(lastSources) : "");
        scrollBottom();
        if (done) pushHistory(q, acc, lastSources);
      });
    });
  }

  function askExtract(q, bubble, note) {
    return loadRag().then(function () {
      var hits = retrieveLocal(q);
      var g = Search.gate(hits);
      if (!g.ok) {
        bubble.innerHTML = noHitHtml(hits.slice(0, 3).map(function (h) {
          return { anchor: h.doc.anchor, title: h.doc.title };
        }));
        pushHistory(q, "站内资料中未找到足够依据。", []);
        return;
      }
      var top = hits.slice(0, 3);
      lastSources = top.map(function (h) {
        return { anchor: h.doc.anchor, title: h.doc.title, kind: h.doc.kind };
      });
      if (settings.autoJump && top[0]) window.Jump(top[0].doc.anchor, { quiet: true });

      var html = '<div class="extract-head"><span>站内原文抽取</span>'
        + '<small>未调用语言模型 · 以下为与问题最相关的原文片段</small></div>';
      if (note) html = '<div class="extract-note">' + esc(note) + "</div>" + html;
      html += '<div class="extract-list">';
      top.forEach(function (h, i) {
        var d = h.doc;
        var thumb = "";
        if (d.image) {
          var imgSrc = String(d.image).indexOf("assets/") === 0 ? d.image : "assets/img/" + d.image;
          thumb = '<span class="ex-thumb"><img src="' + esc(imgSrc)
            + '" alt="" loading="lazy"></span>';
        }
        html += '<button class="extract-card" type="button" data-anchor="' + esc(d.anchor) + '">'
          + '<span class="ex-main">'
          + '<span class="ex-k"><span class="ex-n">来源 ' + (i + 1) + "</span>" + esc(d.kind || "")
          + '<span class="ex-go">定位 →</span></span>'
          + '<span class="ex-t">' + esc(d.title) + "</span>"
          + '<span class="ex-s">' + makeExcerpt(d.text, q, 250) + "</span>"
          + "</span>" + thumb
          + "</button>";
      });
      html += "</div>";
      bubble.innerHTML = html;
      pushHistory(q, "站内检索结果：" + top.map(function (h) { return h.doc.title; }).join("；"), lastSources);
    });
  }

  /* ---------------------------------------------------------------- 提问主流程 */
  function ask(q) {
    if (busy) return Promise.resolve();
    q = String(q || "").trim();
    if (!q) return Promise.resolve();

    busy = true;
    $("#aiSend").disabled = true;
    $("#aiInput").value = "";
    autosize();

    // A new question replaces the intro/history/settings panels with a clean conversation.
    var aiBody = $("#aiBody");
    if (!aiBody.querySelector(".msg")) aiBody.innerHTML = "";

    addMsg("user", esc(q));
    var bot = addMsg("bot", '<span class="typing"><i></i><i></i><i></i></span>');
    var bubble = $(".bubble", bot);

    function showError(err) {
      bubble.innerHTML = '<div class="miss">' + describeError(err) + "</div>";
    }

    var run;
    if (settings.mode === "extract") {
      run = askExtract(q, bubble).catch(showError);
    } else if (settings.mode === "direct") {
      run = askDirect(q, bubble).catch(showError);
    } else if (settings.mode === "proxy") {
      if (!proxyAllowed()) {
        proxyUnavailable = true;
        showError({ code: "NO_PROXY", message: "NO_PROXY" });
        run = Promise.resolve();
      } else {
        run = askProxy(q, bubble).catch(showError);
      }
    } else {
      // auto: proxy first; fall back to a user-supplied direct connection, then extraction.
      if (!proxyAllowed()) {
        if (hasDirectKey()) {
          modeNote = "当前无法使用站内代理，已使用浏览器直连模式。";
          run = askDirect(q, bubble).catch(showError);
        } else {
          modeNote = "当前无法使用站内代理，已使用站内原文抽取模式。";
          run = askExtract(q, bubble).catch(showError);
        }
      } else {
        run = askProxy(q, bubble).catch(function (err) {
          var noProxy = err.code === "NO_PROXY" || err.message === "NO_PROXY"
            || err.serverCode === "no-key"
            || /Failed to fetch|NetworkError|Load failed/i.test(err.message || "");
          if (!noProxy) { showError(err); return; }
          if (hasDirectKey()) {
            modeNote = "站内代理不可用，已使用浏览器直连模式。";
            return askDirect(q, bubble).catch(showError);
          }
          modeNote = "站内代理不可用，已使用站内原文抽取模式。";
          return askExtract(q, bubble).catch(showError);
        });
      }
    }

    return run.then(function () {
      busy = false;
      $("#aiSend").disabled = false;
      scrollBottom();
    });
  }

  function pushHistory(q, a, sources) {
    history.unshift({
      id: "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      q: q, a: a, sources: sources || [], ts: Date.now()
    });
    saveHistory();
  }

  /* ---------------------------------------------------------------- 抽屉控制 */
  function applyAiMode(mode) {
    aiMode = mode === "full" || mode === "float" ? mode : "drawer";
    var d = $("#drawer");
    var scrim = $("#scrim");
    if (!d) return;
    d.classList.toggle("is-full", aiMode === "full");
    d.classList.toggle("is-float", aiMode === "float");
    var isOpen = d.classList.contains("on");
    if (scrim) scrim.classList.toggle("on", aiMode === "drawer" && isOpen);
    if (isOpen) document.body.style.overflow = aiMode === "float" ? "" : "hidden";

    if (aiMode !== "float") {
      ["left", "top", "right", "bottom", "width", "height"].forEach(function (k) { d.style[k] = ""; });
    } else if (!d.style.left) {
      var w = Math.min(440, Math.max(320, window.innerWidth - 16));
      d.style.right = "auto";
      d.style.left = Math.max(8, window.innerWidth - w - 24) + "px";
      d.style.top = "88px";
    }

    var bf = $("#aiFull"), bt = $("#aiFloat");
    if (bf) {
      bf.classList.toggle("is-active", aiMode === "full");
      bf.setAttribute("aria-pressed", aiMode === "full" ? "true" : "false");
      bf.title = aiMode === "full" ? "退出全屏" : "全屏";
      bf.setAttribute("aria-label", aiMode === "full" ? "退出全屏" : "全屏显示");
    }
    if (bt) {
      bt.classList.toggle("is-active", aiMode === "float");
      bt.setAttribute("aria-pressed", aiMode === "float" ? "true" : "false");
      bt.title = aiMode === "float" ? "停靠到右侧" : "悬浮窗";
      bt.setAttribute("aria-label", aiMode === "float" ? "停靠到右侧" : "切换为悬浮窗");
    }
    try { localStorage.setItem(LS_MODE, aiMode); } catch (e) {}
  }

  function openDrawer(view) {
    $("#drawer").classList.add("on");
    applyAiMode(aiMode);
    if (view === "history") renderHistoryPanel();
    else if (view === "settings") renderSettings();
    else if (!$("#aiBody .msg")) renderIntro();
    setTimeout(function () { $("#aiInput").focus(); }, 260);
  }
  function closeDrawer() {
    $("#drawer").classList.remove("on");
    $("#scrim").classList.remove("on");
    document.body.style.overflow = "";
  }
  function autosize() {
    var t = $("#aiInput");
    t.style.height = "auto";
    t.style.height = Math.min(132, t.scrollHeight) + "px";
  }

  /* ---------------------------------------------------------------- 绑定 */
  function bind() {
    $$("[data-ai-open]").forEach(function (b) {
      b.addEventListener("click", function () { openDrawer("intro"); });
    });
    $("#aiClose").addEventListener("click", closeDrawer);
    $("#scrim").addEventListener("click", closeDrawer);
    var fullBtn = $("#aiFull"), floatBtn = $("#aiFloat");
    if (fullBtn) fullBtn.addEventListener("click", function () {
      applyAiMode(aiMode === "full" ? "drawer" : "full");
    });
    if (floatBtn) floatBtn.addEventListener("click", function () {
      applyAiMode(aiMode === "float" ? "drawer" : "float");
    });
    $("#aiHist").addEventListener("click", function () { renderHistoryPanel(); });
    $("#aiCfg").addEventListener("click", function () { renderSettings(); });
    $("#aiClear").addEventListener("click", function (e) {
      e.preventDefault();
      if (confirm("清空当前对话？（历史记录仍保留在「☰」里）")) renderIntro();
    });

    $("#aiSend").addEventListener("click", function () { ask($("#aiInput").value); });
    $("#aiInput").addEventListener("input", autosize);
    $("#aiInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        ask($("#aiInput").value);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && $("#drawer").classList.contains("on")
          && !($("#lightbox") && $("#lightbox").classList.contains("open"))
          && !($("#paperModal") && $("#paperModal").classList.contains("open"))) closeDrawer();
    });

    $("#aiBody").addEventListener("click", function (e) {
      var t = e.target;

      var askBtn = t.closest("[data-ask]");
      if (askBtn) { ask(askBtn.getAttribute("data-ask")); return; }

      var anchorBtn = t.closest("[data-anchor]");
      if (anchorBtn) {
        window.Jump(anchorBtn.getAttribute("data-anchor"));
        if (aiMode !== "float") closeDrawer();
        return;
      }

      var chip = t.closest("[data-cite]");
      if (chip) {
        var n = parseInt(chip.getAttribute("data-cite"), 10) - 1;
        var s = lastSources[n];
        if (s) {
          window.Jump(s.anchor);
          if (aiMode !== "float") closeDrawer();
        }
        return;
      }

      var del = t.closest("[data-del]");
      if (del) {
        history = history.filter(function (h) { return h.id !== del.getAttribute("data-del"); });
        saveHistory();
        renderHistoryPanel();
        return;
      }

      var hist = t.closest("[data-hid]");
      if (hist) {
        var h = history.filter(function (x) { return x.id === hist.getAttribute("data-hid"); })[0];
        if (!h) return;
        $("#aiBody").innerHTML = "";
        addMsg("user", esc(h.q));
        var b = addMsg("bot", renderRich(h.a));
        if (h.sources && h.sources.length) {
          $(".bubble", b).insertAdjacentHTML("beforeend", sourcesHtml(h.sources));
        }
        lastSources = h.sources || [];
        return;
      }

      if (t.id === "expHist") {
        var blob = new Blob([JSON.stringify({
          exportedAt: new Date().toISOString(), site: "olefin-metathesis", history: history
        }, null, 2)], { type: "application/json" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "qa-history-" + new Date().toISOString().slice(0, 10) + ".json";
        a.click();
        URL.revokeObjectURL(a.href);
        return;
      }
      if (t.id === "clrHist") {
        if (confirm("清空全部 " + history.length + " 条记录？不可恢复。")) {
          history = []; saveHistory(); renderHistoryPanel();
        }
        return;
      }

      if (t.id === "saveCfg") {
        settings.mode = $("#setMode").value;
        settings.proxyUrl = $("#setProxy").value.trim() || "/api/ask";
        if ($("#setProvider")) settings.provider = $("#setProvider").value;
        if ($("#setKey")) settings.apiKey = $("#setKey").value.trim();
        if ($("#setModel")) settings.model = $("#setModel").value.trim() || DEFAULT_SETTINGS.model;
        if ($("#setDirect")) settings.directUrl = $("#setDirect").value.trim() || DEFAULT_SETTINGS.directUrl;
        settings.autoJump = $("#setJump").checked;
        modeNote = "";
        saveSettings();
        updateBadge();
        $("#cfgMsg").innerHTML = '<span style="color:#3f6b50">已保存到本机浏览器。</span>';
        return;
      }
      if (t.id === "backCfg") { renderIntro(); return; }
      if (t.id === "testCfg") {
        var msg = $("#cfgMsg");
        var mode = $("#setMode").value;
        var key = $("#setKey").value.trim() || embeddedKeyCache || "";
        msg.textContent = "测试中…";
        if (mode === "extract") {
          msg.innerHTML = '<span style="color:#3f6b50">当前为站内抽取模式，无需连接外部服务。</span>';
          return;
        }
        var testDirect = (mode === "direct") || (mode === "auto" && (!!key || hasEmbeddedKey()));
        if (testDirect) {
          if (!key) { msg.innerHTML = '<span style="color:#8f2f25">先填写 API Key。</span>'; return; }
          fetch($("#setDirect").value.trim() || DEFAULT_SETTINGS.directUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
            body: JSON.stringify({
              model: $("#setModel").value || DEFAULT_SETTINGS.model,
              messages: [{ role: "user", content: "ping" }],
              max_tokens: 16, stream: false
            })
          }).then(function (r) {
            if (r.ok) msg.innerHTML = '<span style="color:#3f6b50">直连接口可访问，返回 200。</span>';
            else if (r.status === 401) msg.innerHTML = '<span style="color:#8f2f25">API Key 无效（401）。</span>';
            else if (r.status === 402) msg.innerHTML = '<span style="color:#8f2f25">余额不足（402）。</span>';
            else msg.innerHTML = '<span style="color:#8f2f25">接口返回 ' + r.status + "。</span>";
          }).catch(function () {
            msg.innerHTML = '<span style="color:#8f2f25">连接失败：可能是网络限制或浏览器跨域策略。</span>';
          });
          return;
        }
        fetch($("#setProxy").value.trim() || "/api/ask", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ q: "烯烃复分解" })
        }).then(function (r) {
          if (r.status === 404 || r.status === 405) {
            msg.innerHTML = '<span style="color:#8f2f25">没有找到代理（404）。静态托管时请使用“仅站内抽取”或浏览器直连。</span>';
            return;
          }
          var ct = r.headers.get("content-type") || "";
          if (ct.indexOf("application/json") >= 0) {
            return r.json().then(function (j) {
              if (j.ok === false && j.reason) {
                msg.innerHTML = '<span style="color:#3f6b50">代理正常：检索与模型调用可用。</span>';
              } else {
                msg.innerHTML = '<span style="color:#8f2f25">代理返回错误：' + esc(j.message || "") + "</span>";
              }
            });
          }
          msg.innerHTML = '<span style="color:#3f6b50">代理正常：流式接口可用。</span>';
          try { if (r.body) r.body.cancel(); } catch (e) {}
        }).catch(function () {
          msg.innerHTML = '<span style="color:#8f2f25">无法连接代理。</span>';
        });
        return;
      }
    });
  }

  function initAiWindow() {
    var d = $("#drawer"), head = $(".drawer-head", d), handle = $("[data-ai-resize]", d);
    if (!d || !head || !handle) return;
    var clamp = function (v, lo, hi) { return Math.min(Math.max(v, lo), hi); };

    head.addEventListener("pointerdown", function (e) {
      if (aiMode !== "float" || e.button !== 0) return;
      if (e.target.closest("button, a, input, textarea, select")) return;
      var r = d.getBoundingClientRect();
      var sx = e.clientX, sy = e.clientY, ox = r.left, oy = r.top;
      d.style.left = r.left + "px";
      d.style.top = r.top + "px";
      d.style.right = "auto";
      d.style.bottom = "auto";
      d.classList.add("is-dragging");
      function move(ev) {
        var nx = clamp(ox + ev.clientX - sx, 8, Math.max(8, window.innerWidth - d.offsetWidth - 8));
        var ny = clamp(oy + ev.clientY - sy, 8, Math.max(8, window.innerHeight - d.offsetHeight - 8));
        d.style.left = nx + "px";
        d.style.top = ny + "px";
      }
      function up() {
        d.classList.remove("is-dragging");
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", up);
      }
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
      e.preventDefault();
    });

    handle.addEventListener("pointerdown", function (e) {
      if (aiMode !== "float" || e.button !== 0) return;
      var r = d.getBoundingClientRect();
      var sx = e.clientX, sy = e.clientY, sw = r.width, sh = r.height;
      d.style.left = r.left + "px";
      d.style.top = r.top + "px";
      d.style.right = "auto";
      d.style.bottom = "auto";
      d.classList.add("is-resizing");
      function move(ev) {
        var w = clamp(sw + ev.clientX - sx, 320, Math.max(320, window.innerWidth - r.left - 8));
        var h = clamp(sh + ev.clientY - sy, 340, Math.max(340, window.innerHeight - r.top - 8));
        d.style.width = w + "px";
        d.style.height = h + "px";
      }
      function up() {
        d.classList.remove("is-resizing");
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", up);
      }
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
      e.preventDefault();
    });
  }

  function boot() {
    if (hasEmbeddedKey()) decryptEmbeddedKey();
    bind();
    applyAiMode(aiMode);
    initAiWindow();
    updateBadge();
    window.__ai = {
      loadRag: loadRag,
      retrieve: function (q) {
        return loadRag().then(function () {
          var hits = retrieveLocal(q);
          return {
            query: q,
            gate: Search.gate(hits),
            hits: hits.map(function (h) {
              return { score: +h.score.toFixed(2), strong: h.strong, kind: h.doc.kind,
                       anchor: h.doc.anchor, title: h.doc.title };
            })
          };
        });
      },
      ask: ask,
      settings: function () { return settings; },
      mode: function () { return settings.mode; }
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();




