(function () {
  'use strict';

  const host = document.querySelector('[data-collection-redesign]');
  if (!host) return;

  const home = host.dataset.collectionRedesign === 'home';
  const content = host.querySelector('[data-collection-redesign-content]');
  if (!content) return;

  const legacy = host.querySelector('[data-collection-legacy]');
  const catalogHero = host.querySelector('[data-mc-catalog-hero]');
  const catalogTools = catalogHero?.querySelector('[data-mc-catalog-tools]');
  const adminOrigin = 'https://admin.makkiemua.com';
  const endpoint = new URL(host.dataset.collectionEndpoint || adminOrigin + '/api/collection/v2', location.href);
  const viewKey = 'mk-view';
  const freshFor = 30000;
  const rotations = [-2.5, 2, -1.5, 2.5];
  const tapeRotations = [4, -3, 3, -4];
  const defaultTile = '#d2b89c';
  const defaultInk = '#4a2e1e';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phoneLayout = window.matchMedia('(max-width: 820px), (max-width: 980px) and (max-height: 500px) and (orientation: landscape)');
  const copy = {
    zh: {
      catalog: 'Makkie 图鉴', back: '‹ Makkie 图鉴', more: '其他系列',
      close: '关闭',
      section: '甜品图鉴', next: '下一系列', item: '甜品',
      listMeta: '查看图鉴', view: '显示方式', cards: '卡片', list: '列表',
      previousCards: '向左查看更多系列', nextCards: '向右查看更多系列'
    },
    en: {
      catalog: 'Makkie Collection', back: '‹ Makkie Collection', more: 'More collections',
      close: 'Close',
      section: 'Dessert Collection', next: 'Next collection', item: 'Dessert',
      listMeta: 'View collection', view: 'View', cards: 'Cards', list: 'List',
      previousCards: 'Scroll left to see more collections', nextCards: 'Scroll right to see more collections'
    }
  };

  let categories = [];
  let signature = '';
  let lang = getLanguage();
  let view = readView();
  let lastFetch = 0;
  let loading = false;
  let homeCarouselResizeObserver;
  let hoveredPile = null;
  let touchTrigger = null;
  let seriesDialog;
  let seriesDialogBody;
  let phoneSeriesId = '';
  let inlineSeriesId = '';
  let seriesOpenerId = '';

  function getLanguage() {
    return /^en\b/i.test(document.documentElement.lang) ? 'en' : 'zh';
  }

  function readView() {
    try {
      if (localStorage.getItem(viewKey) === 'list') return 'list';
    } catch (error) {}
    return 'cards';
  }

  function setView(value) {
    if ((value !== 'cards' && value !== 'list') || value === view) return;
    view = value;
    try { localStorage.setItem(viewKey, view); } catch (error) {}
    render({ focusSelector: `[data-mc-view="${view}"]` });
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
        note: item.note,
        description: item.description,
        stamp: item.stamp,
        thumb: imageUrl(item.images?.thumb),
        small: imageUrl(item.images?.small),
        large: imageUrl(item.images?.large)
      }));
      normalized.push({ id: category.id, name: category.name, stamp: category.stamp, tile, ink, palette, items });
    }
    const creative = normalized.findIndex((category) => category.id === 'creative');
    if (creative > 0) normalized.unshift(...normalized.splice(creative, 1));
    return normalized;
  }

  function getRoute() {
    if (home) return null;
    return categories.find((category) => category.id === location.hash.slice(1)) || null;
  }

  function useSeriesDialog() {
    return phoneLayout.matches && typeof window.HTMLDialogElement?.prototype.showModal === 'function';
  }

  function categoryLink(category) {
    return `${home ? 'collection.html' : ''}#${category.id}`;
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

  function viewToggle() {
    return `<div class="mc-segment mc-segment--view" role="group" aria-label="${copy[lang].view}">
      <button type="button" data-mc-view="cards" aria-pressed="${view === 'cards'}">${copy[lang].cards}</button>
      <button type="button" data-mc-view="list" aria-pressed="${view === 'list'}">${copy[lang].list}</button>
    </div>`;
  }

  function pile(category, eager, expandable = true) {
    const thumb = category.items[0]?.thumb;
    const back = (index, position) => {
      const url = expandable && category.items[index]?.thumb;
      return `<span class="mc-photo mc-photo--${position}">${url
        ? `<img data-mc-src="${escapeHtml(url)}" width="120" height="120" alt="" decoding="async">`
        : ''}</span>`;
    };
    return `${back(1, 'left') + back(2, 'right')}
      <span class="mc-photo mc-photo--front">${thumb
        ? `<img src="${escapeHtml(thumb)}" width="120" height="120" alt="" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`
        : ''}</span>`;
  }

  function tile(category, size, eager) {
    const label = localized(category.name);
    return `<a class="mc-tile ${size}" data-mc-pile="${category.id}" data-mc-trigger data-mc-series="${category.id}" href="${categoryLink(category)}"
      style="background:${category.tile}" aria-label="${escapeHtml(label || copy[lang].listMeta)}" aria-expanded="false">
      <span class="mc-pile">${pile(category, eager)}</span>${stamp(category.stamp, '', category.ink)}
      <span class="mc-tile-label"><span class="mc-scallop"></span><span class="mc-serif">${escapeHtml(label)}</span></span>
    </a>`;
  }

  function legacyList() {
    if (home) {
      return `<div class="menu-grid mc-home-list">${categories.map((category) => {
        const creative = category.id === 'creative';
        return `<a class="menu-card${creative ? ' menu-card--creative' : ''}" data-mc-series="${category.id}" href="${categoryLink(category)}">
          <span class="menu-card-heading mc-list-series-heading">
            <span class="menu-card-title${creative ? ' menu-card-title--creative' : ''}">${escapeHtml(localized(category.name))}</span>
            ${stamp(category.stamp, 'mc-list-series-stamp', '#e0b878')}
          </span>
          <span class="menu-card-icon">${copy[lang].listMeta}</span>
        </a>`;
      }).join('')}</div>`;
    }
    return `<ul class="mc-old-list">${categories.map((category) => `<li>
      <a class="mc-old-row" data-mc-series="${category.id}" href="${categoryLink(category)}">
        <span class="mc-list-series-heading">
          <span class="mc-old-name${category.id === 'creative' ? ' mc-gold' : ''}">${escapeHtml(localized(category.name))}</span>
          ${stamp(category.stamp, 'mc-list-series-stamp', '#e0b878')}
        </span>
        <span class="mc-old-meta">${copy[lang].listMeta}</span>
      </a></li>`).join('')}</ul>`;
  }

  function catalogOverview() {
    if (view === 'list') return legacyList();
    const [featured, ...rest] = categories;
    const label = localized(featured.name);
    const photos = featured.items.filter((item) => item.thumb).slice(0, 4);
    const photosMarkup = photos.map((item, index) => `
      <span class="mc-hero-photo" style="--mc-photo-offset:${index - (photos.length - 1) / 2}">
        <img ${index === 0 ? 'src' : 'data-mc-src'}="${escapeHtml(item.thumb)}" width="240" height="240" alt="" decoding="async">
      </span>`).join('');
    return `<a class="mc-hero" data-mc-pile="${featured.id}" data-mc-trigger data-mc-series="${featured.id}" href="${categoryLink(featured)}"
      style="background:${featured.tile};--mc-category-ink:${featured.ink}"
      aria-label="${escapeHtml(label || copy[lang].listMeta)}" aria-expanded="false">
      <div class="mc-hero-photos" style="--mc-photo-count:${photos.length}">${photosMarkup}</div>
      ${stamp(featured.stamp, '', featured.ink)}
      <h2 class="mc-serif">${escapeHtml(label)}</h2>
    </a>
    <div class="mc-grid">${rest.map((category, index) => tile(category, '', index < 2)).join('')}</div>`;
  }

  function homeSection() {
    const list = view === 'list';
    const homeCategories = categories.filter(({ id }) => id !== 'ricepud');
    const pudding = categories.find(({ id }) => id === 'ricepud');
    if (pudding) homeCategories.splice(4, 0, pudding);
    return `<div class="mc-home-panel${list ? ' mc-home-panel--list' : ''}">
      <div class="mc-panel-head"><h2 class="mc-serif">${copy[lang].section}</h2>${viewToggle()}</div>
      ${list ? legacyList() : `<div class="mc-home-carousel">
        <button type="button" class="mc-home-arrow mc-home-arrow--prev" aria-controls="mc-home-track" aria-label="${copy[lang].previousCards}" hidden></button>
        <div id="mc-home-track" class="mc-tiles" data-mc-track="home" role="region" aria-label="${copy[lang].section}" tabindex="0">
          ${homeCategories.map((category, index) => tile(category, 'mc-tile--home', index < 3)).join('')}
        </div>
        <button type="button" class="mc-home-arrow mc-home-arrow--next" aria-controls="mc-home-track" aria-label="${copy[lang].nextCards}" hidden></button>
      </div>`}
    </div>`;
  }

  function itemImage(item, index, size) {
    const src = item.small || item.large;
    if (!src) return '<span class="mc-missing-photo" aria-hidden="true"></span>';
    const responsive = item.small && item.large
      ? ` srcset="${escapeHtml(item.small)} 480w, ${escapeHtml(item.large)} 720w" sizes="${size}"`
      : '';
    return `<img src="${escapeHtml(src)}"${responsive} width="252" height="296" alt=""
      loading="${index < 2 ? 'eager' : 'lazy'}" decoding="async"${index === 0 ? ' fetchpriority="high"' : ''}>`;
  }

  function itemCode(item) {
    return item.code ? `<span class="mc-code">${item.code}</span>` : '';
  }

  function itemCopy(item) {
    const description = localized(item.description).trim();
    const note = localized(item.note).trim();
    return [...new Set([description, note].filter(Boolean))]
      .map((text) => `<p>${escapeHtml(text)}</p>`).join('');
  }

  function itemCard(category, item, index) {
    const colorIndex = index % 4;
    const [background, ink] = category.palette[colorIndex];
    return `<article class="mc-card" style="background:${background};--mc-category-ink:${ink};--mc-photo-turn:${rotations[colorIndex]}deg;--mc-tape-turn:${tapeRotations[colorIndex]}deg">
      <div class="mc-polaroid">${itemImage(item, index, '316px')}${itemCode(item)}
        <div class="mc-caption"><h2 class="mc-serif">${escapeHtml(localized(item.name))}</h2></div>
        <span class="mc-tape" aria-hidden="true"></span>
      </div>
      ${stamp(item.stamp, 'mc-stamp--item', ink)}
      <div class="mc-note"><div class="mc-note-copy">${itemCopy(item)}</div></div>
    </article>`;
  }

  function listItem(category, item, index) {
    const [, ink] = category.palette[index % category.palette.length];
    return `<figure class="mc-vitem">${itemImage(item, index, '(min-width: 1100px) 343px, (min-width: 700px) 30vw, calc(100vw - 40px)')}
      ${itemCode(item)}${stamp(item.stamp, 'mc-list-item-stamp', ink)}
      <figcaption>${escapeHtml(localized(item.name))}${itemCopy(item)}</figcaption>
    </figure>`;
  }

  function nextCard(category) {
    return `<a class="mc-card mc-next" data-mc-series="${category.id}" href="${categoryLink(category)}" style="background:${category.tile};--mc-category-ink:${category.ink}">
      <div class="mc-pile">${pile(category, false, false)}</div>${stamp(category.stamp, '', category.ink)}
      <div class="mc-next-text"><span class="mc-next-label">${copy[lang].next}</span>
        <h2 class="mc-serif">${escapeHtml(localized(category.name))}</h2><span class="mc-next-arrow" aria-hidden="true">→</span>
      </div>
    </a>`;
  }

  function categoryPage(category, inDialog = false) {
    const name = localized(category.name);
    const others = categories.filter((other) => other !== category);
    const next = categories[(categories.indexOf(category) + 1) % categories.length];
    const count = category.items.length;
    const cards = `<div class="mc-row" data-mc-track="series" tabindex="0" role="region"
        aria-label="${escapeHtml(name || copy[lang].section)}">${category.items.map((item, index) => itemCard(category, item, index)).join('')}
        ${next !== category ? nextCard(next) : ''}
      </div>
      <p class="mc-counter" data-mc-counter>${count ? 1 : 0} / ${count}</p>`;
    return `${inDialog ? '' : `<header class="mc-top"><a class="mc-back" href="#">${copy[lang].back}</a></header>`}
      <div class="mc-title-row"><h1 class="mc-serif"${inDialog ? ' id="mc-series-dialog-title" tabindex="-1"' : ''}>${escapeHtml(name)}</h1>${inDialog ? '' : viewToggle()}</div>
      ${!inDialog && view === 'cards' ? cards : `<div class="mc-vlist">${category.items.map((item, index) => listItem(category, item, index)).join('')}</div>`}
      ${others.length ? `<section class="mc-more"><h2 class="mc-serif">${copy[lang].more}</h2>
        <div role="navigation" class="mc-tiles" data-mc-track="more" aria-label="${copy[lang].more}">${others.map((other) => tile(other, 'mc-tile--more', false)).join('')}</div>
      </section>` : ''}`;
  }

  function showSeriesDialog(category, { focus = false, focusSelector = '' } = {}) {
    if (!seriesDialog) {
      seriesDialog = document.createElement('dialog');
      seriesDialog.className = 'mc-content mc-series-dialog';
      seriesDialog.setAttribute('aria-labelledby', 'mc-series-dialog-title');
      seriesDialog.innerHTML = '<div class="mc-series-dialog-bar"><button type="button" class="mc-series-dialog-close">×</button></div><div class="mc-series-dialog-body"></div>';
      seriesDialogBody = seriesDialog.querySelector('.mc-series-dialog-body');
      seriesDialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        hideSeriesDialog();
      });
      seriesDialog.addEventListener('click', (event) => {
        if (event.target === seriesDialog || event.target.closest('.mc-series-dialog-close')) hideSeriesDialog();
      });
      host.append(seriesDialog);
    }
    const sameSeries = seriesDialog.open && seriesDialogBody.dataset.series === category.id;
    const offsets = sameSeries
      ? new Map([...seriesDialogBody.querySelectorAll('[data-mc-track]')].map((track) => [track.dataset.mcTrack, track.scrollLeft]))
      : new Map();
    seriesDialog.lang = lang === 'zh' ? 'zh-CN' : 'en';
    seriesDialog.querySelector('.mc-series-dialog-close').setAttribute('aria-label', copy[lang].close);
    seriesDialogBody.dataset.series = category.id;
    seriesDialogBody.innerHTML = categoryPage(category, true);
    if (!seriesDialog.open) seriesDialog.showModal();
    if (!sameSeries) seriesDialog.scrollTop = 0;
    seriesDialogBody.querySelectorAll('[data-mc-track]').forEach((track) => {
      track.scrollLeft = offsets.get(track.dataset.mcTrack) || 0;
    });
    bindCounter(seriesDialogBody);
    if (focusSelector) seriesDialogBody.querySelector(focusSelector)?.focus({ preventScroll: true });
    else if (focus || !sameSeries) seriesDialogBody.querySelector('h1').focus({ preventScroll: true });
  }

  function hideSeriesDialog({ fromRender = false } = {}) {
    if (!seriesDialog?.open) return;
    const opener = seriesOpenerId ? content.querySelector(`[data-mc-series="${seriesOpenerId}"]`) : null;
    phoneSeriesId = '';
    seriesOpenerId = '';
    seriesDialog.close();
    seriesDialogBody.replaceChildren();
    if (fromRender) return;
    if (!home && getRoute() && !inlineSeriesId) history.replaceState(history.state, '', location.pathname + location.search);
    const target = opener || catalogHero?.querySelector('h1');
    if (target && !opener) target.tabIndex = -1;
    target?.focus({ preventScroll: true });
    syncFonts(null);
  }

  function syncFonts(category) {
    const strings = home ? [copy[lang].section] : category
      ? [localized(category.name), copy[lang].more, localized(categories[(categories.indexOf(category) + 1) % categories.length].name)]
      : [copy[lang].catalog];
    if (home || view === 'cards') {
      strings.push(...categories.map((entry) => localized(entry.name)));
      if (category && lang === 'zh') strings.push(...category.items.map((entry) => localized(entry.name)));
    } else if (!home && category) {
      strings.push(...categories.map((entry) => localized(entry.name)));
    }
    const characters = [...new Set([...strings.join('')])].sort().join('');
    if (characters) {
      syncFont('serif', 'Noto+Serif+SC:wght@700', characters);
    }
    if (category) syncFont('type', 'Special+Elite');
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

  function render({ changeRoute = false, focusSelector = '' } = {}) {
    if (!categories.length) return;
    const offsets = new Map([...content.querySelectorAll('[data-mc-track]')].map((track) => [track.dataset.mcTrack, track.scrollLeft]));
    const opened = !changeRoute && !hoveredPile && content.querySelector('[data-mc-pile].mc-open')?.dataset.mcPile;
    const hashRoute = getRoute();
    const keepInline = hashRoute && hashRoute.id === inlineSeriesId;
    const dialogCategory = useSeriesDialog() && (view === 'list' || seriesDialog?.open)
      && (categories.find(({ id }) => id === phoneSeriesId) || (!keepInline && hashRoute));
    const route = dialogCategory && !keepInline ? null : hashRoute;
    inlineSeriesId = route?.id || '';
    const title = localized(route?.name);
    content.className = `mc-content${home ? ' mc-content--home' : ' mc-content--catalog'}`;
    content.lang = lang === 'zh' ? 'zh-CN' : 'en';
    if (catalogHero) catalogHero.hidden = Boolean(route);
    if (catalogTools) {
      catalogTools.hidden = Boolean(route);
      catalogTools.innerHTML = route ? '' : viewToggle();
    }
    hoveredPile = null;
    content.innerHTML = home ? homeSection() : route ? categoryPage(route) : catalogOverview();
    if (!home) document.title = `${title ? title + ' · ' : ''}${copy[lang].catalog}`;
    if (!changeRoute) {
      content.querySelectorAll('[data-mc-track]').forEach((track) => {
        track.scrollLeft = offsets.get(track.dataset.mcTrack) || 0;
      });
      if (opened) {
        const current = [...content.querySelectorAll('[data-mc-pile]')].find((tile) => tile.dataset.mcPile === opened);
        if (current) openPile(current);
      }
    }
    bindCounter();
    bindHomeCarousel();
    syncFonts(dialogCategory || route);
    if (dialogCategory) {
      showSeriesDialog(dialogCategory, { focusSelector, focus: changeRoute });
      return;
    }
    hideSeriesDialog({ fromRender: true });
    if (focusSelector) host.querySelector(focusSelector)?.focus({ preventScroll: true });
    if (changeRoute) {
      window.scrollTo(0, 0);
      const heading = content.querySelector('h1') || catalogHero?.querySelector('h1');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({ preventScroll: true });
    }
  }

  function bindCounter(scope = content) {
    const track = scope.querySelector('.mc-row');
    const counter = scope.querySelector('[data-mc-counter]');
    if (!track || !counter) return;
    const cards = [...track.children].filter((element) => !element.classList.contains('mc-next'));
    if (!cards.length) return;
    let frame = 0;
    const cardStep = () => cards.length > 1
      ? cards[1].offsetLeft - cards[0].offsetLeft
      : cards[0].offsetWidth + parseFloat(getComputedStyle(track).columnGap);
    const update = () => {
      frame = 0;
      if (!track.isConnected) return;
      const step = cardStep();
      if (step > 0) {
        const index = Math.min(cards.length - 1, Math.max(0, Math.round(track.scrollLeft / step)));
        counter.textContent = `${index + 1} / ${cards.length}`;
      }
    };
    track.addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(update);
    }, { passive: true });
    track.addEventListener('keydown', (event) => {
      if (event.target !== track || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      track.scrollBy({
        left: (event.key === 'ArrowRight' ? 1 : -1) * cardStep(),
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
      });
    });
    update();
  }

  function bindHomeCarousel() {
    homeCarouselResizeObserver?.disconnect();
    const track = content.querySelector('[data-mc-track="home"]');
    if (!track) return;
    const previous = content.querySelector('.mc-home-arrow--prev');
    const next = content.querySelector('.mc-home-arrow--next');
    let pointer = null;
    let suppressClick = false;

    const scrollOneCard = (direction) => {
      const [first, second] = track.children;
      if (!second) return;
      track.scrollBy({
        left: direction * (second.offsetLeft - first.offsetLeft),
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
      });
    };
    const updateArrows = () => {
      const atStart = track.scrollLeft <= 1;
      const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 1;
      if ((atStart && document.activeElement === previous) || (atEnd && document.activeElement === next)) {
        track.focus({ preventScroll: true });
      }
      previous.hidden = atStart;
      next.hidden = atEnd;
    };
    previous.addEventListener('click', () => scrollOneCard(-1));
    next.addEventListener('click', () => scrollOneCard(1));
    track.addEventListener('scroll', updateArrows, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      homeCarouselResizeObserver = new ResizeObserver(updateArrows);
      homeCarouselResizeObserver.observe(track);
    }
    updateArrows();

    track.addEventListener('keydown', (event) => {
      if (event.target !== track || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      scrollOneCard(event.key === 'ArrowRight' ? 1 : -1);
    });
    track.addEventListener('pointerdown', (event) => {
      suppressClick = false;
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      // Keep the browser's link/image drag from interrupting pointer capture.
      event.preventDefault();
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, scrollLeft: track.scrollLeft };
    });
    track.addEventListener('pointermove', (event) => {
      if (pointer?.id !== event.pointerId) return;
      const delta = event.clientX - pointer.x;
      if (!suppressClick) {
        if (Math.abs(delta) < 8 || Math.abs(delta) < Math.abs(event.clientY - pointer.y)) return;
        track.setPointerCapture(event.pointerId);
        track.classList.add('mc-is-dragging');
        if (hoveredPile) closePiles();
        suppressClick = true;
      }
      track.scrollLeft = pointer.scrollLeft - delta;
    });
    const finishDrag = (event) => {
      if (pointer?.id !== event.pointerId) return;
      pointer = null;
      if (track.classList.contains('mc-is-dragging')) {
        const left = track.scrollLeft;
        track.classList.remove('mc-is-dragging');
        track.scrollTo({ left, behavior: 'instant' });
      }
    };
    track.addEventListener('pointerleave', (event) => {
      if (!suppressClick) finishDrag(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      track.addEventListener(type, finishDrag);
    }
    track.addEventListener('click', (event) => {
      if (!suppressClick || event.detail === 0) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  function closePiles() {
    hoveredPile = null;
    host.querySelectorAll('[data-mc-pile].mc-open').forEach((tile) => {
      tile.classList.remove('mc-open');
      const photos = tile.querySelector('.mc-hero-photos');
      if (photos?.scrollLeft) photos.scrollTo({ left: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      (tile.matches('[data-mc-trigger]') ? tile : tile.querySelector('[data-mc-trigger]'))?.setAttribute('aria-expanded', 'false');
    });
  }

  function openPile(tile) {
    closePiles();
    tile.querySelectorAll('img[data-mc-src]').forEach((image) => {
      image.src = image.dataset.mcSrc;
      image.removeAttribute('data-mc-src');
    });
    tile.classList.add('mc-open');
    (tile.matches('[data-mc-trigger]') ? tile : tile.querySelector('[data-mc-trigger]'))?.setAttribute('aria-expanded', 'true');
  }

  function followSiteLanguage(focusSelector = '') {
    const next = getLanguage();
    if (next === lang) return;
    lang = next;
    render({ focusSelector });
  }

  host.addEventListener('pointerenter', (event) => {
    const tile = event.target;
    if (event.pointerType !== 'mouse' || event.buttons || !tile.matches('[data-mc-pile]') ||
        tile.classList.contains('mc-open')) return;
    openPile(tile);
    hoveredPile = tile;
  }, true);
  host.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse' && event.target === hoveredPile) closePiles();
  }, true);
  host.addEventListener('pointerdown', (event) => {
    touchTrigger = event.pointerType === 'touch' || event.pointerType === 'pen'
      ? event.target.closest('[data-mc-trigger]')
      : null;
  });
  host.addEventListener('pointercancel', () => { touchTrigger = null; });

  host.addEventListener('click', (event) => {
    const viewButton = event.target.closest('[data-mc-view]');
    if (viewButton) {
      setView(viewButton.dataset.mcView);
      return;
    }
    const trigger = event.target.closest('[data-mc-trigger]');
    const touchActivation = event.detail > 0 && trigger === touchTrigger;
    touchTrigger = null;
    const tile = trigger?.closest('[data-mc-pile]');
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (tile && touchActivation && (!tile.classList.contains('mc-open') || tile === hoveredPile)) {
      event.preventDefault();
      openPile(tile);
      return;
    }
    const seriesLink = event.target.closest('[data-mc-series]');
    if (!seriesLink || !useSeriesDialog() || (view !== 'list' && !seriesDialog?.open)) return;
    const category = categories.find(({ id }) => id === seriesLink.dataset.mcSeries);
    if (!category) return;
    event.preventDefault();
    if (!seriesDialog?.open) seriesOpenerId = category.id;
    phoneSeriesId = category.id;
    closePiles();
    syncFonts(category);
    showSeriesDialog(category, { focus: true });
  });

  document.addEventListener('click', (event) => {
    if (!host.contains(event.target) || !event.target.closest('[data-mc-pile]')) closePiles();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.defaultPrevented) closePiles();
  });
  document.addEventListener('makkie:languagechange', () => followSiteLanguage());
  new MutationObserver(() => followSiteLanguage()).observe(document.documentElement, {
    attributes: true, attributeFilter: ['lang']
  });
  if (!home) window.addEventListener('hashchange', () => {
    phoneSeriesId = '';
    inlineSeriesId = '';
    render({ changeRoute: true });
  });
  phoneLayout.addEventListener?.('change', () => render());
  window.addEventListener('storage', (event) => {
    if (event.key !== viewKey) return;
    const next = readView();
    if (next !== view) {
      view = next;
      render();
    }
  });

  async function refresh() {
    if (loading || Date.now() - lastFetch < freshFor) return;
    loading = true;
    lastFetch = Date.now();
    const waiting = !host.hasAttribute('data-collection-ready') && !host.hasAttribute('data-collection-fallback');
    if (waiting && view === 'cards') host.setAttribute('data-collection-pending', '');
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
      render();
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
