(function () {
  'use strict';

  const host = document.querySelector('[data-collection-redesign]');
  if (!host) return;

  const home = host.dataset.collectionRedesign === 'home';
  const content = host.querySelector('[data-collection-redesign-content]');
  if (!content) return;

  const legacy = host.querySelector('[data-collection-legacy]');
  const adminOrigin = 'https://admin.makkiemua.com';
  const endpoint = new URL(host.dataset.collectionEndpoint || adminOrigin + '/api/collection/v2', location.href);
  const freshFor = 30000;
  const rotations = [-2.5, 2, -1.5, 2.5];
  const tapeRotations = [4, -3, 3, -4];
  const defaultTile = '#d2b89c';
  const defaultInk = '#4a2e1e';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const copy = {
    zh: { catalog: 'Makkie 图鉴', section: '甜品图鉴', listMeta: '查看图鉴', progress: '系列浏览进度' },
    en: { catalog: 'Makkie Collection', section: 'Dessert Collection', listMeta: 'View collection', progress: 'Collection browsing progress' }
  };

  const carouselResizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver((entries) => {
    entries.forEach(({ target }) => updateSeriesProgress(target));
  }) : null;

  let categories = [];
  let signature = '';
  let lang = getLanguage();
  let lastFetch = 0;
  let loading = false;

  function getLanguage() {
    return /^en\b/i.test(document.documentElement.lang) ? 'en' : 'zh';
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[character]));
  }

  function localized(value) {
    return typeof value?.[lang] === 'string' ? value[lang] : '';
  }

  function safeColor(value, fallback) {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  }

  function imageUrl(value) {
    if (typeof value !== 'string' || !value || /[\u0000-\u001f\u007f]/.test(value)) return '';
    try {
      const url = new URL(value, endpoint);
      const publicUpload = url.origin === adminOrigin && url.pathname.startsWith('/uploads/collection/');
      const sameOrigin = endpoint.origin === location.origin && url.origin === location.origin;
      if ((publicUpload || sameOrigin) && !url.username && !url.password) {
        return url.href.replaceAll(',', '%2C');
      }
    } catch (error) {}
    return '';
  }

  function normalizeCategories(payload) {
    const incoming = payload?.data?.categories;
    if (!Array.isArray(incoming) || !incoming.length) return [];
    const normalized = [];
    const ids = new Set();
    for (const category of incoming) {
      if (!category || typeof category.id !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(category.id)
        || !Array.isArray(category.items) || ids.has(category.id)) continue;
      ids.add(category.id);
      const tile = safeColor(category.tile, defaultTile);
      const ink = safeColor(category.ink, defaultInk);
      const palette = Array.from({ length: 4 }, (_, index) => [
        safeColor(category.palette?.[index]?.[0], tile),
        safeColor(category.palette?.[index]?.[1], ink)
      ]);
      const items = category.items.filter((item) => item && typeof item === 'object').map((item) => ({
        code: typeof item.code === 'string' && /^[A-Z]+-\d{2}$/.test(item.code) ? item.code : '',
        name: item.name,
        description: item.description,
        stamp: item.stamp,
        thumb: imageUrl(item.images?.thumb),
        small: imageUrl(item.images?.small),
        large: imageUrl(item.images?.large)
      }));
      normalized.push({ id: category.id, name: category.name, stamp: category.stamp, ink, palette, items });
    }
    const creative = normalized.findIndex((category) => category.id === 'creative');
    if (creative > 0) normalized.unshift(...normalized.splice(creative, 1));
    return normalized;
  }

  function getRoute() {
    if (home) return null;
    return categories.find((category) => category.id === location.hash.slice(1)) || null;
  }

  function stamp(field, classes, ink) {
    const value = localized(field).trim();
    if (!value) return '';
    const units = lang === 'zh' ? [...value] : value.split(/\s+/);
    if (units.length > (lang === 'zh' ? 4 : 2)) return '';
    const lines = lang === 'en' ? units : units.length === 4
      ? [units.slice(0, 2).join(''), units.slice(2).join('')]
      : [value];
    return `<span class="mc-stamp ${classes}" style="color:${ink}">${lines.map((line) => `<span>${escapeHtml(line)}</span>`).join('')}</span>`;
  }

  function homeSection() {
    return `<div class="mc-home-panel">
      <h2 class="mc-home-heading mc-serif">${copy[lang].section}</h2>
      <div class="menu-grid mc-home-list">${categories.map((category) => {
        const creative = category.id === 'creative';
        const name = localized(category.name);
        return `<a class="menu-card${creative ? ' menu-card--creative' : ''}" href="collection.html#${category.id}">
          <span class="menu-card-heading mc-list-series-heading">
            <span class="menu-card-title${creative ? ' menu-card-title--creative' : ''}">${escapeHtml(name)}</span>
            ${stamp(category.stamp, 'mc-list-series-stamp', '#e0b878')}
          </span>
          <span class="menu-card-icon">${copy[lang].listMeta}</span>
        </a>`;
      }).join('')}</div>
    </div>`;
  }

  function itemImage(item, eager) {
    const src = item.small || item.large || item.thumb;
    if (!src) return '<span class="mc-missing-photo" aria-hidden="true"></span>';
    const responsive = item.small && item.large
      ? ` srcset="${escapeHtml(item.small)} 480w, ${escapeHtml(item.large)} 720w" sizes="(max-width: 639px) 170px, (max-width: 1099px) 174px, 196px"`
      : '';
    return `<img src="${escapeHtml(src)}"${responsive} width="252" height="296" alt=""
      loading="${eager ? 'eager' : 'lazy'}" decoding="async" draggable="false">`;
  }

  function itemCode(item) {
    return item.code ? `<span class="mc-code">${item.code}</span>` : '';
  }

  function itemCopy(item) {
    const description = localized(item.description).trim();
    return description ? `<p>${escapeHtml(description)}</p>` : '';
  }

  function itemCard(category, item, index, isInitialSeries) {
    const colorIndex = index % 4;
    const [background, ink] = category.palette[colorIndex];
    // 中英文名都带上：品鉴手册（assets/tasting-book.js）靠它认出登录用户吃过哪几款，在右上角打勾。
    const names = [item.name?.zh, item.name?.en, typeof item.name === 'string' ? item.name : '']
      .filter((value) => typeof value === 'string' && value).join('|');
    return `<article class="mc-card" data-mc-names="${escapeHtml(names)}" style="background:${background};--mc-category-ink:${ink};--mc-photo-turn:${rotations[colorIndex]}deg;--mc-tape-turn:${tapeRotations[colorIndex]}deg">
      <div class="mc-polaroid">
        ${itemImage(item, isInitialSeries && index < 2)}${itemCode(item)}
        <div class="mc-caption"><h3 class="mc-serif">${escapeHtml(localized(item.name))}</h3></div>
        <span class="mc-tape" aria-hidden="true"></span>
        ${stamp(item.stamp, 'mc-stamp--item', ink)}
      </div>
      <div class="mc-note"><div class="mc-note-copy">${itemCopy(item)}</div></div>
    </article>`;
  }

  function catalogRows(initialSeries) {
    return categories.map((category) => {
      const name = escapeHtml(localized(category.name));
      const headingId = `mc-series-heading-${category.id}`;
      const heading = `<h2 id="${headingId}" class="mc-serif" tabindex="-1">${name}</h2>`;
      return `<section class="mc-series" id="${category.id}" aria-labelledby="${headingId}">
        <header class="mc-series-heading">
          ${heading}${stamp(category.stamp, 'mc-list-series-stamp', category.ink)}
        </header>
        ${category.items.length ? `<div class="mc-row" data-mc-track="${category.id}" role="region"
          aria-labelledby="${headingId}" tabindex="0">${category.items.map((item, index) => itemCard(category, item, index, category === initialSeries)).join('')}</div>
          <div class="mc-series-progress">
            <progress max="${category.items.length}" value="1" aria-label="${copy[lang].progress}"></progress>
            <span class="mc-counter" data-mc-counter aria-hidden="true">1 / ${category.items.length}</span>
          </div>` : ''}
      </section>`;
    }).join('');
  }

  function syncFonts() {
    const strings = [copy[lang].section];
    if (!home) {
      for (const category of categories) {
        strings.push(localized(category.name));
        if (lang === 'zh') strings.push(...category.items.map((item) => localized(item.name)));
      }
    }
    const characters = [...new Set([...strings.join('')])].sort().join('');
    if (characters) syncFont('serif', 'Noto+Serif+SC:wght@700', characters);
    if (!home) syncFont('type', 'Special+Elite');
  }

  function syncFont(id, family, characters) {
    const linkId = `makkie-collection-font-${id}`;
    let link = document.getElementById(linkId);
    const href = `https://fonts.googleapis.com/css2?family=${family}&display=swap${characters ? '&text=' + encodeURIComponent(characters) : ''}`;
    if (link?.href === href) return;
    const next = Object.assign(document.createElement('link'), { id: linkId, rel: 'stylesheet', href });
    if (link) link.replaceWith(next);
    else document.head.append(next);
  }

  function followSeriesLink() {
    const route = getRoute();
    document.title = `${route && localized(route.name) ? localized(route.name) + ' · ' : ''}${copy[lang].catalog}`;
    if (!route) return;
    const series = document.getElementById(route.id);
    const navHeight = document.querySelector('nav')?.getBoundingClientRect().height;
    if (navHeight) content.style.setProperty('--mc-nav-offset', `${navHeight}px`);
    series?.scrollIntoView({ block: 'start', behavior: 'instant' });
    series?.querySelector('h2')?.focus({ preventScroll: true });
  }

  function render({ followRoute = false } = {}) {
    if (!categories.length) return;
    const offsets = new Map([...content.querySelectorAll('[data-mc-track]')].map((track) => [track.dataset.mcTrack, track.scrollLeft]));
    const route = getRoute();
    content.className = `mc-content ${home ? 'mc-content--home' : 'mc-content--catalog'}`;
    content.lang = lang === 'zh' ? 'zh-CN' : 'en';
    carouselResizeObserver?.disconnect();
    content.innerHTML = home ? homeSection() : catalogRows(route || categories[0]);
    content.querySelectorAll('[data-mc-track]').forEach((track) => {
      track.scrollLeft = offsets.get(track.dataset.mcTrack) || 0;
      bindSeriesCarousel(track);
    });
    syncFonts();
    if (home) return;
    const name = localized(route?.name);
    document.title = `${name ? name + ' · ' : ''}${copy[lang].catalog}`;
    if (followRoute && route) requestAnimationFrame(followSeriesLink);
  }

  function updateSeriesProgress(track) {
    const [progress, counter] = track.nextElementSibling.children;
    const total = track.children.length;
    const scrollRange = track.scrollWidth - track.clientWidth;
    const fraction = scrollRange > 1 ? Math.min(1, Math.max(0, track.scrollLeft / scrollRange)) : 1;
    const position = 1 + fraction * (total - 1);
    const label = `${Math.round(position)} / ${total}`;
    progress.value = position;
    if (counter.textContent !== label) counter.textContent = label;
  }

  function bindSeriesCarousel(track) {
    const [first, second] = track.children;
    const cardStep = () => second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
    track.addEventListener('scroll', () => updateSeriesProgress(track), { passive: true });
    track.addEventListener('keydown', (event) => {
      if (event.target !== track || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      track.scrollBy({
        left: (event.key === 'ArrowRight' ? 1 : -1) * cardStep(),
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
      });
    });
    updateSeriesProgress(track);
    carouselResizeObserver?.observe(track);

    let pointer = null;
    track.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('.mc-note-copy') || track.scrollWidth <= track.clientWidth) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, scrollLeft: track.scrollLeft };
    });
    track.addEventListener('pointermove', (event) => {
      if (pointer?.id !== event.pointerId) return;
      const delta = event.clientX - pointer.x;
      if (!track.hasPointerCapture(event.pointerId)) {
        if (Math.abs(delta) < 8 || Math.abs(delta) < Math.abs(event.clientY - pointer.y)) return;
        track.setPointerCapture(event.pointerId);
        track.classList.add('mc-is-dragging');
      }
      track.scrollLeft = pointer.scrollLeft - delta;
    });
    const finishDrag = (event) => {
      if (pointer?.id !== event.pointerId) return;
      pointer = null;
      const left = track.scrollLeft;
      track.classList.remove('mc-is-dragging');
      track.scrollTo({ left, behavior: 'instant' });
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) track.addEventListener(type, finishDrag);
    track.addEventListener('pointerleave', (event) => {
      if (!track.hasPointerCapture(event.pointerId)) finishDrag(event);
    });
  }

  function followSiteLanguage() {
    const next = getLanguage();
    if (next === lang) return;
    lang = next;
    render();
  }

  document.addEventListener('makkie:languagechange', followSiteLanguage);
  new MutationObserver(followSiteLanguage).observe(document.documentElement, {
    attributes: true, attributeFilter: ['lang']
  });
  if (!home) window.addEventListener('hashchange', followSeriesLink);

  async function refresh() {
    if (loading || Date.now() - lastFetch < freshFor) return;
    loading = true;
    lastFetch = Date.now();
    const waiting = !host.hasAttribute('data-collection-ready') && !host.hasAttribute('data-collection-fallback');
    if (waiting && !home) host.setAttribute('data-collection-pending', '');
    try {
      const url = new URL(endpoint);
      url.searchParams.set('fresh', String(lastFetch));
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4500);
      let incoming;
      try {
        const response = await fetch(url, {
          credentials: 'omit',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: controller.signal
        });
        if (!response.ok) return;
        incoming = normalizeCategories(await response.json());
      } finally {
        window.clearTimeout(timeout);
      }
      const nextSignature = JSON.stringify(incoming);
      if (!incoming.length || nextSignature === signature) return;
      categories = incoming;
      signature = nextSignature;
      const first = !host.hasAttribute('data-collection-ready');
      host.setAttribute('data-collection-ready', '');
      host.removeAttribute('data-collection-fallback');
      if (legacy) legacy.hidden = true;
      content.hidden = false;
      render({ followRoute: first });
      if (first) host.dispatchEvent(new CustomEvent('makkie:collectionready', { bubbles: true }));
    } catch (error) {
      // Keep the published legacy view or the last successful catalog if the API is unavailable.
    } finally {
      loading = false;
      host.removeAttribute('data-collection-pending');
      if (!host.hasAttribute('data-collection-ready') && !host.hasAttribute('data-collection-fallback')) {
        host.setAttribute('data-collection-fallback', '');
        host.dispatchEvent(new CustomEvent('makkie:collectionfallback', { bubbles: true }));
      }
    }
  }

  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });
  refresh();
})();
