// 「历史订单」列表：首页和下单页共用。
// 首页先分两个入口「蛋糕订单 / 甜品订单」，点进去才是各自的列表，左上角返回先回到这两个入口；
// 下单页没有蛋糕订单，直接是甜品列表。
// 每个列表默认只显示最近 5 单，点「更多」再多显示 5 单。
// 每张订单默认收成一行摘要（日期、取货号、状态、金额、几样商品；活动单没付款的才另标「未付款」），点开才看明细；
// 同一期团购的订单归在一个标题下。历史订单已经取完或取消，不再显示地址和地图按钮。
// 哪些算「当前订单」也在这里定（isCurrent），首页和下单页都用它。
// 状态标签沿用各页已有的 .my-order-status / .my-order-num-badge 样式。
(function (root) {
  'use strict';

  var COPY = {
    zh: { round: '团购', pickupOn: '自提', items: function (n) { return n + ' 件'; }, paid: '已付款', unpaid: '未付款', pickup: '取货',
      subtotal: '小计', deposit: '余额抵扣', due: '应付', reason: '取消原因：', other: '更早的订单', transferred: '已转单',
      cakeGroup: '蛋糕订单', dessertGroup: '甜品订单', orders: function (n) { return n + ' 单'; }, empty: '还没有订单', more: '更多' },
    en: { round: 'Order group date', pickupOn: 'Pickup', items: function (n) { return n + (n === 1 ? ' item' : ' items'); }, paid: 'Paid', unpaid: 'Unpaid',
      pickup: 'Pickup', subtotal: 'Subtotal', deposit: 'Balance used', due: 'Amount due', reason: 'Cancelled: ',
      other: 'Earlier orders', transferred: 'Transferred',
      cakeGroup: 'Cake Orders', dessertGroup: 'Dessert Orders',
      orders: function (n) { return n + (n === 1 ? ' order' : ' orders'); }, empty: 'No orders yet', more: 'More' }
  };

  var styled = false;
  var injectStyle = function () {
    if (styled) return;
    styled = true;
    var style = document.createElement('style');
    style.textContent = [
      '.oh-group{margin:0 0 1.1rem;}',
      '.oh-group-title{display:flex;align-items:baseline;justify-content:space-between;gap:.75rem;margin:0 .15rem .5rem;',
      'font-size:12px;letter-spacing:.06em;color:#9a7d65;}',
      '.oh-group-title strong{font-size:13px;letter-spacing:.02em;color:#5f4c3d;font-weight:700;}',
      '.oh-card{position:relative;border-radius:18px;border:1px solid rgba(124,101,97,.12);background:rgba(124,101,97,.04);',
      'margin-bottom:.5rem;overflow:hidden;}',
      '.oh-card.is-cancelled{opacity:.72;}',
      '.oh-sum{list-style:none;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.35rem .75rem;align-items:center;',
      'padding:.8rem 2.4rem .8rem 1rem;cursor:pointer;}',
      '.oh-sum::-webkit-details-marker{display:none;}',
      '.oh-sum::after{content:"";position:absolute;right:1rem;top:1.35rem;width:8px;height:8px;border-right:2px solid #9a7d65;',
      'border-bottom:2px solid #9a7d65;transform:rotate(45deg);transition:transform .18s ease;}',
      '.oh-card[open] > .oh-sum::after{transform:rotate(-135deg);top:1.55rem;}',
      '.oh-date{font-size:15px;font-weight:800;color:#2d1f0f;}',
      '.oh-total{font-size:15px;font-weight:800;color:#2d1f0f;text-align:right;}',
      '.oh-tags{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;min-width:0;}',
      '.oh-pay{padding:.25rem .6rem;border-radius:999px;font-size:11px;font-weight:800;background:rgba(165,116,74,.14);color:#8a5a1f;}',
      '.oh-pay.is-paid{background:rgba(90,124,97,.16);color:#33513b;}',
      '.oh-count{font-size:12px;color:#8a7467;text-align:right;white-space:nowrap;}',
      '.oh-dot{position:absolute;left:.4rem;top:1.15rem;width:7px;height:7px;border-radius:50%;background:#c0492f;}',
      '.oh-body{padding:.1rem 1rem .9rem;border-top:1px solid rgba(124,101,97,.1);}',
      '.oh-line{display:flex;justify-content:space-between;gap:1rem;padding:.4rem 0;font-size:14px;color:#4f423b;}',
      '.oh-line strong{color:#2d1f0f;white-space:nowrap;}',
      '.oh-meta{margin-top:.45rem;padding-top:.55rem;border-top:1px dashed rgba(124,101,97,.18);font-size:13px;line-height:1.7;color:#8a7467;}',
      '.oh-meta b{color:#5f4c3d;font-weight:700;}',
      '.oh-root [hidden]{display:none!important;}',
      '.oh-tiles{display:grid;gap:.6rem;}',
      '.oh-tile{position:relative;display:flex;align-items:center;justify-content:space-between;gap:1rem;width:100%;',
      'padding:1.05rem 2.6rem 1.05rem 1.1rem;border-radius:18px;border:1px solid rgba(124,101,97,.12);background:rgba(124,101,97,.04);',
      'font:inherit;text-align:left;color:#2d1f0f;cursor:pointer;-webkit-tap-highlight-color:transparent;}',
      '.oh-tile:hover{background:rgba(124,101,97,.08);}',
      '.oh-tile::after{content:"";position:absolute;right:1.15rem;top:50%;width:8px;height:8px;margin-top:-5px;',
      'border-right:2px solid #9a7d65;border-top:2px solid #9a7d65;transform:rotate(45deg);}',
      '.oh-tile-name{font-size:16px;font-weight:800;}',
      '.oh-tile-count{font-size:13px;color:#8a7467;white-space:nowrap;}',
      '.oh-tile .oh-dot{left:.45rem;top:50%;margin-top:-3.5px;}',
      '.oh-panel-title{margin:0 .15rem .7rem;font-size:15px;font-weight:800;color:#2d1f0f;}',
      '.oh-more{display:block;width:100%;margin-top:.2rem;padding:.75rem 1rem;border-radius:999px;border:1px solid rgba(124,101,97,.2);',
      'background:transparent;font:inherit;font-size:14px;font-weight:700;color:#5f4c3d;cursor:pointer;-webkit-tap-highlight-color:transparent;}',
      '.oh-more:hover{background:rgba(124,101,97,.06);}',
      '.oh-cake-name{min-width:0;font-size:13px;color:#5f4c3d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
    ].join('');
    document.head.appendChild(style);
  };

  // helpers: { lang, escapeHtml, formatMoney, formatOrderDate, statusInfo(order), localizePickupTime, isUnread(order), isThisWeek? }
  var card = function (order, h) {
    var text = COPY[h.lang === 'en' ? 'en' : 'zh'], esc = h.escapeHtml;
    var info = h.statusInfo(order);
    var transferred = order.transfer_status === 'transferred';
    var cancelled = info.status === 'cancelled';
    var paid = String(order.payment_status || order.paymentStatus || 'non_paid') === 'paid';
    var num = order.groupOrderNumberText || (order.orderNumber ? String(order.orderNumber) : String(order.id));
    var gross = Math.max(0, Number(order.total_amount) || 0);
    var deposit = Math.max(0, Number(order.deposit_applied != null ? order.deposit_applied : order.depositApplied) || 0);
    var dueRaw = order.amount_due != null ? order.amount_due : order.amountDue;
    var due = dueRaw == null ? gross : Math.max(0, Number(dueRaw) || 0);
    var totalText = deposit > 0 ? h.formatMoney(due) : ((order.total && order.total.text) || h.formatMoney(gross));
    var items = Array.isArray(order.items) ? order.items : [];
    var count = items.reduce(function (sum, item) { return sum + (Number(item.quantity) || 0); }, 0);
    var pickup = order.pickup || {};
    var unread = h.isUnread ? h.isUnread(order) : false;
    var reason = String(order.cancel_reason || order.cancelReason || '');

    var lines = items.map(function (item) {
      return '<div class="oh-line"><span>' + esc(item.title || '') + ' × ' + esc(item.quantity || 0) + '</span><strong>'
        + esc(item.subtotalText || h.formatMoney(item.subtotal || 0)) + '</strong></div>';
    }).join('');
    var meta = [];
    if (pickup.name || pickup.time) {
      meta.push('<div><b>' + esc(text.pickup) + '</b> ' + esc([pickup.name, pickup.time ? h.localizePickupTime(pickup.time) : '']
        .filter(Boolean).join(' · ')) + '</div>');
    }
    if (deposit > 0) {
      meta.push('<div><b>' + esc(text.subtotal) + '</b> ' + esc(h.formatMoney(gross)) + ' · <b>' + esc(text.deposit) + '</b> −'
        + esc(h.formatMoney(deposit)) + ' · <b>' + esc(text.due) + '</b> ' + esc(h.formatMoney(due)) + '</div>');
    }
    if (cancelled && reason) meta.push('<div>' + esc(text.reason + reason) + '</div>');

    return '<details class="oh-card' + (cancelled ? ' is-cancelled' : '') + '" data-oh-item data-order-read="' + esc(order.id) + '">'
      + '<summary class="oh-sum">' + (unread ? '<span class="oh-dot" aria-hidden="true"></span>' : '')
      + '<span class="oh-date">' + esc(h.formatOrderDate(order.created_at || order.createdAt)) + '</span>'
      + '<span class="oh-total">' + esc(totalText) + '</span>'
      + '<span class="oh-tags"><span class="my-order-num-badge">' + esc(num) + '</span>'
      + '<span class="my-order-status my-order-status--' + esc(info.status) + '">' + esc(transferred ? text.transferred : info.label) + '</span>'
      // 付没付款看订单状态就知道（待付款 / 已付款 / 已完成），只有活动单说不出来，没付款才多标一个。
      + (paid || info.status !== 'activity' ? '' : '<span class="oh-pay">' + esc(text.unpaid) + '</span>')
      + '</span><span class="oh-count">' + esc(text.items(count)) + '</span></summary>'
      + '<div class="oh-body">' + lines + (meta.length ? '<div class="oh-meta">' + meta.join('') + '</div>' : '') + '</div></details>';
  };

  // 自提日 YYYY-MM-DD：自提时间开头就是日期；老订单只写「周六 12:30」的没有，返回空。
  var pickupDateOf = function (order) {
    var o = order || {}, pickup = o.pickup || {};
    var match = [pickup.time, o.pickup_time, o.manual_stats_date || o.manualStatsDate].map(function (value) {
      return String(value || '').trim().match(/^\d{4}-\d{2}-\d{2}/);
    }).filter(Boolean)[0];
    return match ? match[0] : '';
  };

  // 后端时间没写时区的是 UTC。
  var utcMs = function (value) {
    var text = String(value || '').trim().replace(' ', 'T');
    if (!text) return NaN;
    return Date.parse(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text) ? text : text + 'Z');
  };
  // 美西的今天，YYYY-MM-DD。只比日期，不拿 24 小时去加，换夏令时也不会差一天。
  var laToday = function (now) {
    var parts = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(now)).forEach(function (part) { parts[part.type] = part.value; });
    return parts.year + '-' + parts.month + '-' + parts.day;
  };

  // 甜品订单算不算「当前订单」（首页和下单页共用这一条规则）：
  //   没完成、没取消的一直算，自提日 + 2 天过完（美西零点）才归历史；
  //   完成或取消后再留 12 小时，和蛋糕订单一样，但不超过上面那个期限；
  //   认不出自提日的老订单，沿用原来的「下单 12 小时内」。
  var HOLD_DAYS = 2, HOLD_MS = 12 * 60 * 60 * 1000;
  var isCurrent = function (order, nowMs) {
    var now = nowMs == null ? Date.now() : nowMs;
    var date = pickupDateOf(order);
    var createdMs = utcMs(order && (order.created_at || order.createdAt));
    if (!date) return isFinite(createdMs) && now < createdMs + HOLD_MS;
    var last = new Date(Date.parse(date + 'T00:00:00Z') + HOLD_DAYS * 86400000).toISOString().slice(0, 10);
    if (laToday(now) > last) return false;
    var status = String(order.status || 'pending');
    if (status !== 'cancelled' && status !== 'completed') return true;
    var endedMs = utcMs((status === 'cancelled' && (order.cancelled_at || order.cancelledAt)) || order.updated_at || order.updatedAt);
    return isFinite(endedMs) && now < endedMs + HOLD_MS;
  };

  // 团购期：group_id / weekly_order_number 是 YYYYMMDD。单独加的手动订单没有团购期，按自提日期归组；
  // 两样都没有的才归到「更早的订单」。sort 只管先后，key 分组（自提日和团购期同一天也不会混在一起）。
  var roundOf = function (order) {
    var raw = String(order.group_id || order.groupId || order.weekly_order_number || order.weeklyOrderNumber || '');
    var match = raw.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (match) return { key: raw, sort: raw, label: match[1] + '/' + match[2] + '/' + match[3] };
    var date = pickupDateOf(order);
    return date ? { key: 'pickup-' + date, sort: date.replace(/-/g, ''), label: date.replace(/-/g, '/'), pickup: true }
      : { key: '', sort: '', label: '' };
  };

  // 蛋糕订单：和甜品同一种收起的摘要卡。item 由页面整理好：
  // { id, date, total, status, label, name, flavor, pickup, pickupLabel, reason, note }
  var cakeCard = function (item, h) {
    var text = COPY[h.lang === 'en' ? 'en' : 'zh'], esc = h.escapeHtml;
    var cancelled = item.status === 'cancelled';
    var meta = [];
    if (item.pickup) meta.push('<div><b>' + esc(item.pickupLabel || text.pickup) + '</b> ' + esc(item.pickup) + '</div>');
    if (cancelled && item.reason) meta.push('<div>' + esc(text.reason + item.reason) + '</div>');
    if (item.note) meta.push('<div>' + esc(item.note) + '</div>');
    return '<details class="oh-card' + (cancelled ? ' is-cancelled' : '') + '" data-oh-item>'
      + '<summary class="oh-sum"><span class="oh-date">' + esc(item.date || '') + '</span>'
      + '<span class="oh-total">' + esc(item.total || '') + '</span>'
      + '<span class="oh-tags"><span class="my-order-status my-order-status--' + esc(item.status) + '">' + esc(item.label || '') + '</span>'
      + '<span class="oh-cake-name">' + esc(item.name || '') + '</span></span><span class="oh-count"></span></summary>'
      + '<div class="oh-body"><div class="oh-line"><span>' + esc(item.name || '') + '</span><strong>' + esc(item.total || '') + '</strong></div>'
      + (item.flavor ? '<div class="oh-line"><span>' + esc(item.flavor) + '</span></div>' : '')
      + (meta.length ? '<div class="oh-meta">' + meta.join('') + '</div>' : '') + '</div></details>';
  };

  // 当前点进了哪一类：'' = 还在两个入口那一层。页面重画列表时照这个值画，所以不会被刷回入口。
  var kind = '';
  // 每个列表现在显示到第几单；进历史订单时回到 5。
  var PAGE = 5;
  var limits = { cake: PAGE, dessert: PAGE };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var apply = function () {
    each(document.querySelectorAll('[data-oh-root]'), function (el) {
      var tiles = el.querySelector('[data-oh-tiles]');
      if (tiles) tiles.hidden = !!kind;
      each(el.querySelectorAll('[data-oh-panel]'), function (panel) {
        var key = panel.getAttribute('data-oh-panel');
        if (tiles) panel.hidden = key !== kind;
        var items = panel.querySelectorAll('[data-oh-item]');
        each(items, function (item, index) { item.hidden = index >= limits[key]; });
        // 一期里的订单都还没显示出来，这一期的标题也先不显示。
        each(panel.querySelectorAll('.oh-group'), function (group) {
          group.hidden = !group.querySelector('[data-oh-item]:not([hidden])');
        });
        var more = panel.querySelector('[data-oh-more]');
        if (more) more.hidden = items.length <= limits[key];
      });
    });
  };
  if (typeof document !== 'undefined' && document.addEventListener) {
    // 捕获阶段：赶在页面自己的点击处理之前，把「返回」先拦成回到两个入口。
    document.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var tile = target.closest('[data-oh-kind]');
      if (tile) { kind = tile.getAttribute('data-oh-kind'); apply(); return; }
      var more = target.closest('[data-oh-more]');
      if (more) { limits[more.getAttribute('data-oh-more')] += PAGE; apply(); return; }
      if (target.closest('[data-profile-view="history"]')) { kind = ''; limits = { cake: PAGE, dessert: PAGE }; return; }
      if (kind && target.closest('.profile-history-back') && document.querySelector('[data-oh-tiles]')) {
        kind = '';
        apply();
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
  }

  var dessertList = function (orders, helpers) {
    var text = COPY[helpers.lang === 'en' ? 'en' : 'zh'];
    var groups = [], byKey = {};
    (orders || []).forEach(function (order) {
      var round = roundOf(order);
      if (!byKey[round.key]) {
        byKey[round.key] = { round: round, orders: [], total: 0 };
        groups.push(byKey[round.key]);
      }
      byKey[round.key].orders.push(order);
      if (helpers.statusInfo(order).status !== 'cancelled') byKey[round.key].total += Math.max(0, Number(order.total_amount) || 0);
    });
    groups.sort(function (a, b) { return a.round.sort < b.round.sort ? 1 : (a.round.sort > b.round.sort ? -1 : 0); });
    return groups.map(function (group) {
      var title = group.round.key ? (group.round.pickup ? text.pickupOn : text.round) + ' ' + group.round.label : text.other;
      return '<section class="oh-group"><div class="oh-group-title"><strong>' + helpers.escapeHtml(title) + '</strong><span>'
        + helpers.escapeHtml(helpers.formatMoney(group.total)) + '</span></div>'
        + group.orders.map(function (order) { return card(order, helpers); }).join('') + '</section>';
    }).join('');
  };

  // 按当前显示到第几单，把后面的卡片和整期都没显示的标题先标成 hidden（和 apply() 同一条规则，这里是画的时候就标好）。
  var clip = function (html, key) {
    var seen = 0;
    html = html.replace(/ data-oh-item/g, function (match) { seen += 1; return match + (seen > limits[key] ? ' hidden' : ''); });
    html = html.replace(/<section class="oh-group">([\s\S]*?)<\/section>/g, function (whole, inner) {
      var total = (inner.match(/ data-oh-item/g) || []).length, hidden = (inner.match(/ data-oh-item hidden/g) || []).length;
      return total && total === hidden ? whole.replace('<section class="oh-group">', '<section class="oh-group" hidden>') : whole;
    });
    return { html: html, count: seen };
  };

  root.MakkieOrderHistory = {
    isCurrent: isCurrent,
    // cakes：蛋糕订单的摘要（见 cakeCard）。传了（哪怕是空数组）就先显示「蛋糕订单 / 甜品订单」两个入口；
    // 不传就直接是甜品列表。
    render: function (orders, helpers, cakes) {
      injectStyle();
      var text = COPY[helpers.lang === 'en' ? 'en' : 'zh'], esc = helpers.escapeHtml;
      var list = orders || [];
      var twoLevel = Array.isArray(cakes);
      var empty = '<div class="empty compact">' + esc(text.empty) + '</div>';
      var panel = function (key, name, html) {
        var body = clip(html, key);
        return '<div data-oh-panel="' + key + '"' + (!twoLevel || kind === key ? '' : ' hidden') + '>'
          + (twoLevel ? '<div class="oh-panel-title">' + esc(name) + '</div>' : '') + (body.html || empty)
          + '<button class="oh-more" type="button" data-oh-more="' + key + '"' + (body.count > limits[key] ? '' : ' hidden') + '>'
          + esc(text.more) + '</button></div>';
      };
      if (!twoLevel) {
        return '<div class="my-orders-list oh-root" data-oh-root>' + panel('dessert', text.dessertGroup, dessertList(list, helpers)) + '</div>';
      }
      var unread = helpers.isUnread ? list.some(function (order) { return helpers.isUnread(order); }) : false;
      var tile = function (key, name, count, dot) {
        return '<button class="oh-tile" type="button" data-oh-kind="' + key + '">'
          + (dot ? '<span class="oh-dot" aria-hidden="true"></span>' : '')
          + '<span class="oh-tile-name">' + esc(name) + '</span><span class="oh-tile-count">' + esc(text.orders(count)) + '</span></button>';
      };
      return '<div class="my-orders-list oh-root" data-oh-root>'
        + '<div class="oh-tiles" data-oh-tiles' + (kind ? ' hidden' : '') + '>'
        + tile('cake', text.cakeGroup, cakes.length, false) + tile('dessert', text.dessertGroup, list.length, unread) + '</div>'
        + panel('cake', text.cakeGroup, cakes.map(function (item) { return cakeCard(item, helpers); }).join(''))
        + panel('dessert', text.dessertGroup, dessertList(list, helpers)) + '</div>';
    }
  };
}(typeof window !== 'undefined' ? window : this));
