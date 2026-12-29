
/* Act 1 report interactions missing from the shared site.js */
(function () {
  'use strict';
  const root = document.getElementById('act-1');
  if (!root) return;

  root.querySelectorAll('[data-disc-timeline]').forEach(discRoot => {
    const nodes = Array.from(discRoot.querySelectorAll('[data-disc-node]'));
    const panels = Array.from(discRoot.querySelectorAll('[data-disc-panel]'));
    const fill = discRoot.querySelector('.disc-fill');
    function setDiscovery(n) {
      n = Number(n);
      nodes.forEach(node => {
        const active = Number(node.dataset.discNode) === n;
        node.classList.toggle('is-active', active);
        node.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      panels.forEach(panel => panel.classList.toggle('is-active', Number(panel.dataset.discPanel) === n));
      if (fill && nodes.length) {
        const center = ((n - 0.5) / nodes.length) * 100;
        fill.style.width = Math.max(0, center - 5) + '%';
      }
    }
    nodes.forEach(node => {
      node.addEventListener('click', () => setDiscovery(node.dataset.discNode));
      node.addEventListener('keydown', event => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        const index = nodes.indexOf(node);
        const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + nodes.length) % nodes.length;
        nodes[next].focus();
        setDiscovery(nodes[next].dataset.discNode);
      });
    });
    setDiscovery(1);
  });

  root.querySelectorAll('[data-cat-tabs]').forEach(catRoot => {
    const tabs = Array.from(catRoot.querySelectorAll('[data-cat-tab]'));
    const panels = Array.from(catRoot.querySelectorAll('[data-cat-panel]'));
    function setCat(n) {
      n = Number(n);
      tabs.forEach(tab => {
        const active = Number(tab.dataset.catTab) === n;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      panels.forEach(panel => {
        const active = Number(panel.dataset.catPanel) === n;
        panel.classList.toggle('is-active', active);
        panel.hidden = !active;
      });
    }
    tabs.forEach(tab => {
      tab.addEventListener('click', () => setCat(tab.dataset.catTab));
      tab.addEventListener('keydown', event => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        const index = tabs.indexOf(tab);
        const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].focus();
        setCat(tabs[next].dataset.catTab);
      });
    });
    setCat(1);
  });
})();
