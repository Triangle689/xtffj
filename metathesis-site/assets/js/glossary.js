
/* Clickable abbreviation glossary */
(function () {
  const GLOSSARY = {
    'RCM': ['关环复分解（烯烃复分解的一种）', 'ring-closing metathesis'],
    'ARCM': ['不对称关环复分解', 'asymmetric ring-closing metathesis'],
    'AROM': ['不对称开环复分解', 'asymmetric ring-opening metathesis'],
    'ACM': ['不对称交叉复分解', 'asymmetric cross metathesis'],
    'EROCM': ['对映选择性开环交叉复分解', 'enantioselective ring-opening cross metathesis'],
    'RORCM': ['开环-关环复分解', 'ring-opening/ring-closing metathesis'],
    'ERORCM': ['对映选择性开环-关环复分解', 'enantioselective ring-opening/ring-closing metathesis'],
    'ROCMs': ['开环交叉复分解', 'ring-opening cross metatheses'],
    'RCMs': ['关环复分解', 'ring-closing metathesis'],
    'ROMP': ['开环复分解聚合', 'ring-opening metathesis polymerization'],
    'ROCM': ['开环交叉复分解', 'ring-opening cross metathesis'],
    'RCMD': ['关环复分解解聚', 'ring-closing metathesis depolymerization'],
    'enyne': ['烯炔', 'enyne'],
    'ENYNE': ['烯炔', 'enyne'],
    'ADMET': ['非环二烯复分解聚合', 'acyclic diene metathesis polymerization'],
    'RCAM': ['关环炔烃复分解', 'ring-closing alkyne metathesis'],
    'CM': ['交叉复分解', 'cross metathesis'],
    'ROM': ['开环复分解', 'ring-opening metathesis'],
    'MAP': ['单芳氧基吡咯基', 'monoalkoxide pyrrolide'],
    'MAPs': ['单芳氧基吡咯基', 'monoalkoxide pyrrolides'],
    'NHC': ['氮杂环卡宾', 'N-heterocyclic carbene'],
    'NHCs': ['氮杂环卡宾', 'N-heterocyclic carbenes'],
    'NAr': ['N-芳基亚胺基', 'N-aryl imido'],
    'OAr': ['芳氧基', 'aryloxide'],
    'OR': ['烷氧基', 'alkoxide'],
    'ORs': ['烷氧基', 'alkoxides'],
    'CHR': ['金属亚烷基上的有机取代基', 'alkylidene substituent'],
    'CHPh': ['苯基亚甲基', 'benzylidene'],
    'CHCMe2Ph': ['苯基亚甲基（Schrock 启动亚烷基）', 'benzylidene (Schrock initiating alkylidene)'],
    'CHCMe₂Ph': ['苯基亚甲基（Schrock 启动亚烷基）', 'benzylidene (Schrock initiating alkylidene)'],
    'CH-t-Bu': ['新戊叉', 'neopentylidene'],
    'CH–t-Bu': ['新戊叉', 'neopentylidene'],
    'OCMe(CF3)2': ['六氟叔丁氧基', 'hexafluoro-tert-butoxide'],
    'OCMe(CF₃)₂': ['六氟叔丁氧基', 'hexafluoro-tert-butoxide'],
    'PCy3': ['三环己基膦', 'tricyclohexylphosphine'],
    'PCy₃': ['三环己基膦', 'tricyclohexylphosphine'],
    'PPh3': ['三苯基膦', 'triphenylphosphine'],
    'PR3': ['叔膦', 'tertiary phosphine'],
    'LiOR': ['醇锂', 'lithium alkoxide'],
    'H2IMes': ['1,3-双(2,4,6-三甲基苯基)-4,5-二氢咪唑-2-亚基', '1,3-bis(2,4,6-trimethylphenyl)-4,5-dihydroimidazol-2-ylidene'],
    'H₂IMes': ['1,3-双(2,4,6-三甲基苯基)-4,5-二氢咪唑-2-亚基', '1,3-bis(2,4,6-trimethylphenyl)-4,5-dihydroimidazol-2-ylidene'],
    'IPr': ['1,3-双(2,6-二异丙基苯基)咪唑-2-亚基', '1,3-bis(2,6-diisopropylphenyl)imidazol-2-ylidene'],
    'SIPr': ['1,3-双(2,6-二异丙基苯基)-4,5-二氢咪唑-2-亚基', '1,3-bis(2,6-diisopropylphenyl)-4,5-dihydroimidazol-2-ylidene'],
    'Mes': ['均三甲苯基（2,4,6-三甲基苯基）', 'mesityl'],
    'Dipp': ['2,6-二异丙基苯基', '2,6-diisopropylphenyl'],
    't-Bu': ['叔丁基', 'tert-butyl'],
    'tBu': ['叔丁基', 'tert-butyl'],
    'i-Pr': ['异丙基', 'isopropyl'],
    'iPr': ['异丙基', 'isopropyl'],
    'n-Pr': ['正丙基', 'n-propyl'],
    'n-Bu': ['正丁基', 'n-butyl'],
    's-Bu': ['仲丁基', 'sec-butyl'],
    'i-Bu': ['异丁基', 'isobutyl'],
    'O-t-Bu': ['叔丁氧基', 'tert-butoxide'],
    'Me': ['甲基', 'methyl'],
    'Et': ['乙基', 'ethyl'],
    'Cy': ['环己基', 'cyclohexyl'],
    'Ph': ['苯基', 'phenyl'],
    'Ar': ['芳基', 'aryl'],
    'Bn': ['苄基', 'benzyl'],
    'Bz': ['苯甲酰基', 'benzoyl'],
    'Ac': ['乙酰基', 'acetyl'],
    'OAc': ['乙酰氧基', 'acetate'],
    'Boc': ['叔丁氧羰基', 'tert-butoxycarbonyl'],
    'OTf': ['三氟甲磺酸酯', 'trifluoromethanesulfonate'],
    'Tf': ['三氟甲磺酰基', 'trifluoromethanesulfonyl'],
    'TBS': ['叔丁基二甲基硅基', 'tert-butyldimethylsilyl'],
    'TBSO': ['叔丁基二甲基硅氧基', 'tert-butyldimethylsilyloxy'],
    'TMS': ['三甲基硅基', 'trimethylsilyl'],
    'TBDPS': ['叔丁基二苯基硅基', 'tert-butyldiphenylsilyl'],
    'Cbz': ['苄氧羰基', 'benzyloxycarbonyl'],
    'Fmoc': ['芴甲氧羰基', 'fluorenylmethoxycarbonyl'],
    'Troc': ['2,2,2-三氯乙氧羰基', '2,2,2-trichloroethoxycarbonyl'],
    'Piv': ['新戊酰基', 'pivaloyl'],
    'Ms': ['甲磺酰基', 'mesyl'],
    'Ts': ['对甲苯磺酰基', 'tosyl'],
    'Ns': ['邻硝基苯磺酰基', 'nosyl'],
    'DME': ['乙二醇二甲醚', '1,2-dimethoxyethane'],
    'dme': ['乙二醇二甲醚', '1,2-dimethoxyethane'],
    'THF': ['四氢呋喃', 'tetrahydrofuran'],
    'DCM': ['二氯甲烷', 'dichloromethane'],
    'DMF': ['N,N-二甲基甲酰胺', 'N,N-dimethylformamide'],
    'DMSO': ['二甲基亚砜', 'dimethyl sulfoxide'],
    'MeCN': ['乙腈', 'acetonitrile'],
    'EtOAc': ['乙酸乙酯', 'ethyl acetate'],
    'MeOH': ['甲醇', 'methanol'],
    'EtOH': ['乙醇', 'ethanol'],
    'COD': ['环辛二烯', 'cyclooctadiene'],
    'NBD': ['降冰片二烯', 'norbornadiene'],
    'NBDF6': ['六氟降冰片二烯', 'hexafluoronorbornadiene'],
    'DCPD': ['双环戊二烯', 'dicyclopentadiene'],
    'PDCPD': ['聚双环戊二烯', 'polydicyclopentadiene'],
    'PDMS': ['聚二甲基硅氧烷', 'polydimethylsiloxane'],
    'TON': ['周转数', 'turnover number'],
    'TOF': ['周转频率', 'turnover frequency'],
    'ee': ['对映体过量', 'enantiomeric excess'],
    'er': ['对映体比', 'enantiomeric ratio'],
    'dr': ['非对映体比', 'diastereomeric ratio'],
    'XRD': ['X 射线衍射', 'X-ray diffraction'],
    'X-ray': ['X 射线（衍射）', 'X-ray'],
    'NMR': ['核磁共振', 'nuclear magnetic resonance'],
    'IR': ['红外光谱', 'infrared spectroscopy'],
    'MS': ['质谱', 'mass spectrometry'],
    'HRMS': ['高分辨质谱', 'high-resolution mass spectrometry'],
    'DFT': ['密度泛函理论', 'density functional theory'],
    'HPLC': ['高效液相色谱', 'high-performance liquid chromatography'],
    'GC': ['气相色谱', 'gas chromatography'],
    'TLC': ['薄层色谱', 'thin-layer chromatography'],
    'UV': ['紫外', 'ultraviolet'],
    'E/Z': ['E/Z 烯烃构型（反式/顺式）', 'E/Z alkene configuration'],
    'Z/E': ['Z/E 烯烃构型（顺式/反式）', 'Z/E alkene configuration'],
    'R/S': ['R/S 绝对构型', 'R/S absolute configuration'],
    'syn/anti': ['syn/anti 构象（顺/反）', 'syn/anti conformation'],
    'cis': ['顺式', 'cis'],
    'trans': ['反式', 'trans'],
    'MIT': ['麻省理工学院', 'Massachusetts Institute of Technology'],
    'BC': ['波士顿学院', 'Boston College'],
    'Caltech': ['加州理工学院', 'California Institute of Technology'],
    'IOC': ['有机化学研究所', 'Institute of Organic Chemistry'],
    'PAS': ['波兰科学院', 'Polish Academy of Sciences'],
    'ENSCR': ['雷恩国立高等化学学院', 'École Nationale Supérieure de Chimie de Rennes'],
    'RSC': ['英国皇家化学会', 'Royal Society of Chemistry'],
    'ACS': ['美国化学会', 'American Chemical Society'],
    'DOI': ['数字对象唯一标识符', 'digital object identifier'],
    'PPTX': ['PowerPoint 演示文稿', 'PowerPoint Open XML presentation'],
    'BILN 2061': ['BILN 2061（HCV NS3 蛋白酶抑制剂）', 'BILN 2061 (HCV NS3 protease inhibitor)'],
    'HCV': ['丙型肝炎病毒', 'hepatitis C virus'],
    'NS3': ['非结构蛋白 3', 'non-structural protein 3'],
    'AI': ['人工智能', 'artificial intelligence'],
    'EXSY': ['交换谱', 'exchange spectroscopy'],
    'et al.': ['等人', 'and others'],
    'Fig.': ['图', 'figure'],
    'Figs.': ['图', 'figures'],
    'Ref.': ['参考文献', 'reference'],
    'Eq.': ['方程式', 'equation'],
    'equiv.': ['当量', 'equivalents'],
    'equiv': ['当量', 'equivalents'],
    'conv': ['转化率', 'conversion'],
    'mol%': ['摩尔百分数', 'mole percent'],
    'cat.': ['催化剂', 'catalyst'],
    'ca.': ['约', 'circa'],
    'vs.': ['对', 'versus'],
    'approx.': ['约', 'approximately'],
    'r.t.': ['室温', 'room temperature'],
    'rt': ['室温', 'room temperature'],
    'min': ['分钟', 'minute']
  };

  const escapeRegExp = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const keys = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
  const glossRe = new RegExp('(?<![A-Za-z0-9])(?:' + keys.map(escapeRegExp).join('|') + ')(?![A-Za-z0-9])', 'g');
  const glossTest = new RegExp(glossRe.source);
  const SKIP = 'script, style, noscript, template, code, pre, textarea, input, select, option, button, a, summary, label, svg, math, [data-gloss-skip], .gloss-term, #gloss-pop';

  let glossPop = null;
  let glossCurrent = null;

  function ensurePop() {
    if (glossPop) return glossPop;
    glossPop = document.createElement('div');
    glossPop.id = 'gloss-pop';
    glossPop.hidden = true;
    glossPop.setAttribute('role', 'dialog');
    glossPop.setAttribute('aria-modal', 'false');
    glossPop.setAttribute('aria-label', '缩写解释');
    glossPop.innerHTML = '<button type="button" class="gloss-pop__close" aria-label="关闭">×</button><p class="gloss-pop__term"></p><p class="gloss-pop__zh"></p><p class="gloss-pop__en"></p>';
    document.body.appendChild(glossPop);
    glossPop.querySelector('.gloss-pop__close').addEventListener('click', closeGloss);
    return glossPop;
  }

  function closeGloss() {
    if (!glossPop || glossPop.hidden) return;
    glossPop.hidden = true;
    if (glossCurrent) glossCurrent.setAttribute('aria-expanded', 'false');
    glossCurrent = null;
  }

  function positionGloss(term) {
    if (!glossPop || glossPop.hidden) return;
    const r = term.getBoundingClientRect();
    const pr = glossPop.getBoundingClientRect();
    const pad = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = Math.min(Math.max(pad, r.left), vw - pr.width - pad);
    let top = r.bottom + 10;
    if (top + pr.height > vh - pad) top = r.top - pr.height - 10;
    top = Math.min(Math.max(pad, top), vh - pr.height - pad);
    glossPop.style.left = left + 'px';
    glossPop.style.top = top + 'px';
  }

  function showGloss(term) {
    const data = GLOSSARY[term.dataset.gloss];
    if (!data) return;
    ensurePop();
    if (glossCurrent && glossCurrent !== term) glossCurrent.setAttribute('aria-expanded', 'false');
    glossPop.querySelector('.gloss-pop__term').textContent = term.dataset.gloss;
    glossPop.querySelector('.gloss-pop__zh').textContent = data[0];
    glossPop.querySelector('.gloss-pop__en').textContent = data[1];
    glossPop.hidden = false;
    glossCurrent = term;
    term.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => positionGloss(term));
  }

  function wrapGlossary(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || !node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (parent.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        if (!glossTest.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const text = node.nodeValue;
      glossRe.lastIndex = 0;
      let match;
      let last = 0;
      let found = false;
      const frag = document.createDocumentFragment();
      while ((match = glossRe.exec(text))) {
        found = true;
        const term = match[0];
        if (match.index > last) frag.appendChild(document.createTextNode(text.slice(last, match.index)));
        const span = document.createElement('span');
        span.className = 'gloss-term';
        span.dataset.gloss = term;
        span.tabIndex = 0;
        span.setAttribute('role', 'button');
        span.setAttribute('aria-haspopup', 'dialog');
        span.setAttribute('aria-expanded', 'false');
        span.title = GLOSSARY[term][0] + '（' + GLOSSARY[term][1] + '）';
        span.textContent = term;
        frag.appendChild(span);
        last = match.index + term.length;
      }
      if (!found) return;
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  document.addEventListener('click', event => {
    const term = event.target.closest('.gloss-term');
    if (term) {
      event.preventDefault();
      if (glossCurrent === term && glossPop && !glossPop.hidden) closeGloss();
      else showGloss(term);
      return;
    }
    if (!event.target.closest('#gloss-pop')) closeGloss();
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { closeGloss(); return; }
    const term = event.target.closest('.gloss-term');
    if (term && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      if (glossCurrent === term && glossPop && !glossPop.hidden) closeGloss();
      else showGloss(term);
    }
  });

  window.__glossClose = closeGloss;
  window.addEventListener('scroll', closeGloss, { passive: true });
  window.addEventListener('resize', closeGloss);

  function startGlossary() {
    wrapGlossary(document.body);
    document.dispatchEvent(new CustomEvent('gloss:wrap'));
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        wrapGlossary(document.body);
        document.dispatchEvent(new CustomEvent('gloss:wrap'));
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startGlossary);
  else startGlossary();
})();
