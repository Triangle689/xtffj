/* ===========================================================================
   v3.js — reading mode, ChemDraw-hero fragment focus, the 35-figure /
   45-reference archive, and bridge helpers for the grounded AI drawer.
   =========================================================================== */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  if (typeof window.esc !== "function") {
    window.esc = function (s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    };
  }

  var atlas = document.getElementById("atlas");
  var atlasSheet = atlas ? $(".atlas-sheet", atlas) : null;
  var atlasOpener = null;

  function showAtlasTab(name) {
    if (!atlas) return;
    var tab = name === "papers" ? "papers" : "figures";
    $$(".atlas-tabs [data-atlas-tab]", atlas).forEach(function (btn) {
      btn.setAttribute("aria-selected", btn.getAttribute("data-atlas-tab") === tab ? "true" : "false");
    });
    $$("[data-atlas-panel]", atlas).forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-atlas-panel") !== tab;
    });
    if (atlasSheet) atlasSheet.classList.remove("is-viewer");
  }

  function selectAtlasFigure(card) {
    if (!atlas || !card) return;
    $$(".atlas-card", atlas).forEach(function (c) {
      c.classList.toggle("is-active", c === card);
    });
    var img = $("[data-atlas-img]", atlas);
    if (img) {
      img.src = card.getAttribute("data-src") || "";
      img.alt = card.getAttribute("data-alt") || "";
    }
    var kicker = $("[data-atlas-kicker]", atlas);
    if (kicker) kicker.textContent = card.getAttribute("data-kicker") || "";
    var title = $("[data-atlas-title]", atlas);
    if (title) title.innerHTML = card.getAttribute("data-title") || "";
    var sub = $("[data-atlas-sub]", atlas);
    if (sub) sub.textContent = card.getAttribute("data-sub") || "";
    var source = $("[data-atlas-source]", atlas);
    if (source) source.innerHTML = card.getAttribute("data-cite") || "";
  }

  function openAtlas(tab, target, opener) {
    if (!atlas) return;
    // Close the mobile menu / AI drawer if one of them is underneath.
    var menu = $("[data-mobile-menu]");
    if (menu && menu.classList.contains("is-open")) {
      var mt = $("[data-menu-toggle]");
      if (mt) mt.click();
    }
    var drawer = $("#drawer");
    if (drawer && drawer.classList.contains("on") && !drawer.classList.contains("is-float")) {
      var ac = $("#aiClose");
      if (ac) ac.click();
    }
    var layer = $(".search-layer");
    if (layer && layer.classList.contains("is-open")) {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    }

    atlasOpener = opener || document.activeElement;
    atlas.classList.add("is-open");
    atlas.removeAttribute("inert");
    atlas.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    $$("[data-atlas-open]").forEach(function (btn) { btn.setAttribute("aria-expanded", "true"); });
    showAtlasTab(tab || "figures");

    if (target) {
      var targetId = String(target).replace(/^#/, "");
      if (targetId.indexOf("paper-") === 0) {
        var paper = document.getElementById(targetId);
        if (paper) setTimeout(function () { paper.scrollIntoView({ block: "start", behavior: "smooth" }); }, 90);
      } else {
        var card = document.getElementById(targetId);
        if (card) {
          selectAtlasFigure(card);
          if (window.matchMedia && window.matchMedia("(max-width: 820px)").matches) {
            atlasSheet.classList.add("is-viewer");
          }
        }
      }
    } else if (!atlas.querySelector(".atlas-card.is-active")) {
      selectAtlasFigure(atlas.querySelector(".atlas-card"));
    }

    var close = $("[data-atlas-close]", atlas);
    if (close) setTimeout(function () { close.focus(); }, 100);
  }

  function closeAtlas() {
    if (!atlas || !atlas.classList.contains("is-open")) return;
    atlas.classList.remove("is-open");
    atlas.setAttribute("inert", "");
    atlas.setAttribute("aria-hidden", "true");
    if (atlasSheet) atlasSheet.classList.remove("is-viewer");
    document.body.classList.remove("no-scroll");
    $$("[data-atlas-open]").forEach(function (btn) { btn.setAttribute("aria-expanded", "false"); });
    if (atlasOpener && atlasOpener.focus && document.contains(atlasOpener)) {
      try { atlasOpener.focus(); } catch (e) {}
    }
  }

  window.openAtlas = openAtlas;
  window.closeAtlas = closeAtlas;

  window.Jump = function (anchor, opts) {
    opts = opts || {};
    var id = String(anchor || "").replace(/^#/, "");
    if (id === "atlas" || id === "atlas-papers" || /^fig-\d+$/.test(id) || /^paper-/.test(id)) {
      // Auto-jump is for chapter-level navigation. Never cover the answer with
      // the atlas; opening it here is reserved for an explicit source click.
      if (opts.quiet) return false;
      var tab = id === "atlas-papers" || /^paper-/.test(id) ? "papers" : "figures";
      openAtlas(tab, id === "atlas" ? null : id, document.activeElement);
      return true;
    }
    var el = document.getElementById(id);
    if (!el) return false;
    var top = id === "top" ? 0 : el.getBoundingClientRect().top + window.pageYOffset - 88;
    window.scrollTo({ top: top, behavior: opts.instant ? "auto" : "smooth" });
    if (!opts.quiet) history.replaceState(null, "", "#" + id);
    return true;
  };

  var MODE_KEY = "om.v3.density";

  function setDensity(compact, persist) {
    var body = document.body;
    body.classList.toggle("mode-atlas", compact);
    body.classList.toggle("mode-full", !compact);
    $$("[data-density-toggle]").forEach(function (btn) {
      var menu = btn.classList.contains("density-toggle--menu");
      btn.setAttribute("aria-pressed", compact ? "true" : "false");
      btn.textContent = compact ? (menu ? "图注模式" : "图注") : (menu ? "全文模式" : "全文");
      btn.title = compact ? "切换至完整说明" : "切换至图注模式";
    });
    if (persist) {
      try { localStorage.setItem(MODE_KEY, compact ? "atlas" : "full"); } catch (e) {}
    }
  }

  function initDensity() {
    var stored = null;
    try { stored = localStorage.getItem(MODE_KEY); } catch (e) {}
    setDensity(stored !== "full", false);
    $$("[data-density-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setDensity(!document.body.classList.contains("mode-atlas"), true);
      });
    });
  }

  function initHeroExchange() {
    var fig = $(".hero-exchange");
    if (!fig) return;
    var buttons = $$("[data-hero-frag]", fig);
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var value = btn.getAttribute("data-hero-frag");
        var current = fig.getAttribute("data-focus") || "";
        var next = current === value ? "" : value;
        fig.setAttribute("data-focus", next);
        buttons.forEach(function (b) {
          b.classList.toggle("is-active", b.getAttribute("data-hero-frag") === next);
          b.setAttribute("aria-pressed", b.getAttribute("data-hero-frag") === next ? "true" : "false");
        });
      });
    });
  }

  function initAtlas() {
    if (!atlas) return;
    $$("[data-atlas-open]").forEach(function (btn) {
      btn.setAttribute("aria-expanded", "false");
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        openAtlas(btn.getAttribute("data-atlas-tab") || "figures", null, btn);
      });
    });
    $$("[data-atlas-close]", atlas).forEach(function (btn) {
      btn.addEventListener("click", closeAtlas);
    });
    $$("[data-atlas-viewer-close]", atlas).forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (atlasSheet) atlasSheet.classList.remove("is-viewer");
      });
    });
    $$(".atlas-tabs [data-atlas-tab]", atlas).forEach(function (btn) {
      btn.addEventListener("click", function () {
        showAtlasTab(btn.getAttribute("data-atlas-tab"));
      });
    });
    $$(".atlas-card", atlas).forEach(function (card) {
      card.addEventListener("click", function () {
        selectAtlasFigure(card);
        if (window.matchMedia && window.matchMedia("(max-width: 820px)").matches) {
          atlasSheet.classList.add("is-viewer");
        }
      });
    });
    atlas.addEventListener("click", function (e) {
      if (e.target === atlas) closeAtlas();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && atlas.classList.contains("is-open")) {
        closeAtlas();
      }
    });
  }

  function initTopbarShadow() {
    var bar = $(".topbar");
    if (!bar) return;
    var update = function () {
      bar.classList.toggle("is-scrolled", (window.scrollY || window.pageYOffset || 0) > 8);
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  function initFigureLinks() {
    $$('[data-atlas-figure]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var n = btn.getAttribute('data-atlas-figure');
        if (n) window.Jump('#fig-' + n);
      });
    });
  }

  initAtlas();
  initFigureLinks();
  initDensity();
  initHeroExchange();
  initTopbarShadow();
})();
