(function () {
  'use strict';

  const MEASUREMENT_ID = 'G-TTK9YKP3GT';
  const CURRENCY = 'USD';
  const viewedLists = new Set();

  if (window.MakkieAnalytics) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () {
    window.dataLayer.push(arguments);
  };

  // 本地预览不算进正式数据：localhost / 127.0.0.1 / file 打开时不加载 GA，事件只留在 dataLayer 里方便核对。
  // 需要在本地真发一次时加 ?ga_debug=1。
  const host = location.hostname;
  const isLocal = location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1'
    || host === '[::1]' || /\.(local|localhost|test)$/.test(host);
  const enabled = !isLocal || /(?:^|[?&])ga_debug=1(?:&|$)/.test(location.search);

  if (enabled && !document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}"]`)) {
    const googleTag = document.createElement('script');
    googleTag.async = true;
    googleTag.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    googleTag.dataset.makkieAnalytics = 'true';
    document.head.appendChild(googleTag);
  }

  window.gtag('js', new Date());
  window.gtag('config', MEASUREMENT_ID);

  function money(value) {
    const amount = Number(value);
    return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0;
  }

  function itemPrice(item) {
    if (!item) return 0;
    if (Number.isFinite(Number(item.unitPrice))) return money(item.unitPrice);
    if (Number.isFinite(Number(item.unit_price))) return money(item.unit_price);
    if (Number.isFinite(Number(item.price))) return money(item.price);
    const match = String(item.price || item.price_text || '').match(/[\d.]+/);
    return match ? money(match[0]) : 0;
  }

  function normalizeItem(item, quantityOverride) {
    const quantity = Math.max(1, Number(quantityOverride ?? (item && item.quantity)) || 1);
    const itemId = item && (item.productId || item.product_id || item.id || item.cake_id || item.slug);
    const itemName = item && (item.title || item.product_name || item.name);
    const normalized = {
      item_id: String(itemId || itemName || 'unknown-item'),
      item_name: String(itemName || itemId || 'Unknown item'),
      price: itemPrice(item),
      quantity
    };
    // analyticsCategory 是后台原始分类（可能为空）；没有它才退回页面上显示的分类，避免把中英文占位词记成两个分类。
    const category = item && ('analyticsCategory' in item
      ? item.analyticsCategory
      : (item.category || item.category_name));
    const variant = item && (item.variant || item.flavor);
    if (category) normalized.item_category = String(category);
    if (variant) normalized.item_variant = String(variant);
    return normalized;
  }

  function normalizeItems(items) {
    return (Array.isArray(items) ? items : []).map((item) => normalizeItem(item));
  }

  function itemsValue(items) {
    return normalizeItems(items).reduce((sum, item) => sum + item.price * item.quantity, 0);
  }

  function send(name, parameters) {
    window.gtag('event', name, parameters || {});
  }

  // 下单档期：'weekly' 或 'holiday-2026'。带在所有电商事件上，报表里能把节日单和周单分开。
  const context = { order_window: 'weekly' };
  function setContext(next) {
    if (next && next.order_window) context.order_window = String(next.order_window);
  }
  function listName() {
    return context.order_window === 'weekly' ? 'Weekly menu' : 'Holiday menu';
  }
  function withWindow(parameters) {
    return { ...parameters, order_window: context.order_window };
  }

  function orderTransactionId(order) {
    const source = order || {};
    return source.transaction_id || source.order_number || source.order_no
      || source.orderNumber || source.orderId || source.order_id || source.uuid || source.id || '';
  }

  let currentUserId = '';
  function setUser(userId) {
    const id = userId == null ? '' : String(userId);
    if (!id || id === currentUserId) return;
    currentUserId = id;
    window.gtag('config', MEASUREMENT_ID, { user_id: id, send_page_view: false });
  }

  function login(method, auth) {
    const user = auth && auth.user;
    if (user && user.id != null) setUser(user.id);
    send('login', { method: String(method || 'unknown') });
  }

  // 取消订单：冲掉下单时记的那笔 purchase。
  function refund(order) {
    const transactionId = orderTransactionId(order);
    if (!transactionId) return;
    const storageKey = `makkie.ga.refund.${transactionId}`;
    try {
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, '1');
    } catch (error) {}
    const total = Number((order || {}).total_amount ?? (order || {}).totalAmount);
    const parameters = { transaction_id: String(transactionId), currency: CURRENCY };
    if (Number.isFinite(total)) parameters.value = money(total);
    send('refund', withWindow(parameters));
  }

  function cartChange(product, delta) {
    const quantity = Math.abs(Number(delta) || 0);
    if (!product || !quantity) return;
    const item = normalizeItem(product, quantity);
    send(delta > 0 ? 'add_to_cart' : 'remove_from_cart', withWindow({
      currency: CURRENCY,
      value: money(item.price * item.quantity),
      items: [item]
    }));
  }

  function viewItemList(items, listId) {
    const normalized = normalizeItems(items);
    if (!normalized.length) return;
    const itemListId = String(listId || 'weekly_menu');
    const signature = `${itemListId}:${normalized.map((item) => item.item_id).join(',')}`;
    if (viewedLists.has(signature)) return;
    viewedLists.add(signature);
    send('view_item_list', withWindow({
      item_list_id: itemListId,
      item_list_name: listName(),
      items: normalized.map((item, index) => ({ ...item, index }))
    }));
  }

  function beginCheckout(items, pickupLocation) {
    const normalized = normalizeItems(items);
    if (!normalized.length) return;
    const parameters = {
      currency: CURRENCY,
      value: money(itemsValue(items)),
      items: normalized
    };
    if (pickupLocation) parameters.pickup_location = String(pickupLocation);
    send('begin_checkout', withWindow(parameters));
  }

  function purchase(order, items, pickupLocation) {
    const source = order || {};
    const transactionId = orderTransactionId(source);
    if (!transactionId) {
      console.warn('[Makkie Analytics] purchase skipped: missing transaction id');
      return;
    }

    const storageKey = `makkie.ga.purchase.${transactionId}`;
    try {
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, '1');
    } catch (error) {}

    const normalized = normalizeItems(items);
    const backendTotal = Number(source.total_amount ?? source.totalAmount);
    const parameters = {
      transaction_id: String(transactionId),
      currency: CURRENCY,
      value: money(Number.isFinite(backendTotal) ? backendTotal : itemsValue(items)),
      items: normalized
    };
    if (pickupLocation) parameters.pickup_location = String(pickupLocation);
    send('purchase', withWindow(parameters));
  }

  function cakeInquiry(cake, value) {
    if (!cake) return;
    send('generate_lead', {
      currency: CURRENCY,
      value: money(value ?? cake.price),
      lead_source: 'cake_inquiry',
      cake_id: String(cake.id || cake.name || 'cake')
    });
  }

  // 入口点击、蛋糕询单各步、选自提点：按页面上已有的标记统一监听，不用在每处业务代码里再加一行。
  document.addEventListener('click', (event) => {
    const target = event.target && event.target.closest ? event.target : null;
    if (!target) return;
    const promotion = target.closest('.holiday-link') ? 'holiday_preorder'
      : target.closest('[data-cake-entry],[data-mobile-cake-entry]') ? 'cake_inquiry'
      : target.closest('[data-order-entry]') ? 'weekly_order'
      : '';
    if (promotion) {
      send('select_promotion', { promotion_id: promotion, promotion_name: promotion, creative_slot: 'entry' });
      if (promotion === 'cake_inquiry') send('cake_inquiry_start', {});
      return;
    }
    const cakePick = target.closest('[data-cake-pick]');
    if (cakePick) {
      send('cake_select', { cake_id: String(cakePick.getAttribute('data-cake-pick') || '') });
      return;
    }
    const cakeDate = target.closest('[data-cake-date]');
    if (cakeDate && !cakeDate.disabled) {
      send('cake_date_select', { pickup_date: String(cakeDate.getAttribute('data-cake-date') || '') });
      return;
    }
    const pickup = target.closest('.portal-pickup');
    if (pickup && !pickup.disabled && !pickup.classList.contains('is-unavailable')) {
      const title = pickup.querySelector('.portal-pickup-title') || pickup;
      const label = (title.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      send('add_shipping_info', withWindow({ currency: CURRENCY, shipping_tier: label }));
    }
  }, true);

  // 切换中英文：两套页面都会改 body 的 data-lang；页面加载头两秒内的变化是恢复上次的选择，不算切换。
  const startedAt = Date.now();
  const watchLanguage = () => {
    if (!document.body || !window.MutationObserver) return;
    let last = document.body.dataset.lang || '';
    if (last) window.gtag('set', 'user_properties', { site_language: last });
    new MutationObserver(() => {
      const next = document.body.dataset.lang || '';
      if (!next || next === last) return;
      last = next;
      window.gtag('set', 'user_properties', { site_language: next });
      if (Date.now() - startedAt > 2000) send('language_switch', { language: next });
    }).observe(document.body, { attributes: true, attributeFilter: ['data-lang'] });
  };
  if (document.body) watchLanguage();
  else document.addEventListener('DOMContentLoaded', watchLanguage);

  window.MakkieAnalytics = Object.freeze({
    send,
    setContext,
    setUser,
    login,
    refund,
    viewItemList,
    cartChange,
    beginCheckout,
    purchase,
    cakeInquiry
  });
})();
