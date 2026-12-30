/* ===========================================================================
   act1-deck.js — 第一幕「发现」的切页式幻灯片（#act-1 进入；内容由原长页克隆，不改文字）
   =========================================================================== */
(function () {
  'use strict';
  var root = document.getElementById('act-1');
  if (!root) return;
  var docEl = document.documentElement;

  function $(sel, r) { return (r || document).querySelector(sel); }
  function $$(sel, r) { return Array.prototype.slice.call((r || document).querySelectorAll(sel)); }

  /* ------------------------------------------------------------ 构建页面 */
  var deck = document.createElement('div');
  deck.className = 'a1-deck';
  deck.setAttribute('data-a1-deck', '');
  deck.innerHTML = '<div class="a1-track"></div>'
    + '<div class="a1-hud">'
    + '<button type="button" data-a1-prev aria-label="上一页">‹</button>'
    + '<span class="a1-hud__count" data-a1-count>01 / 01</span>'
    + '<span class="a1-dots" data-a1-dots></span>'
    + '<button type="button" data-a1-next aria-label="下一页">›</button>'
    + '<a class="a1-exit" href="#top">退出</a>'
    + '</div>';
  root.appendChild(deck);
  var track = $('.a1-track', deck);

  function C(node) {
    if (!node) return null;
    var cl = node.cloneNode(true);
    cl.classList && cl.classList.remove('reveal');
    if (cl.querySelectorAll) $$('.reveal', cl).forEach(function (e) { e.classList.remove('reveal'); });
    return cl;
  }
  function children(sel) { return Array.prototype.slice.call($$(sel)); }
  function addSlide(nodes, cls) {
    var s = document.createElement('article');
    s.className = 'a1-slide' + (cls ? ' ' + cls : '');
    var inner = document.createElement('div');
    if (cls === 'a1-cover') { inner.className = 'a1-cover'; }
    else { inner.className = 'a1-inner stage__body'; }
    nodes.forEach(function (n) { if (n) inner.appendChild(n); });
    s.appendChild(inner);
    track.appendChild(s);
    return s;
  }

  var head = C($('.act-head', root));
  var lede = C($('.act-lede', root));
  var tabs = C($('.stage__tabs', root));
  addSlide([head, lede, tabs], 'a1-cover');

  /* 阶段 1 */
  addSlide(children('#stage-1 .stage__body > *').map(C));

  /* 阶段 2：按块拆页 */
  var s2Head = children('#stage-2 .stage__body > h3, #stage-2 .stage__body > .stage__place').map(C);
  var blocks = $$('#stage-2 .mech-block');
  addSlide(s2Head.concat([C(blocks[0])]));
  addSlide([C(blocks[1])]);
  addSlide([C(blocks[2])]);
  var mb4 = $$(':scope > *', blocks[3]);
  addSlide([C(mb4[0]), C(mb4[1]), C(mb4[2])]);             /* CHAUVIN：标题 + 图 + 推理步骤 */
  addSlide([C(mb4[3]), C(mb4[4])]);                          /* quote + stat-evidence */
  addSlide([C(mb4[5]), C(mb4[6]), C(mb4[7]), C(mb4[8])]);    /* 三项验证 + 结论 + 出处 */

  /* 阶段 3 */
  addSlide(children('#stage-3 .stage__body > *').map(C));

  /* 阶段 4 */
  var s4 = children('#stage-4 .stage__body > *');
  addSlide([C(s4[0]), C(s4[1]), C(s4[2]), C(s4[3])]);
  addSlide([C(s4[4]), C(s4[5]), C(s4[6]), C(s4[7]), C(s4[8])]);

  var slides = $$('.a1-slide', track);
  var total = slides.length;
  var cur = 0;
  var active = false;

  /* 仅当第一部分出现在视窗内时启用键盘翻页 */
  if ('IntersectionObserver' in window) {
    var deckIO = new IntersectionObserver(function (entries) {
      active = !!(entries[0] && entries[0].isIntersecting && entries[0].intersectionRatio >= 0.35);
    }, { threshold: [0, 0.35] });
    deckIO.observe(root);
  } else { active = true; }

  /* --------------------------------------------------- 克隆内容的交互重绑（与 act1-report 同逻辑） */
  $$('[data-disc-timeline]', deck).forEach(function (discRoot) {
    var nodes = $$('[data-disc-node]', discRoot);
    var panels = $$('[data-disc-panel]', discRoot);
    var fill = $('.disc-fill', discRoot);
    function setDiscovery(n) {
      n = Number(n);
      nodes.forEach(function (node) {
        var on = Number(node.dataset.discNode) === n;
        node.classList.toggle('is-active', on);
        node.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      panels.forEach(function (p) { p.classList.toggle('is-active', Number(p.dataset.discPanel) === n); });
      if (fill && nodes.length) fill.style.width = Math.max(0, ((n - 0.5) / nodes.length) * 100 - 5) + '%';
      requestAnimationFrame(fitAll);
    }
    nodes.forEach(function (node) {
      node.addEventListener('click', function () { setDiscovery(node.dataset.discNode); });
      node.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        var i = nodes.indexOf(node);
        var next = (i + (e.key === 'ArrowRight' ? 1 : -1) + nodes.length) % nodes.length;
        nodes[next].focus(); setDiscovery(nodes[next].dataset.discNode);
      });
    });
    if (nodes.length) setDiscovery(nodes[0].dataset.discNode || 1);
  });
  $$('[data-cat-tabs]', deck).forEach(function (catRoot) {
    var ctabs = $$('[data-cat-tab]', catRoot);
    var cpanels = $$('[data-cat-panel]', catRoot);
    function setCat(n) {
      n = Number(n);
      ctabs.forEach(function (t) {
        var on = Number(t.dataset.catTab) === n;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      cpanels.forEach(function (p) {
        var on = Number(p.dataset.catPanel) === n;
        p.classList.toggle('is-active', on);
        p.hidden = !on;
      });
      requestAnimationFrame(fitAll);
    }
    ctabs.forEach(function (t) {
      t.addEventListener('click', function () { setCat(t.dataset.catTab); });
      t.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        var i = ctabs.indexOf(t);
        var next = (i + (e.key === 'ArrowDown' ? 1 : -1) + ctabs.length) % ctabs.length;
        ctabs[next].focus(); setCat(ctabs[next].dataset.catTab);
      });
    });
    if (ctabs.length) setCat(ctabs[0].dataset.catTab || 1);
  });

  /* ------------------------------------------------------------ 自适应缩放 */
  function fitSlide(s) {
    var inner = s.firstElementChild;
    if (!inner) return;
    inner.style.zoom = '';
    s.style.overflowY = '';
    var cs = getComputedStyle(s);
    var avail = s.clientHeight - parseFloat(cs.paddingTop || 0) - parseFloat(cs.paddingBottom || 0);
    var nat = inner.scrollHeight;
    if (avail > 0 && nat > avail + 1) {
      var z = (avail / nat) * 0.98;
      if (z >= 0.45) inner.style.zoom = z.toFixed(4);
      else s.style.overflowY = 'auto'; /* 图/表很密的页面：保持原大，页内滚动 */
    }
  }
  function fitAll() { slides.forEach(fitSlide); }

  /* ------------------------------------------------------------ 翻页 */
  var counter = $('[data-a1-count]', deck);
  var dotsBox = $('[data-a1-dots]', deck);
  var dots = [];
  slides.forEach(function (_, i) {
    var d = document.createElement('i'); dotsBox.appendChild(d); dots.push(d);
  });
  function paint() {
    slides.forEach(function (s, i) { s.classList.toggle('is-active', i === cur); });
    if (counter) counter.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
    dots.forEach(function (d, i) { d.classList.toggle('on', i === cur); });
  }
  function go(i, opts) {
    opts = opts || {};
    i = Math.max(0, Math.min(total - 1, i));
    if (i === cur && !opts.force) return;
    cur = i;
    paint();
    requestAnimationFrame(fitAll);
    if (!opts.silent) {
      try { history.replaceState(null, '', cur === 0 ? '#act-1' : '#act-1/' + (cur + 1)); } catch (e) {}
    }
  }

  function enter() {
    if (active) return;
    active = true;
    docEl.classList.add('deck1');
    var tb = $('.topbar');
    if (tb) docEl.style.setProperty('--deck-top', Math.round(tb.getBoundingClientRect().height) + 'px');
    paint();
    requestAnimationFrame(function () { fitAll(); requestAnimationFrame(fitAll); });
  }
  function leave() {
    if (!active) return;
    active = false;
    docEl.classList.remove('deck1');
    docEl.style.removeProperty('--deck-top');
  }

  function idxFromHash(h) {
    var m = /^#act-1(?:\/(\d+))?$/.exec(h || '');
    if (!m) return -1;
    var n = m[1] ? parseInt(m[1], 10) : 1;
    if (!n || n < 1) n = 1;
    if (n > total) n = total;
    return n - 1;
  }
  function sync() {
    var i = idxFromHash(location.hash);
    if (i >= 0) { if (!active) enter(); cur = i; paint(); requestAnimationFrame(fitAll); }
    else if (active) leave();
  }

  if (typeof window.Jump === 'function') {
    var origJump = window.Jump;
    window.Jump = function (anchor, opts) {
      var h = String(anchor || '').replace(/^#/, '');
      if (/^act-1(\/\d+)?$/.test(h)) { location.hash = '#' + h; return true; }
      return origJump.apply(this, arguments);
    };
  }

  /* 按钮 / 键盘 */
  var prevB = $('[data-a1-prev]', deck), nextB = $('[data-a1-next]', deck);
  function nextSlide() {
    if (cur >= total - 1) { location.hash = '#act-2'; return; }
    go(cur + 1);
  }
  function prevSlide() { go(cur - 1); }
  if (prevB) prevB.addEventListener('click', prevSlide);
  if (nextB) nextB.addEventListener('click', nextSlide);
  document.addEventListener('keydown', function (e) {
    if (!active) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target, tag = t && t.tagName ? t.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    var k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') { e.preventDefault(); nextSlide(); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') { e.preventDefault(); prevSlide(); }
    else if (k === ' ' || k === 'Spacebar') {
      if (!(t && t.closest && t.closest('button, a, [role="button"]'))) { e.preventDefault(); nextSlide(); }
    } else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(total - 1); }
  });
  window.addEventListener('resize', function () { if (active) requestAnimationFrame(fitAll); });

  /* 初始化（内联模式）：始终显示切页舞台 */
  cur = 0; paint(); fitAll();
  var initial = idxFromHash(location.hash);
  if (initial >= 0) { cur = initial; paint(); requestAnimationFrame(fitAll); }
  window.addEventListener('load', function () { fitAll(); });
})();
