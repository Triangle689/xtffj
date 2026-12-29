(() => {
  const deck = document.getElementById('deck');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const prev = document.getElementById('prev');
  const next = document.getElementById('next');
  const counter = document.getElementById('counter');
  const progress = document.getElementById('progress');
  const dots = document.getElementById('dots');
  const sectionLabels = document.getElementById('sectionLabels');
  const structurePopover = document.getElementById('structurePopover');
  const structurePopoverImg = document.getElementById('structurePopoverImg');
  const structurePopoverName = document.getElementById('structurePopoverName');
  const structurePopoverCite = document.getElementById('structurePopoverCite');
  const lightbox = document.getElementById('lightbox');
  const lightboxViewport = document.getElementById('lightboxViewport');
  const lightboxImg = document.getElementById('lightbox-img');
  const sections = [
    { label: '开场', start: 0 },
    { label: '机理', start: 1 },
    { label: '案例', start: 4 },
    { label: '链', start: 6 },
    { label: '材料', start: 9 },
    { label: '总结', start: 12 }
  ];

  let index = 0;
  let lightboxOpen = false;
  let ticking = false;
  let wheelLock = 0;
  let currentStructureTrigger = null;
  let zoomScale = 1;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartPanX = 0;
  let dragStartPanY = 0;

  function renderDots() {
    dots.innerHTML = '';
    slides.forEach((slide, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `跳到第 ${i + 1} 页`);
      b.addEventListener('click', () => show(i));
      dots.appendChild(b);
    });
  }

  function renderSections() {
    sectionLabels.innerHTML = '';
    sections.forEach(section => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'section-nav__item';
      b.textContent = section.label;
      b.addEventListener('click', () => show(section.start));
      sectionLabels.appendChild(b);
    });
  }

  function positionStructurePopover(trigger) {
    const rect = trigger.getBoundingClientRect();
    const width = structurePopover.offsetWidth;
    const height = structurePopover.offsetHeight;
    let left = rect.left + rect.width / 2 - width / 2;
    left = Math.max(12, Math.min(window.innerWidth - width - 12, left));
    let top = rect.top - height - 12;
    if (top < 12) top = rect.bottom + 12;
    top = Math.max(12, Math.min(window.innerHeight - height - 12, top));
    structurePopover.style.left = `${left}px`;
    structurePopover.style.top = `${top}px`;
  }

  function showStructure(trigger) {
    currentStructureTrigger = trigger;
    structurePopoverImg.src = trigger.dataset.structure || '';
    structurePopoverImg.alt = trigger.dataset.name || '';
    structurePopoverName.textContent = trigger.dataset.name || '';
    structurePopoverCite.textContent = trigger.dataset.cite || '';
    structurePopover.classList.add('is-visible');
    structurePopover.setAttribute('aria-hidden', 'false');
    positionStructurePopover(trigger);
    requestAnimationFrame(() => positionStructurePopover(trigger));
  }

  function hideStructure() {
    currentStructureTrigger = null;
    structurePopover.classList.remove('is-visible');
    structurePopover.setAttribute('aria-hidden', 'true');
  }

  function bindStructureTriggers() {
    structurePopoverImg.addEventListener('load', () => {
      if (currentStructureTrigger && structurePopover.classList.contains('is-visible')) {
        positionStructurePopover(currentStructureTrigger);
      }
    });
    document.querySelectorAll('.structure-trigger').forEach(trigger => {
      trigger.addEventListener('mouseenter', () => showStructure(trigger));
      trigger.addEventListener('mouseleave', hideStructure);
      trigger.addEventListener('focus', () => showStructure(trigger));
      trigger.addEventListener('blur', hideStructure);
    });
  }

  function bindDetailCells() {
    document.querySelectorAll('.detail-cell[data-detail]').forEach(cell => {
      cell.addEventListener('click', () => show(Number(cell.dataset.detail) - 1));
    });
  }

  function updateUi() {
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    progress.style.width = `${((index + 1) / slides.length) * 100}%`;
    prev.disabled = index === 0;
    next.disabled = index === slides.length - 1;
    Array.from(dots.children).forEach((dot, i) => dot.classList.toggle('is-active', i === index));
    let activeSection = 0;
    sections.forEach((section, i) => {
      if (index >= section.start) activeSection = i;
    });
    Array.from(sectionLabels.children).forEach((item, i) => {
      item.classList.toggle('is-active', i === activeSection);
      item.setAttribute('aria-current', i === activeSection ? 'true' : 'false');
    });
  }

  function show(nextIndex, updateHash = true) {
    hideStructure();
    index = Math.max(0, Math.min(slides.length - 1, nextIndex));
    deck.scrollTo({ top: index * deck.clientHeight, behavior: 'smooth' });
    if (updateHash) { try { history.replaceState(null, '', `#slide-${index + 1}`); } catch (e) {} }
    updateUi();
  }

  function syncFromScroll() {
    hideStructure();
    const current = Math.max(0, Math.min(slides.length - 1, Math.round(deck.scrollTop / deck.clientHeight)));
    if (current !== index) {
      index = current;
      try { history.replaceState(null, '', `#slide-${index + 1}`); } catch (e) {}
      updateUi();
    }
  }

  function applyLightboxZoom() {
    lightboxImg.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomScale})`;
  }

  function resetLightboxZoom() {
    zoomScale = 1;
    panX = 0;
    panY = 0;
    applyLightboxZoom();
  }

  function bindLightboxZoom() {
    lightbox.addEventListener('wheel', event => {
      if (!lightboxOpen) return;
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.18 : 0.85;
      const next = Math.min(6, Math.max(1, zoomScale * factor));
      if (next === zoomScale) return;
      zoomScale = next;
      if (zoomScale === 1) {
        panX = 0;
        panY = 0;
      }
      applyLightboxZoom();
    }, { passive: false });

    lightboxViewport.addEventListener('pointerdown', event => {
      if (!lightboxOpen || zoomScale <= 1) return;
      isDragging = true;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      dragStartPanX = panX;
      dragStartPanY = panY;
      lightboxViewport.setPointerCapture(event.pointerId);
      lightboxViewport.classList.add('is-dragging');
    });

    lightboxViewport.addEventListener('pointermove', event => {
      if (!isDragging) return;
      panX = dragStartPanX + (event.clientX - dragStartX);
      panY = dragStartPanY + (event.clientY - dragStartY);
      applyLightboxZoom();
    });

    const endDrag = () => {
      isDragging = false;
      lightboxViewport.classList.remove('is-dragging');
    };
    lightboxViewport.addEventListener('pointerup', endDrag);
    lightboxViewport.addEventListener('pointercancel', endDrag);
    lightboxViewport.addEventListener('dblclick', resetLightboxZoom);
  }

  function openLightbox(figure) {
    const img = figure.querySelector('img');
    const caption = figure.querySelector('figcaption');
    if (!img) return;
    const box = lightbox;
    const lightImg = lightboxImg;
    const lightCap = document.getElementById('lightbox-caption');
    lightImg.src = img.getAttribute('src');
    lightImg.alt = img.getAttribute('alt') || '';
    lightCap.innerHTML = caption ? caption.innerHTML : '';
    resetLightboxZoom();
    box.classList.add('is-open');
    lightboxOpen = true;
    deck.style.overflowY = 'hidden';
    document.getElementById('lightbox-close').focus();
  }

  function closeLightbox() {
    const box = document.getElementById('lightbox');
    box.classList.remove('is-open');
    lightboxOpen = false;
    deck.style.overflowY = '';
  }

  function bindFigures() {
    document.querySelectorAll('.zoomable').forEach(figure => {
      figure.addEventListener('click', () => openLightbox(figure));
      figure.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openLightbox(figure);
        }
      });
    });
    document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
    document.getElementById('lightbox').addEventListener('click', event => {
      if (event.target.id === 'lightbox') closeLightbox();
    });
  }

  function onKeydown(event) {
    if (lightboxOpen) {
      if (event.key === 'Escape') closeLightbox();
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === ' ') {
      event.preventDefault();
      show(index + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'PageUp') {
      event.preventDefault();
      show(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      show(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      show(slides.length - 1);
    }
  }

  renderDots();
  renderSections();
  bindFigures();
  bindLightboxZoom();
  bindStructureTriggers();
  bindDetailCells();
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  document.addEventListener('keydown', onKeydown);
  deck.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => {
        syncFromScroll();
        ticking = false;
      });
    }
  }, { passive: true });

  deck.addEventListener('wheel', event => {
    if (lightboxOpen) return;
    event.preventDefault();
    const now = performance.now();
    if (now - wheelLock < 320) return;
    if (Math.abs(event.deltaY) < 1) return;
    wheelLock = now;
    show(index + (event.deltaY > 0 ? 1 : -1));
  }, { passive: false });

  const initial = Number((location.hash.match(/slide-(\d+)/) || [])[1]);
  if (Number.isFinite(initial) && initial > 0) {
    index = Math.min(slides.length - 1, initial - 1);
    requestAnimationFrame(() => deck.scrollTo({ top: index * deck.clientHeight, behavior: 'auto' }));
  }
  updateUi();
})();
