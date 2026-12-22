// 首页活动弹窗里的「老虎机拆盲盒」。
// 流程：按红色按钮 → 三个转轮滚动、依次停下 → 出货口掉出一个盲盒 → 点开盲盒看到券。
// 抽到什么由后台决定（每种奖固定数量，抽一个少一个，没有空奖），这里只负责演出来。
// 登录了：券直接进「我的」。没登录：给兑换码，登录后自动领取；也可以以后在「我的」里手动输入。
(() => {
  const t = (zh, en) => (getUiLang() === 'en' ? en : zh);
  const SYMBOLS = ['cookie', 'heart', 'star', 'gift', 'berry', 'crown'];
  // 图案和盲盒按老虎机那张图的画法来：没有描边，靠上亮下暗的渐变、底下一层厚度、一块高光做出软陶的立体感；
  // 颜色只用机器上已有的奶油、粉、金、按钮红。渐变定义放在弹窗里的一份 SLOT_DEFS，全部图案共用。
  const SLOT_DEFS = `<svg class="slot-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
    <linearGradient id="slotGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a1"/><stop offset=".55" stop-color="#f4c366"/><stop offset="1" stop-color="#d99a3c"/></linearGradient>
    <linearGradient id="slotGoldDeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98a35"/><stop offset="1" stop-color="#a86d24"/></linearGradient>
    <linearGradient id="slotPink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdfe2"/><stop offset=".55" stop-color="#f6b3bb"/><stop offset="1" stop-color="#e58f9b"/></linearGradient>
    <linearGradient id="slotPinkDeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d27f8c"/><stop offset="1" stop-color="#b9636f"/></linearGradient>
    <linearGradient id="slotCream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6ea"/><stop offset=".6" stop-color="#f5e1cd"/><stop offset="1" stop-color="#e3c6ab"/></linearGradient>
    <linearGradient id="slotCreamDeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9b796"/><stop offset="1" stop-color="#c29c79"/></linearGradient>
    <linearGradient id="slotRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f08079"/><stop offset=".5" stop-color="#d9534b"/><stop offset="1" stop-color="#b3372f"/></linearGradient>
    <linearGradient id="slotRedDeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a32e27"/><stop offset="1" stop-color="#87221c"/></linearGradient>
    <linearGradient id="slotLeaf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3e0a8"/><stop offset="1" stop-color="#8fbf7a"/></linearGradient>
    <linearGradient id="slotBerry" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa9a4"/><stop offset=".55" stop-color="#ee7074"/><stop offset="1" stop-color="#cf4a55"/></linearGradient>
    <radialGradient id="slotShine" cx=".35" cy=".25" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs></svg>`;
  const ICONS = {
    // 曲奇：机器底下那只 Makkie 的简化版——圆角方饼、两颗眼睛、腮红、微笑
    cookie: '<path d="M6 6.900C6 5.800 6.800 5 7.900 5h8.200c1.100 0 1.900.800 1.900 1.900v9.800c0 1.100-.800 1.900-1.900 1.900H7.900c-1.100 0-1.900-.800-1.900-1.900Z" transform="translate(0 1)" fill="url(#slotGoldDeep)"/><path d="M6 6.900C6 5.800 6.800 5 7.900 5h8.200c1.100 0 1.900.800 1.900 1.900v9.200c0 1.100-.800 1.900-1.900 1.900H7.900C6.800 18 6 17.200 6 16.100Z" fill="url(#slotGold)"/><ellipse cx="9.700" cy="8" rx="3" ry="1.700" fill="url(#slotShine)"/><circle cx="9.700" cy="10.600" r=".95" fill="#6b3d1e"/><circle cx="14.300" cy="10.600" r=".95" fill="#6b3d1e"/><circle cx="8.300" cy="12.900" r="1.050" fill="#f6a3a3" opacity=".8"/><circle cx="15.700" cy="12.900" r="1.050" fill="#f6a3a3" opacity=".8"/><path d="M10.300 13.200c1 .9 2.400.9 3.400 0" fill="none" stroke="#6b3d1e" stroke-width="1.050" stroke-linecap="round"/>',
    heart: '<path d="M12 19.800S4.800 15.400 4.800 10.200A3.800 3.800 0 0 1 12 8.600a3.800 3.800 0 0 1 7.200 1.600C19.200 15.400 12 19.800 12 19.800Z" transform="translate(0 .9)" fill="url(#slotPinkDeep)"/><path d="M12 19.300S4.800 15 4.800 9.800A3.800 3.800 0 0 1 12 8.200a3.800 3.800 0 0 1 7.200 1.600C19.200 15 12 19.300 12 19.300Z" fill="url(#slotPink)"/><ellipse cx="8.800" cy="9.300" rx="2.300" ry="1.500" transform="rotate(-28 8.800 9.300)" fill="url(#slotShine)"/>',
    star: '<path d="m12 4.300 2.300 4.800 5.200.7-3.800 3.700.9 5.200L12 16.200l-4.600 2.500.9-5.200-3.800-3.700 5.200-.7Z" transform="translate(0 .9)" fill="url(#slotGoldDeep)" stroke="url(#slotGoldDeep)" stroke-width="1.600" stroke-linejoin="round"/><path d="m12 4.300 2.300 4.800 5.200.7-3.800 3.700.9 5.200L12 16.200l-4.600 2.500.9-5.200-3.800-3.700 5.200-.7Z" fill="url(#slotGold)" stroke="url(#slotGold)" stroke-width="1.600" stroke-linejoin="round"/><ellipse cx="10.300" cy="9.200" rx="2.400" ry="1.500" transform="rotate(-25 10.300 9.200)" fill="url(#slotShine)"/>',
    gift: '<rect x="5.200" y="10.600" width="13.600" height="9" rx="1.900" fill="url(#slotCreamDeep)"/><rect x="5.200" y="10" width="13.600" height="8.800" rx="1.900" fill="url(#slotCream)"/><rect x="4.200" y="7.600" width="15.600" height="4" rx="1.600" fill="url(#slotCreamDeep)"/><rect x="4.200" y="7" width="15.600" height="3.800" rx="1.600" fill="url(#slotCream)"/><rect x="10.700" y="7" width="2.600" height="11.800" fill="url(#slotRed)"/><path d="M12 7.100c-1.300-2.900-4.700-3.100-4.500-1 .150 1.300 2.500 1.300 4.500 1Zm0 0c1.300-2.900 4.700-3.100 4.500-1-.150 1.300-2.500 1.300-4.500 1Z" fill="url(#slotRed)"/><ellipse cx="7.900" cy="8.200" rx="2.300" ry=".8" fill="url(#slotShine)"/>',
    berry: '<path d="M12 8.300c3.500 0 5.900 2.300 5.900 5.200 0 3.400-3 5.700-5.900 5.700s-5.900-2.300-5.900-5.700c0-2.900 2.400-5.200 5.900-5.200Z" transform="translate(0 .8)" fill="#b23a47"/><path d="M12 8.300c3.500 0 5.900 2.300 5.900 5.200 0 3.400-3 5.600-5.900 5.600s-5.900-2.200-5.900-5.600c0-2.900 2.400-5.200 5.900-5.200Z" fill="url(#slotBerry)"/><path d="M8.600 7.700 12 8.800l3.400-1.100-1.500-2.300h-3.800Z" fill="url(#slotLeaf)"/><ellipse cx="9.500" cy="11" rx="2.200" ry="1.400" transform="rotate(-25 9.500 11)" fill="url(#slotShine)"/><circle cx="10" cy="14" r=".65" fill="#fff1d6"/><circle cx="14" cy="13.300" r=".65" fill="#fff1d6"/><circle cx="12.300" cy="16.300" r=".65" fill="#fff1d6"/>',
    crown: '<path d="M5.300 17.400 4.300 8.700l4.400 3.400L12 6.200l3.300 5.900 4.400-3.400-1 8.700Z" transform="translate(0 .9)" fill="url(#slotGoldDeep)" stroke="url(#slotGoldDeep)" stroke-width="1.400" stroke-linejoin="round"/><path d="M5.300 17.400 4.300 8.700l4.400 3.400L12 6.200l3.300 5.900 4.400-3.400-1 8.700Z" fill="url(#slotGold)" stroke="url(#slotGold)" stroke-width="1.400" stroke-linejoin="round"/><circle cx="12" cy="14.600" r="1.150" fill="url(#slotPink)"/><circle cx="8.300" cy="14.900" r=".8" fill="#fff6ea" opacity=".9"/><circle cx="15.700" cy="14.900" r=".8" fill="#fff6ea" opacity=".9"/><ellipse cx="9.300" cy="11.200" rx="2" ry="1.100" transform="rotate(-20 9.300 11.200)" fill="url(#slotShine)"/>'
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  // 盲盒：奶油色盒身和盒盖，按钮红的丝带和蝴蝶结，底下一圈软阴影
  const BOX = `<svg viewBox="0 0 48 46" aria-hidden="true">
    <ellipse cx="24" cy="42.500" rx="17" ry="2.600" fill="#3b1f14" opacity=".22"/>
    <rect x="6" y="18" width="36" height="23.500" rx="5" fill="url(#slotCreamDeep)"/>
    <rect x="6" y="17" width="36" height="22.500" rx="5" fill="url(#slotCream)"/>
    <rect x="20" y="17" width="8" height="22.500" fill="url(#slotRed)"/>
    <rect x="3" y="11" width="42" height="10.500" rx="4.200" fill="url(#slotCreamDeep)"/>
    <rect x="3" y="10" width="42" height="9.800" rx="4.200" fill="url(#slotCream)"/>
    <rect x="20" y="10" width="8" height="9.800" fill="url(#slotRed)"/>
    <path d="M24 10.500c-3.800-8.200-13.200-8.200-12-2.600.7 3.300 6.400 3.300 12 2.600Zm0 0c3.800-8.200 13.200-8.200 12-2.600-.7 3.300-6.400 3.300-12 2.600Z" transform="translate(0 .9)" fill="url(#slotRedDeep)"/>
    <path d="M24 10.500c-3.800-8.200-13.200-8.200-12-2.600.7 3.300 6.400 3.300 12 2.600Zm0 0c3.800-8.200 13.200-8.200 12-2.600-.7 3.300-6.400 3.300-12 2.600Z" fill="url(#slotRed)"/>
    <rect x="21.300" y="7.600" width="5.400" height="4.600" rx="1.800" fill="url(#slotRed)"/>
    <ellipse cx="12" cy="12.800" rx="6" ry="1.700" fill="url(#slotShine)"/>
    <ellipse cx="16.500" cy="6" rx="2.600" ry="1.300" transform="rotate(-24 16.500 6)" fill="url(#slotShine)"/>
    <ellipse cx="12.500" cy="23" rx="4" ry="2.200" fill="url(#slotShine)" opacity=".6"/>
  </svg>`;

  // 抽奖音效（assets/audio/slot-spin.m4a，约 6 秒）：按下去一声 → 转轮转动 → 三声停顿 → 中奖的一段。
  // 画面跟着声音走：下面几个时刻是从音频里量出来的（毫秒，从开始播放算起），三个转轮依次在这三个点停稳，
  // 盲盒在中奖那一段响起时掉出来。没有声音（被浏览器拦了、加载失败）时画面仍按同样的节奏演。
  const SOUND_URL = 'assets/audio/slot-spin.m4a?v=20261222';
  const REEL_STOP_MS = [2240, 3170, 3920];
  const BOX_DROP_MS = 4490;
  const REEL_SETTLE_MS = 720;   // 每个转轮从开始减速到停稳用的时间
  // 整个页面只用一个播放器，弹窗重画时不重复下载
  let sharedSound = null;
  function slotSound() {
    if (!sharedSound) { sharedSound = new Audio(SOUND_URL); sharedSound.preload = 'auto'; }
    return sharedSound;
  }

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
      ${SLOT_DEFS}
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

    // 声音只在顾客按了按钮之后才播（浏览器不让自动出声）；关掉弹窗就停
    function playSound() {
      try { const sound = slotSound(); sound.currentTime = 0; const playing = sound.play(); if (playing && playing.catch) playing.catch(() => {}); } catch {}
    }
    function stopSound() { try { if (sharedSound) sharedSound.pause(); } catch {} }
    // 弹窗一打开就先把音频取好，按下去的时候才不会慢半拍
    try { slotSound(); } catch {}

    function startReels() {
      machine.classList.add('is-spinning');
      strips.forEach((strip) => { strip.style.transition = 'none'; strip.style.transform = ''; strip.classList.add('is-rolling'); });
    }
    // 第 index 个转轮减速停到最后一格（曲奇）
    function settleReel(index, duration) {
      const strip = strips[index];
      strip.classList.remove('is-rolling');
      void strip.offsetWidth;
      strip.style.transition = duration ? `transform ${duration}ms cubic-bezier(.12,.72,.18,1)` : 'none';
      strip.style.transform = `translateY(-${((strip.children.length - 1) / strip.children.length) * 100}%)`;
    }
    // 从按下按钮那一刻（startedAt）算起，三个转轮各自在音效里的那一声上停稳
    async function stopReels(startedAt) {
      if (reduced()) {
        strips.forEach((strip, index) => settleReel(index, 0));
        await wait(60);
      } else {
        for (let index = 0; index < strips.length; index += 1) {
          await wait(Math.max(0, startedAt + REEL_STOP_MS[index] - REEL_SETTLE_MS - performance.now()));
          if (disposed) return;
          settleReel(index, REEL_SETTLE_MS);
        }
        await wait(Math.max(0, startedAt + BOX_DROP_MS - performance.now()));
      }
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
      const startedAt = performance.now();
      if (!reduced()) playSound();
      startReels();
      try {
        const data = await siteApiRequest('/api/slot/draw', { method: 'POST', body: { round, device: deviceId(), test: ctx.testCode || undefined } });
        if (disposed) return;
        store.set(resultKey(round), { coupon: data.coupon, claimed: Boolean(data.claimed) });
        await stopReels(startedAt);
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
        stopSound();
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

    dialog.addEventListener('close', stopSound);
    init();
    return () => {
      disposed = true;
      stopSound();
      dialog.removeEventListener('close', stopSound);
      dialog.removeEventListener('click', onClick);
      dialog.classList.remove('wish-slot');
    };
  }

  window.MakkieSlot = { render };
})();
