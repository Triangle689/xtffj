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
    { id: 'act-1', group: '01 发现与命名', title: '发现与命名：从工业歧化到金属亚烷基机理', desc: '1955—2005：从工业观察到 Chauvin 机理与诺贝尔奖', keys: '1955 1967 1971 1990 2005 DuPont Natta Phillips Calderon Chauvin Schrock Grubbs Nobel 诺奖 发现' },
    { id: 'stage-title', group: '01 发现与命名', title: '四个阶段：从工业观察到机理验证', desc: '发现与命名、机理与验证、催化剂、诺奖与讨论', keys: '阶段 时间线 四个 命名 metathesis 机理 验证 催化剂 诺奖' },
    { id: 'lab-title', group: '01 发现与命名', title: '催化循环的四个基元步骤', desc: '以 RuCl₂(PCy₃)(=CHPh) 与乙烯为例：配位、环加成、环消除、释放', keys: 'Chauvin 循环 配位 环加成 环消除 释放 四元环 金属杂环丁烷 [2+2] 卡宾 机理' },
    { id: 'act-2', group: '02 前周期', title: '前周期催化剂：Mo / W 的配位层设计', desc: 'Mo / W 催化剂的配体设计、活性与兼容性边界', keys: 'Schrock Mo W 前周期 金属 催化剂 配体 NAr OR CHR 手性 负载化' },
    { id: 'bp-title', group: '02 前周期', title: 'Schrock 型催化剂的结构组成', desc: 'NAr、OR、CHR 与 Mo / W 中心构成四个独立的设计变量', keys: 'Schrock 结构 配体 NAr OR CHR Mo W d0 14e syn anti 亚胺基 烷氧基 亚烷基' },
    { id: 'or-title', group: '02 前周期', title: 'OR 配体的电子效应', desc: 'O-t-Bu 约 2 h⁻¹，OCMe(CF₃)₂ 约 6×10⁴ h⁻¹', keys: '电子效应 活性 OR O-t-Bu OCMe(CF3)2 亲氧性 官能团 容忍性 30000' },
    { id: 'ladder-title', group: '02 前周期', title: '活性与官能团兼容性的权衡', desc: 'Ti、W、Mo 与 Ru 对烯烃和官能团的相对反应性', keys: '官能团 容忍性 Ti W Mo Ru 酸 醇 水 醛 酮 酯 酰胺 烯烃 亲氧性' },
    { id: 'ledger-title', group: '02 前周期', title: '设计变量的代价', desc: '电子、位阻、syn/anti、金属、手性、负载化的性能权衡', keys: '设计变量 性能 活性 稳定性 选择性 syn anti 手性 二醇 负载化 SiO2' },
    { id: 'act-3', group: '03 后周期', title: '后周期催化剂：Ru 与第一过渡系金属', desc: 'Ru 的配体演化、三项判据与第一过渡系金属', keys: '后周期 Ru Os Fe Ni Co 钌 锇 铁 镍 钴 催化剂' },
    { id: 'criteria-title', group: '03 后周期', title: '分子型复分解催化剂的三项判据', desc: '结构证据、计量化学、循环闭合', keys: '判据 结构证据 计量化学 循环闭合 TON 催化循环' },
    { id: 'topo-title', group: '03 后周期', title: '六类复分解反应与共同的四元环中间体', desc: 'ROMP、ADMET、RCM、CM、ROM、YNE-ENE', keys: 'ROMP ADMET RCM CM ROM YNE-ENE 烯炔 反应类型 拓扑 开环 关环 交叉复分解' },
    { id: 'cab-title', group: '03 后周期', title: 'Ru 催化剂的配体演化', desc: '膦、NHC、吡啶、无膦、手性 NHC、二硫醇盐', keys: '钌 催化剂 结构 Ru-1 Ru-2 Ru-3 Ru-4 Ru-5 Ru-6 膦 NHC 吡啶 二硫醇盐 手性 Z-选择性' },
    { id: 'metal-title', group: '03 后周期', title: 'Os 与第一行金属：结构证据的边界', desc: 'Fe 的预测与证据、Ni 的三条出口、Co 的结构与未闭合循环', keys: 'Os Fe Ni Co 锇 铁 镍 钴 第一行 自旋 β-H 环丙烷化 环加成 卡宾' },
    { id: 'proof-title', group: '03 后周期', title: '五类金属体系的证据成熟度', desc: 'Ru、Os、Fe、Ni、Co 的 TON 与循环闭合', keys: '成熟度 TON Ru Os Fe Ni Co 循环闭合 结构证据 计量交换 工业可用 概念验证' },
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
    function setStage(n) {
      tabs.forEach(tab => {
        const active = tab.dataset.stageTab === String(n);
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      panels.forEach(panel => {
        const active = panel.dataset.stagePanel === String(n);
        panel.hidden = !active;
        if (active) {
          panel.classList.remove('is-switching');
          // restart the subtle swap animation
          void panel.offsetWidth;
          panel.classList.add('is-switching');
        }
      });
    }
    tabs.forEach(tab => tab.addEventListener('click', () => setStage(tab.dataset.stageTab)));
    setStage(1);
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
        text: 'd⁰、四配位、14e 的 Mo/W 中心具有较强亲电性，并保留一个空配位点。烯烃由该空位配位，金属的 Lewis 酸性促进环加成。',
        fact: 'Mo 的金属杂环丁烷通常更易开环，活性较高；同时更亲氧，对水氧更敏感。'
      },
      or: {
        kicker: 'ALKOXIDE LIGANDS / 02',
        title: 'OR：增强金属亲电性',
        text: '两个 OR 配体调节金属中心的电子性。OCMe(CF₃)₂ 的强吸电子效应使 Mo/W 更缺电子，促进烯烃配位与环加成；O-t-Bu 给电子性更强，活性显著较低。',
        fact: '吸电子 OR 提高活性，也提高亲氧性，因此需要更严格的无水无氧条件。'
      },
      nar: {
        kicker: 'IMIDO LIGAND / 03',
        title: 'NAr：空间位阻屏蔽',
        text: '2,6-二异丙基苯基亚胺基（NAr）与两个 OR 一起限定底物接近面；它屏蔽金属中心的一部分，同时保留空位。',
        fact: '改变 NAr 取代基可调节活性、稳定性与选择性。'
      },
      chr: {
        kicker: 'ALKYLIDENE / 04',
        title: 'CHR：启动基团与构象',
        text: 'CH–t-Bu 是启动基团，也是催化循环的起点。syn/anti 构象中 R 基取向不同，底物接近面与产物构型随之改变。',
        fact: '室温下 syn 构象通常占优；构象互变速率影响选择性的保留。'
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
        kicker: 'PHOSPHINE / BENZYLIDENE', code: 'Ru-1', index: '01',
        name: '膦配位层：Ru 催化剂的起点',
        text: 'RuCl₂(=CHPh)(PCy₃)₂ 是第一代可分离的 Ru 亚烷基催化剂。PCy₃ 在活性与稳定性之间提供平衡，苯亚甲基参与启动。',
        tags: ['PCy₃', 'Cl₂', '=CHPh'], img: 'assets/plates/ru1-grubbs.webp', alt: 'Ru-1 钌催化剂结构'
      },
      ru2: {
        kicker: 'NHC / N-ARYL', code: 'Ru-2', index: '02',
        name: 'NHC 配位层',
        text: '以一个 NHC 取代一个膦配体，提高给电子能力并改变引发速率；N-芳基取代基可进一步调节空间与电子效应。',
        tags: ['NHC', 'N-aryl', 'Grubbs II'], img: 'assets/plates/ru2-nhc.webp', alt: 'Ru-2 NHC 钌催化剂结构'
      },
      ru3: {
        kicker: 'PYRIDINE / BROMIDE', code: 'Ru-3', index: '03',
        name: '吡啶配体',
        text: '以两个吡啶配体取代一个膦配体，改变配位层与引发行为；吡啶取代基可继续调节位阻。',
        tags: ['2 Py', 'Br', 'N-donor'], img: 'assets/plates/ru3-pyridine.webp', alt: 'Ru-3 吡啶钌催化剂结构'
      },
      ru4: {
        kicker: 'PHOSPHINE-FREE / CHELATE', code: 'Ru-4', index: '04',
        name: '无膦螯合醚体系',
        text: '通过螯合醚的配位与解离引发，不含 Ru–P 键；醚取代基影响引发速率。',
        tags: ['chelate ether', 'no phosphine', 'Hoveyda-type'], img: 'assets/plates/ru4-phosphine-free.webp', alt: 'Ru-4 无膦钌催化剂结构'
      },
      ru5: {
        kicker: 'CHIRAL NHC', code: 'Ru-5', index: '05',
        name: '手性 NHC 配体',
        text: '将联萘轴手性或骨架点手性引入 NHC，使手性信息传递到金属中心，形成不对称配位环境。',
        tags: ['chiral NHC', 'binaphthyl', 'point chirality'], img: 'assets/plates/ru5-chiral.webp', alt: 'Ru-5 手性 NHC 钌催化剂结构'
      },
      ru6: {
        kicker: 'DITHIOLATE / Z-SELECTIVE', code: 'Ru-6', index: '06',
        name: '二硫醇盐配体',
        text: '两个硫原子与 Ru 配位，与大位阻 NHC 共同形成不对称配位环境；N-芳基取代基可进一步调节构型分布。',
        tags: ['S,S', 'Z-selective', 'N-aryl F'], img: 'assets/plates/ru6-dithiolate.webp', alt: 'Ru-6 二硫醇盐钌催化剂结构'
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
