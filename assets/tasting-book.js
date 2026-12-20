// 「品鉴手册」：把登录用户买过的甜品对到图鉴上。首页「我的」里用。
// 只算已完成的甜品订单（取消、已转单的不算；整只蛋糕不在图鉴里，不计入）。
// 订单里的商品名和图鉴名按名字对：去掉空格和标点后相同，或一个包含另一个。
// 卡片沿用图鉴弹窗的 .menu-dessert-card 那一套样子；只列吃过的，没吃过的不显示，每个分类标「吃过几款 / 共几款」。
(function (root) {
  'use strict';

  var COPY = {
    zh: { unlocked: '已解锁', first: '首次品尝',
      none: '完成第一单后，这里会记下你尝过的每一款甜品。', entry: '品鉴手册' },
    en: { unlocked: 'Unlocked', first: 'First tasted',
      none: 'After your first completed order, every dessert you have tried shows up here.',
      entry: 'Tasting Book' }
  };

  var styled = false;
  var injectStyle = function () {
    if (styled) return;
    styled = true;
    var style = document.createElement('style');
    style.textContent = [
      '.tb-root [hidden]{display:none!important;}',
      '.tb-sum{margin:0 0 1.2rem;padding:1rem 1.1rem;border-radius:18px;border:1px solid rgba(124,101,97,.12);background:rgba(124,101,97,.04);}',
      '.tb-sum-row{display:flex;align-items:baseline;justify-content:space-between;gap:.75rem;font-size:13px;color:#8a7467;}',
      '.tb-sum-row strong{font-size:22px;font-weight:800;color:#2d1f0f;}',
      '.tb-bar{height:8px;margin-top:.6rem;border-radius:999px;background:rgba(124,101,97,.14);overflow:hidden;}',
      '.tb-bar i{display:block;height:100%;border-radius:999px;background:#c4996a;}',
      '.tb-empty{margin-top:.7rem;font-size:13px;line-height:1.6;color:#8a7467;}',
      '.tb-group{margin:0 0 1.3rem;}',
      '.tb-group-title{display:flex;align-items:baseline;justify-content:space-between;gap:.75rem;margin:0 .15rem .6rem;}',
      '.tb-group-title strong{font-size:15px;font-weight:800;color:#2d1f0f;}',
      '.tb-group-title span{font-size:13px;color:#8a7467;white-space:nowrap;}',
      '.tb-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.55rem;}',
      '.tb-card.menu-dessert-card{border-radius:16px;box-shadow:0 6px 14px rgba(45,31,15,.06);}',
      '.tb-card .menu-dessert-name{padding:.5rem .55rem .15rem;font-size:12px;line-height:1.35;}',
      '.tb-card .menu-dessert-media{position:relative;overflow:visible;}',
      '.tb-card .menu-dessert-image{border-radius:16px 16px 0 0;}',
      '.tb-card .menu-dessert-name{padding:.6rem .55rem .7rem;}',
      // 首次品尝的年月：盖在图片右下角，用的就是图鉴里「热销产品」那枚花边章（样式在 collection-redesign.css 的 .mc-stamp.tb-stamp）。
      // 盖章：每次打开手册，卡片滑进视野时章从上面落下来、压一下、回弹。
      '.tb-stamp.tb-wait{opacity:0;}',
      '.tb-stamp.tb-in{animation:tbStampDown .46s cubic-bezier(.2,.9,.3,1.2) both;}',
      '@keyframes tbStampDown{0%{opacity:0;transform:rotate(-32deg) scale(2.5);}55%{opacity:1;transform:rotate(-11deg) scale(.88);}',
      '76%{transform:rotate(-15.5deg) scale(1.07);}100%{opacity:1;transform:rotate(-14deg) scale(1);}}',
      '@media (prefers-reduced-motion:reduce){.tb-stamp.tb-wait{opacity:1;}.tb-stamp.tb-in{animation:none;}}',
      '@media (min-width:640px){.tb-grid{grid-template-columns:repeat(4,minmax(0,1fr));}}'
    ].join('');
    document.head.appendChild(style);
  };

  var norm = function (value) {
    return String(value || '').toLowerCase().replace(/[\s·・,，.。:：;；!！?？'"“”‘’()（）\[\]【】\-_/|+&]/g, '');
  };
  var sameDessert = function (a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    // 一个包含另一个（订单名多带了规格之类）；太短的不这样比，免得「巴斯克」对上所有巴斯克。
    var short = a.length < b.length ? a : b, long = a.length < b.length ? b : a;
    return short.length >= 5 && long.indexOf(short) !== -1;
  };

  // groups: [{ title, items: [{ name, nameEn, image }] }]（已按当前语言取好 title；name / nameEn 都拿来对名字）
  // helpers: { lang, escapeHtml, formatOrderDate, itemName(item) -> 当前语言下的显示名 }
  var build = function (orders, groups) {
    var flat = [];
    (groups || []).forEach(function (group) {
      (group.items || []).forEach(function (item) {
        flat.push({ item: item, keys: [norm(item.name), norm(item.nameEn)].filter(Boolean), first: 0, firstRaw: '', times: 0 });
      });
    });
    var days = [];
    (orders || []).filter(function (order) {
      return String(order.status || '') === 'completed' && order.transfer_status !== 'transferred';
    }).forEach(function (order) {
      var raw = order.created_at || order.createdAt || '';
      var ms = Date.parse(String(raw).replace(' ', 'T')) || 0;
      var hits = [];
      (Array.isArray(order.items) ? order.items : []).forEach(function (line) {
        var key = norm(line.title || line.name);
        var entry = null;
        // 先找一字不差的，再退到包含关系。
        flat.some(function (e) { if (e.keys.indexOf(key) !== -1) { entry = e; return true; } return false; });
        if (!entry) flat.some(function (e) { if (e.keys.some(function (k) { return sameDessert(k, key); })) { entry = e; return true; } return false; });
        if (!entry) return;
        entry.times += Math.max(1, Number(line.quantity) || 1);
        if (!entry.first || ms < entry.first) { entry.first = ms; entry.firstRaw = raw; }
        if (hits.indexOf(entry) === -1) hits.push(entry);
      });
      if (hits.length) days.push({ ms: ms, raw: raw, entries: hits });
    });
    days.sort(function (a, b) { return b.ms - a.ms; });
    return { flat: flat, days: days };
  };

  // 手册画出来以后给章排上「盖下去」：进了视野才盖，同时进来的一个接一个。
  var armStamps = function () {
    var stamps = document.querySelectorAll('.tb-stamp.tb-wait');
    if (!stamps.length) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var land = function (el, delay) {
      el.style.animationDelay = delay + 'ms';
      el.classList.remove('tb-wait');
      el.classList.add('tb-in');
    };
    if (reduce || !('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(stamps, function (el) { el.classList.remove('tb-wait'); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      var order = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        land(entry.target, 120 + order * 110);
        order += 1;
      });
    }, { threshold: 0.6 });
    Array.prototype.forEach.call(stamps, function (el) { observer.observe(el); });
  };

  // —— 图鉴里的小勾 ——
  // 登录用户吃过的款，在图鉴卡片（assets/collection-redesign.js 画的 .mc-card）右上角打一个小勾。
  // 订单从后台取一次（已完成的甜品订单），没登录、取不到就什么都不显示。
  var API = 'https://admin.makkiemua.com';
  var eatenKeys = null, eatenLoading = null;
  var readAuth = function () {
    try { return JSON.parse(localStorage.getItem('makkie.web.auth') || 'null'); } catch (error) { return null; }
  };
  var keysFromOrders = function (orders) {
    var keys = [];
    (orders || []).forEach(function (order) {
      if (String(order.status || '') !== 'completed' || order.transfer_status === 'transferred') return;
      (Array.isArray(order.items) ? order.items : []).forEach(function (line) {
        var key = norm(line.title || line.name);
        if (key && keys.indexOf(key) === -1) keys.push(key);
      });
    });
    return keys;
  };
  var loadEaten = function () {
    if (eatenKeys) return Promise.resolve(eatenKeys);
    if (eatenLoading) return eatenLoading;
    var auth = readAuth();
    if (!auth || !auth.user || !auth.user.id || typeof fetch !== 'function') return Promise.resolve([]);
    eatenLoading = fetch(API + '/api/orders/user/' + encodeURIComponent(auth.user.id), {
      credentials: 'include',
      headers: auth.token ? { authorization: 'Bearer ' + auth.token } : {}
    }).then(function (response) { return response.ok ? response.json() : null; })
      .then(function (payload) {
        var data = payload && (payload.data !== undefined ? payload.data : payload);
        eatenKeys = keysFromOrders(data && data.orders);
        return eatenKeys;
      })
      .catch(function () { eatenLoading = null; return []; });
    return eatenLoading;
  };
  var TICK = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '
    + 'aria-hidden="true"><path d="M2.2 6.4 4.9 9 9.8 3.4"/></svg>';
  var tickCards = function (keys) {
    var en = document.documentElement.lang && document.documentElement.lang.toLowerCase().indexOf('en') === 0;
    Array.prototype.forEach.call(document.querySelectorAll('.mc-card[data-mc-names]'), function (cardEl) {
      var names = cardEl.getAttribute('data-mc-names').split('|').map(norm).filter(Boolean);
      var eaten = keys.some(function (key) {
        return names.indexOf(key) !== -1 || names.some(function (name) { return sameDessert(name, key); });
      });
      var frame = cardEl.querySelector('.mc-polaroid'), old = cardEl.querySelector('.mc-eaten');
      if (!eaten || !frame) { if (old) old.parentNode.removeChild(old); return; }
      if (old) return;
      var tick = document.createElement('span');
      tick.className = 'mc-eaten';
      tick.setAttribute('role', 'img');
      tick.setAttribute('aria-label', en ? 'Tried' : '吃过');
      tick.title = en ? 'Tried' : '吃过';
      tick.innerHTML = TICK;
      frame.appendChild(tick);
    });
  };
  var markCollection = function () {
    if (!document.querySelector('.mc-card[data-mc-names]')) return;
    loadEaten().then(function (keys) { if (keys.length) tickCards(keys); });
  };
  if (typeof document !== 'undefined' && document.addEventListener) {
    // 图鉴画好、换语言重画、登录状态变了以后都重新打一遍。
    var queued = 0;
    var queue = function () { clearTimeout(queued); queued = setTimeout(markCollection, 80); };
    var watch = function () {
      Array.prototype.forEach.call(document.querySelectorAll('[data-collection-redesign-content]'), function (host) {
        if (host.__tbWatched || typeof MutationObserver !== 'function') return;
        host.__tbWatched = true;
        new MutationObserver(function (records) {
          // 自己加的小勾不算
          if (records.some(function (r) { return !(r.target.closest && r.target.closest('.mc-polaroid')); })) queue();
        }).observe(host, { childList: true, subtree: true });
      });
      queue();
    };
    document.addEventListener('makkie:collectionready', watch);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  }

  root.MakkieTastingBook = {
    // 登录、退出或订单有变化后调：丢掉缓存重新取，重新打勾。
    refreshCollectionTicks: function () { eatenKeys = null; eatenLoading = null; markCollection(); },
    // 页面自己已经取到订单时直接给过来，不用再请求一次；退出登录时给空数组，小勾全部拿掉。
    useOrders: function (orders) { eatenKeys = keysFromOrders(orders); eatenLoading = null; tickCards(eatenKeys); },
    // 「我的」主界面入口上显示的进度：{ done, total }
    progress: function (orders, groups) {
      var data = build(orders, groups);
      return { done: data.flat.filter(function (e) { return e.times > 0; }).length, total: data.flat.length };
    },
    entryLabel: function (lang) { return COPY[lang === 'en' ? 'en' : 'zh'].entry; },
    render: function (orders, groups, helpers) {
      injectStyle();
      var lang = helpers.lang === 'en' ? 'en' : 'zh';
      var text = COPY[lang], esc = helpers.escapeHtml;
      var data = build(orders, groups);
      var byItem = function (item) { return data.flat.filter(function (e) { return e.item === item; })[0]; };
      var label = function (item) { return (lang === 'en' && item.nameEn) ? item.nameEn : item.name; };
      var done = data.flat.filter(function (e) { return e.times > 0; }).length, total = data.flat.length;

      // 小圆章：只写首次品尝的年份和月份。
      var MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      var stamp = function (raw) {
        var parts = String(helpers.formatOrderDate(raw) || '').split('/');
        var year = parts[0], month = Number(parts[1]);
        if (!year || !month) return '';
        var title = text.first + ' ' + year + '/' + month;
        return '<span class="mc-stamp tb-stamp tb-wait' + (lang === 'en' ? ' is-en' : '') + '" style="color:#5a3626" title="' + esc(title) + '" aria-label="' + esc(title) + '"><small>'
          + esc(year) + '</small><b>' + esc(lang === 'en' ? MONTHS[month - 1] : month + '月') + '</b></span>';
      };

      var sections = (groups || []).map(function (group) {
        var got = 0;
        var cards = (group.items || []).map(function (item) {
          var entry = byItem(item), open = entry && entry.times > 0;
          // 只列吃过的；没吃过的不显示，只算进分类的总数里。
          if (!open) return '';
          got += 1;
          return '<article class="menu-dessert-card tb-card">'
            + '<div class="menu-dessert-media"><img class="menu-dessert-image" src="' + esc(item.image || '') + '" alt="" loading="lazy">'
            + stamp(entry.firstRaw) + '</div>'
            + '<div class="menu-dessert-name">' + esc(label(item)) + '</div></article>';
        }).join('');
        return '<section class="tb-group"><div class="tb-group-title"><strong>' + esc(group.title || '') + '</strong><span>'
          + got + ' / ' + (group.items || []).length + '</span></div>' + (cards ? '<div class="tb-grid">' + cards + '</div>' : '') + '</section>';
      }).join('');

      // 这里只返回 HTML；等页面把它放进去以后再排盖章。
      setTimeout(armStamps, 0);
      return '<div class="tb-root">'
        + '<div class="tb-sum"><div class="tb-sum-row"><span>' + esc(text.unlocked) + '</span><strong>' + done + ' / ' + total + '</strong></div>'
        + '<div class="tb-bar"><i style="width:' + (total ? Math.round(done / total * 100) : 0) + '%"></i></div>'
        + (done ? '' : '<div class="tb-empty">' + esc(text.none) + '</div>') + '</div>'
        + sections
        + '</div>';
    }
  };
}(typeof window !== 'undefined' ? window : this));
