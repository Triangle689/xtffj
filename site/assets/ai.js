/* ===========================================================================
   ai.js — 抽屉式 AI 问答
   两种模式：
     proxy  默认。POST /api/ask {q}，检索、门控、拼上下文、调模型全在服务端；
            Key 存在 Cloudflare 的加密变量里，浏览器永远拿不到。
     direct 离线兜底。浏览器本地 BM25 检索 + 用户自备 Key 直连 DeepSeek。
   =========================================================================== */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LS_SET = "om.ai.settings.v2";
  var LS_HIS = "om.ai.history.v1";
  var MAX_HISTORY = 120;
  var TOP_K = 5;

  var OFFLINE = (typeof window !== "undefined" && window.__OFFLINE__ === true);

  var DEFAULT_SETTINGS = {
    mode: OFFLINE ? "direct" : "proxy",
    proxyUrl: "/api/ask",
    apiKey: "",
    model: "deepseek-chat",
    directUrl: "https://api.deepseek.com/chat/completions",
    autoJump: true
  };

  var settings = loadSettings();
  var history = loadHistory();
  var ragIndex = null;
  var busy = false;
  var lastSources = [];
  var modeNote = "";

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
  function saveHistory() {
    try {
      if (history.length > MAX_HISTORY) history = history.slice(0, MAX_HISTORY);
      localStorage.setItem(LS_HIS, JSON.stringify(history));
    } catch (e) { console.warn("[ai] 历史写入失败", e); }
  }

  /* ---------------------------------------------------------------- 直连模式的本地检索 */
  function loadRag() {
    if (ragIndex) return Promise.resolve(ragIndex);
    return fetch("data/rag-index.json", { cache: "force-cache" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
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

  /* ---------------------------------------------------------------- 渲染 */
  function renderRich(text) {
    var s = esc(text);
    s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\[来源\s*(\d+)\]/g, function (m, n) {
      return '<button class="cite-chip" type="button" data-cite="' + n + '">来源 ' + n + "</button>";
    });
    s = s.split(/\n{2,}/).map(function (p) {
      p = p.trim();
      return p ? "<p>" + p.replace(/\n/g, "<br>") + "</p>" : "";
    }).join("");
    return s;
  }

  function addMsg(role, html) {
    var wrap = document.createElement("div");
    wrap.className = "msg " + role;
    wrap.innerHTML = '<div class="who">' + (role === "user" ? "你" : "站内助手") + "</div>"
      + '<div class="bubble">' + html + "</div>";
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
    return '<div class="miss"><b>站内暂无相关内容。</b><br>'
      + "这个问题在站内资料里找不到足够依据，所以没有调用模型（避免它用外部知识作答）。"
      + (near ? "<br><br>可能相关：" + near : "") + "</div>";
  }

  function renderIntro() {
    var body = $("#aiBody");
    var how = settings.mode === "direct"
      ? "当前是<b>浏览器直连</b>模式：用你本机的 Key。"
      : "当前是<b>站内代理</b>模式：Key 存在 Cloudflare 服务端，浏览器不持有。";
    body.innerHTML = ""
      + '<div class="qa-intro">'
      + "<p>这个助手只读站内内容：45 篇文献、23 张原文图、5 个研究阶段与缺口分析。<b>不会联网，也不会使用模型自己的知识。</b></p>"
      + "<p>" + how + "</p>"
      + '<div class="rule">回答里如果出现 <b>[来源 n]</b>，点击它会跳转到对应章节；'
      + "站内没有的问题，它会直接说「站内暂无相关内容」，而不是编一个答案。</div>"
      + '<div class="sugg">'
      + ["Chauvin 的机理为什么难验证？",
         "文档给的文献缺了什么？",
         "Grubbs Ⅰ 代和 Ⅱ 代差在哪？",
         "Z-选择性是什么时候做出来的？",
         "哪张图和索烃有关？"].map(function (q) {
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
      + '<option value="proxy">站内代理（Key 在 Cloudflare，推荐）</option>'
      + '<option value="direct">浏览器直连（用本机 Key，离线用）</option>'
      + "</select>"
      + '<div class="hint">代理模式下浏览器不接触 Key；检索与作答约束都在服务端执行。</div>'
      + '<label for="setProxy">代理地址</label>'
      + '<input id="setProxy" value="' + esc(settings.proxyUrl) + '">'
      + '<div class="hint">同源部署时保持 /api/ask。若代理在别处，填完整 URL。</div>'
      + '<div id="directBox">'
      + '<label for="setKey">DeepSeek API Key（仅直连模式用）</label>'
      + '<input id="setKey" type="password" placeholder="sk-..." value="' + esc(settings.apiKey) + '" autocomplete="off">'
      + '<label for="setModel">模型</label>'
      + '<select id="setModel">'
      + '<option value="deepseek-chat">deepseek-chat</option>'
      + '<option value="deepseek-reasoner">deepseek-reasoner</option>'
      + "</select>"
      + '<label for="setDirect">直连接口</label>'
      + '<input id="setDirect" value="' + esc(settings.directUrl) + '">'
      + "</div>"
      + '<label style="display:flex;gap:8px;align-items:center;font-weight:400;margin-top:16px">'
      + '<input type="checkbox" id="setJump" style="width:auto;height:auto"'
      + (settings.autoJump ? " checked" : "") + "> 回答时自动跳转到最相关章节</label>"
      + '<div class="row2">'
      + '<button class="btn primary" type="button" id="saveCfg">保存</button>'
      + '<button class="btn" type="button" id="testCfg">测试连接</button>'
      + '<button class="btn" type="button" id="backCfg">返回</button>'
      + "</div>"
      + '<div class="hint" id="cfgMsg" style="margin-top:10px"></div>'
      + "</div>";

    $("#setMode").value = settings.mode;
    $("#setModel").value = settings.model;
    syncMode();
    $("#setMode").addEventListener("change", syncMode);

    function syncMode() {
      var direct = $("#setMode").value === "direct";
      $("#directBox").style.display = direct ? "" : "none";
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
    var key = settings.apiKey.trim();
    if (!key) return Promise.reject(new Error("NO_KEY"));

    return fetch(settings.directUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
      body: JSON.stringify({
        model: settings.model, messages: messages,
        temperature: 0.1, stream: true, max_tokens: 700
      })
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          var err = new Error("HTTP " + res.status + " " + t.slice(0, 200));
          err.status = res.status;
          throw err;
        });
      }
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
    "你是「烯烃复分解」学术展示站的站内问答助手。读者正在浏览这座网站。",
    "",
    "【硬性规则 · 违反即视为回答失败】",
    "1. 只能依据用户消息里 <站内资料> 提供的内容作答。",
    "   禁止使用你自身训练得到的知识、常识补全、推理外推，或任何联网/外部信息。",
    "2. 如果 <站内资料> 不足以回答问题，只回复：「站内暂无相关内容。」",
    "   可以在后面用一句话建议 1–2 个站内可尝试的关键词。不要用外部知识勉强作答，不要猜测。",
    "3. 每个论断后必须用 [来源 N] 标注依据的片段编号（N 为资料中的编号）。",
    "   没有资料支撑的句子一律不要写。",
    "4. 不得编造或改写文献作者、年份、卷期页码、DOI、产率、温度等任何数字。",
    "   资料里没有的数字，一个都不要出现。",
    "5. 用简体中文。先给 1–2 句结论，再给 2–4 条依据。总长不超过 220 字。",
    "6. 不要出现「根据资料」「上下文」「作为 AI」「我无法」这类话术，直接陈述站内内容。",
    "7. 若问题与本站主题（烯烃复分解及其文献）无关，直接回复「站内暂无相关内容。」"
  ].join("\n");

  function buildMessages(question, hits) {
    var blocks = hits.map(function (h, i) {
      return "[来源 " + (i + 1) + "] " + h.doc.title + "（锚点：" + h.doc.anchor + "）\n" + h.doc.text;
    }).join("\n\n");
    return [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: "<站内资料>\n" + blocks + "\n</站内资料>\n\n问题：" + question }
    ];
  }

  function describeError(err) {
    if (err.message === "NO_KEY") {
      return "直连模式还没填 Key。点右上角 <b>⚙</b> 填入，或把模式切回「站内代理」。";
    }
    if (err.status === 401) return "API Key 无效或已过期（401）。";
    if (err.status === 402) return "账户余额不足（402）。";
    if (err.status === 429) return "请求太频繁或额度用尽（429）。";
    if (/Failed to fetch|NetworkError|Load failed/i.test(err.message)) {
      return "网络请求失败：可能是网络限制或不支持跨域的代理地址。";
    }
    if (err.serverCode === "no-key") {
      return esc(err.message) + '<br><br><a href="/api/health" target="_blank" rel="noopener">打开 /api/health 自检</a>' +
        " 可以看到当前函数实际读到的环境变量名。";
    }
    return esc(err.message.slice(0, 220));
  }

  function askDirect(q, bubble) {
    return loadRag().then(function () {
      var hits = retrieveLocal(q);
      var g = Search.gate(hits);
      if (!g.ok) {
        bubble.innerHTML = noHitHtml(hits.slice(0, 3).map(function (h) {
          return { anchor: h.doc.anchor, title: h.doc.title };
        }));
        pushHistory(q, "站内暂无相关内容。", []);
        return;
      }
      lastSources = hits.map(function (h) {
        return { anchor: h.doc.anchor, title: h.doc.title, kind: h.doc.kind };
      });
      if (settings.autoJump) window.Jump(hits[0].doc.anchor, { quiet: true });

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

  /* ---------------------------------------------------------------- 提问主流程 */
  function ask(q) {
    if (busy) return Promise.resolve();
    q = String(q || "").trim();
    if (!q) return Promise.resolve();

    busy = true;
    $("#aiSend").disabled = true;
    $("#aiInput").value = "";
    autosize();

    addMsg("user", esc(q));
    var bot = addMsg("bot", '<span class="typing"><i></i><i></i><i></i></span>');
    var bubble = $(".bubble", bot);

    var run = settings.mode === "direct"
      ? askDirect(q, bubble).catch(function (err) {
          bubble.innerHTML = '<div class="miss">' + describeError(err) + "</div>";
        })
      : askProxy(q, bubble).catch(function (err) {
          if (err.code === "NO_PROXY" || err.message === "NO_PROXY") {
            modeNote = "没有检测到站内代理 /api/ask。在 ⚙ 里切到「浏览器直连」并填 Key 即可继续。";
            if (settings.apiKey) {
              settings.mode = "direct";
              saveSettings();
              return askDirect(q, bubble).catch(function (e2) {
                bubble.innerHTML = '<div class="miss">' + describeError(e2) + "</div>";
              });
            }
            bubble.innerHTML = '<div class="miss">站内代理不可用（没有检测到 /api/ask）。'
              + "在 ⚙ 里把模式切成「浏览器直连」并填入 Key，即可继续提问。</div>";
            return;
          }
          bubble.innerHTML = '<div class="miss">' + describeError(err) + "</div>";
        });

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
  function openDrawer(view) {
    $("#drawer").classList.add("on");
    $("#scrim").classList.add("on");
    document.body.style.overflow = "hidden";
    if (view === "history") renderHistoryPanel();
    else if (view === "settings") renderSettings();
    else renderIntro();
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
          && !$("#lightbox").classList.contains("open")
          && !$("#paperModal").classList.contains("open")) closeDrawer();
    });

    $("#aiBody").addEventListener("click", function (e) {
      var t = e.target;

      var askBtn = t.closest("[data-ask]");
      if (askBtn) { ask(askBtn.getAttribute("data-ask")); return; }

      var anchorBtn = t.closest("[data-anchor]");
      if (anchorBtn) {
        window.Jump(anchorBtn.getAttribute("data-anchor"));
        if (window.innerWidth < 900) closeDrawer();
        return;
      }

      var chip = t.closest("[data-cite]");
      if (chip) {
        var n = parseInt(chip.getAttribute("data-cite"), 10) - 1;
        var s = lastSources[n];
        if (s) window.Jump(s.anchor);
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
        if ($("#setKey")) settings.apiKey = $("#setKey").value.trim();
        if ($("#setModel")) settings.model = $("#setModel").value;
        if ($("#setDirect")) settings.directUrl = $("#setDirect").value.trim() || DEFAULT_SETTINGS.directUrl;
        settings.autoJump = $("#setJump").checked;
        modeNote = "";
        saveSettings();
        $("#cfgMsg").innerHTML = '<span style="color:#166534">已保存到本机。</span>';
        return;
      }
      if (t.id === "backCfg") { renderIntro(); return; }
      if (t.id === "testCfg") {
        var msg = $("#cfgMsg");
        var mode = $("#setMode").value;
        msg.textContent = "测试中…";
        if (mode === "proxy") {
          fetch($("#setProxy").value.trim() || "/api/ask", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ q: "烯烃复分解" })
          }).then(function (r) {
            if (r.status === 404 || r.status === 405) {
              msg.innerHTML = '<span style="color:#b3261e">没有找到代理（404）——确认已部署 functions/api/ask.js。</span>';
              return;
            }
            var ct = r.headers.get("content-type") || "";
            if (ct.indexOf("application/json") >= 0) {
              return r.json().then(function (j) {
                if (j.ok === false && j.reason) {
                  msg.innerHTML = '<span style="color:#166534">代理正常（检索与门控可用）。</span>';
                } else {
                  msg.innerHTML = '<span style="color:#b3261e">代理返回错误：' + esc(j.message || "") + "</span>";
                }
              });
            }
            msg.innerHTML = '<span style="color:#166534">代理正常（流式可用）。</span>';
            try { if (r.body) r.body.cancel(); } catch (e) {}
          }).catch(function () {
            msg.innerHTML = '<span style="color:#b3261e">连不上代理。</span>';
          });
          return;
        }
        var key = $("#setKey").value.trim();
        if (!key) { msg.innerHTML = '<span style="color:#b3261e">先填 Key。</span>'; return; }
        fetch($("#setDirect").value.trim() || DEFAULT_SETTINGS.directUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
          body: JSON.stringify({
            model: $("#setModel").value,
            messages: [{ role: "user", content: "ping" }],
            max_tokens: 1, stream: false
          })
        }).then(function (r) {
          if (r.ok) msg.innerHTML = '<span style="color:#166534">连接成功。</span>';
          else if (r.status === 401) msg.innerHTML = '<span style="color:#b3261e">Key 无效（401）。</span>';
          else if (r.status === 402) msg.innerHTML = '<span style="color:#b3261e">余额不足（402）。</span>';
          else msg.innerHTML = '<span style="color:#b3261e">返回 ' + r.status + "。</span>";
        }).catch(function () {
          msg.innerHTML = '<span style="color:#b3261e">连不上：可能是网络或跨域限制。</span>';
        });
        return;
      }
    });
  }

  function boot() {
    bind();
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




