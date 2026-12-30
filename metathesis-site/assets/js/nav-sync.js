/* ===========================================================================
   nav-sync.js — 跨部分跳转的落点校正
   长页里有懒加载图片，页面高度在滚动途中会变化 → 平滑滚动会“停在旧位置”。
   这里在每次 hash 跳转 / Jump 之后，用 ~1.5s 的观察窗持续把目标顶端对齐到顶栏下方。
   =========================================================================== */
(function () {
  'use strict';
  if (window.__navSync) return;
  window.__navSync = true;

  function topbarBottom() {
    var tb = document.querySelector('.topbar');
    return tb ? tb.getBoundingClientRect().bottom : 64;
  }
  function wantTop() { return topbarBottom() + 8; }

  var timer = 0;
  function align(el) {
    if (!el || !document.documentElement.contains(el)) return;
    var diff = el.getBoundingClientRect().top - wantTop();
    if (Math.abs(diff) > 2) {
      window.scrollTo(0, Math.max(0, Math.round(window.scrollY + diff)));
    }
  }
  function watch(el, delay) {
    if (!el) return;
    if (timer) clearInterval(timer);
    var t0 = performance.now();
    var start = delay == null ? 600 : delay;
    var seen = 0;
    timer = setInterval(function () {
      var t = performance.now() - t0;
      if (t < start) return;
      align(el);
      seen++;
      if (t > start + 1600) { clearInterval(timer); timer = 0; }
    }, 120);
  }
  window.__navSyncWatch = function (id) {
    if (!id || id === 'top' || /^act-4(\/|$)/.test(id) || /^act-1(\/|$)/.test(id)) return;
    var el = document.getElementById(String(id).split('/')[0]);
    if (el) watch(el, 650);
  };

  window.addEventListener('hashchange', function () {
    var h = (location.hash || '').replace(/^#/, '');
    if (!h || h === 'top') { window.scrollTo(0, 0); return; }
    window.__navSyncWatch(h);
  });

  /* 包一层 window.Jump：调用后同样校正（原 Jump 用的是 replaceState，不触发 hashchange） */
  if (typeof window.Jump === 'function') {
    var orig = window.Jump;
    window.Jump = function (anchor, opts) {
      var r = orig.apply(this, arguments);
      var id = String(anchor || '').replace(/^#/, '');
      if (r !== false) window.__navSyncWatch(id);
      return r;
    };
  }

  /* 初始带 hash 打开 */
  window.addEventListener('load', function () {
    var h = (location.hash || '').replace(/^#/, '');
    if (h && h !== 'top') setTimeout(function () { window.__navSyncWatch(h); }, 120);
  });
})();

  /* 第 2 部分（iframe）边界翻页：末页 → #act-3，首页 ← → #act-1 */
  (function () {
    function bindFrame(fr) {
      try {
        var d = fr.contentDocument, w = fr.contentWindow;
        if (!d || !w) return;
        if (w.__omBoundary) return;
        var host = fr.closest ? fr.closest('.merged-deck') : null;
        if (!host || host.id !== 'act-2') return;
        w.__omBoundary = true;
        function pageInfo() {
          var c = d.getElementById('counter');
          var m = c && /(\d+)\s*\/\s*(\d+)/.exec(c.textContent || '');
          return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : null;
        }
        d.addEventListener('keydown', function (e) {
          var info = pageInfo(); if (!info) return;
          var last = info[0] === info[1], first = info[0] === 1;
          if ((e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') && last) {
            setTimeout(function () { parent.location.hash = '#act-3'; }, 0);
          } else if ((e.key === 'ArrowLeft' || e.key === 'PageUp') && first) {
            setTimeout(function () { parent.location.hash = '#act-1'; }, 0);
          }
        }, true);
      } catch (err) {}
    }
    var frames = Array.prototype.slice.call(document.querySelectorAll('.merged-deck iframe'));
    frames.forEach(function (fr) {
      bindFrame(fr);
      fr.addEventListener('load', function () { bindFrame(fr); });
    });
  })();
