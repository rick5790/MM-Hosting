// 首页活动弹窗里的「老虎机拆盲盒」。
// 流程：按红色按钮 → 三个转轮滚动、依次停下 → 出货口掉出一个盲盒 → 点开盲盒看到券。
// 抽到什么由后台决定（每种奖固定数量，抽一个少一个，没有空奖），这里只负责演出来。
// 登录了：券直接进「我的」。没登录：给兑换码，登录后自动领取；也可以以后在「我的」里手动输入。
(() => {
  const t = (zh, en) => (getUiLang() === 'en' ? en : zh);
  const SYMBOLS = ['cookie', 'heart', 'star', 'gift', 'berry', 'crown'];
  const ICONS = {
    cookie: '<path d="M5 6.5 6.5 5h11L19 6.5v11L17.5 19h-11L5 17.5Z" fill="#f2c46d" stroke="#b9772e" stroke-width="1.3" stroke-linejoin="round"/><circle cx="9.3" cy="10" r="1" fill="#6b3d1e"/><circle cx="14.7" cy="10" r="1" fill="#6b3d1e"/><path d="M9.4 13.6c1.6 1.5 3.6 1.5 5.2 0" fill="none" stroke="#6b3d1e" stroke-width="1.2" stroke-linecap="round"/>',
    heart: '<path d="M12 19.5S4.5 15 4.5 9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7.5 1.6C19.500 15 12 19.5 12 19.5Z" fill="#f4a9b4" stroke="#c9687a" stroke-width="1.3" stroke-linejoin="round"/>',
    star: '<path d="m12 4 2.4 5 5.4.7-4 3.800 1 5.400L12 16.300 7.200 18.900l1-5.400-4-3.800 5.400-.7Z" fill="#ffd36b" stroke="#c9922e" stroke-width="1.3" stroke-linejoin="round"/>',
    gift: '<rect x="5" y="10" width="14" height="9" rx="1.5" fill="#f6d9c9" stroke="#9a5b3c" stroke-width="1.3"/><rect x="4" y="7.500" width="16" height="3.200" rx="1" fill="#e9b9a3" stroke="#9a5b3c" stroke-width="1.3"/><path d="M12 7.500v11.500M12 7.500c-1.500-3-5-3-4.500-.800.300 1.200 2.500 1 4.500.800Zm0 0c1.500-3 5-3 4.500-.800-.300 1.200-2.500 1-4.500.800Z" fill="none" stroke="#9a5b3c" stroke-width="1.3" stroke-linejoin="round"/>',
    berry: '<path d="M12 8c3.600 0 6 2.300 6 5.300 0 3.400-3 5.700-6 5.700s-6-2.300-6-5.700C6 10.300 8.400 8 12 8Z" fill="#ef7f86" stroke="#b54a55" stroke-width="1.3"/><path d="M9 7.200 12 8l3-.8L13.800 5h-3.600Z" fill="#8fbf7a" stroke="#4f8a45" stroke-width="1.1" stroke-linejoin="round"/><circle cx="10" cy="12.500" r=".7" fill="#fff3d6"/><circle cx="14" cy="12.500" r=".7" fill="#fff3d6"/><circle cx="12" cy="15.500" r=".7" fill="#fff3d6"/>',
    crown: '<path d="M5 17.500 4 8.500l4.500 3.500L12 6l3.500 6L20 8.500l-1 9Z" fill="#ffd36b" stroke="#c9922e" stroke-width="1.3" stroke-linejoin="round"/><path d="M6 19.500h12" stroke="#c9922e" stroke-width="1.5" stroke-linecap="round"/>'
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  const BOX = '<svg viewBox="0 0 48 44" aria-hidden="true"><rect x="5" y="16" width="38" height="24" rx="4" fill="#f6d9c9" stroke="#9a5b3c" stroke-width="2"/><rect x="2" y="9" width="44" height="9" rx="3" fill="#e9b9a3" stroke="#9a5b3c" stroke-width="2"/><path d="M24 9v31" stroke="#c0392b" stroke-width="4"/><path d="M24 9c-4-8-13-7-11-2 1 3 6 3 11 2Zm0 0c4-8 13-7 11-2-1 3-6 3-11 2Z" fill="#e2574c" stroke="#9a2b22" stroke-width="2" stroke-linejoin="round"/></svg>';

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
    remove(key) { try { localStorage.removeItem(key); } catch {} }
  };
  const resultKey = (round) => 'makkie.slot.result.' + round;

  function deviceId() {
    try {
      let id = localStorage.getItem('makkie.device');
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(id || '')) {
        id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem('makkie.device', id);
      }
      return id;
    } catch { return ''; }
  }

  function couponLabel(coupon) { return coupon.label?.[getUiLang()] || coupon.label?.zh || ''; }
  function couponHint(coupon) {
    if (coupon.type === 'amount') return t('下单时选用，直接从订单里减。', 'Pick it at checkout and it comes straight off your order.');
    if (coupon.type === 'free') return t('下单时选用，抵掉订单里最贵的一个甜品（不含整糕）。', 'Pick it at checkout: it covers the priciest dessert in your order (whole cakes excluded).');
    return t('下单时选用，自提时找 Makkie 领试吃。', 'Pick it at checkout, then ask Makkie for your tasting at pickup.');
  }
  function formatDay(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // 这张券的卡片：抽完当场看到的，和再次打开弹窗看到的是同一张。
  function cardHtml(coupon, claimed, note) {
    return `
      <div class="slot-card" role="group" aria-label="${escapeHtml(couponLabel(coupon))}">
        <p class="slot-card-kicker">${escapeHtml(t('恭喜抽到', 'You got'))}</p>
        <p class="slot-card-prize">${escapeHtml(couponLabel(coupon))}</p>
        <p class="slot-card-hint">${escapeHtml(couponHint(coupon))}</p>
        <div class="slot-card-code"><small>${escapeHtml(t('兑换码', 'Code'))}</small><strong>${escapeHtml(coupon.code || '')}</strong></div>
        <p class="slot-card-expiry">${escapeHtml(t('有效期至', 'Valid until'))} ${escapeHtml(formatDay(coupon.expiresAt))}</p>
        <p class="slot-card-note" data-slot-note>${escapeHtml(note || (claimed
          ? t('已经放进「我的」→ 优惠券。', 'Saved to My account → Coupons.')
          : t('请截图保存兑换码。登录后会自动放进「我的」，也可以以后在「我的」里输入。', 'Screenshot this code. Sign in and it is added to your account, or enter it later under My account.')))}</p>
        <div class="slot-card-actions">
          ${claimed ? '' : `<button type="button" class="slot-button slot-button--primary" data-slot-login>${escapeHtml(t('登录领取', 'Sign in to claim'))}</button>`}
          <button type="button" class="slot-button" data-close>${escapeHtml(t('知道了', 'Got it'))}</button>
        </div>
      </div>`;
  }

  function reelHtml(index) {
    // 每个转轮一长条随机图案，最后一格固定是曲奇：三个转轮停下来正好对齐
    const cells = Array.from({ length: 18 }, (_, i) => SYMBOLS[(i * (index + 2) + index * 3) % SYMBOLS.length]);
    cells.push('cookie');
    return `<div class="slot-reel"><div class="slot-strip" data-slot-strip>${cells.map((name) => `<span>${icon(name)}</span>`).join('')}</div></div>`;
  }

  function render(dialog, poll, ctx) {
    const round = poll.round;
    const loggedIn = () => Boolean(siteState.auth?.user);
    let busy = false;
    let disposed = false;
    // 测试模式的活动：后台要看到测试密码才给名额、才让抽
    const testQuery = ctx.testCode ? `&test=${encodeURIComponent(ctx.testCode)}` : '';

    dialog.classList.add('wish-slot');
    dialog.innerHTML = `
      <div class="wish-head">${ctx.closeButton}${ctx.copy}</div>
      <div class="slot-stage">
        <div class="slot-machine" data-slot-machine>
          <img class="slot-machine-art" src="assets/images/slot/machine.webp" alt="" width="720" height="1038" decoding="async">
          <div class="slot-hearts" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
          <div class="slot-screen" aria-hidden="true">${[0, 1, 2].map(reelHtml).join('')}</div>
          <button type="button" class="slot-press" data-slot-spin aria-label="${escapeHtml(t('按下红色按钮，摇一次', 'Press the red button to spin'))}"><span></span></button>
          <div class="slot-tray"><button type="button" class="slot-box" data-slot-box hidden aria-label="${escapeHtml(t('拆开盲盒', 'Open the box'))}">${BOX}</button></div>
        </div>
        <div class="slot-result" data-slot-result hidden></div>
      </div>
      <p class="slot-status" role="status" data-slot-status></p>
      <div class="slot-actions"><button type="button" class="slot-button slot-button--primary" data-slot-spin data-slot-main>${escapeHtml(t('摇一下', 'Spin'))}</button></div>`;

    const machine = dialog.querySelector('[data-slot-machine]');
    const status = dialog.querySelector('[data-slot-status]');
    const main = dialog.querySelector('[data-slot-main]');
    const result = dialog.querySelector('[data-slot-result]');
    const box = dialog.querySelector('[data-slot-box]');
    const strips = [...dialog.querySelectorAll('[data-slot-strip]')];
    const setStatus = (text) => { status.textContent = text || ''; };
    const setSpinEnabled = (enabled) => dialog.querySelectorAll('[data-slot-spin]').forEach((button) => { button.disabled = !enabled; });

    function showCard(coupon, claimed, note) {
      result.innerHTML = cardHtml(coupon, claimed, note);
      result.hidden = false;
      machine.classList.add('is-done');
      main.hidden = true;
      setStatus('');
    }

    // 没登录时抽到的券，登录后自动领进账号
    async function claimPending(saved) {
      try {
        const data = await siteApiRequest('/api/slot/claim', { method: 'POST', body: { code: saved.coupon.code } });
        store.set(resultKey(round), { coupon: data.coupon, claimed: true });
        if (!disposed) showCard(data.coupon, true);
      } catch (error) {
        if (!disposed) showCard(saved.coupon, false, error.message);
      }
    }

    async function init() {
      setSpinEnabled(false);
      const saved = store.get(resultKey(round));
      if (loggedIn()) {
        if (saved && !saved.claimed) return claimPending(saved);
        try {
          const data = await siteApiRequest('/api/slot/coupons');
          const mine = (data.coupons || []).find((coupon) => Number(coupon.round) === Number(round));
          if (mine) { if (!disposed) showCard(mine, true); return; }
        } catch {}
      } else if (saved) {
        showCard(saved.coupon, false);
        return;
      }
      try {
        const state = await siteApiRequest(`/api/slot/state?round=${encodeURIComponent(round)}&device=${encodeURIComponent(deviceId())}${testQuery}`);
        if (disposed) return;
        if (!state.remaining) { main.hidden = true; return setStatus(t('这期盲盒已经抽完了，下次早点来。', 'This round is all gone. Come earlier next time.')); }
        if (!state.left) { main.hidden = true; return setStatus(t('这期活动你已经抽过了。', 'You have already had your spin this round.')); }
        setStatus(t(`还剩 ${state.remaining} 个盲盒`, `${state.remaining} ${state.remaining === 1 ? 'box' : 'boxes'} left`));
        setSpinEnabled(true);
      } catch (error) {
        if (!disposed) { main.hidden = true; setStatus(error.message); }
      }
    }

    function startReels() {
      machine.classList.add('is-spinning');
      strips.forEach((strip) => { strip.style.transition = 'none'; strip.style.transform = ''; strip.classList.add('is-rolling'); });
    }
    async function stopReels() {
      const quick = reduced();
      for (let index = 0; index < strips.length; index += 1) {
        const strip = strips[index];
        strip.classList.remove('is-rolling');
        void strip.offsetWidth;
        strip.style.transition = quick ? 'none' : `transform ${900 + index * 350}ms cubic-bezier(.12,.72,.18,1)`;
        strip.style.transform = `translateY(-${((strip.children.length - 1) / strip.children.length) * 100}%)`;
      }
      await wait(quick ? 60 : 900 + (strips.length - 1) * 350 + 120);
      machine.classList.remove('is-spinning');
    }
    function resetReels() {
      strips.forEach((strip) => { strip.classList.remove('is-rolling'); strip.style.transition = 'none'; strip.style.transform = ''; });
      machine.classList.remove('is-spinning');
    }

    async function spin() {
      if (busy) return;
      busy = true;
      setSpinEnabled(false);
      setStatus(t('转起来了…', 'Spinning…'));
      startReels();
      try {
        const [data] = await Promise.all([
          siteApiRequest('/api/slot/draw', { method: 'POST', body: { round, device: deviceId(), test: ctx.testCode || undefined } }),
          wait(reduced() ? 0 : 900)
        ]);
        if (disposed) return;
        store.set(resultKey(round), { coupon: data.coupon, claimed: Boolean(data.claimed) });
        await stopReels();
        if (disposed) return;
        machine.classList.add('is-won');
        box.hidden = false;
        box.dataset.coupon = '1';
        box._slot = data;
        main.hidden = true;
        setStatus(t('掉出来一个盲盒，点开看看。', 'A box dropped out. Tap to open it.'));
        box.focus({ preventScroll: true });
      } catch (error) {
        resetReels();
        if (!disposed) { main.hidden = true; setStatus(error.message); }
      } finally {
        busy = false;
      }
    }

    dialog.addEventListener('click', onClick);
    function onClick(event) {
      if (disposed || !dialog.classList.contains('wish-slot')) return;
      if (event.target.closest('[data-slot-spin]')) { spin(); return; }
      if (event.target.closest('[data-slot-box]') && box._slot) {
        const data = box._slot;
        box._slot = null;
        box.classList.add('is-open');
        setTimeout(() => { if (!disposed) showCard(data.coupon, Boolean(data.claimed)); }, reduced() ? 0 : 380);
        return;
      }
      if (event.target.closest('[data-slot-login]')) ctx.login();
    }

    init();
    return () => {
      disposed = true;
      dialog.removeEventListener('click', onClick);
      dialog.classList.remove('wish-slot');
    };
  }

  window.MakkieSlot = { render };
})();
