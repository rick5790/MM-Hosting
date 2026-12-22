// 优惠券：「我的」里的钱包入口、钱包页（余额 + 券列表 + 兑换码输入）、结算页的选券。首页和甜品预定页共用。
// 券只来自后台（/api/slot/coupons），这里不自己生成、不自己判断能不能用；金额以后台下单时算的为准。
(() => {
  let coupons = null;
  let loading = null;
  let redeemMessage = '';
  let redeemOk = false;
  // 兑换码输入平时收成一行小字，点了才展开
  let redeemOpen = false;

  // 首页的登录状态、语言、请求函数是全局的；甜品预定页的在它自己的闭包里，由它调 configure 传进来。
  const env = {
    request: (...args) => siteApiRequest(...args),
    lang: () => (typeof getUiLang === 'function' && getUiLang() === 'en' ? 'en' : 'zh'),
    loggedIn: () => Boolean(typeof siteState !== 'undefined' && siteState.auth && siteState.auth.user)
  };
  const lang = () => env.lang();
  const t = (zh, en) => (lang() === 'en' ? en : zh);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const loggedIn = () => env.loggedIn();
  const money = (value) => '$' + (Math.round(Number(value) * 100) / 100).toFixed(2).replace(/\.00$/, '');
  const label = (coupon) => (coupon.label && (coupon.label[lang()] || coupon.label.zh)) || '';
  const day = (ms) => {
    if (!ms) return '';
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const STATUS = {
    used: () => t('已使用', 'Used'), expired: () => t('已过期', 'Expired'), void: () => t('已作废', 'Void')
  };
  const changed = () => document.dispatchEvent(new CustomEvent('makkie:coupons'));

  function load(force = false) {
    if (!loggedIn()) { coupons = null; return Promise.resolve([]); }
    if (loading) return loading;
    if (coupons && !force) return Promise.resolve(coupons);
    loading = env.request('/api/slot/coupons')
      .then((data) => { coupons = Array.isArray(data.coupons) ? data.coupons : []; })
      .catch(() => { coupons = coupons || []; })
      .then(() => { loading = null; changed(); return coupons; });
    return loading;
  }

  const usable = () => (coupons || []).filter((coupon) => coupon.status === 'active');

  // 这张券在这一单能抵多少：折扣券按面值（不超过商品合计），免费甜品抵最贵的一个，试吃不抵钱。
  function discountFor(coupon, items, total) {
    if (!coupon) return 0;
    if (coupon.type === 'amount') return Math.min(Number(coupon.amount) || 0, total);
    if (coupon.type === 'free') return Math.min(Math.max(0, ...items.map((item) => Number(item.unitPrice) || 0)), total);
    return 0;
  }
  const find = (id) => usable().find((coupon) => Number(coupon.id) === Number(id)) || null;

  // 稀有度七档；后台没给颜色（老版本后台）时按奖的种类用默认
  const TIERS = ['white', 'blue', 'purple', 'orange', 'red', 'gold', 'teal'];
  const DEFAULT_TIERS = { taste: 'white', off1: 'blue', off5: 'purple', free: 'orange', off10: 'gold' };

  // 「我的」里的优惠券一栏
  function profileHtml() {
    if (!loggedIn()) return '';
    const list = coupons || [];
    const rows = list.map((coupon) => {
      const active = coupon.status === 'active';
      // 一张小票：颜色跟这种奖的稀有度（和抽到时那张票同一套颜色），左边票根竖排写「优惠券 / 抵用券」
      const tier = TIERS.includes(coupon.tier) ? coupon.tier : (DEFAULT_TIERS[coupon.kind] || 'white');
      return `
        <li class="coupon-row ${active ? '' : 'is-spent'}" data-tier="${tier}">
          <span class="coupon-row-stub" aria-hidden="true">${esc(coupon.category === 'voucher' ? t('抵用券', 'VOUCHER') : t('优惠券', 'COUPON'))}</span>
          <div class="coupon-row-body">
            <div class="coupon-row-main"><strong>${esc(label(coupon))}</strong><span>${esc(coupon.code || '')}</span></div>
            <small>${esc(t('有效期至', 'Valid until'))} ${esc(day(coupon.expiresAt))}</small>
          </div>
          ${active ? '' : `<span class="coupon-row-stamp" data-status="${esc(coupon.status)}">${esc((STATUS[coupon.status] || (() => coupon.status))())}</span>`}
        </li>`;
    }).join('');
    return `
      <section class="coupon-box" data-coupon-box>
        <div class="coupon-box-head"><strong>${esc(t('我的优惠券', 'My coupons'))}</strong>${list.length ? `<span>${usable().length} ${esc(t('张可用', 'available'))}</span>` : ''}</div>
        ${coupons === null ? `<p class="coupon-empty">${esc(t('加载中…', 'Loading…'))}</p>` : rows ? `<ul class="coupon-list">${rows}</ul>` : `<p class="coupon-empty">${esc(t('还没有优惠券。', 'No coupons yet.'))}</p>`}
        ${redeemOpen ? `
        <form class="coupon-redeem" data-coupon-redeem novalidate>
          <div class="coupon-redeem-row">
            <input id="couponCodeInput" name="code" type="text" inputmode="latin" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="14" placeholder="MK-XXXX-XXXX" aria-label="${esc(t('兑换码', 'Coupon code'))}">
            <button type="submit">${esc(t('兑换', 'Redeem'))}</button>
          </div>
          <p class="coupon-redeem-message ${redeemOk ? 'is-ok' : ''}" role="status" aria-live="polite">${esc(redeemMessage)}</p>
        </form>` : `
        <button type="button" class="coupon-redeem-toggle" data-coupon-redeem-open>${esc(t('有兑换码？', 'Have a code?'))}</button>`}
      </section>`;
  }

  // 「我的」主界面只放一个钱包入口，余额和优惠券点进去才看。
  const WALLET_ICON = '<svg class="wallet-entry-icon" viewBox="0 0 34 34" width="34" height="34" aria-hidden="true"><rect x="4" y="9" width="26" height="19" rx="5" fill="#7c6561"/><path d="M8 9l13.5-4.2a2 2 0 0 1 2.6 1.9V9z" fill="#b89a86"/><rect x="20" y="15.5" width="11" height="7" rx="3.5" fill="#f6e7d4"/><circle cx="24.2" cy="19" r="1.5" fill="#7c6561"/></svg>';
  function walletMeta(balanceText) {
    const count = usable().length;
    const parts = [];
    if (balanceText) parts.push(balanceText);
    if (count) parts.push(t(`${count} 张券`, `${count} coupon${count > 1 ? 's' : ''}`));
    return parts.join(' · ');
  }
  function walletEntryHtml(balanceText) {
    if (!loggedIn()) return '';
    return `
      <button class="profile-history-entry wallet-entry" type="button" data-profile-view="wallet">
        <span class="wallet-entry-name">${WALLET_ICON}${esc(t('钱包', 'Wallet'))}</span>
        <span class="profile-history-arrow"><span data-wallet-meta data-balance="${esc(balanceText || '')}">${esc(walletMeta(balanceText))}</span> ›</span>
      </button>`;
  }
  function walletHtml(balanceText) {
    return `
      <div class="wallet-balance">
        <span>${esc(t('账户余额', 'Account balance'))}</span>
        <strong>${esc(balanceText)}</strong>
      </div>
      <div data-coupon-slot>${profileHtml()}</div>`;
  }
  const walletTitle = () => t('钱包', 'Wallet');

  // 结算页的选券。没有可用的券就什么都不显示。
  function checkoutHtml(selectedId, items, total) {
    const list = usable();
    if (!loggedIn() || !list.length) return '';
    const option = (id, title, detail) => `
      <button type="button" class="coupon-pick ${Number(selectedId || 0) === Number(id) ? 'is-active' : ''}" data-coupon-pick="${esc(id)}" aria-pressed="${Number(selectedId || 0) === Number(id)}">
        <span class="coupon-pick-dot" aria-hidden="true"></span><span class="coupon-pick-title">${esc(title)}</span><span class="coupon-pick-detail">${esc(detail)}</span>
      </button>`;
    return `
      <div class="coupon-checkout">
        <div class="coupon-checkout-head">${esc(t('优惠券', 'Coupon'))}</div>
        ${list.map((coupon) => {
          const off = discountFor(coupon, items, total);
          return option(coupon.id, label(coupon), coupon.type === 'taste' ? t('自提时领试吃', 'Tasting at pickup') : `−${money(off)}`);
        }).join('')}
        ${option(0, t('这次不用', 'Not this time'), '')}
      </div>`;
  }

  async function redeem(form) {
    const input = form.querySelector('input[name="code"]');
    const button = form.querySelector('button[type="submit"]');
    const code = (input.value || '').trim();
    if (!code || button.disabled) return;
    button.disabled = true;
    try {
      const data = await env.request('/api/slot/claim', { method: 'POST', body: { code } });
      coupons = Array.isArray(data.coupons) ? data.coupons : coupons;
      redeemOk = true;
      redeemMessage = t(`已领取：${label(data.coupon)}`, `Added: ${label(data.coupon)}`);
    } catch (error) {
      redeemOk = false;
      redeemMessage = error.message || t('兑换失败，请再试一次。', 'Could not redeem. Please try again.');
    }
    changed();
  }

  document.addEventListener('submit', (event) => {
    const form = event.target.closest && event.target.closest('[data-coupon-redeem]');
    if (!form) return;
    event.preventDefault();
    redeem(form);
  });
  document.addEventListener('click', (event) => {
    const open = event.target.closest && event.target.closest('[data-coupon-redeem-open]');
    if (open) {
      redeemOpen = true;
      const slot = open.closest('[data-coupon-slot]');
      changed();
      const input = (slot || document).querySelector('#couponCodeInput');
      if (input) input.focus();
      return;
    }
    const pick = event.target.closest && event.target.closest('[data-coupon-pick]');
    if (pick) document.dispatchEvent(new CustomEvent('makkie:coupon-pick', { detail: { id: Number(pick.dataset.couponPick) || null } }));
  });

  // 「我的」开着的时候，券有变化就原地重画这一栏
  document.addEventListener('makkie:coupons', () => {
    document.querySelectorAll('[data-coupon-slot]').forEach((slot) => { slot.innerHTML = profileHtml(); });
    document.querySelectorAll('[data-wallet-meta]').forEach((meta) => { meta.textContent = walletMeta(meta.dataset.balance || ''); });
  });

  window.MakkieCoupons = {
    load, usable, find, discountFor, profileHtml, checkoutHtml, walletEntryHtml, walletHtml, walletTitle,
    configure(options) { Object.assign(env, options); },
    reset() { coupons = null; redeemMessage = ''; redeemOk = false; redeemOpen = false; },
    clearMessage() { redeemMessage = ''; redeemOk = false; redeemOpen = false; }
  };
})();
