/* ==========================================================================
   deck4.js — 第四部分「立体选择性」切页式幻灯片
   · 地址 #act-4（或 #act-4/N）进入幻灯片模式；退出后恢复长页
   · ← → / PageUp / PageDown / 空格翻页，Home / End 首尾，F 全屏
   · 幻灯片内的构型切换（Z/E）与 Z 含量–时间读数
   ========================================================================== */
(function () {
  'use strict';

  var root = document.getElementById('act-4');
  if (!root) return;
  var docEl = document.documentElement;
  var slides = Array.prototype.slice.call(root.querySelectorAll('.d4-slide'));
  if (!slides.length) return;
  var total = slides.length;

  var cur = 0;
  var active = false;

  var curEl = root.querySelector('[data-d4-cur]');
  var stage = root.querySelector('.d4-stage');
  var totalEl = root.querySelector('[data-d4-total]');
  var bar = root.querySelector('.d4-progress');
  var dotsBox = root.querySelector('.d4-hud__dots');

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  if (totalEl) totalEl.textContent = pad(total);

  /* ---------------------------------------------------------------- 页码点 */
  var dots = [];
  if (dotsBox) {
    slides.forEach(function (_, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', '第 ' + (i + 1) + ' 页');
      b.addEventListener('click', function () { go(i); });
      dotsBox.appendChild(b);
      dots.push(b);
    });
  }

  /* ---------------------------------------------------------------- 渲染与跳转 */
  function paint() {
    slides.forEach(function (s, i) {
      var on = i === cur;
      s.classList.toggle('is-active', on);
      if (on) {
        s.removeAttribute('inert');
        s.setAttribute('aria-hidden', 'false');
      } else {
        s.setAttribute('inert', '');
        s.setAttribute('aria-hidden', 'true');
      }
    });
    dots.forEach(function (d, i) { d.classList.toggle('is-on', i === cur); });
    if (curEl) curEl.textContent = pad(cur + 1);
    if (bar) bar.style.width = (((cur + 1) / total) * 100).toFixed(2) + '%';
  }

  function go(i, opts) {
    opts = opts || {};
    i = Math.max(0, Math.min(total - 1, i));
    if (i === cur && !opts.force) return;
    cur = i;
    if (window.__glossClose) window.__glossClose();
    var _rp = root.querySelector('[data-ru9pop]'); if (_rp) _rp.hidden = true;
    paint();
    if (!opts.silent) {
      try { history.replaceState(null, '', '#act-4/' + (cur + 1)); }
      catch (err) { location.replace('#act-4/' + (cur + 1)); }
    }
  }

  function enter() {
    if (active) return;
    active = true;
    docEl.classList.add('deck4');
    var tb = document.querySelector('.topbar');
    if (tb) docEl.style.setProperty('--deck-top', Math.round(tb.getBoundingClientRect().height) + 'px');
    paint();
    requestAnimationFrame(fitStage);
  }

  function leave() {
    if (!active) return;
    active = false;
    docEl.classList.remove('deck4');
    docEl.style.removeProperty('--deck-top');
    if (stage) stage.style.transform = '';
  }

  /* ---------------------------------------------------------------- 小屏自适应
     化学结构图按 20 px 键长固定像素宽度，不随窗口缩小。
     视口较小时（如 1440×900 以下）将整张舞台等比缩小，保证不滚动、不溢出；
     各图之间的键长仍彼此一致。 */
  function fitStage() {
    if (!stage || !active) return;
    stage.style.transform = '';
    var vh = window.innerHeight;
    var top = parseFloat(getComputedStyle(docEl).getPropertyValue('--deck-top')) || 0;
    var availH = Math.max(1, vh - top);
    var sw = stage.offsetWidth;
    var sh = stage.offsetHeight;
    if (!sw || !sh) return;
    var cy = top + availH / 2;
    var limit = vh - 44; /* 底部保留 HUD 控件区，正文不被遮挡 */
    /* 先让 1600×900 的整张舞台放进「顶栏以下」的可见区域 */
    var scale = Math.min(1, window.innerWidth / sw, availH / sh);
    /* 再检查每页内容，必要时继续缩小，保证正文不压到 HUD */
    slides.forEach(function (s) {
      if (s.classList.contains('d4-s12')) return; /* 满屏图页自适配 */
      var r = s.getBoundingClientRect();
      var bottom = 0;
      var nodes = s.querySelectorAll('*');
      for (var i = 0; i < nodes.length; i++) {
        var b = nodes[i].getBoundingClientRect().bottom - r.top;
        if (b > bottom) bottom = b;
      }
      if (bottom > sh / 2) {
        var s2 = (limit - cy) / (bottom - sh / 2);
        scale = Math.min(scale, s2);
      }
    });
    if (scale < 0.999) {
      stage.style.transform = 'translate(-50%, -50%) scale(' + scale.toFixed(4) + ')';
    }
  }

  window.addEventListener('resize', function () { if (active) fitStage(); });
  document.addEventListener('gloss:wrap', function () { if (active) fitStage(); });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (active) fitStage(); });
  }

  function indexFromHash(h) {
    var m = /^#act-4(?:\/(\d+))?$/.exec(h || '');
    if (!m) return -1;
    var n = m[1] ? parseInt(m[1], 10) : 1;
    if (!n || n < 1) n = 1;
    if (n > total) n = total;
    return n - 1;
  }

  function syncFromHash() {
    var idx = indexFromHash(location.hash);
    if (idx >= 0) {
      if (!active) enter();
      cur = idx;
      paint();
    } else if (active) {
      leave();
      var id = (location.hash || '').replace(/^#/, '');
      if (!id || id === 'top') {
        window.scrollTo(0, 0);
      } else {
        var el = document.getElementById(id);
        if (el) setTimeout(function () { el.scrollIntoView({ block: 'start' }); }, 0);
        else window.scrollTo(0, 0);
      }
    }
  }

  window.addEventListener('hashchange', syncFromHash);

  /* 站内检索等入口通过 window.Jump 跳转，这里让 #act-4 同样进入幻灯片 */
  var SLIDE_ANCHORS = {
    'ratio-title': 8,
    'geom-title': 9,
    'ztime-title': 10,
    'design-title': 12,
    'chiral-title': 24,
    'limit-title': 25
  };
  if (typeof window.Jump === 'function') {
    var originalJump = window.Jump;
    window.Jump = function (anchor, opts) {
      var h = String(anchor || '').replace(/^#/, '');
      if (/^act-4(\/\d+)?$/.test(h)) {
        location.hash = '#' + h;
        return true;
      }
      if (SLIDE_ANCHORS[h]) {
        location.hash = '#act-4/' + SLIDE_ANCHORS[h];
        return true;
      }
      return originalJump.apply(this, arguments);
    };
  }

  /* ---------------------------------------------------------------- 键盘 */
  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        try { docEl.requestFullscreen(); } catch (e) {}
      }
    } else if (document.exitFullscreen) {
      try { document.exitFullscreen(); } catch (e) {}
    }
  }

  document.addEventListener('keydown', function (e) {
    if (!active) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target;
    var tag = t && t.tagName ? t.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;
    var k = e.key;

    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') {
      e.preventDefault();
      if (cur >= total - 1) { location.hash = '#act-5'; return; }
      go(cur + 1);
    } else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') {
      e.preventDefault();
      if (cur <= 0) { location.hash = '#act-3'; return; }
      go(cur - 1);
    } else if (k === ' ' || k === 'Spacebar') {
      var onControl = t && t.closest && t.closest('button, a, [role="button"]');
      if (!onControl) { e.preventDefault(); if (cur >= total - 1) { location.hash = '#act-5'; return; } go(cur + 1); }
    } else if (k === 'Home') {
      e.preventDefault(); go(0);
    } else if (k === 'End') {
      e.preventDefault(); go(total - 1);
    } else if (k === 'f' || k === 'F') {
      e.preventDefault(); toggleFullscreen();
    }
  });

  /* ---------------------------------------------------------------- HUD 按钮 */
  var prevBtn = root.querySelector('[data-d4-prev]');
  var nextBtn = root.querySelector('[data-d4-next]');
  var fsBtn = root.querySelector('[data-d4-fs]');
  if (prevBtn) prevBtn.addEventListener('click', function () { go(cur - 1); });
  if (nextBtn) nextBtn.addEventListener('click', function () { go(cur + 1); });
  if (fsBtn) fsBtn.addEventListener('click', toggleFullscreen);

  /* ---------------------------------------------------------------- 触摸滑动 */
  var tx = null, ty = null;
  root.addEventListener('touchstart', function (e) {
    if (!active || !e.changedTouches || !e.changedTouches.length) return;
    tx = e.changedTouches[0].clientX; ty = e.changedTouches[0].clientY;
  }, { passive: true });
  root.addEventListener('touchend', function (e) {
    if (!active || tx === null || !e.changedTouches || !e.changedTouches.length) return;
    var dx = e.changedTouches[0].clientX - tx;
    var dy = e.changedTouches[0].clientY - ty;
    tx = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? cur + 1 : cur - 1);
  }, { passive: true });

  /* ---------------------------------------------------------------- 构型切换（Z / E） */
  var geoBtns = Array.prototype.slice.call(root.querySelectorAll('[data-d4-geo]'));
  var geoStates = Array.prototype.slice.call(root.querySelectorAll('[data-d4-geo-state]'));
  function setGeo(v) {
    geoBtns.forEach(function (b) {
      var on = b.getAttribute('data-d4-geo') === v;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    geoStates.forEach(function (s) {
      s.classList.toggle('is-active', s.getAttribute('data-d4-geo-state') === v);
    });
  }
  geoBtns.forEach(function (b) {
    b.addEventListener('click', function () { setGeo(b.getAttribute('data-d4-geo')); });
  });
  if (geoBtns.length) setGeo('z');

  /* ---------------------------------------------------------------- Z 含量–时间 */
  var ZDATA = {
    '1': { z: '70%', conv: '11%', yield: '—', x: 104, label: '1 min' },
    '10': { z: '72%', conv: '92%', yield: '89%', x: 250, label: '10 min' },
    '30': { z: '33%', conv: '>98%', yield: '86%', x: 595, label: '30 min' }
  };
  var zBtns = Array.prototype.slice.call(root.querySelectorAll('[data-d4-ztime]'));
  var zPoints = Array.prototype.slice.call(root.querySelectorAll('[data-d4-zpoint]'));
  var zLine = root.querySelector('[data-d4-zcurrent]');
  function setZTime(t) {
    var data = ZDATA[t];
    if (!data) return;
    zBtns.forEach(function (b) {
      var on = b.getAttribute('data-d4-ztime') === String(t);
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    zPoints.forEach(function (p) {
      p.classList.toggle('is-active', p.getAttribute('data-d4-zpoint') === String(t));
    });
    if (zLine) { zLine.setAttribute('x1', data.x); zLine.setAttribute('x2', data.x); }
    var reads = {
      time: data.label, z: data.z, conv: data.conv, yield: data.yield
    };
    Object.keys(reads).forEach(function (k) {
      var el = root.querySelector('[data-d4-read="' + k + '"]');
      if (el) el.textContent = reads[k];
    });
  }
  zBtns.forEach(function (b) {
    b.addEventListener('click', function () { setZTime(b.getAttribute('data-d4-ztime')); });
  });
  zPoints.forEach(function (p) {
    p.addEventListener('click', function () { setZTime(p.getAttribute('data-d4-zpoint')); });
  });
  if (zBtns.length) setZTime('10');

  /* ---------------------------------------------------------------- 互动时间线（R/S 与 Z/E 两条线） */
  var TL = {
    'r1': { year: '1998–99', title: '手性 Mo 破局：动力学拆分与去对称化',
      text: 'Hoveyda 与 Schrock 的手性 Mo 二酚盐催化剂：外消旋 1,6-二烯的动力学拆分 krel > 50；前手性三烯去对称化关环 >99:1 er。',
      img: 'assets/deck4/cat4.png', cap: '综述图：Hoveyda & Zhugralin, Nature 2007, 450, 243, Fig. 2（催化剂 4）；原始工作：Alexander et al., J. Am. Chem. Soc. 1998, 120, 4041；La et al., J. Am. Chem. Soc. 1998, 120, 9720.' },
    'r2': { year: '2001', title: '手性 Ru 的首例',
      text: 'Seiders、Ward 与 Grubbs：手性 NHC–Ru 催化剂实现不对称关环复分解，90% ee。',
      img: 'assets/deck4/cat5.png', cap: '综述图：Hoveyda & Zhugralin, Nature 2007, 450, 243, Fig. 2（催化剂 5）；原始工作：Seiders, Ward & Grubbs, Org. Lett. 2001, 3, 3225.' },
    'r3': { year: '2006', title: '手性 Ru 体系成熟',
      text: 'Funk、Berlin 与 Grubbs：手性 NHC–Ru 催化 ARCM，92% ee（只控制 R/S）。',
      img: 'assets/deck4/cat6.png', cap: '综述图：Hoveyda & Zhugralin, Nature 2007, 450, 243, Fig. 2（催化剂 6）；原始工作：Funk, Berlin & Grubbs, J. Am. Chem. Soc. 2006, 128, 1840.' },
    'r4': { year: '2009', title: 'Z 选择性与对映选择性同源',
      text: 'Hoveyda–Schrock 的 Mo MAP 催化剂：ROCM 同时给出 Z:E >98:2 与 er 98.5:1.5。',
      img: 'assets/deck4/scheme30-top.png', cap: '综述图：Hoveyda, J. Org. Chem. 2014, 79, 4763, Scheme 30；原始工作：Ibrahem, Yu, Schrock & Hoveyda, J. Am. Chem. Soc. 2009, 131, 3844.' },
    'r5': { year: '2014', title: 'Ru–7b：enantio- 与 Z-选择性 ROCM',
      text: 'Hoveyda（Koh 等）：手性 NHC–Ru 碘化物 Ru-7b 催化烯醇醚的开环交叉复分解，经 endo 卡宾路径，同时控制 Z/E 与 R/S（>98:2 Z:E，>99:1 er）。',
      img: 'assets/deck4/ru7b.png', cap: 'Hoveyda, J. Org. Chem. 2014, 79, 4763, Scheme 36b；原始文献：Koh et al., Angew. Chem. Int. Ed. 2014, 53, 1968.' },
    'z1': { year: '2006', title: 'E/Z 基线：85:15',
      text: 'Grubbs 诺贝尔讲座：商品化 Ru 催化剂的交叉复分解给出 E/Z = 85:15——没有 Z-偏好。',
      img: 'assets/deck4/cross.png', cap: 'Grubbs, Angew. Chem. Int. Ed. 2006, 45, 3760, Scheme 7.' },
    'z2': { year: '2009', title: '首个高 Z-选择性 Mo 催化剂',
      text: 'Hoveyda–Schrock 的 Mo MAP 催化剂：大位阻芳氧基与小位阻亚胺基，ROCM 给出 85% 收率、Z:E >98:2。',
      img: 'assets/deck4/scheme30-top.png', cap: '综述图：Hoveyda, J. Org. Chem. 2014, 79, 4763, Scheme 30；原始工作：Ibrahem, Yu, Schrock & Hoveyda, J. Am. Chem. Soc. 2009, 131, 3844.' },
    'z3': { year: '2011–13', title: 'Z 选择性进入 Ru 体系',
      text: '二硫醇盐 Ru 催化剂（Ru-10a）：把 Z-选择性拓展到后周期金属，ROMP >98% Z。',
      img: 'assets/deck4/ru10a.png', cap: 'Khan, Torker & Hoveyda, J. Am. Chem. Soc. 2013, 135, 10258（Ru-10a）。' },
    'z4': { year: '2016', title: '动力学 E',
      text: 'Mo MAP 催化剂 Mo-1d：E:Z 普遍 >98:2；目前主要适用于烯基卤。',
      img: 'assets/deck4/science2016-top.png', cap: 'Nguyen et al., Science 2016, 352, 569, Fig. 2.' },
    'z5': { year: '2016–17', title: '构型保持：Z→Z，E→E',
      text: '二硫醇盐 Ru 催化剂把底物的双键构型原样传递到产物；12–18 元 E-大环可达 >99% E。',
      img: 'assets/deck4/stereoretentive.png', cap: '综述图：王溯等, 有机化学 2020, 40, 2725, 图式 12；原始工作：Xu, Shen & Hoveyda, J. Am. Chem. Soc. 2017, 139, 10919.' }
  };
  Array.prototype.slice.call(root.querySelectorAll('.d4-tl2')).forEach(function (box) {
    var btns = Array.prototype.slice.call(box.querySelectorAll('[data-tl]'));
    var hint = box.querySelector('[data-tl-hint]');
    var content = box.querySelector('[data-tl-content]');
    var img = box.querySelector('[data-tl-img]');
    var cap = box.querySelector('[data-tl-cap]');
    var yr = box.querySelector('[data-tl-year]');
    var ttl = box.querySelector('[data-tl-title]');
    var txt = box.querySelector('[data-tl-text]');
    function setTL(n) {
      var d = TL[String(n)];
      if (!d) return;
      btns.forEach(function (b) {
        var on = b.getAttribute('data-tl') === String(n);
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (hint) hint.hidden = true;
      if (content) content.hidden = false;
      if (img) { img.src = d.img; img.alt = d.title; }
      if (cap) cap.textContent = d.cap;
      if (yr) yr.textContent = d.year;
      if (ttl) ttl.textContent = d.title;
      if (txt) txt.textContent = d.text;
    }
    btns.forEach(function (b) {
      b.addEventListener('click', function () { setTL(b.getAttribute('data-tl')); });
    });
  });

  /* ---------------------------------------------------------------- 四条设计路径（互动，总领页） */
  var PATHS = {
    '1': { title: '① 大、小配体差', who: 'Hoveyda · Schrock（Mo / W MAP）',
      text: '大位阻芳氧基 + 小位阻亚胺基：金属杂环丁烷优先全顺式开环。',
      data: 'Z:E >98:2 · er 98.5:1.5 · 85% 收率',
      img: 'assets/deck4/scheme30-top.png', w: 1067,
      cap: 'Hoveyda, J. Org. Chem. 2014, 79, 4763, Scheme 30.' },
    '2': { title: '② Ru–S,S 二硫醇盐', who: 'Hoveyda（NHC–二硫醇盐 Ru）',
      text: '大位阻 NHC + 小位阻二硫醇盐：在 Ru 上重建大、小配体差。',
      data: 'ROMP >98% Z · ROCM 88–96% Z',
      img: 'assets/deck4/ru6.webp', w: 430,
      cap: 'Ru-6 二硫醇盐 Ru 催化剂（Koh & Hoveyda, Nature 2015, 517, 181）' },
    '3': { title: '③ 构型保持', who: 'Hoveyda（Ru-9）',
      text: '底物预构型经金属杂环丁烷原样传递：Z→Z，E→E。',
      data: 'E-大环 >99% E · 12–18 元环',
      img: 'assets/deck4/stereoretentive.png', w: 717,
      cap: '综述图：王溯等, 有机化学 2020, 40, 2725, 图式 12；原始工作：Xu, Shen & Hoveyda, J. Am. Chem. Soc. 2017, 139, 10919.' },
    '4': { title: '④ 动力学 E', who: 'Hoveyda · Schrock（Mo-1d）',
      text: '去除芳氧基邻位取代基，降低 Cβ–X 与配体的排斥 → E 成为主路径。',
      data: 'E:Z >98:2 · 收率 54–95%',
      img: 'assets/deck4/science2016-top.png', w: 1003,
      cap: 'Nguyen et al., Science 2016, 352, 569, Fig. 2.' }
  };
  var pathBtns = Array.prototype.slice.call(root.querySelectorAll('[data-path]'));
  var pathImg = root.querySelector('[data-path-img]');
  var pathCap = root.querySelector('[data-path-cap]');
  var pathTitle = root.querySelector('[data-path-title]');
  var pathWho = root.querySelector('[data-path-who]');
  var pathText = root.querySelector('[data-path-text]');
  var pathData = root.querySelector('[data-path-data]');
  function setPath(n) {
    var d = PATHS[String(n)];
    if (!d) return;
    pathBtns.forEach(function (b) {
      var on = b.getAttribute('data-path') === String(n);
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (pathImg) { pathImg.src = d.img; pathImg.alt = d.title; pathImg.style.width = d.w ? d.w + 'px' : ''; }
    if (pathCap) pathCap.textContent = d.cap;
    if (pathTitle) pathTitle.textContent = d.title;
    if (pathWho) pathWho.textContent = d.who;
    if (pathText) pathText.textContent = d.text;
    if (pathData) pathData.textContent = d.data;
  }
  pathBtns.forEach(function (b) {
    b.addEventListener('click', function () { setPath(b.getAttribute('data-path')); });
  });
  if (pathBtns.length) setPath('1');

  /* ---------------------------------------------------------------- 文献原图弹窗（Mo-1a / Mo-1d） */
  var ORIG = {
    a: { img: 'assets/deck4/mo1a.png', cap: 'Mo-1a：芳氧基邻位为 Et（Science 2016, 352, 569, Fig. 2A 原图）' },
    d: { img: 'assets/deck4/mo1d.png', cap: 'Mo-1d：芳氧基邻位为 H，对位为 t-Bu（Science 2016, 352, 569, Fig. 2A 原图）' }
  };
  var origPop = root.querySelector('[data-origpop]');
  var origImg = root.querySelector('[data-origimg]');
  var origCap = root.querySelector('[data-origcap]');
  function closeOrig() { if (origPop) origPop.hidden = true; }
  Array.prototype.slice.call(root.querySelectorAll('[data-orig]')).forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var d = ORIG[b.getAttribute('data-orig')];
      if (!d || !origPop) return;
      if (origImg) { origImg.src = d.img; origImg.alt = d.cap; }
      if (origCap) origCap.textContent = d.cap;
      origPop.hidden = false;
    });
  });
  if (origPop) origPop.addEventListener('click', closeOrig);
  document.addEventListener('click', function (e) {
    if (origPop && !origPop.hidden && !e.target.closest('[data-orig]') && !e.target.closest('[data-origpop]')) closeOrig();
  });

  /* ---------------------------------------------------------------- Ru-9 结构弹窗（P21 互动） */
  var ru9Btn = root.querySelector('[data-ru9]');
  var ru9Pop = root.querySelector('[data-ru9pop]');
  if (ru9Btn && ru9Pop) {
    ru9Btn.addEventListener('click', function (e) {
      e.stopPropagation();
      ru9Pop.hidden = !ru9Pop.hidden;
    });
    ru9Pop.addEventListener('click', function () { ru9Pop.hidden = true; });
    document.addEventListener('click', function (e) {
      if (ru9Pop.hidden) return;
      if (e.target.closest('[data-ru9]') || e.target.closest('[data-ru9pop]')) return;
      ru9Pop.hidden = true;
    });
  }

  /* ---------------------------------------------------------------- 初始化 */
  var first = indexFromHash(location.hash);
  if (first >= 0) {
    cur = first;
    enter();
  } else {
    paint();
  }
})();
