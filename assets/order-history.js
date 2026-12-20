// 「历史订单」列表：首页和下单页共用。
// 每张订单默认收成一行摘要（日期、取货号、状态、金额、几样商品；没付款的才另标「未付款」），点开才看明细；
// 同一期团购的订单归在一个标题下。历史订单已经取完或取消，不再显示地址和地图按钮。
// 状态标签沿用各页已有的 .my-order-status / .my-order-num-badge 样式。
(function (root) {
  'use strict';

  var COPY = {
    zh: { round: '团购', items: function (n) { return n + ' 件'; }, paid: '已付款', unpaid: '未付款', pickup: '取货',
      subtotal: '小计', deposit: '余额抵扣', due: '应付', reason: '取消原因：', other: '更早的订单', transferred: '已转单' },
    en: { round: 'Order round', items: function (n) { return n + (n === 1 ? ' item' : ' items'); }, paid: 'Paid', unpaid: 'Unpaid',
      pickup: 'Pickup', subtotal: 'Subtotal', deposit: 'Balance used', due: 'Amount due', reason: 'Cancelled: ',
      other: 'Earlier orders', transferred: 'Transferred' }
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
      '.oh-meta b{color:#5f4c3d;font-weight:700;}'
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

    return '<details class="oh-card' + (cancelled ? ' is-cancelled' : '') + '" data-order-read="' + esc(order.id) + '">'
      + '<summary class="oh-sum">' + (unread ? '<span class="oh-dot" aria-hidden="true"></span>' : '')
      + '<span class="oh-date">' + esc(h.formatOrderDate(order.created_at || order.createdAt)) + '</span>'
      + '<span class="oh-total">' + esc(totalText) + '</span>'
      + '<span class="oh-tags"><span class="my-order-num-badge">' + esc(num) + '</span>'
      + '<span class="my-order-status my-order-status--' + esc(info.status) + '">' + esc(transferred ? text.transferred : info.label) + '</span>'
      // 已付款不再单独标：「已完成」已经说明付过了。只有没付款这种例外才多标一个。
      + (cancelled || paid ? '' : '<span class="oh-pay">' + esc(text.unpaid) + '</span>')
      + '</span><span class="oh-count">' + esc(text.items(count)) + '</span></summary>'
      + '<div class="oh-body">' + lines + (meta.length ? '<div class="oh-meta">' + meta.join('') + '</div>' : '') + '</div></details>';
  };

  // 团购期：group_id / weekly_order_number 是 YYYYMMDD；没有的归到「更早的订单」。
  var roundOf = function (order) {
    var raw = String(order.group_id || order.groupId || order.weekly_order_number || order.weeklyOrderNumber || '');
    var match = raw.match(/^(\d{4})(\d{2})(\d{2})$/);
    return match ? { key: raw, label: match[1] + '/' + match[2] + '/' + match[3] } : { key: '', label: '' };
  };

  root.MakkieOrderHistory = {
    // extraHtml：排在最前面的其他卡片（例如首页的蛋糕订单），原样放进去。
    render: function (orders, helpers, extraHtml) {
      injectStyle();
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
      groups.sort(function (a, b) { return a.round.key < b.round.key ? 1 : (a.round.key > b.round.key ? -1 : 0); });
      return '<div class="my-orders-list">' + (extraHtml || '') + groups.map(function (group) {
        var title = group.round.key ? text.round + ' ' + group.round.label : text.other;
        return '<section class="oh-group"><div class="oh-group-title"><strong>' + helpers.escapeHtml(title) + '</strong><span>'
          + helpers.escapeHtml(helpers.formatMoney(group.total)) + '</span></div>'
          + group.orders.map(function (order) { return card(order, helpers); }).join('') + '</section>';
      }).join('') + '</div>';
    }
  };
}(typeof window !== 'undefined' ? window : this));
