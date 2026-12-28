(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- header */
  const navLinks = $$('.mainnav a');
  const railLinks = $$('.rail a');
  const routeLinks = $$('.mas-route a');
  const routeFill = $('.mas-route .fill');
  const navTargets = navLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const progress = $('[data-progress]');
  const menu = $('[data-mobile-menu]');
  const menuToggle = $('[data-menu-toggle]');
  const toTop = $('[data-to-top]');

  function updateHeader() {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.width = `${Math.max(0, Math.min(1, y / Math.max(1, max))) * 100}%`;

    let active = null;
    navTargets.forEach(el => {
      if (el.getBoundingClientRect().top <= 150) active = el;
    });
    const activeId = active ? active.id : '';
    navLinks.forEach(a => {
      a.classList.toggle('is-active', a.getAttribute('href') === `#${activeId}`);
    });
    railLinks.forEach(a => {
      a.classList.toggle('is-active', a.getAttribute('href') === `#${activeId}`);
    });
    const routeIndex = routeLinks.findIndex(a => a.dataset.ch === activeId);
    routeLinks.forEach((a, i) => {
      a.classList.toggle('on', i === routeIndex);
      a.classList.toggle('done', routeIndex > -1 && i < routeIndex);
    });
    if (routeFill) routeFill.style.width = routeIndex < 0 ? '0%' : `${92 * routeIndex / Math.max(1, routeLinks.length - 1)}%`;
    if (toTop) toTop.classList.toggle('is-visible', y > 900);
  }
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => { updateHeader(); ticking = false; });
    }
  }, { passive: true });
  window.addEventListener('resize', updateHeader);

  function closeMenu() {
    if (!menu) return;
    menu.classList.remove('is-open');
    document.body.classList.remove('no-scroll');
    if (menuToggle) menuToggle.setAttribute('aria-label', '打开章节菜单');
  }
  if (menuToggle) {
    menuToggle.addEventListener('click', () => {
      const open = menu.classList.toggle('is-open');
      document.body.classList.toggle('no-scroll', open);
      menuToggle.setAttribute('aria-label', open ? '关闭章节菜单' : '打开章节菜单');
    });
    $$('a', menu).forEach(a => a.addEventListener('click', closeMenu));
  }
  if (toTop) {
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
    });
  }

  /* ---------------------------------------------------------------- search */
  const SEARCH_INDEX = [
    { id: 'act-1', group: '01 发现与发展', title: '发现与发展：从「歧化」到「复分解」', desc: '1955—2005：从工业观察到 Chauvin 机理与诺贝尔奖', keys: '1955 1967 1971 1990 2005 DuPont Natta Banks and Bailey Banks Bailey Calderon Chauvin Schrock Grubbs Nobel 诺奖 发现' },
    { id: 'stage-title', group: '01 发现与发展', title: '路线图：四个阶段', desc: '从工业观察到诺奖方法', keys: '阶段 时间线 四个 命名 metathesis 机理 验证 催化剂 诺奖' },
    { id: 'lab-title', group: '01 发现与发展', title: 'Chauvin 循环的四步', desc: '烯烃配位、环加成、环消除、释放；以 RuCl₂(PCy₃)(=CHPh) 与乙烯为例', keys: 'Chauvin 循环 配位 环加成 环消除 释放 四元环 金属杂环丁烷 [2+2] 卡宾 机理' },
    { id: 'act-2', group: '02 前周期', title: '前周期催化剂：Mo / W 的配位层设计', desc: 'Mo / W 催化剂的配体设计、活性与兼容性边界', keys: 'Schrock Mo W 前周期 金属 催化剂 配体 NAr OR CHR 手性 负载化' },
    { id: 'bp-title', group: '02 前周期', title: 'Schrock 型催化剂的结构组成', desc: 'NAr、OR、CHR 与 Mo / W 中心构成四个独立的设计变量', keys: 'Schrock 结构 配体 NAr OR CHR Mo W d0 14e syn anti 亚胺基 烷氧基 亚烷基' },
    { id: 'or-title', group: '02 前周期', title: 'OR 配体的电子效应', desc: 'O-t-Bu 约 2 h⁻¹，OCMe(CF₃)₂ 约 6×10⁴ h⁻¹', keys: '电子效应 活性 OR O-t-Bu OCMe(CF3)2 亲氧性 官能团 容忍性 30000' },
    { id: 'ladder-title', group: '02 前周期', title: '活性与官能团兼容性的权衡', desc: 'Ti、W、Mo 与 Ru 对烯烃和官能团的相对反应性', keys: '官能团 容忍性 Ti W Mo Ru 酸 醇 水 醛 酮 酯 酰胺 烯烃 亲氧性' },
    { id: 'ledger-title', group: '02 前周期', title: '设计变量的代价', desc: '电子、位阻、syn/anti、金属、手性、负载化的性能权衡', keys: '设计变量 性能 活性 稳定性 选择性 syn anti 手性 二醇 负载化 SiO2' },
    { id: 'act-3', group: '03 后周期', title: '后周期过渡金属：分子型烯烃复分解催化剂', desc: '报告框架、Ru 与锇、第一行金属、判断与应用', keys: '后周期 Ru Os Fe Ni Co 钌 锇 铁 镍 钴 催化剂' },
    { id: 'criteria-title', group: '03 后周期', title: '判定催化循环的三条判据', desc: '结构证据、计量化学、循环闭合', keys: '判据 结构证据 计量化学 循环闭合 TON 催化循环' },
    { id: 'topo-title', group: '03 后周期', title: '六类反应的拓扑', desc: 'ROMP 与 ADMET、RCM 与 CM、ROM 与 YNE-ENE', keys: 'ROMP ADMET RCM CM ROM YNE-ENE 烯炔 反应类型 拓扑 开环 关环 交叉复分解' },
    { id: 'cab-title', group: '03 后周期', title: '四代配体逐结构看', desc: 'Ru-1 至 Ru-6：苯基亚甲基、NHC、吡啶、无膦螯合醚、手性 NHC、二硫代配体', keys: '钌 催化剂 结构 Ru-1 Ru-2 Ru-3 Ru-4 Ru-5 Ru-6 膦 NHC 吡啶 二硫醇盐 手性 Z-选择性' },
    { id: 'metal-title', group: '03 后周期', title: '锇与第一行金属', desc: '铁的预测与证据；镍的三条出口；钴的现状', keys: 'Os Fe Ni Co 锇 铁 镍 钴 第一行 自旋 β-H 环丙烷化 环加成 卡宾' },
    { id: 'proof-title', group: '03 后周期', title: '五个体系的成熟度对照', desc: 'Ru、Os、Fe、Ni、Co 的结构证据、计量化学、循环闭合与定位', keys: '成熟度 TON Ru Os Fe Ni Co 循环闭合 结构证据 计量交换 工业可用 概念验证' },
    { id: 'act-4', group: '04 选择性', title: '立体选择性：E/Z 与对映选择性控制', desc: 'E/Z 与对映选择性的来源与调控', keys: '立体选择性 Z E R S 对映选择性 E/Z 双键 选择性' },
    { id: 'ratio-title', group: '04 选择性', title: '交叉复分解的 E/Z 基线', desc: '非手性 Ru 催化剂的交叉复分解 E/Z 基线', keys: '85 15 E Z 商品化 Ru 交叉复分解 热力学 混合物 Grubbs Scheme 7' },
    { id: 'geom-title', group: '04 选择性', title: '金属杂环丁烷的两种构型', desc: '同侧取代基生成 Z，异侧生成 E；配体改变相对活化能', keys: '金属杂环丁烷 四元环 同侧 异侧 cis trans Z E 相对活化能 立体金属中心' },
    { id: 'ztime-title', group: '04 选择性', title: 'Z-选择性的时间依赖性', desc: '10 min 72% Z → 30 min 33% Z：再配位与热力学平衡', keys: 'Z 再配位 再配位 时间 72 33 10 min 30 min 异构化 低温 移除乙烯 动力学 热力学' },
    { id: 'design-title', group: '04 选择性', title: '配体设计对选择性的调控', desc: 'Mo/W MAP、Ru 二硫醇盐、构型保持与动力学 E', keys: 'MAP 吡咯基 二硫醇盐 构型保持 动力学 E 烯基卤 芳氧基 NHC S,S 立体金属中心' },
    { id: 'chiral-title', group: '04 选择性', title: 'Z/E 与 R/S 的协同控制', desc: '1998 Mo、2001 Ru、2009 MAP 的同源控制', keys: '对映选择性 手性 二酚盐 NHC ee 对映体比 R/S 不对称 RCM' },
    { id: 'limit-title', group: '04 选择性', title: '立体选择性控制的局限', desc: 'E-选择性底物受限、三取代烯烃、稳定性', keys: '局限 E-选择性 三取代烯烃 稳定性 Mo 手套箱 Ru 氧化 底物 金属 时间' },
    { id: 'act-5', group: '05 合成应用', title: '合成应用：分子、链、材料与解聚', desc: '复杂分子、高分子、方法比较、材料', keys: '合成应用 天然产物 高分子 材料 自修复 复杂分子 方法比较 解聚 聚合' },
    { id: 'cases-title', group: '05 合成应用', title: '分子尺度：大环合成', desc: '(−)-stemoamide 与 epothilone C 的成环策略', keys: 'stemoamide epothilone C enyne RCM RCAM 天然产物 全合成 大环 炔烃 关环' },
    { id: 'polymer-title', group: '05 合成应用', title: '链尺度：ROMP 与乙烯基加成聚合', desc: 'ROMP 打开环保留 C=C；乙烯基加成保留环得到饱和链', keys: 'ROMP 乙烯基加成 聚合 降冰片烯 开环 双键 主链 侧基 饱和 骨架' },
    { id: 'depoly-title', group: '05 合成应用', title: '解聚与化学回收', desc: 'RCMD、ethenolysis、latent catalyst', keys: '解聚 RCMD ethenolysis 乙烯 潜伏催化剂 化学回收 平衡 环状单体 回收' },
    { id: 'heal-title', group: '05 合成应用', title: '材料尺度：微胶囊自修复', desc: 'DCPD 微胶囊 + Grubbs 催化剂 + 原位 ROMP', keys: '自修复 微胶囊 DCPD Grubbs 催化剂 ROMP 交联 PDCPD 裂纹 材料 White 2001' },
    { id: 'scales-title', group: '05 合成应用', title: '四个尺度的共同机理', desc: '从分子到材料，核心都是 [2+2] 环加成 / 环消除', keys: '总结 尺度 机理 分子 链 方法 材料 [2+2] 环加成 环消除' },
    { id: 'atlas', group: '资料', title: '图版与文献：35 幅原文献图版', desc: '按图号查看原图、图注与出处，并检索 45 篇参考文献', keys: '图版 35 原文献 图片 档案 文献 45 参考文献' },
    { id: 'atlas-papers', group: '资料', title: '45 篇参考文献', desc: '原始论文与综述的题录、DOI 与出处', keys: '文献 45 参考文献 DOI 论文 综述' },
    { id: 'references', group: '资料', title: '主要文献与图像出处', desc: '页面所引原文献的精选列表', keys: '文献 图像 出处 参考' },
    { id: 'reports', group: '尾声', title: '报告原文下载', desc: '五份课程报告 · 按报告顺序 · PPTX', keys: '报告原文 PPTX 下载 五份 报告' },
    { id: 'closing', group: '尾声', title: '金属中心、配体环境与反应尺度共同决定复分解的活性与选择性', desc: '报告原文、主要文献与图像出处', keys: '尾声 结语 报告原文 下载 PPTX 文献 references' }
  ];
  const searchLayer = $('[data-search-layer]');
  const searchInput = $('[data-search-input]');
  const searchResults = $('[data-search-results]');
  const searchOpeners = $$('[data-search-open]');
  let searchActive = -1;
  let searchItems = [];

  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function highlight(text, tokens) {
    let out = escapeHtml(text);
    if (!tokens.length) return out;
    const pattern = tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean).join('|');
    if (!pattern) return out;
    return out.replace(new RegExp(`(${pattern})`, 'gi'), '<mark>$1</mark>');
  }

  function wireSearchResults() {
    $$('.search-result', searchResults).forEach(btn => {
      btn.addEventListener('click', () => goToSearchResult(btn.dataset.target));
    });
  }

  function renderSearch(query) {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    searchItems = SEARCH_INDEX.filter(item => {
      if (!tokens.length) return true;
      const hay = `${item.title} ${item.desc} ${item.keys}`.toLowerCase();
      return tokens.every(t => hay.includes(t));
    }).slice(0, 14);
    searchActive = -1;

    if (!tokens.length) {
      searchResults.innerHTML = '<div class="search-empty">输入一个词，或者直接看下面几个入口。所有结果都来自这份合订本，不离开页面。</div>';
      searchItems = SEARCH_INDEX.slice(0, 5);
      searchItems.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-result';
        btn.dataset.target = item.id;
        btn.innerHTML = `<span class="search-group__label" style="padding:0 0 4px">${escapeHtml(item.group)}</span><b>${escapeHtml(item.title)}</b><span>${escapeHtml(item.desc)}</span>`;
        searchResults.appendChild(btn);
      });
      wireSearchResults();
      return;
    }

    if (!searchItems.length) {
      searchResults.innerHTML = `<div class="search-empty">没有找到“${escapeHtml(query)}”。试试：<b>NHC</b>、<b>Z-选择性</b>、<b>syn/anti</b>、<b>自修复</b>。</div>`;
      return;
    }

    let lastGroup = '';
    searchResults.innerHTML = '';
    searchItems.forEach(item => {
      if (item.group !== lastGroup) {
        const label = document.createElement('div');
        label.className = 'search-group__label';
        label.textContent = item.group;
        searchResults.appendChild(label);
        lastGroup = item.group;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-result';
      btn.dataset.target = item.id;
      btn.innerHTML = `<b>${highlight(item.title, tokens)}</b><span>${highlight(item.desc, tokens)}</span>`;
      searchResults.appendChild(btn);
    });
    wireSearchResults();
  }

  function updateSearchActive(next) {
    const btns = $$('.search-result', searchResults);
    if (!btns.length) return;
    searchActive = (next + btns.length) % btns.length;
    btns.forEach((btn, i) => btn.classList.toggle('is-active', i === searchActive));
    btns[searchActive].scrollIntoView({ block: 'nearest' });
  }

  function goToSearchResult(id) {
    closeSearch();
    if (typeof window.Jump === 'function') {
      window.Jump('#' + id, { instant: prefersReduced });
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
  }

  function openSearch() {
    if (!searchLayer) return;
    searchLayer.inert = false;
    searchLayer.classList.add('is-open');
    searchLayer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    renderSearch(searchInput ? searchInput.value : '');
    setTimeout(() => searchInput && searchInput.focus(), 40);
  }

  function closeSearch() {
    if (!searchLayer) return;
    searchLayer.classList.remove('is-open');
    searchLayer.setAttribute('aria-hidden', 'true');
    searchLayer.inert = true;
    document.body.classList.remove('no-scroll');
    closeMenu();
  }

  searchOpeners.forEach(btn => btn.addEventListener('click', openSearch));
  if (searchInput) {
    searchInput.addEventListener('input', () => renderSearch(searchInput.value));
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); updateSearchActive(searchActive + 1); }
      if (e.key === 'ArrowUp') { e.preventDefault(); updateSearchActive(searchActive - 1); }
      if (e.key === 'Enter') {
        const btns = $$('.search-result', searchResults);
        const chosen = btns[searchActive] || btns[0];
        if (chosen) goToSearchResult(chosen.dataset.target);
      }
    });
  }
  if (searchLayer) {
    searchLayer.addEventListener('click', e => {
      if (e.target === searchLayer) closeSearch();
    });
  }
  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '');
    if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); }
    if (e.key === 'Escape') closeSearch();
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
  });

  /* ---------------------------------------------------------------- stage tabs */
  const stageRoot = $('[data-stage]');
  if (stageRoot) {
    const tabs = $$('[data-stage-tab]', stageRoot);
    const panels = $$('[data-stage-panel]', stageRoot);
    function markStage(n) {
      tabs.forEach(tab => {
        const active = tab.dataset.stageTab === String(n);
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }
    function scrollToStage(n) {
      const panel = panels.find(p => p.dataset.stagePanel === String(n));
      if (panel) panel.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }
    tabs.forEach(tab => tab.addEventListener('click', () => {
      markStage(tab.dataset.stageTab);
      scrollToStage(tab.dataset.stageTab);
    }));
    panels.forEach(panel => { panel.hidden = false; });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) markStage(entry.target.dataset.stagePanel);
        });
      }, { rootMargin: '-18% 0px -62% 0px', threshold: 0.01 });
      panels.forEach(panel => io.observe(panel));
    }
    markStage(1);
  }

  /* ---------------------------------------------------------------- mechanism lab */
  const lab = $('.lab');
  if (lab) {
    const stepButtons = $$('[data-lab-step]', lab);
    const quickButtons = $$('[data-lab-quick]', lab);
    const states = $$('[data-lab-state]', lab);
    const caption = $('[data-lab-caption]', lab);
    const label = $('[data-lab-label]', lab);
    const captions = {
      1: '<strong>烯烃配位。</strong>以 Grubbs I 的 14e 活性物种 RuCl₂(PCy₃)(=CHPh) 为例，乙烯的 π 键向 Ru 的空位配位。',
      2: '<strong>环加成。</strong>Ru=CHPh 与乙烯发生 [2+2] 环加成，生成钌杂环丁烷；四元环可从两条 C–C 边裂解。',
      3: '<strong>环消除。</strong>钌杂环丁烷裂解生成 RuCl₂(PCy₃)(=CH₂) 与苯乙烯；另一条裂解边会给出不同的金属亚烷基/烯烃组合。',
      4: '<strong>释放与周转。</strong>苯乙烯离开，Ru=CH₂ 与下一分子乙烯继续循环；PCy₃ 的解离与再配位在活性与休眠物种之间切换。'
    };
    const labels = {
      1: '01 / ALKENE COORDINATION',
      2: '02 / [2+2] CYCLOADDITION',
      3: '03 / CYCLOREVERSION',
      4: '04 / RELEASE + TURNOVER'
    };
    function setLabStep(n) {
      const num = Number(n);
      stepButtons.forEach(btn => {
        const active = Number(btn.dataset.labStep) === num;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      quickButtons.forEach(btn => {
        const active = Number(btn.dataset.labQuick) === num;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      states.forEach(state => state.classList.toggle('is-active', Number(state.dataset.labState) === num));
      if (label) label.textContent = labels[num] || labels[1];
      if (caption) {
        caption.innerHTML = captions[num] || captions[1];
        caption.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' });
      }
    }
    stepButtons.forEach(btn => btn.addEventListener('click', () => setLabStep(btn.dataset.labStep)));
    quickButtons.forEach(btn => btn.addEventListener('click', () => setLabStep(btn.dataset.labQuick)));
    setLabStep(1);
  }

  /* ---------------------------------------------------------------- Schrock blueprint */
  const bp = $('.bp-layout');
  if (bp) {
    const parts = $$('[data-bp-part]', bp);
    const tabs = $$('[data-bp-tab]', bp);
    const detail = $('[data-bp-detail]', bp);
    const BLUEPRINT = {
      metal: {
        kicker: 'THE CENTER / 01',
        title: '高氧化态 Mo / W 中心',
        text: 'd⁰、四配位、14e 的 Mo/W 中心具有强亲电性和空配位点；烯烃在该空位配位，金属的 Lewis 酸性促进环加成。',
        fact: 'Mo 的金属杂环丁烷更易开环，Mo 类似物通常活性更高；同时氧亲和性更强，对水、氧更敏感。'
      },
      or: {
        kicker: 'ALKOXIDE LIGANDS / 02',
        title: 'OR：增强金属亲电性',
        text: '两个 OR 配体调节金属中心的电子性质。OCMe(CF₃)₂ 的强吸电子效应使 Mo/W 更缺电子，促进烯烃配位与环加成；O-t-Bu 的给电子性较强，活性较低。',
        fact: '吸电子 OR 提高活性，同时提高氧亲和性，降低官能团容忍性；反应通常需要无水无氧条件。'
      },
      nar: {
        kicker: 'IMIDO LIGAND / 03',
        title: 'NAr：空间位阻与金属中心保护',
        text: 'NAr（2,6-iPr₂C₆H₃）亚胺基配体提供位阻并保护金属中心，同时保留空配位点；NAr 与 OR 共同限定底物接近面。',
        fact: '大位阻 NAr/OR 抑制双分子失活；位阻过小导致双分子失活，位阻过大阻碍底物接近。'
      },
      chr: {
        kicker: 'ALKYLIDENE / 04',
        title: 'CHCMe₂Ph：启动亚烷基与 syn/anti 构象',
        text: '经典 Schrock 催化剂中，Mo=CHCMe₂Ph 为启动亚烷基；syn/anti 构象中 R 基取向不同，底物接近面与产物立构随之改变。',
        fact: '室温下 syn 构象通常占多数，syn/anti 互变可能较慢；OR 可改变 Mo=C 旋转速率。'
      }
    };
    function setBlueprint(key, immediate = false) {
      const canonical = key.startsWith('or-') ? 'or' : key;
      const svg = $('.bp-svg', bp);
      if (svg) svg.dataset.active = canonical;
      tabs.forEach(tab => {
        const active = tab.dataset.bpTab === canonical;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      parts.forEach(part => part.classList.toggle('is-active', part.dataset.bpPart === key || (canonical === 'or' && part.dataset.bpPart.startsWith('or-'))));
      const data = BLUEPRINT[canonical];
      if (!data || !detail) return;
      const renderDetail = () => {
        detail.innerHTML = `<p class="bp-detail__kicker">${escapeHtml(data.kicker)}</p><h4>${escapeHtml(data.title)}</h4><p>${escapeHtml(data.text)}</p><p class="bp-fact">${escapeHtml(data.fact)}</p>`;
        detail.classList.remove('is-switching');
      };
      if (immediate) { renderDetail(); return; }
      detail.classList.add('is-switching');
      setTimeout(renderDetail, 160);
    }
    tabs.forEach(tab => tab.addEventListener('click', () => setBlueprint(tab.dataset.bpTab)));
    parts.forEach(part => {
      part.addEventListener('click', () => setBlueprint(part.dataset.bpPart));
      part.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setBlueprint(part.dataset.bpPart); }
      });
    });
    setBlueprint('or', true);
  }

  /* ---------------------------------------------------------------- catalyst cabinet */
  const cabinet = $('.cabinet');
  if (cabinet) {
    const CATALYSTS = {
      ru1: {
        kicker: 'Ru-1 / SLIDES 10–11', code: 'Ru-1', index: '01',
        name: '苯基亚甲基 / 共轭烯基 / 甲基卡宾 / 螯合醚',
        text: '苯基亚甲基：首个可称量；共轭烯基：稳定性再进一步；甲基卡宾：换成小位阻；螯合醚：无需膦即可引发。',
        tags: ['苯基亚甲基', '共轭烯基', '甲基卡宾', '螯合醚'], img: 'assets/plates/ru1-grubbs.webp', alt: 'Ru-1 钌催化剂结构'
      },
      ru2: {
        kicker: 'Ru-2 / SLIDES 12–15', code: 'Ru-2', index: '02',
        name: 'NHC 进入配位层',
        text: 'NHC 换掉一个膦；NHC 与螯合醚第一次同框；N-芳基由 Mes 缩到 Ph；N-芳基换 Dipp，位阻加大；邻氟：拉电子，活性升高；t-Bu：强给电子；邻甲苯基：弱给电子。',
        tags: ['NHC', 'N-芳基', '邻氟', 't-Bu'], img: 'assets/plates/ru2-nhc.webp', alt: 'Ru-2 NHC 钌催化剂结构'
      },
      ru3: {
        kicker: 'Ru-3 / SLIDE 16', code: 'Ru-3', index: '03',
        name: '以吡啶替代膦',
        text: '两个吡啶替代一个膦；吡啶加 Br，位阻微调。',
        tags: ['吡啶', 'Br'], img: 'assets/plates/ru3-pyridine.webp', alt: 'Ru-3 吡啶钌催化剂结构'
      },
      ru4: {
        kicker: 'Ru-4 / SLIDE 17', code: 'Ru-4', index: '04',
        name: '完全无膦',
        text: 'Et 取代：无膦、可回收；i-Pr 取代：引发更快；Me 与 i-Pr 混配。',
        tags: ['Et', 'i-Pr', 'Me'], img: 'assets/plates/ru4-phosphine-free.webp', alt: 'Ru-4 无膦钌催化剂结构'
      },
      ru5: {
        kicker: 'Ru-5 / SLIDES 18–19', code: 'Ru-5', index: '05',
        name: '手性 NHC 的三种骨架',
        text: '手性 N-芳基引入；联萘骨架：轴手性；脂肪骨架：点手性；硝酸根参与配位；Dipp 与硝酸根并存。',
        tags: ['联萘骨架', '脂肪骨架', '硝酸根'], img: 'assets/plates/ru5-chiral.webp', alt: 'Ru-5 手性 NHC 钌催化剂结构'
      },
      ru6: {
        kicker: 'Ru-6 / SLIDES 20–21', code: 'Ru-6', index: '06',
        name: '二硫代配体锁定构型',
        text: 'Mes：上下两硫锁 Z 构型；Dipp：位阻更大；邻氟：进一步收窄构型；双氟：构型分布最窄。',
        tags: ['Mes', 'Dipp', '邻氟', '双氟'], img: 'assets/plates/ru6-dithiolate.webp', alt: 'Ru-6 二硫代配体钌催化剂结构'
      }
    };
    const buttons = $$('[data-cat]', cabinet);
    const img = $('[data-cab-img]', cabinet);
    const kicker = $('[data-cab-kicker]', cabinet);
    const code = $('[data-cab-code]', cabinet);
    const name = $('[data-cab-name]', cabinet);
    const text = $('[data-cab-text]', cabinet);
    const tags = $('[data-cab-tags]', cabinet);
    const index = $('[data-cab-index]', cabinet);
    const plate = $('[data-cab-zoom]', cabinet);
    let currentCat = 'ru1';

    function setCatalyst(id) {
      const data = CATALYSTS[id];
      if (!data) return;
      currentCat = id;
      buttons.forEach(btn => {
        const active = btn.dataset.cat === id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if (img) {
        img.style.opacity = '0';
        img.src = data.img;
        img.alt = data.alt;
        setTimeout(() => { img.style.opacity = '1'; }, 180);
      }
      if (kicker) kicker.textContent = data.kicker;
      if (code) code.textContent = data.code;
      if (name) name.textContent = data.name;
      if (text) text.textContent = data.text;
      if (index) index.textContent = `PLATE ${data.index} / 06`;
      if (tags) tags.innerHTML = data.tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join('');
    }
    buttons.forEach(btn => btn.addEventListener('click', () => setCatalyst(btn.dataset.cat)));
    if (plate) {
      plate.addEventListener('click', () => {
        const data = CATALYSTS[currentCat];
        if (data && typeof openLightbox === 'function') openLightbox(data.img, data.alt);
      });
    }
    setCatalyst('ru1');
  }

  /* ---------------------------------------------------------------- lightbox */
  let lightbox = null;
  function ensureLightbox() {
    if (lightbox) return lightbox;
    lightbox = document.createElement('div');
    lightbox.className = 'lightbox';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', '结构图放大');
    lightbox.innerHTML = '<button class="lightbox__close" type="button" aria-label="关闭大图">关闭 ×</button><figure class="lightbox__figure"><img alt=""><figcaption></figcaption></figure>';
    document.body.appendChild(lightbox);
    lightbox.addEventListener('click', e => {
      if (e.target === lightbox || e.target.closest('.lightbox__close')) closeLightbox();
    });
    return lightbox;
  }
  function openLightbox(src, alt) {
    const lb = ensureLightbox();
    const img = $('img', lb);
    const cap = $('figcaption', lb);
    img.src = src;
    img.alt = alt || '';
    cap.textContent = alt || '';
    lb.classList.add('is-open');
    document.body.classList.add('no-scroll');
  }
  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('is-open');
    document.body.classList.remove('no-scroll');
  }
  window.openLightbox = openLightbox;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && lightbox && lightbox.classList.contains('is-open')) closeLightbox();
  });

  /* ---------------------------------------------------------------- geometry switch */
  const geom = $('.geom-section');
  if (geom) {
    const geoButtons = $$('[data-geo]', geom);
    const geoStates = $$('[data-geo-state]', geom);
    function setGeo(which) {
      geoButtons.forEach(btn => {
        const active = btn.dataset.geo === which;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      geoStates.forEach(state => state.classList.toggle('is-active', state.dataset.geoState === which));
    }
    geoButtons.forEach(btn => btn.addEventListener('click', () => setGeo(btn.dataset.geo)));
    setGeo('cis');
  }

  /* ---------------------------------------------------------------- ligand design blueprint */
  const designBp = $('[data-design-bp]');
  if (designBp) {
    const modeButtons = $$('[data-design-mode]', designBp);
    const partEls = $$('[data-design-part]', designBp);
    const detail = $('[data-design-detail]', designBp);
    const labels = $$('[data-design-label]', designBp);
    const DESIGN = {
      mo: {
        label: 'Mo MAP',
        labels: { large: 'OAr（大）', small: 'NAr（小）', metal: 'Mo', alkylidene: '亚烷基', vacant: '空位' },
        parts: {
          large: {
            kicker: 'LARGE LIGAND / OAr',
            title: '大位阻、可旋转的芳氧基',
            text: '大位阻芳氧基在一侧提供空间屏蔽，并限制围绕金属–配体键的旋转；它与另一侧小位阻亚胺基的尺寸差，使金属杂环丁烷优先采取全顺式构型。',
            fact: 'Figure 6 的表述：大位阻可旋转芳氧基与小位阻亚胺基的尺寸差带来高动力学 Z-选择性。'
          },
          small: {
            kicker: 'SMALL LIGAND / NAr',
            title: '小位阻亚胺基',
            text: '亚胺基位于另一侧，保留底物接近与金属杂环丁烷形成所需的空间；它不是主要位阻墙。',
            fact: '设计核心是两侧尺寸差，而不是单独把大配体做得更大。'
          },
          metal: {
            kicker: 'METAL CENTER / Mo',
            title: '立体金属中心 Mo',
            text: '高氧化态 Mo/W 中心；配体交换受到限制，金属中心成为立体中心，构型可被锁定。Mo 体系通常需手套箱，W 类似物可在空气中称量。',
            fact: '报告 04：2014 年报道的 Mo/W/Ru Z-选择性催化剂均为 stereogenic-at-metal。'
          },
          alkylidene: {
            kicker: 'ALKYLIDENE / M=CHR',
            title: '金属亚烷基：底物交换位点',
            text: '金属亚烷基与烯烃形成金属杂环丁烷；该中间体的几何决定 E/Z 与对映选择性。',
            fact: '所有配体设计最终作用于金属杂环丁烷的形成与开环路径。'
          },
          vacant: {
            kicker: 'OPEN SITE / SUBSTRATE',
            title: '空位：底物接近与配位',
            text: '空位是烯烃配位的入口；大/小配体在空位两侧形成不同空间，决定底物从哪一面接近。',
            fact: '空位不是“什么都没有”；其周围配体环境决定选择性。'
          }
        }
      },
      ru: {
        label: 'Ru–S,S',
        labels: { large: 'NHC（大）', small: 'S,S（小）', metal: 'Ru', alkylidene: '亚烷基', vacant: '空位' },
        parts: {
          large: {
            kicker: 'LARGE LIGAND / NHC',
            title: '大位阻 NHC',
            text: '大位阻 NHC 在一侧形成屏蔽；N-芳基与骨架调节位阻和电子，与二硫醇盐一侧构成尺寸差。',
            fact: 'Ru–S,S 体系把大/小配体差从 Mo/W 迁移到后周期 Ru。'
          },
          small: {
            kicker: 'SMALL LIGAND / S,S',
            title: '小位阻二硫醇盐 S,S',
            text: '邻苯二硫醇盐或二氰基乙烯二硫醇盐以两个硫原子螯合 Ru，锁定配位几何；小位阻一侧保留底物接近空间。',
            fact: 'ROMP >98% Z；ROCM 88–96% Z；高转化率下仍会发生 Z→E，底物范围较 Mo/W 窄。'
          },
          metal: {
            kicker: 'METAL CENTER / Ru',
            title: '立体金属中心 Ru',
            text: '后周期 Ru 比 Mo/W 更耐受水和多数官能团；配体交换受限，金属中心成为立体中心。二硫醇盐本身易氧化。',
            fact: '优势：把大/小配体差迁移到 Ru，获得官能团耐受性与可操作窗口；不是单纯提高 Z 上限。'
          },
          alkylidene: {
            kicker: 'ALKYLIDENE / M=CHR',
            title: '金属亚烷基：底物交换位点',
            text: '金属亚烷基与烯烃形成金属杂环丁烷；该中间体的几何决定 E/Z 与对映选择性。',
            fact: 'Ru–S,S 的配体环境既影响 Z/E，也影响构型保持。'
          },
          vacant: {
            kicker: 'OPEN SITE / SUBSTRATE',
            title: '空位：底物接近与配位',
            text: '空位是烯烃配位的入口；大 NHC 与小 S,S 在空位两侧形成不同空间，决定底物从哪一面接近。',
            fact: '选择性来自配体差与底物预组织的共同作用。'
          }
        }
      }
    };
    let currentMode = 'mo';
    let currentPart = 'large';
    function setDesign(mode, part, immediate = false) {
      const data = DESIGN[mode];
      if (!data || !detail) return;
      currentMode = mode; currentPart = part;
      modeButtons.forEach(btn => {
        const active = btn.dataset.designMode === mode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      partEls.forEach(el => el.classList.toggle('is-active', el.dataset.designPart === part));
      labels.forEach(el => { const key = el.dataset.designLabel; if (data.labels[key]) el.textContent = data.labels[key]; });
      const item = data.parts[part] || data.parts.large;
      const render = () => {
        detail.innerHTML = `<p class="design-bp__kicker">${escapeHtml(item.kicker)}</p><h4>${escapeHtml(item.title)}</h4><p>${escapeHtml(item.text)}</p><p class="design-bp__fact">${escapeHtml(item.fact)}</p>`;
      };
      if (immediate) { render(); return; }
      detail.classList.add('is-switching');
      setTimeout(() => { render(); detail.classList.remove('is-switching'); }, 120);
    }
    modeButtons.forEach(btn => btn.addEventListener('click', () => setDesign(btn.dataset.designMode, currentPart)));
    partEls.forEach(el => {
      el.addEventListener('click', () => setDesign(currentMode, el.dataset.designPart));
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDesign(currentMode, el.dataset.designPart); }
      });
    });
    setDesign('mo', 'large', true);
  }

  /* ---------------------------------------------------------------- Z vs time chart */
  const ztime = $('.z-chart-card');
  if (ztime) {
    const ZDATA = {
      1: { z: '70%', conv: '11%', yield: '—', x: 96, label: '1 min' },
      10: { z: '72%', conv: '92%', yield: '89%', x: 238, label: '10 min' },
      30: { z: '33%', conv: '>98%', yield: '86%', x: 556, label: '30 min' }
    };
    const timeButtons = $$('[data-z-time]', ztime);
    const points = $$('[data-z-point]', ztime);
    const line = $('[data-z-current]', ztime);
    function setZTime(t) {
      const data = ZDATA[t];
      if (!data) return;
      timeButtons.forEach(btn => {
        const active = btn.dataset.zTime === String(t);
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      points.forEach(point => point.classList.toggle('is-active', point.dataset.zPoint === String(t)));
      if (line) { line.setAttribute('x1', data.x); line.setAttribute('x2', data.x); }
      const rt = $('[data-z-read-time]', ztime);
      const rz = $('[data-z-read-z]', ztime);
      const rc = $('[data-z-read-conv]', ztime);
      const ry = $('[data-z-read-yield]', ztime);
      if (rt) rt.textContent = data.label;
      if (rz) rz.textContent = data.z;
      if (rc) rc.textContent = data.conv;
      if (ry) ry.textContent = data.yield;
    }
    timeButtons.forEach(btn => btn.addEventListener('click', () => setZTime(btn.dataset.zTime)));
    points.forEach(point => point.addEventListener('click', () => setZTime(point.dataset.zPoint)));
    setZTime('10');
  }

  /* ---------------------------------------------------------------- self-healing */
  const healSection = $('.heal-section');
  if (healSection) {
    const healButton = $('[data-heal-toggle]', healSection);
    const healStatus = $('[data-heal-status]', healSection);
    const healCaption = $('[data-heal-caption]', healSection);
    let healed = false;
    function setHeal(next) {
      healed = next;
      healSection.classList.toggle('is-healed', healed);
      if (healButton) {
        healButton.textContent = healed ? '复位' : '触发裂纹';
        healButton.setAttribute('aria-pressed', healed ? 'true' : 'false');
      }
      if (healStatus) healStatus.textContent = healed ? '已触发 · ROMP 修复' : '胶囊完整 · 催化剂隔离';
      if (healCaption) healCaption.textContent = healed
        ? '裂纹张开，微胶囊破裂，DCPD 流入并与 Ru 相遇；原位 ROMP 生成交联 PDCPD，把裂纹面粘住。'
        : '裂纹是触发器，不是结果：先有裂纹，DCPD 才见到 Ru。';
    }
    if (healButton) healButton.addEventListener('click', () => setHeal(!healed));
    setHeal(false);
  }

  /* ---------------------------------------------------------------- reveal */
  const revealEls = $$('.reveal');
  if (prefersReduced || !('IntersectionObserver' in window)) {
    revealEls.forEach(el => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    revealEls.forEach(el => io.observe(el));
  }

  updateHeader();
})();
