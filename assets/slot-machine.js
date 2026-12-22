// 首页活动弹窗里的「老虎机拆盲盒」。
// 流程：按红色按钮 → 三个转轮滚动、依次停下 → 出货口掉出一个盲盒 → 点开盲盒看到券。
// 抽到什么由后台决定（每种奖固定数量，抽一个少一个，没有空奖），这里只负责演出来。
// 登录了：券直接进「我的」。没登录：给兑换码，登录后自动领取；也可以以后在「我的」里手动输入。
(() => {
  const t = (zh, en) => (getUiLang() === 'en' ? en : zh);
  // 转轮上的图案是 Makkie 自己的甜品：从「层层夹心」页那七张分层立体图里把甜品本体裁出来的小图
  // （assets/images/slot/sym-*.webp，160 像素，每张 6–8KB）。
  const SYMBOLS = ['basque', 'chiffon', 'dubai', 'pudding', 'napoleon', 'rice', 'cookie'];
  // 抽到什么奖，三个转轮就停在哪款甜品上；越好的奖，转轮格子、礼物盒和券卡的边框颜色越亮眼：
  // 黄（普通）→ 橙 → 紫 → 金（最好）。对应关系只在这里改。
  const PRIZE_LOOK = {
    taste: { symbol: 'pudding', tier: 'yellow' },   // 试吃机会 → 桂花柿子酒酿布丁奶糕
    off1: { symbol: 'cookie', tier: 'yellow' },     // $1 折扣券 → 金沙双黄胖曲奇
    off5: { symbol: 'dubai', tier: 'orange' },      // $5 折扣券 → 迪拜糯曲奇
    free: { symbol: 'napoleon', tier: 'purple' },   // 免费甜品一个 → 开心莓满拿破仑酥
    off10: { symbol: 'basque', tier: 'gold' }       // $10 折扣券 → 斑斓芭乐巴斯克
  };
  // 颜色以后台这场活动的设置为准（poll.tiers）；后台没给（老版本后台）就用上面的默认
  const TIER_NAMES = ['yellow', 'orange', 'purple', 'gold'];
  let activeTiers = null;
  const lookOf = (coupon) => {
    const base = PRIZE_LOOK[coupon && coupon.kind] || PRIZE_LOOK.off1;
    const chosen = activeTiers && coupon ? activeTiers[coupon.kind] : '';
    return TIER_NAMES.includes(chosen) ? { symbol: base.symbol, tier: chosen } : base;
  };
  const FINAL_SYMBOL = 'cookie';   // 还不知道抽到什么时最后一格先放它，知道了再换
  const symbolSrc = (name) => `assets/images/slot/sym-${name}.webp?v=20261222`;
  const icon = (name) => `<img src="${symbolSrc(name)}" alt="" width="160" height="160" decoding="async" draggable="false">`;
  // 掉出来的盲盒是画的：没有描边，靠上亮下暗的渐变、底下一层厚度、一块高光做出立体感；
  // 颜色只用机器上已有的奶油色和按钮红。渐变定义放在弹窗里的 SLOT_DEFS。
  const SLOT_DEFS = `<svg class="slot-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
    <linearGradient id="slotCream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6ea"/><stop offset=".6" stop-color="#f5e1cd"/><stop offset="1" stop-color="#e3c6ab"/></linearGradient>
    <linearGradient id="slotCreamDeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9b796"/><stop offset="1" stop-color="#c29c79"/></linearGradient>
    <linearGradient id="slotRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f08079"/><stop offset=".5" stop-color="#d9534b"/><stop offset="1" stop-color="#b3372f"/></linearGradient>
    <linearGradient id="slotRedDeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a32e27"/><stop offset="1" stop-color="#87221c"/></linearGradient>
    <radialGradient id="slotShine" cx=".35" cy=".25" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs></svg>`;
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

  // 礼炮：礼物盒掉出来的那一刻，从屏幕左下、右下两角往中间喷彩纸，颜色跟稀有度走，越好的奖喷得越多。
  // 金色另外带星星，拆开礼物盒时再喷一轮。系统开了减少动态效果时不喷。
  const CONFETTI = {
    yellow: { count: 44, colors: ['#f6e27a', '#fff3b0', '#ffffff', '#f2c94c'] },
    orange: { count: 78, colors: ['#f2994a', '#ffc48a', '#fff1dc', '#e8742a'] },
    purple: { count: 116, colors: ['#a06be0', '#d2b4ff', '#ffffff', '#ff9ad5', '#7c4ad0'] },
    gold: { count: 190, colors: ['#ffb800', '#ffd76a', '#fff2b0', '#ffffff', '#d99a00', '#ffe082'], stars: true }
  };
  function fireConfetti(host, tier) {
    const spec = CONFETTI[tier];
    if (!spec || !host || !host.isConnected) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'slot-confetti';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = window.innerWidth, height = window.innerHeight;
    canvas.width = width * ratio; canvas.height = height * ratio;
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    ctx.scale(ratio, ratio);
    const pieces = [];
    const power = Math.max(9, Math.min(19, height / 46));
    for (let index = 0; index < spec.count; index += 1) {
      const left = index % 2 === 0;
      // 左炮朝右上、右炮朝左上，角度和力道各自散开一点
      const angle = (left ? -Math.PI / 3.1 : -Math.PI + Math.PI / 3.1) + (Math.random() - 0.5) * 0.85;
      const speed = power * (0.55 + Math.random() * 0.75);
      pieces.push({
        x: left ? -8 : width + 8, y: height * (0.86 + Math.random() * 0.1),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: 5 + Math.random() * 6, spin: (Math.random() - 0.5) * 0.5, turn: Math.random() * Math.PI,
        color: spec.colors[index % spec.colors.length],
        shape: spec.stars && index % 4 === 0 ? 'star' : index % 3 === 0 ? 'dot' : 'strip',
        delay: Math.random() * 180, life: 1
      });
    }
    const star = (size) => {
      ctx.beginPath();
      for (let point = 0; point < 10; point += 1) {
        const radius = point % 2 ? size * 0.42 : size;
        ctx.lineTo(Math.cos(point * Math.PI / 5 - Math.PI / 2) * radius, Math.sin(point * Math.PI / 5 - Math.PI / 2) * radius);
      }
      ctx.closePath(); ctx.fill();
    };
    const startedAt = performance.now();
    let last = startedAt;
    function frame(now) {
      if (!canvas.isConnected) return;
      const step = Math.min(2.2, (now - last) / 16.7); last = now;
      const elapsed = now - startedAt;
      ctx.clearRect(0, 0, width, height);
      let alive = 0;
      for (const piece of pieces) {
        if (elapsed < piece.delay) { alive += 1; continue; }
        piece.vy += 0.34 * step; piece.vx *= Math.pow(0.992, step);
        piece.x += piece.vx * step; piece.y += piece.vy * step; piece.turn += piece.spin * step;
        if (elapsed > 1700) piece.life -= 0.022 * step;
        if (piece.life <= 0 || piece.y > height + 30) continue;
        alive += 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, piece.life));
        ctx.translate(piece.x, piece.y); ctx.rotate(piece.turn);
        ctx.fillStyle = piece.color;
        if (piece.shape === 'star') star(piece.size * 0.95);
        else if (piece.shape === 'dot') { ctx.beginPath(); ctx.arc(0, 0, piece.size * 0.42, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-piece.size / 2, -piece.size * 0.22 * Math.abs(Math.cos(piece.turn * 1.7)) - 1, piece.size, piece.size * 0.44 * Math.abs(Math.cos(piece.turn * 1.7)) + 2);
        ctx.restore();
      }
      if (alive && elapsed < 4200) requestAnimationFrame(frame); else canvas.remove();
    }
    requestAnimationFrame(frame);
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
      <div class="slot-card" data-tier="${lookOf(coupon).tier}" role="group" aria-label="${escapeHtml(couponLabel(coupon))}">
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
    cells.push(FINAL_SYMBOL);
    return `<div class="slot-reel"><div class="slot-strip" data-slot-strip>${cells.map((name) => `<span>${icon(name)}</span>`).join('')}</div></div>`;
  }

  function render(dialog, poll, ctx) {
    const round = poll.round;
    activeTiers = poll.tiers && typeof poll.tiers === 'object' ? poll.tiers : null;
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
        strips.forEach((strip, index) => { settleReel(index, 0); strip.parentElement.classList.add('is-landed'); });
        await wait(60);
      } else {
        for (let index = 0; index < strips.length; index += 1) {
          await wait(Math.max(0, startedAt + REEL_STOP_MS[index] - REEL_SETTLE_MS - performance.now()));
          if (disposed) return;
          settleReel(index, REEL_SETTLE_MS);
          const reel = strips[index].parentElement;
          setTimeout(() => { if (!disposed) reel.classList.add('is-landed'); }, REEL_SETTLE_MS);
        }
        await wait(Math.max(0, startedAt + BOX_DROP_MS - performance.now()));
      }
      machine.classList.remove('is-spinning');
    }
    function resetReels() {
      strips.forEach((strip) => { strip.classList.remove('is-rolling'); strip.style.transition = 'none'; strip.style.transform = ''; strip.parentElement.classList.remove('is-landed'); });
      machine.classList.remove('is-spinning');
      delete machine.dataset.tier;
    }

    async function spin() {
      if (busy) return;
      // 要先登录才能抽：弹出登录窗；登录好了会回到这里，没登就关掉登录窗也会回到这里
      if (!loggedIn()) { ctx.login(); return; }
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
        // 知道抽到什么了：把每个转轮最后一格换成这种奖对应的甜品，停稳时再亮出稀有度的颜色
        const look = lookOf(data.coupon);
        strips.forEach((strip) => { const last = strip.lastElementChild && strip.lastElementChild.querySelector('img'); if (last) last.src = symbolSrc(look.symbol); });
        machine.dataset.tier = look.tier;
        await stopReels(startedAt);
        if (disposed) return;
        machine.classList.add('is-won');
        fireConfetti(dialog, look.tier);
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
        if (lookOf(data.coupon).tier === 'gold') fireConfetti(dialog, 'gold');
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
