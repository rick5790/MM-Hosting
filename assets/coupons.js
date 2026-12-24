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

  // 这张券在这一单能抵多少：折扣券按商品合计的百分比（四舍五入到分，和后台一致），代金券按面值（不超过商品合计），免费甜品抵最贵的一个，试吃不抵钱。
  function discountFor(coupon, items, total) {
    if (!coupon) return 0;
    if (coupon.type === 'percent') return Math.min(Math.round(Math.round(total * 100) * (Number(coupon.percent) || 0) / 100) / 100, total);
    if (coupon.type === 'amount') return Math.min(Number(coupon.amount) || 0, total);
    if (coupon.type === 'free') return Math.min(Math.max(0, ...items.map((item) => Number(item.unitPrice) || 0)), total);
    return 0;
  }
  // 券的三种叫法：折扣券=整单打折，代金券=抵钱，抵扣券=抵甜品。按这张券实际怎么抵来定，不看后台给的旧叫法
  const typeName = (coupon) => (coupon.type === 'percent' ? t('折扣券', 'DISCOUNT') : coupon.type === 'amount' ? t('代金券', 'VOUCHER') : t('抵扣券', 'TREAT'));
  const find = (id) => usable().find((coupon) => Number(coupon.id) === Number(id)) || null;

  // 钱包里现在展开的是哪张券；用过的那一栏开没开
  let openPass = null;
  let redeemDraft = '';   // 兑换失败后重画这一栏时，留住刚才输的码
  let spentOpen = false;
  // 稀有度七档；后台没给颜色（老版本后台）时按奖的种类用默认
  const TIERS = ['white', 'blue', 'purple', 'orange', 'red', 'gold', 'teal'];
  const DEFAULT_TIERS = { taste: 'white', off1: 'blue', off5: 'purple', free: 'orange', off10: 'gold' };

  const tierOf = (coupon) => (TIERS.includes(coupon.tier) ? coupon.tier : (DEFAULT_TIERS[coupon.kind] || 'white'));

  // 兑换码输入：平时是一行小字，点开才是输入框。钱包和结算页共用，place 只区分文案和输入框 id。
  function redeemHtml(place) {
    const checkout = place === 'checkout';
    const message = `<p class="coupon-redeem-message ${redeemOk ? 'is-ok' : ''}" role="status" aria-live="polite">${esc(redeemMessage)}</p>`;
    if (!redeemOpen) {
      return `${checkout ? message : ''}<button type="button" class="coupon-redeem-toggle" data-coupon-redeem-open>${esc(checkout
        ? t('找不到你的券？在这里输入兑换码', 'Can’t find your coupon? Enter its code')
        : t('有兑换码？', 'Have a code?'))}</button>`;
    }
    return `
        <form class="coupon-redeem" data-coupon-redeem="${place}" novalidate>
          ${checkout ? `<label class="coupon-redeem-label" for="couponCodeCheckout">${esc(t('找不到你的券？在这里输入兑换码', 'Can’t find your coupon? Enter its code'))}</label>` : ''}
          <div class="coupon-redeem-row">
            <input id="${checkout ? 'couponCodeCheckout' : 'couponCodeInput'}" data-coupon-code name="code" type="text" inputmode="latin" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(redeemDraft)}" placeholder="MK-XXXX-XXXX" aria-label="${esc(t('兑换码', 'Coupon code'))}">
            <button type="submit">${esc(checkout ? t('使用', 'Apply') : t('兑换', 'Redeem'))}</button>
          </div>
          ${message}
        </form>`;
  }

  // 「我的」里的优惠券一栏
  function profileHtml() {
    if (!loggedIn()) return '';
    const list = coupons || [];
    const kindOf = typeName;
    const hintOf = (coupon) => {
      const custom = coupon.hint && (coupon.hint[lang()] || coupon.hint.zh);
      if (custom) return custom;
      if (coupon.type === 'percent') return t('下单时选用，整单打折。', 'Pick it at checkout for a discount on your whole order.');
      if (coupon.type === 'amount') return t('下单时选用，直接从订单里减。', 'Pick it at checkout and it comes straight off your order.');
      if (coupon.type === 'free') return t('下单时选用，抵掉订单里最贵的一个甜品（不含整糕）。', 'Pick it at checkout: it covers the priciest dessert in your order (whole cakes excluded).');
      return t('下单时选用，自提时找 Makkie 领试吃。', 'Pick it at checkout, then ask Makkie for your tasting at pickup.');
    };
    // 能用的券像钱包里的卡一样叠成一摞：每张只露出上面一条（类型 + 名称），点一张才展开看说明、兑换码和有效期。
    // 只有一张时直接展开。颜色跟这种奖的稀有度。
    const live = list.filter((coupon) => coupon.status === 'active');
    const spent = list.filter((coupon) => coupon.status !== 'active');
    if (live.length === 1) openPass = Number(live[0].id);
    const passes = live.map((coupon) => {
      const open = Number(openPass) === Number(coupon.id);
      return `
        <li class="coupon-pass ${open ? 'is-open' : ''}" data-tier="${tierOf(coupon)}">
          <button type="button" class="coupon-pass-head" data-coupon-pass="${esc(coupon.id)}" aria-expanded="${open}">
            <span class="coupon-pass-kind">${esc(kindOf(coupon))}</span><strong>${esc(label(coupon))}</strong><span class="coupon-pass-arrow" aria-hidden="true">›</span>
          </button>
          <div class="coupon-pass-body">
            <p>${esc(hintOf(coupon))}</p>
            <div class="coupon-pass-code"><small>${esc(t('兑换码', 'CODE'))}</small><b>${esc(coupon.code || '')}</b></div>
            <small>${esc(t('有效期至', 'Valid until'))} ${esc(day(coupon.expiresAt))}</small>
          </div>
        </li>`;
    }).join('');
    // 用过、过期、作废的收在下面，点「查看已使用的券」才列出来，每张盖一个章
    const spentRows = spent.map((coupon) => `
        <li class="coupon-row is-spent" data-tier="${tierOf(coupon)}">
          <span class="coupon-row-stub" aria-hidden="true">${esc(kindOf(coupon))}</span>
          <div class="coupon-row-body">
            <div class="coupon-row-main"><strong>${esc(label(coupon))}</strong><span>${esc(coupon.code || '')}</span></div>
            <small>${esc(t('有效期至', 'Valid until'))} ${esc(day(coupon.expiresAt))}</small>
          </div>
          <span class="coupon-row-stamp" data-status="${esc(coupon.status)}">${esc((STATUS[coupon.status] || (() => coupon.status))())}</span>
        </li>`).join('');
    // 展开一张时（参考手机钱包点开一张卡）：这张升到最上面放大，其余的往下滑走；底下留一个「全部 N 张」的小摞，点它回到整摞
    const focused = live.length > 1 && live.some((coupon) => Number(coupon.id) === Number(openPass));
    const rest = live.length > 1 ? `<button type="button" class="coupon-stack-rest" data-coupon-pass-all aria-label="${esc(t('收起，看全部优惠券', 'Back to all coupons'))}">
          <span class="coupon-stack-pile" aria-hidden="true">${live.slice(0, 4).map((coupon) => `<i data-tier="${tierOf(coupon)}"></i>`).join('')}</span>
          <span>${esc(t(`全部 ${live.length} 张`, `All ${live.length}`))}</span></button>` : '';
    const rows = `${passes ? `<ul class="coupon-stack ${focused ? 'is-focus' : ''}">${passes}</ul>${rest}` : (spent.length ? `<p class="coupon-empty">${esc(t('暂无可用优惠券', 'No coupons available'))}</p>` : '')}
        ${spent.length ? `<button type="button" class="coupon-spent-toggle" data-coupon-spent-toggle aria-expanded="${spentOpen}">${esc(spentOpen ? t('收起已使用的券', 'Hide used coupons') : t('查看已使用的券', 'See used coupons'))}（${spent.length}）</button>
        <ul class="coupon-list coupon-spent" ${spentOpen ? '' : 'hidden'}>${spentRows}</ul>` : ''}`.trim();
    return `
      <section class="coupon-box" data-coupon-box>
        <div class="coupon-box-head"><strong>${esc(t('我的优惠券', 'My coupons'))}</strong>${list.length ? `<span>${usable().length} ${esc(t('张可用', 'available'))}</span>` : ''}</div>
        ${coupons === null ? `<p class="coupon-empty">${esc(t('加载中…', 'Loading…'))}</p>` : rows ? rows : `<p class="coupon-empty">${esc(t('暂无可用优惠券', 'No coupons available'))}</p>`}
        ${redeemHtml('wallet')}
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

  // 结算页的选券。每张是钱包里那张票的缩小版（.coupon-row：同一套纸色、票根），多了兑换码、这单能减多少和选中的勾。
  // 登录了但没有可用的券：只留「找不到你的券？」这一行，点开输入兑换码。
  function checkoutHtml(selectedId, items, total) {
    if (!loggedIn()) return '';
    const list = usable();
    const active = (id) => Number(selectedId || 0) === Number(id);
    const ticket = (coupon) => `
      <button type="button" class="coupon-row coupon-pick ${active(coupon.id) ? 'is-active' : ''}" data-tier="${tierOf(coupon)}" data-coupon-pick="${esc(coupon.id)}" aria-pressed="${active(coupon.id)}">
        <span class="coupon-pick-stub" lang="${lang()}"><i aria-hidden="true"></i><b>${esc(typeName(coupon))}</b></span>
        <span class="coupon-pick-body"><strong>${esc(label(coupon))}</strong><span class="coupon-pick-code">${esc(coupon.code || '')}</span><small>${esc(t('有效期至', 'Valid until'))} <span class="coupon-pick-day">${esc(day(coupon.expiresAt))}</span></small></span>
        <span class="coupon-pick-detail">${esc(coupon.type === 'taste' ? t('自提时领', 'At pickup') : `−${money(discountFor(coupon, items, total))}`)}</span>
        <span class="coupon-pick-dot" aria-hidden="true"></span>
      </button>`;
    return `
      <div class="coupon-checkout">
        <div class="coupon-checkout-head">${esc(t('优惠券', 'Coupon'))}</div>
        ${list.map(ticket).join('')}
        <div class="coupon-checkout-redeem">${redeemHtml('checkout')}</div>
      </div>`;
  }

  // 进结算时自动选哪张：这单减得最多的；减得一样多就用面额小的、先到期的，大券留着。
  function best(items, total) {
    return usable().map((coupon) => ({ coupon, off: discountFor(coupon, items, total) }))
      .sort((a, b) => b.off - a.off || (Number(a.coupon.amount) || 0) - (Number(b.coupon.amount) || 0) || (a.coupon.expiresAt || Infinity) - (b.coupon.expiresAt || Infinity))
      .map((entry) => entry.coupon)[0] || null;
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
      const got = data.coupon || {};
      // 自己账号里的旧码后台也会认，但用过、过期的不能当成领到了
      if (got.status && got.status !== 'active') {
        const why = (STATUS[got.status] || (() => got.status))();
        throw new Error(t(`这张券${why}`, `This coupon is ${why.toLowerCase()}`));
      }
      redeemOk = true;
      redeemDraft = '';
      if (form.dataset.couponRedeem === 'checkout') {
        // 结算页：输入框收起，直接把这张券选上
        redeemOpen = false;
        redeemMessage = t(`已选上：${label(got)}`, `Applied: ${label(got)}`);
        document.dispatchEvent(new CustomEvent('makkie:coupon-pick', { detail: { id: Number(got.id) || null } }));
      } else {
        redeemMessage = t(`已领取：${label(got)}`, `Added: ${label(got)}`);
      }
    } catch (error) {
      redeemOk = false;
      redeemDraft = code;
      redeemMessage = error.message || t('兑换失败，请再试一次。', 'Could not redeem. Please try again.');
    }
    button.disabled = false;   // 结算页只改变了的地方：同样的错误连着两次时内容没变、不会重画，要自己恢复
    changed();
  }

  // 兑换码边输边补成 MK-XXXX-XXXX：开头的 MK- 和横杠自动有，小写转大写，整个码粘进来也认
  function formatCodeInput(input) {
    const alnum = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const strip = (raw, bare) => {
      let body = raw.startsWith('MK') && !(bare && raw.length === 8) ? raw.slice(2) : raw;
      if (body.length > 8 && body.startsWith('MK')) body = body.slice(2);   // 已经有 MK- 又粘了一个带 MK- 的完整码
      return body;
    };
    const old = input.value;
    const body = strip(alnum(old), !/^\s*MK-/i.test(old)).slice(0, 8);
    const tail = alnum(old.slice(input.selectionEnd ?? old.length)).length;   // 光标后面还有几个字符，改完按它放回去
    const next = `MK-${body.slice(0, 4)}${body.length > 4 ? `-${body.slice(4)}` : ''}`;
    if (next === old) return;
    input.value = next;
    const before = Math.max(0, body.length - tail);
    const caret = 3 + before + (before > 4 ? 1 : 0);
    if (document.activeElement === input) input.setSelectionRange(caret, caret);
  }
  const codeInput = (event) => (event.target.matches && event.target.matches('[data-coupon-code]') ? event.target : null);
  document.addEventListener('input', (event) => { const input = codeInput(event); if (input && !event.isComposing) formatCodeInput(input); });
  document.addEventListener('compositionend', (event) => { const input = codeInput(event); if (input) formatCodeInput(input); });
  document.addEventListener('focusin', (event) => { const input = codeInput(event); if (input && !input.value) formatCodeInput(input); });
  // 什么都没输就离开：把自动补的 MK- 收掉，露出格式提示
  document.addEventListener('focusout', (event) => { const input = codeInput(event); if (input && input.value === 'MK-') input.value = ''; });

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
      redeemMessage = ''; redeemOk = false;
      const place = open.closest('[data-coupon-slot], .coupon-checkout-redeem');
      changed();
      const input = (place && place.isConnected ? place : document).querySelector('[data-coupon-code]');
      if (input) input.focus();
      return;
    }
    // 点一张券：它升到最上面展开，其余的往下滑走；再点它、或点底下的「全部 N 张」，回到整摞。直接改页面上的类名，动画不断
    const pass = event.target.closest && event.target.closest('[data-coupon-pass]');
    const all = event.target.closest && event.target.closest('[data-coupon-pass-all]');
    if (pass || all) {
      const stack = (pass || all).closest('[data-coupon-box]').querySelector('.coupon-stack');
      const item = pass ? pass.closest('.coupon-pass') : null;
      const opening = Boolean(item) && !item.classList.contains('is-open');
      const items = stack.querySelectorAll('.coupon-pass');
      items.forEach((other) => {
        other.classList.toggle('is-open', opening && other === item);
        other.querySelector('[data-coupon-pass]').setAttribute('aria-expanded', String(opening && other === item));
      });
      stack.classList.toggle('is-focus', opening && items.length > 1);
      openPass = opening ? Number(pass.dataset.couponPass) : null;
      return;
    }
    if (event.target.closest && event.target.closest('[data-coupon-spent-toggle]')) { spentOpen = !spentOpen; changed(); return; }
    const pick = event.target.closest && event.target.closest('[data-coupon-pick]');
    if (pick && redeemOk) { redeemMessage = ''; redeemOk = false; }   // 换了券，「已选上」那句就不对了
    // 点选中的那张就是取消，不另放「这次不用」
    if (pick) document.dispatchEvent(new CustomEvent('makkie:coupon-pick', { detail: { id: pick.getAttribute('aria-pressed') === 'true' ? null : Number(pick.dataset.couponPick) || null } }));
  });

  // 「我的」开着的时候，券有变化就原地重画这一栏
  document.addEventListener('makkie:coupons', () => {
    document.querySelectorAll('[data-coupon-slot]').forEach((slot) => { slot.innerHTML = profileHtml(); });
    document.querySelectorAll('[data-wallet-meta]').forEach((meta) => { meta.textContent = walletMeta(meta.dataset.balance || ''); });
  });

  window.MakkieCoupons = {
    load, usable, find, best, discountFor, typeName, profileHtml, checkoutHtml, walletEntryHtml, walletHtml, walletTitle,
    configure(options) { Object.assign(env, options); },
    reset() { coupons = null; redeemMessage = ''; redeemOk = false; redeemOpen = false; },
    clearMessage() { redeemMessage = ''; redeemOk = false; redeemOpen = false; redeemDraft = ''; }
  };
})();
