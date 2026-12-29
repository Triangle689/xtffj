/* ===========================================================================
   r03-deck.js — act-3 幻灯片分页引擎
   ---------------------------------------------------------------------------
   交互要点
   1. 滚轮 / 方向键 / 空格 / 翻页键 → 整页跳转，一页一页走
   2. 翻页动画用 easeSlide 补间：前 12% 缓起（阻力感）、后段五次方收束（落定感）
   3. 阻尼：滚轮量越大、越急促，实际位移按 sqrt 衰减；连续快速滚轮不会一次跳多页
   4. 触控板/触屏的细碎滚动走原生，靠 CSS scroll-snap 吸附
   5. 图片点击 → FLIP 放大浮层，支持滚轮缩放与拖拽
   =========================================================================== */
(() => {
  'use strict';

  const deck = document.getElementById('r03-deck');
  if (!deck) return;

  const track = deck.querySelector('.r03-deck__track');
  const slides = Array.from(deck.querySelectorAll('.r03-slide'));
  if (!slides.length) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pagerNow = document.querySelector('#act-3 .r03-pager__now');
  const pagerAll = document.querySelector('#act-3 .r03-pager__all');
  const arrows = Array.from(document.querySelectorAll('#act-3 .r03-arrow'));
  const dots = Array.from(document.querySelectorAll('#act-3 .r03-dots a'));

  /* ------------------------------------------------------------------ 状态 */
  let index = 0;            // 当前页
  let animating = false;
  let animRaf = 0;
  let wheelAccum = 0;       // 滚轮累计（阻尼用）
  let wheelTimer = 0;
  let lockedUntil = 0;      // 翻页后的冷却窗，防止一次手势连翻多页

  /* ------------------------------------------------------ 缓动与补间动画 */
  // 视觉要求：起手有「被推了一下」的轻微迟滞，中段顺滑推过，尾段极慢地贴合到页位。
  // easeOutQuint 尾段虽慢，但起点斜率最大（t=0 处接近 5），看起来像「被弹出去」。
  // 这里用 easeInOutQuint 的改良版：前 12% 缓起、后 60% 长尾收束，落定感更强。
  const easeSlide = t => {
    if (t < 0.12) {
      // 起步段：二次缓入，制造「先轻微一顿再走」的阻力感
      const u = t / 0.12;
      return 0.018 * u * u;
    }
    // 主体段：五次方收尾，末段速度趋近 0
    const u = (t - 0.12) / 0.88;
    return 0.018 + 0.982 * (1 - Math.pow(1 - u, 5));
  };
  const easeOutQuint = t => 1 - Math.pow(1 - t, 5);

  function scrollToY(target, duration, ease) {
    if (animRaf) cancelAnimationFrame(animRaf);
    const start = deck.scrollTop;
    const delta = target - start;
    if (Math.abs(delta) < 0.5) {
      deck.scrollTop = target;
      animating = false;
      return;
    }
    if (reduce) { deck.scrollTop = target; animating = false; return; }

    // 关键：补间期间必须关掉 scroll-snap。
    // 否则浏览器会把每个中间帧吸回最近的吸附点，导致整段动画被吞掉。
    const prevSnap = deck.style.scrollSnapType;
    deck.style.scrollSnapType = 'none';

    const t0 = performance.now();
    animating = true;

    const restoreSnap = () => {
      // 先落位，再恢复 snap，避免恢复瞬间被吸走
      deck.scrollTop = target;
      requestAnimationFrame(() => {
        deck.style.scrollSnapType = prevSnap || '';
      });
    };

    const step = now => {
      const t = Math.min(1, (now - t0) / duration);
      deck.scrollTop = start + delta * ease(t);
      if (t < 1) {
        animRaf = requestAnimationFrame(step);
      } else {
        deck.scrollTop = target;
        animating = false;
        animRaf = 0;
        restoreSnap();
      }
    };
    animRaf = requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------ 页面几何 */
  // 用 offsetTop 而不是 getBoundingClientRect，避免受父级 transform 影响
  function topOf(i) {
    const s = slides[i];
    if (!s) return 0;
    return s.offsetTop;
  }

  function currentIndexByScroll() {
    const y = deck.scrollTop;
    let best = 0;
    let min = Infinity;
    slides.forEach((s, i) => {
      const d = Math.abs(s.offsetTop - y);
      if (d < min) { min = d; best = i; }
    });
    return best;
  }

  /* ------------------------------------------------------------ 翻页动作 */
  function goTo(i, opts) {
    const o = opts || {};
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === index && !o.force) return;

    // 距离越远，时长大致越久，但设上限，避免长距离拖沓
    const dist = Math.abs(topOf(i) - deck.scrollTop);
    const base = o.duration != null ? o.duration : 640;
    const dur = Math.max(420, Math.min(980, base + Math.sqrt(dist) * 2.0));

    index = i;
    syncUI();
    // 换页前通知图片展开模块收起，避免带着展开态翻到下一页
    window.dispatchEvent(new CustomEvent('r03:willgoto', { detail: { index: i } }));
    lockedUntil = performance.now() + (reduce ? 0 : 260);
    scrollToY(topOf(i), dur, easeSlide);
  }

  const next = () => goTo(currentIndexByScroll() + 1);
  const prev = () => goTo(currentIndexByScroll() - 1);

  /* --------------------------------------------------------------- 滚动条 */
  // 记录「用户是否在本节内」，用来显隐右侧控件
  let insideTimer = 0;
  function updateInside() {
    const r = deck.getBoundingClientRect();
    const isIn = r.top < window.innerHeight * 0.55 && r.bottom > window.innerHeight * 0.35;
    deck.classList.toggle('is-inside', isIn);
  }

  /* -------------------------------------------------------------- UI 同步 */
  let lastIdx = -1;
  function syncUI() {
    const i = Math.max(0, Math.min(slides.length - 1, index));
    if (i === lastIdx) return;
    lastIdx = i;

    if (pagerNow) pagerNow.textContent = String(i + 1).padStart(2, '0');
    if (pagerAll) pagerAll.textContent = String(slides.length).padStart(2, '0');

    const ch = slides[i].dataset.chapter;
    dots.forEach(a => {
      const me = a.dataset.ch === ch;
      // 同章节内其余页也算激活，只亮当前章
      a.classList.toggle('is-active', me);
      a.setAttribute('aria-current', me ? 'true' : 'false');
    });

    arrows.forEach(btn => {
      const isUp = btn.classList.contains('r03-arrow--up');
      btn.disabled = isUp ? i === 0 : i === slides.length - 1;
    });
  }

  /* ------------------------------------------------------- 入场动画触发 */
  const seen = new WeakSet();
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        entries.forEach(en => {
          if (en.isIntersecting && en.intersectionRatio > 0.22) {
            const el = en.target;
            if (!seen.has(el)) {
              seen.add(el);
              el.classList.add('is-seen');
            }
          }
        });
      }, { root: deck, threshold: [0.22, 0.5] })
    : null;

  if (io) slides.forEach(s => io.observe(s));
  else slides.forEach(s => s.classList.add('is-seen'));

  /* ------------------------------------------------------------- 滚轮阻尼 */
  // 设计目标（三件事必须同时成立）：
  //   1. 顺滑：一次手势 → 一次完整的补间，中间不受干扰
  //   2. 阻尼：轻推不动、急滚也只走一页
  //   3. 吸附：落位精确到页，不会停在两页之间
  //
  // 做法是把「滚轮原文」先开方衰减（sqrt），再累计到阈值才触发。
  // 开方的好处：小量被压得很小（100 → 5.5），大量被压得没那么狠
  // （1000 → 17.4），于是「轻推几乎不动、猛推也只是翻一页」。
  let isTrackpad = null;    // 首次滚轮判定设备类型
  let smallDeltaCount = 0;

  // 阈值取「滚一格必翻、轻推不动」的中间值：
  //   鼠标滚一格 deltaY=100 → 5.50；120 → 6.02；一格半 180 → 7.38
  //   触控板轻推 deltaY=20   → 2.46（远低于阈值，不动）
  // 定为 5.2：单格 100 刚过线，两下 20 的轻推累计 4.9 仍不过线。
  const WHEEL_THRESHOLD = 5.2;    // 触发一页所需的累计量
  const DAMPEN = 0.55;            // 开方后的放大系数

  function onWheel(e) {
    // 浮层打开时不接管
    if (document.body.classList.contains('r03-locked')) return;

    // 让页面横向可滚区域（表格）优先
    const scrollable = e.target.closest && e.target.closest('.r03-slide__table');
    if (scrollable && scrollable.scrollWidth > scrollable.clientWidth) {
      const atStart = scrollable.scrollLeft <= 0;
      const atEnd = scrollable.scrollLeft + scrollable.clientWidth >= scrollable.scrollWidth - 1;
      if (!(e.deltaX !== 0) && !((e.deltaY < 0 && atStart) || (e.deltaY > 0 && atEnd))) return;
    }

    // 设备判定：以「本次事件」而非「第一次事件」为准。
    // 鼠标滚轮单格通常是 100/120 的整数倍，deltaMode 可能为 1；
    // 触控板给的是连续小数、deltaMode 恒为 0，且常常 < 26。
    //
    // 触控板细碎滚动【完全交给原生 + CSS scroll-snap】：
    // 既不 preventDefault、也不计入 wheelAccum。
    // 早期版本在这里只是 return，但前面已经 preventDefault 并累加过，
    // 结果「轻推几下」会凑满阈值而误翻页。
    if (Math.abs(e.deltaY) < 26 && e.deltaMode === 0 && Math.abs(e.deltaX) < 26) {
      isTrackpad = true;
      wheelAccum = 0;
      return;
    }
    smallDeltaCount = 0;

    e.preventDefault();

    const now = performance.now();
    if (animating || now < lockedUntil) {
      // 动画中途再滚：只累积，不响应，形成「推不动」的阻尼
      wheelAccum += e.deltaY;
      return;
    }

    // 阻尼：开方衰减。deltaY=100 → 5.5；240 → 8.5；一次手势累不到阈值就不翻。
    const damped = Math.sign(e.deltaY) * Math.sqrt(Math.abs(e.deltaY)) * DAMPEN;
    wheelAccum += damped;

    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => {
      wheelAccum = 0;
      // 触控板停下后如果停在两页之间，补一次吸附，避免「悬空」的观感
      if (!animating) {
        const near = currentIndexByScroll();
        if (Math.abs(deck.scrollTop - topOf(near)) > 8) {
          goTo(near, { duration: 520, force: true });
        }
      }
    }, 320);

    if (Math.abs(wheelAccum) < WHEEL_THRESHOLD) return;

    const dir = Math.sign(wheelAccum);
    wheelAccum = 0;

    if (dir > 0) goTo(currentIndexByScroll() + 1, { duration: 620 });
    else goTo(currentIndexByScroll() - 1, { duration: 620 });
  }

  deck.addEventListener('wheel', onWheel, { passive: false });

  /* ---------------------------------------------------- 键盘 */
  function onKey(e) {
    if (document.body.classList.contains('r03-locked')) return;
    if (e.target.matches && e.target.matches('input, textarea, select')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    // 只有本节在视口主体时才接管，避免影响其他幕
    const r = deck.getBoundingClientRect();
    if (r.top > window.innerHeight * 0.55 || r.bottom < window.innerHeight * 0.35) return;

    switch (e.key) {
      case 'ArrowDown':
      case 'PageDown':
        e.preventDefault(); next(); break;
      case 'ArrowUp':
      case 'PageUp':
        e.preventDefault(); prev(); break;
      case ' ':
        if (e.shiftKey) { e.preventDefault(); prev(); }
        else { e.preventDefault(); next(); }
        break;
      case 'Home':
        e.preventDefault(); goTo(0); break;
      case 'End':
        e.preventDefault(); goTo(slides.length - 1); break;
      default: break;
    }
  }
  window.addEventListener('keydown', onKey);

  /* ---------------------------------------------------- 箭头 / 圆点点击 */
  arrows.forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('r03-arrow--up')) prev();
      else next();
    });
  });

  dots.forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      const id = a.getAttribute('href').slice(1);
      const t = document.getElementById(id);
      const i = slides.indexOf(t);
      if (i > -1) goTo(i);
    });
  });

  /* ------------------------------------------- 原生滚动时同步页码（触控板） */
  let scrollRaf = 0;
  deck.addEventListener('scroll', () => {
    updateInside();
    if (animRaf) return;              // 补间期间由 goTo 控制
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      const i = currentIndexByScroll();
      if (i !== index) {
        index = i;
        syncUI();
      }
    });
  }, { passive: true });

  window.addEventListener('resize', () => {
    // 视口变化后重新对齐到当前页
    fitGrids();
    if (!animating) deck.scrollTop = topOf(currentIndexByScroll());
    updateInside();
  }, { passive: true });

  window.addEventListener('scroll', () => {
    clearTimeout(insideTimer);
    insideTimer = setTimeout(updateInside, 60);
  }, { passive: true });


  /* ====================================================== 成员网格的格子尺寸
     结构式从「一张拼图」拆成一格一个之后，格子该多大不能写死在 CSS 里：
     每页说明区的高度差能有 100px 以上（199–305），而且成员 2 个和 9 个
     要排的行数也不一样。所以这里按「本页剩下的高度 ÷ 行数」现算，
     再把结果写成 --cell-h 交给 CSS。

     剩下的高度 = 视口 - 页面上下内边距 - 标题 - 说明区 - 图注 - 网格本身的
     行间隙与内边距。逐个子元素量一遍比估常量可靠。
     */
  function fitGrids() {
    const vh = window.innerHeight;
    slides.forEach(slide => {
      const fig = slide.querySelector('.r03-structfig--grid, .r03-rx2__fig--grid');
      if (!fig) return;
      const grid = fig.querySelector('.r03-gfig');
      if (!grid) return;
      // 有网格的页把栏宽放宽（文字页仍保持 1180，行长才可读）。
      slide.classList.add('r03-slide--gridpage');
      const inner = slide.querySelector('.r03-slide__inner') || slide;
      const ss = getComputedStyle(slide);
      const cs = getComputedStyle(grid);
      const px = v => parseFloat(v) || 0;

      // 先把 --cell-h 清掉，量到的是「网格自然高度」下的布局；
      // 再按剩余空间反算。不清会带着上一轮的值，越算越大。
      grid.style.removeProperty('--cell-h');

      const fs = getComputedStyle(fig);
      // 网格之外的所有兄弟元素占掉的高度
      let used = px(ss.paddingTop) + px(ss.paddingBottom);
      Array.from(inner.children).forEach(el => {
        if (el === fig) return;
        used += el.getBoundingClientRect().height;
      });
      // 图注 + 网格内边距 + 行间隙
      const cap = fig.querySelector(':scope > figcaption');
      const capH = cap ? cap.getBoundingClientRect().height + 8 : 0;
      const padY = px(fs.paddingTop) + px(fs.paddingBottom);
      const gapRaw = cs.rowGap && cs.rowGap !== 'normal' ? cs.rowGap : '12px';
      const rowGap = px(gapRaw);
      // 列数读 grid 自己的 --cols（gridTemplateColumns 在 repeat(var()) 下
      // 会返回 "none"，直接数空格数会得到 1 列、行数被算成成员数）。
      const cols = parseInt(getComputedStyle(grid).getPropertyValue('--cols'), 10) || 4;
      const rows = Math.max(1, Math.ceil(grid.children.length / cols));
      // 底边留 10px：inner 一旦出现滚动高度，整页的吸附对位就会错开。
      // 两行以上的网格要扣行间隙和格子的上下内边距（每格 8px），
      // 一行时不扣——扣了会让本来刚好装满的页面矮一截。
      const cellPad = rows > 1 ? 8 : 0;
      const avail = vh - used - capH - padY - 12 - rowGap * (rows - 1)
                    - cellPad * rows;
      let h = Math.floor(avail / rows);
      // 上下限：低于 96 结构式的键线就糊了，高于 470 是浪费（原图分辨率也撑不住）
      h = Math.max(96, Math.min(h, 470));
      grid.style.setProperty('--cell-h', h + 'px');
    });
  }

  /* ============================================================ 图片就地展开
     旧做法是点开后盖一层全屏黑底浮层（#r03-zoom）：图片被搬到屏幕正中，
     和它原来所在的版面脱钩，读者的空间感会断一次。

     新做法是「就地展开」：图片不动，只是长大；同时把它所在容器的其余部分
     让出去——成员卡片页里相邻卡片被挤扁，双栏页里另一栏被推窄，
     A 页这种单图页没有邻居可挤，就让图自己长到整屏。
     关闭时反向收缩，邻居回到原位。

     连续性靠一帧 FLIP 求「差值」保证：
       1. 先量出展开前后的位置/尺寸（此时还没有任何过渡）
       2. 用差值反推出「看起来还在旧位置」的反向 transform
       3. 下一帧再把 transform 清成 0，浏览器补间这两个状态
     因为补的是「真实布局位移」而不是截图位移，任何邻居被打断、回流、
     甚至中途换档都不会出现位置错乱。
     ============================================================ */
  const EXP = 'is-expanded';

  /* 承载「被推开」的容器：只取当前页里的第一个 */
  function panesOf(slide, img) {
    if (!slide) return [];
    if (img.closest('.r03-mem__fig')) {
      const m = slide.querySelector('.r03-mems');
      return m ? [m] : [];
    }
    if (img.closest('.r03-rx2__fig')) {
      const r = slide.querySelector('.r03-rx2');
      return r ? [r] : [];
    }
    return [];
  }

  /* 这个图在展开态下的目标尺寸。
     两种情形分开算：
       成员卡 / 双栏页 —— 可用区是「这张卡自己」（其它卡已被压扁，
         它撑开后的高度就是真实天花板），并且要给右侧文字留出地方；
       单图页 —— 可用区是整页内容区，再扣掉图下方的说明区。 */
  function targetSize(img, fromExpand) {
    const slide = img.closest('.r03-slide');
    const inner = slide && slide.querySelector('.r03-slide__inner');
    const fig = img.closest('figure') || img;
    if (!slide || !inner) return { w: 300, h: 300 };
    const pxv = v => parseFloat(v) || 0;
    const fs = getComputedStyle(fig);
    const padX = pxv(fs.paddingLeft) + pxv(fs.paddingRight);
    const padY = pxv(fs.paddingTop) + pxv(fs.paddingBottom);

    const mem = fig.closest('.r03-mem');
    let availW;
    let availH;
    // 单图页专用：页头、说明区、图注各自要扣掉多少。
    // 这几项在外层就量好——单图页的分支在后面的一串 if 里，
    // 拿不到上面 else 块内的局部变量。
    let headH = 0;
    let belowH = 0;
    let capH = 0;
    let freeH = window.innerHeight - pxv(getComputedStyle(slide).paddingTop) -
                pxv(getComputedStyle(slide).paddingBottom) - padY;
    {
      // 说明区在展开态到底占多高，取决于 data-fit：
      //   tall —— CSS 把它整块收成 0（让位给图）；
      //   wide —— 它还留着（flex 0 1 0 + min-height 120）。
      // 这对 A 页的「竖图」几乎是全部差别（369 → 558），
      // 所以不能一律按 120 计，否则图只长到一半。
      const whyCollapsed = slide.dataset.fit === 'tall';
      const whyKeep = whyCollapsed ? 0 : 120;
      Array.from(inner.children).forEach(el => {
        if (el.contains(img) || el === fig) return;
        if (el.matches('.r03-shead')) {
          headH += el.getBoundingClientRect().height;
        } else if (el.matches('.r03-why, .r03-why--wide, .r03-verdict')) {
          // 说明区在展开态被 CSS 压到 min-height:120px（flex 0 1 0），
          // 按它的下限扣；按内容高扣会越算越保守，最后图比展开前还小。
          belowH += whyKeep;
        } else if (el.contains(fig)) {
          // 图所在的那一块不扣
        } else {
          belowH += el.getBoundingClientRect().height;
        }
        // 图以外每一块都要占用高度，head / below 只用来分类，总量在这里累计
        if (!el.contains(fig)) freeH -= el.getBoundingClientRect().height;
        if (el.matches('.r03-why, .r03-why--wide, .r03-verdict')) {
          freeH += el.getBoundingClientRect().height - whyKeep;
        }
      });
      const capEl = fig.querySelector('figcaption');
      capH = capEl ? Math.min(capEl.getBoundingClientRect().height, 64) : 0;
    }

    if (mem) {
      // 卡片撑开后自己就是天花板；宽度要给正文留够，不能把字挤成一条缝。
      // 单成员页的卡片带 --mem-h 封顶（默认 300px），展开时要抬掉这个上限，
      // 否则图只能长到「一张小卡片」那么大。
      const ms = getComputedStyle(mem);
      const cap = mem.closest('.r03-mems--one');
      // 右侧正文要留出「读得舒服」的宽度，不是「刚好塞得下」的宽度。
      // 按内容宽算并留 40% 余量，下限 420px，上限 560px。
      const body = mem.querySelector('.r03-mem__body');
      const bodyW = body ? body.getBoundingClientRect().width : 380;
      // 展开只是「看清楚图」，正文不必继续占着同样的宽度：
      // 原先留 420–560px，图只能长到 574；按 1.1 倍留（下限 380），
      // 正文仍能排下一行二十来字，图能多拿到 140px。
      const keepText = Math.min(500, Math.max(380, bodyW * 1.1));
      availW = mem.clientWidth - pxv(ms.paddingLeft) - pxv(ms.paddingRight) - padX - keepText;
      availH = (cap
        ? window.innerHeight - 340
        : mem.clientHeight - pxv(ms.paddingTop) - pxv(ms.paddingBottom) - padY) - 56;
    } else {
      // 高度基准取 slide 而不是 inner：inner 是 flex:1 1 0，
      // 一旦图开始长大它自己也跟着长，用它算等于自举——
      // 量到的「可用高度」其实是上一帧撑出来的结果。
      // slide 是 height:100svh 的定值，才是真正的天花板。
      // 基准用视口高度：slide 虽然写了 height:100svh，但内容一旦超出，
      // 它的 clientHeight 会跟着长大——又变成自举。视口高度才是唯一的定值。
      // 直接用视口高度减 slide 的上下内边距。
      // 不要用 slide.clientHeight：图长大之后 slide 会跟着涨到 1063，
      // 拿它当基准等于把自己上一帧撑出来的高度又算一遍。
      const ss = getComputedStyle(slide);
      const availSlideH = window.innerHeight - pxv(ss.paddingTop) - pxv(ss.paddingBottom);
      availW = Math.min(inner.clientWidth, inner.offsetWidth) - padX;
      // 可用高度用「视口派生值 - 固定留白」，不去做兄弟块求和：
      // 求和会把说明区被压扁之后的真实高度也算进去，越算越保守，
      // 结果是图比展开前还小。宁可凭经验留白，再用 CSS 的 max-height 兜底。
      availH = availSlideH - padY - 96;

      // 双栏页（D）：图要跟右侧那栏「分享」一屏，不能自己把宽度吃满。
      // 先按元素真实宽度量出两条栏的现状，右边那栏按「读得舒服」的下限留，
      // 剩下的才归图；再叠一层上限，防止宽屏下把表格挤成一条缝。
      const side = fig.closest('.r03-rx2');
      if (side && side.children.length > 1) {
        const sib = side.querySelector('.r03-rx2__side') ||
          Array.from(side.children).find(el => el !== fig.parentElement && el !== fig);
        const figW = fig.getBoundingClientRect().width || 0;
        const sibW = sib ? sib.getBoundingClientRect().width : 0;
        const total = side.clientWidth || (figW + sibW);
        // 右侧留给表格：按它原本宽度的七成左右来，并且不低于 360px。
        // 全留（等于不让）图放不大；只留 180px 又把表格压成一条竖缝。
        // 七成是这两者之间唯一还读得下去的位置。
        const keepSide = Math.min(total * 0.42, Math.max(360, sibW * 0.72));
        const gapPx = 24;
        availW = Math.max(220, Math.min(availW, total - keepSide - gapPx - padX));
      } else if (!panesOf(slide, img).length) {
        // 单图页：页头照实扣，图下方的说明区按「展开后会被压到多高」扣。
        // 说明区的压缩由 CSS 的 flex 完成（0 1 0 + max-height 34svh），
        // 这里按它的上限估，留 24px 给 gap 与取整。
        let head = 0;
        Array.from(inner.children).forEach(el => {
          if (el.contains(img) || el === fig) return;
          if (el.matches('.r03-shead')) head += el.getBoundingClientRect().height;
        });
        // 说明区在展开态被 CSS 压到 min-height:120px（flex 0 1 0），
        // 这里就按 120 算。按 34svh 算会把图压到比展开前还小。
        const capWhy = 136;
        availH = availSlideH - padY - head - capWhy - 24;
      }
    }

    // 按图片自身比例收：只放高度会让竖长的结构式顶出屏幕，
    // 只放宽度又会让扁长的结构式留下大片空白。
    // 横向长条（族级结构式）先吃宽度；其余先吃高度。
    // 无论哪种，最后都以「不超出可用区」为准——宁可留白，不能把页面撑长。
    //
    // 单图页（A / 总览 / 无表的 D）例外：这些图本来就已经铺满栏宽，
    // 再按宽度算等于没放大。它们的放大必须体现在高度上，
    // 所以一律改成「先吃满高度，宽度顺其自然」。
    // 图片可能还没解码（lazy 加载、切页后刚进视口）：
    // 这时 naturalWidth 是 0，不能再退回 1，否则每张图都被当成正方形，
    // 展开后一律变方——横长的反应式尤其明显。先等一下，再用画框比例。
    let arNat = (img.naturalWidth || 0) / (img.naturalHeight || 0);
    if (!isFinite(arNat) || arNat <= 0) {
      const r0 = img.getBoundingClientRect();
      arNat = (r0.height > 0 && r0.width > 0) ? r0.width / r0.height
             : (parseFloat(getComputedStyle(fig).getPropertyValue('--ar')) || 1.6);
    }
    const arBox = (() => {
      const r = img.getBoundingClientRect();
      return r.height > 0 ? r.width / r.height : arNat;
    })();
    const ar = arNat;
    let w;
    let h;
    // E 页那张嵌在页头里的小缩略图：它是浮起来展开的，
    // 不占排版，可以按图片自身的比例给足尺寸。
    const thumb = fig.closest('.r03-cmp__rx');
    if (thumb) {
      const arT = (img.naturalWidth || 1) / (img.naturalHeight || 1);
      let wT = Math.min(inner.clientWidth * 0.72, 900);
      let hT = wT / arT;
      // 浮层也不能比屏幕高：超宽的图按宽度算出来会是一条扁条没问题，
      // 但接近方形的反应式会顶出屏幕，这里按视口高度反向夹一次。
      const maxH = window.innerHeight - 300;
      if (hT > maxH) { hT = maxH; wT = hT * arT; }
      return { w: Math.round(wT), h: Math.round(hT) };
    }
    if (!mem && !panesOf(slide, img).length) {
      // 单图页：这张图本来就是页面的主角，放大只能体现在「吃掉页头以外的
      // 全部高度」上。宽度不设内缩——早先按 88% 收过一次，结果宽扁的
      // 结构式（A 页那条 3.8:1 的）反而比展开前更窄更矮，等于点了一下变小。
      // 页头 / 说明区 / 图注的扣减量在前面就已经量好（headH / belowH / capH）。
      const ss = getComputedStyle(slide);
      const availSlideH = window.innerHeight - pxv(ss.paddingTop) - pxv(ss.paddingBottom);
      const hMax = Math.max(120, availSlideH - padY - headH - belowH - capH - 20);
      const wMax = Math.max(120, availW);

      // 用上面已经判过 0 的 arNat：宽扁的结构式横条在这里最容易被算成正方形。
      // 展开前那张「宽扁的条」多半是被 max-height 压出来的（1142×223 里
      // 223 是上限、不是比例），比例只能取自原图，取不了才退回画框。
      const arS = arNat;
      // takeSize 的第一趟是拿 160×160 的占位图去量布局的，
      // 这时 getBoundingClientRect 量到的是占位框，不是展开前的真身。
      // 展开前那张 1142×240 的宽度还是被写死的「至少 1120px」撑出来的，
      // 也不代表眼睛看到的尺寸。两趟都必须按原图比例 + 原画框来推「可见尺寸」。
      const cur = fromExpand || img.getBoundingClientRect();
      const fitS0 = (() => {
        const capEl0 = fig.querySelector('figcaption');
        const capH0 = capEl0 ? capEl0.getBoundingClientRect().height : 0;
        const fb = fig.getBoundingClientRect();
        const iw = Math.max(1, fb.width - padX);
        const ih = Math.max(1, fb.height - padY - capH0);
        return Math.min(iw / (cur.width || iw), ih / (cur.height || ih), 1);
      })();

      // —— 超宽横条（族级结构式，常见 4:1–6:1）——
      // 这类图的痛点不在面积，在「有没有变大」：宽度早就顶满栏宽，
      // 高度又被 max-height 钉住，撑开容器后图本身一动不动。
      // 既然窄屏无法再长高，就改为「按比例整体放大 + 允许在其框内横向查看」：
      // 宽度按高度上限反推，比原栏宽还宽也照给，裁剪部分由容器滚动承接。
      // 上限 2.3 倍：再大就只剩两三个分子扫来扫去，读不完一张图。
      if (arS >= 3.6) {
        const footprintW = Math.max(wMax, cur.width || 0);
        let hh = Math.max(cur.height || 0, hMax);
        let ww = hh * arS;
        if (ww < footprintW) { ww = footprintW; hh = ww / arS; }
        const capW = footprintW * 2.3;
        if (ww > capW) { ww = capW; hh = ww / arS; }
        return { w: Math.round(ww), h: Math.round(hh), panX: true };
      }

      let w = wMax;
      let h = w / arS;
      if (h > hMax) { h = hMax; w = h * arS; }
      // 兜底：绝不比展开前「看着」小。
      // 展开前那张 1142×240 的宽度是被写死的「至少 1120px」撑出来的，
      // 并不代表它的真实显示尺寸——按面积比它反而更小。
      // 所以这里改用「可见内容尺寸」比较：原图等比缩进原画框后的实际大小，
      // 那才是展开前眼睛看到的东西。
      const visW = (cur.width || 0) * fitS0;
      const visH = (cur.height || 0) * fitS0;
      if (visW > 2 && w * h < visW * visH * 1.02) {
        // 一边顶满可用区，另一边按比例放，取能放得最大的那一侧。
        // 放大量归到两边都还能承受的「等比放大系数」上，
        // 而不是先贴着 hMax 再回头砍宽度——那一步会把竖图做成又窄又矮。
        const s = Math.max(Math.min(hMax / (visH || 1), wMax / (visW || 1)), 1);
        h = Math.min(hMax, visH * s);
        w = Math.min(wMax, h * arS);
        h = w / arS;
        // 竖图（宽高比 < 3）两边都不该吃亏：宽度也按同一个系数放大。
        w = Math.min(wMax, visW * s);
        h = w / arS;
      }
      return { w: Math.round(w), h: Math.round(h) };
    }
    // 成员卡：没有「别的块」要扣，可用高度就是量出来的 freeH。
    // 早先 availH 只在 mem 分支里赋值，走到这里读到的是空值，
    // 于是展开后反而被压成 273×112——比展开前还小。
    //
    // 另有 D 页（双栏、图不在成员卡里）也会走到这里。那时 mem 是 null，
    // 早期版本在这一行直接 mem.querySelector 就炸了，被外层 try 兜成
    // 160×160 的占位框——所以下面每一项都要判空。
    const inMem = !!mem;
    const body2 = mem ? mem.querySelector('.r03-mem__body') : null;
    const body2W = body2 ? body2.getBoundingClientRect().width : 380;
    const keepText2 = Math.min(430, Math.max(350, body2W * 1.05));
    const wCapMem = inMem
      ? Math.max(200, mem.clientWidth -
          pxv(getComputedStyle(mem).paddingLeft) - pxv(getComputedStyle(mem).paddingRight) -
          keepText2 - padX)
      : Math.max(200, availW);
    const hCap = Math.max(120, freeH - 8);
    const wCap = Math.max(120, Math.min(availW, wCapMem));
    if (ar > 2.6) {
      w = wCap;
      h = w / ar;
      if (h > hCap) { h = hCap; w = h * ar; }
    } else {
      h = hCap;
      w = h * ar;
      if (w > wCap) { w = wCap; h = w / ar; }
    }
    // 兜底：无论走哪条分支，都不许比展开前小。
    // 「点了一下反而缩了」比「点了没变化」更让人怀疑是不是坏了。
    const before = img.getBoundingClientRect();
    if (before.width > 2 && w < before.width * 0.98) {
      w = before.width;
      h = w / ar;
      // 退回原宽后若高度超了，就按高度收，但至少不比原来矮
      if (h > hCap) {
        h = Math.max(before.height, Math.min(h, hCap));
        w = h * ar;
      }
    }
    return { w: Math.round(w), h: Math.round(h) };
  }

  /* FLIP 内核：对每个被移动的元素，先量旧盒，再量新盒，反向补偿后释放 */
  function flip(elems, firstRects, duration) {
    if (reduce) return;
    const inv = [];
    elems.forEach((el, i) => {
      const a = firstRects[i];
      const b = el.getBoundingClientRect();
      if (!a || !b.width || !b.height) return;
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      const sx = b.width ? a.width / b.width : 1;
      const sy = b.height ? a.height / b.height : 1;
      if (Math.abs(dx) < .5 && Math.abs(dy) < .5 &&
          Math.abs(sx - 1) < .004 && Math.abs(sy - 1) < .004) return;
      inv.push([el, dx, dy, sx, sy]);
    });
    if (!inv.length) return;

    inv.forEach(([el]) => {
      el.style.transition = 'none';
      el.style.willChange = 'transform';
    });
    // 一次性落到「看起来还是旧位置」的状态
    inv.forEach(([el, dx, dy, sx, sy]) => {
      el.style.transformOrigin = 'top left';
      el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
    });
    void track.offsetWidth;                  // 强制回流，锁住起点
    inv.forEach(([el]) => {
      el.style.transition =
        `transform ${duration}ms cubic-bezier(.22, .68, .28, 1), ` +
        `opacity ${Math.round(duration * .5)}ms ease`;
      el.style.transform = '';
      el.style.transformOrigin = '';
    });
    setTimeout(() => {
      inv.forEach(([el]) => { el.style.willChange = ''; el.style.transition = ''; });
    }, duration + 60);
  }

  let openImg = null;          // 当前展开的图片
  let openFig = null;          // 它所在的 figure
  let expRects = null;         // 展开前各元素的盒（用于反向收缩）
  let expElems = [];
  let zScale = 1;
  let zX = 0;
  let zY = 0;
  let dragging = false;
  let dragStart = null;
  let lastFocus = null;
  let openToken = 0;           // 每次展开/收起自增，用来丢弃过期的补算

  function applyZoom() {
    openFig && openFig.classList.toggle('is-zoomed', zScale > 1.02);
    if (openImg) {
      openImg.style.transformOrigin = 'center center';
      openImg.style.transform = zScale > 1.02
        ? `translate(${zX}px, ${zY}px) scale(${zScale})`
        : '';
      openImg.style.cursor = zScale > 1.02 ? 'grab' : 'zoom-in';
    }
  }

  function expand(srcImg) {
    if (openImg) return;
    const slide = srcImg.closest('.r03-slide');
    const fig = srcImg.closest('figure') || srcImg;
    if (!slide) return;

    lastFocus = document.activeElement;
    openImg = srcImg;
    openFig = fig;

    const panes = panesOf(slide, srcImg);
    const others = panes.length
      ? Array.from(slide.querySelectorAll('.r03-mem, .r03-rx2 > *'))
          .filter(el => !el.contains(srcImg))
      : [];

    // ① 先量「展开前」
    const first = new Map();
    [fig, srcImg].concat(others).forEach(el => first.set(el, el.getBoundingClientRect()));

    // ② 打上标记，让 CSS 把尺寸切换过去（此时还没有过渡）
    slide.classList.add('r03-slide--expanded');
    // 单图页（A / 总览）额外标记：这两类的图本来就占满正文栏，
    // 展开时允许内容区放宽到视口，否则宽扁的结构式根本长不大。
    if (!srcImg.closest('.r03-mem') && !panesOf(slide, srcImg).length &&
        !srcImg.closest('.r03-cmp__rx')) {
      slide.classList.add('r03-solo');
    }
    // 展开态下把子元素的 margin/gap 收紧到整数，
    // 否则 3–9px 的行盒取整残差会让 inner 出现滚动高度
    slide.style.setProperty('--exp-tight', '1');
    // E 页那张缩略图展开后会浮在柱状图之上：给它留一层柔和的压暗，
    // 让「这是浮层、下面还有内容」看得出来，而不是两套数字糊在一起。
    if (srcImg.closest('.r03-cmp__rx')) slide.classList.add('r03-slide--rxopen');
    fig.classList.add(EXP);
    panes.forEach(el => el.classList.add('r03-pane', EXP));
    others.forEach(el => el.classList.add('r03-pushed'));
    document.body.classList.add('r03-locked');

    // ③ 两阶段定尺寸。
    //    主角卡是 flex:1 1 auto，它的高度要等「其它卡被压扁」之后才确定，
    //    所以先塞一个占位尺寸让布局走完这一趟，再按真实可用区算最终尺寸。
    //    少了这一步，图会按整页高度去长，把页面撑成两倍高。
    fig.style.setProperty('--exp-w', '160px');
    fig.style.setProperty('--exp-h', '160px');
    void track.offsetWidth;

    const tgt0 = targetSize(srcImg, first.get(srcImg));
    // 「这张图该放宽还是该让出说明区」：在展开之后、量完新布局再判。
    // 哪个方向还能多拿更多，就走哪条——两条一起上会在窄屏把横条压更扁。
    if (slide.classList.contains('r03-solo')) {
      const px = v => parseFloat(v) || 0;
      const ss2 = getComputedStyle(slide);
      const inner2 = slide.querySelector('.r03-slide__inner');
      const curW = first.get(srcImg).width || 1;
      const curH = first.get(srcImg).height || 1;
      const upW = Math.max(1, inner2.clientWidth) / curW;
      const upH = (window.innerHeight - px(ss2.paddingTop) - px(ss2.paddingBottom)) / curH;
      slide.dataset.fit = upW >= upH ? 'wide' : 'tall';
    } else {
      slide.removeAttribute('data-fit');
    }
    // 第二趟：data-fit 会切换「说明区是否让位」的 CSS 分支，
    // 不重算一次的话，第一趟是按「说明区还占着 120px」算出来的高度，
    // 结果图只长到一半，容器却已经空出整屏——竖图会显得又小又空。
    let tgt = tgt0;
    if (slide.classList.contains('r03-solo')) {
      const t2 = targetSize(srcImg, first.get(srcImg));
      if (t2 && t2.w > 0 && t2.h > 0) tgt = t2;
    }
    if (!tgt || !(tgt.w > 0) || !(tgt.h > 0)) {
      // 尺寸算崩时宁可退回「原来的大小」也不要停在一个奇怪的占位框里：
      // 前一版就是在这里静默抛错，图卡在 160×160 的占位尺寸上。
      tgt.w = Math.max(120, Math.round(first.get(srcImg).width));
      tgt.h = Math.max(120, Math.round(first.get(srcImg).height));
    }
    const grid = srcImg.closest('.r03-gfig');
    if (grid) grid.classList.add('r03-gfig--dimmed');
    fig.style.setProperty('--exp-w', tgt.w + 'px');
    fig.style.setProperty('--exp-h', tgt.h + 'px');
    // 超宽横条在窄屏上只能靠「横向查看」把字放大：
    // 给它一个 panX 标记，CSS 让容器可横向滚动，并在右下角提示一下。
    if (tgt.panX) {
      fig.classList.add('is-panx');
      let hint = fig.querySelector('.r03-panx-hint');
      if (!hint) {
        hint = document.createElement('span');
        hint.className = 'r03-panx-hint';
        hint.textContent = '左右拖动查看 · 滚轮缩放';
        fig.appendChild(hint);
      }
    } else {
      fig.classList.remove('is-panx');
      const old = fig.querySelector('.r03-panx-hint');
      if (old) old.remove();
    }

    // 图片还没解码完（切页后刚进视口，lazy 加载尚未完成）：
    // 这一帧算出来的尺寸是按画框比例猜的，跟原图比例对不上。
    // 等解码完再补算一次——不加这段，某些页会停在一个 160 见方的占位框里。
    if (!srcImg.complete || !srcImg.naturalWidth) {
      const token = ++openToken;
      (srcImg.decode ? srcImg.decode() : Promise.resolve()).then(() => {
        if (token !== openToken || openImg !== srcImg) return;
        const t2 = targetSize(srcImg, first.get(srcImg));
        if (!t2 || !(t2.w > 0) || !(t2.h > 0)) return;
        const prev = fig.getBoundingClientRect();
        fig.style.setProperty('--exp-w', t2.w + 'px');
        fig.style.setProperty('--exp-h', t2.h + 'px');
        flip([fig], [prev], 320);
      }).catch(() => {});
    }
    void track.offsetWidth;
    srcImg.style.transition = 'none';
    srcImg.style.willChange = 'transform';
    const a = first.get(srcImg);
    const b = srcImg.getBoundingClientRect();
    if (!reduce && a && b.width && b.height) {
      const sx = a.width / b.width;
      const sy = a.height / b.height;
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      srcImg.style.transformOrigin = 'top left';
      srcImg.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
      void srcImg.offsetWidth;
      srcImg.style.transition = 'transform 680ms cubic-bezier(.25, .72, .3, 1)';
      srcImg.style.transform = '';
      setTimeout(() => {
        srcImg.style.transition = '';
        srcImg.style.willChange = '';
        srcImg.style.transformOrigin = '';
      }, 740);
    }

    // ④ 图注淡入
    const cap = fig.querySelector('figcaption');
    if (cap) cap.classList.add('is-cap-in');

    // ⑤ 邻居各自做 FLIP，错开一点点，形成「依次让开」的波浪
    expElems = [fig].concat(others);
    expRects = expElems.map(el => first.get(el));
    if (others.length) {
      others.forEach((el, i) => {
        const r0 = first.get(el);
        // 错峰拉大一点，邻居是「依次松手」而不是「一起被推」
        flip([el], [r0], 660 + i * 55);
      });
    }
    flip([fig], [first.get(fig)], 700);

    // ⑥ 锁定翻页，并把展开的图滚进视野
    const r = fig.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) {
      fig.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    }
    zScale = 1; zX = 0; zY = 0;
  }

  function collapse() {
    if (!openImg) return;
    const img = openImg;
    const fig = openFig;
    const slide = img.closest('.r03-slide');
    const panes = panesOf(slide, img);
    const others = expElems.slice(1);

    // 先记住「展开态」的盒，打完标记后再反推回去
    const back = new Map();
    expElems.forEach(el => back.set(el, el.getBoundingClientRect()));

    zScale = 1; zX = 0; zY = 0;
    img.style.transform = '';
    const cap = fig.querySelector('figcaption');
    if (cap) cap.classList.remove('is-cap-in');

    document.querySelectorAll('.r03-gfig--dimmed').forEach(g => g.classList.remove('r03-gfig--dimmed'));
    slide.classList.remove('r03-slide--expanded');
    slide.classList.remove('r03-solo');
    slide.classList.remove('r03-slide--rxopen');
    slide.removeAttribute('data-fit');
    openToken++;
    slide.style.removeProperty('--exp-tight');
    fig.classList.remove(EXP, 'is-zoomed');
    fig.style.removeProperty('--exp-w');
    fig.style.removeProperty('--exp-h');
    panes.forEach(el => el.classList.remove('r03-pane', EXP));
    others.forEach(el => el.classList.remove('r03-pushed'));
    document.body.classList.remove('r03-locked');

    openImg = null;
    openFig = null;

    const elems = [fig].concat(others);
    elems.forEach(el => flip([el], [back.get(el)], 540));

    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    expElems = [];
    expRects = null;
  }

  /* ---------------------------------------------------------- 点击与键盘 */
  document.addEventListener('click', e => {
    // 展开态下点图本身 → 收起
    if (openImg) {
      if (e.target === openImg || openImg.contains(e.target)) {
        e.preventDefault();
        collapse();
        return;
      }
      // 点空白处也收起，但点在卡片文字上不收（避免误触）
      const insideCard = e.target.closest && e.target.closest('.r03-mem, .r03-rx2__fig, .r03-structfig, .r03-mapfig');
      if (!insideCard) collapse();
      return;
    }
    const img = e.target.closest && e.target.closest('#act-3 img[data-zoom]');
    if (img) {
      e.preventDefault();
      expand(img);
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') collapse();
  });

  /* 滚轮缩放：展开后在页面内继续放大细节 */
  document.addEventListener('wheel', e => {
    if (!openImg) return;
    if (!openImg.contains(e.target) && !openFig.contains(e.target)) return;
    e.preventDefault();
    const dir = e.deltaY > 0 ? -1 : 1;
    const next = Math.max(1, Math.min(6, zScale * (1 + dir * 0.14)));
    if (next === 1) { zX = 0; zY = 0; }
    zScale = next;
    applyZoom();
  }, { passive: false });

  /* 拖拽平移 */
  document.addEventListener('pointerdown', e => {
    if (!openImg || zScale <= 1.02) return;
    if (!openImg.contains(e.target) && !openFig.contains(e.target)) return;
    dragging = true;
    dragStart = { x: e.clientX - zX, y: e.clientY - zY };
    openImg.style.cursor = 'grabbing';
    openImg.setPointerCapture(e.pointerId);
  });
  document.addEventListener('pointermove', e => {
    if (!dragging || !openImg) return;
    zX = e.clientX - dragStart.x;
    zY = e.clientY - dragStart.y;
    applyZoom();
  });
  const endDrag = e => {
    if (!dragging) return;
    dragging = false;
    if (openImg) {
      openImg.style.cursor = zScale > 1.02 ? 'grab' : 'zoom-in';
      if (openImg.hasPointerCapture && openImg.hasPointerCapture(e.pointerId)) {
        openImg.releasePointerCapture(e.pointerId);
      }
    }
  };
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  /* 双击在 1x / 2.2x 间切换 */
  document.addEventListener('dblclick', e => {
    if (!openImg || !openFig.contains(e.target)) return;
    if (zScale > 1.02) { zScale = 1; zX = 0; zY = 0; }
    else { zScale = 2.2; }
    applyZoom();
  });

  /* 换页时强制收起，避免带着展开态翻到下一页 */
  window.addEventListener('r03:willgoto', collapse);


  /* ============================================================== 初始化 */
  function init() {
    // 深链：URL 带 #s-xxx 时直接定位
    const hash = decodeURIComponent(location.hash.slice(1));
    let start = 0;
    if (hash) {
      const t = document.getElementById(hash);
      const i = slides.indexOf(t);
      if (i > -1) start = i;
    }
    index = start;
    deck.scrollTop = topOf(start);
    slides[start] && slides[start].classList.add('is-seen');
    fitGrids();
    syncUI();
    updateInside();
  }

  // 等图片尺寸确定后再对齐，避免 offsetTop 偏移
  if (document.readyState === 'complete') init();
  else window.addEventListener('load', init);
  setTimeout(init, 260);
})();
