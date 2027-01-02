// 首页活动弹窗里的「老虎机拆盲盒」。
// 流程：拉机器右侧的摇杆（或按下面的「摇一下」）→ 三个转轮滚动、依次停下 → 出货口掉出一个盲盒 → 点开盲盒看到券。
// 抽到什么由后台决定（每种奖固定数量，抽一个少一个，没有空奖），这里只负责演出来。
// 登录了：券直接进「我的」。没登录：给兑换码，登录后自动领取；也可以以后在「我的」里手动输入。
(() => {
  const t = (zh, en) => (getUiLang() === 'en' ? en : zh);
  // 转轮上的图案是 Makkie 自己的甜品：从「层层夹心」页那七张分层立体图里把甜品本体裁出来的小图
  // （assets/images/slot/sym-*.webp，160 像素，每张 6–8KB）。
  const SYMBOLS = ['basque', 'chiffon', 'dubai', 'pudding', 'napoleon', 'rice', 'cookie'];
  // 抽到什么奖，三个转轮就停在哪款甜品上；颜色分七档，从最普通到最稀有：
  // 白 → 蓝 → 紫 → 橙 → 红 → 金 → 青。每种奖用哪一档由后台这场活动的设置决定，下面是后台没给时的默认。
  const PRIZE_LOOK = {
    taste: { symbol: 'dubai', tier: 'white' },      // 试吃机会 → 迪拜糯曲奇
    off1: { symbol: 'cookie', tier: 'blue' },       // $1 代金券 → 金沙双黄胖曲奇
    off5: { symbol: 'pudding', tier: 'purple' },    // $5 代金券 → 桂花柿子酒酿布丁奶糕
    free: { symbol: 'napoleon', tier: 'orange' },   // 免费甜品一个 → 开心莓满拿破仑酥
    off10: { symbol: 'basque', tier: 'gold' },      // $10 代金券 → 斑斓芭乐巴斯克
    none: { symbol: 'rice', tier: 'white' }         // 什么都没有：三个转轮停在不一样的甜品上（见 BLANK_SYMBOLS），不亮颜色
  };
  // 颜色以后台这场活动的设置为准（poll.tiers）；后台没给（老版本后台）就用上面的默认
  const TIER_NAMES = ['white', 'blue', 'purple', 'orange', 'red', 'gold', 'teal'];
  let activeTiers = null;
  const lookOf = (coupon) => {
    // 后台自己新建的奖品没有固定名字：图案按它抵什么来，颜色用券上带的
    const own = coupon && !PRIZE_LOOK[coupon.kind] ? (coupon.type === 'percent' ? { symbol: 'chiffon', tier: 'white' }
      : coupon.type === 'free' ? PRIZE_LOOK.free : coupon.type === 'taste' ? PRIZE_LOOK.taste
        : coupon.amount >= 10 ? PRIZE_LOOK.off10 : coupon.amount >= 5 ? PRIZE_LOOK.off5 : PRIZE_LOOK.off1) : null;
    const base = own || PRIZE_LOOK[coupon && coupon.kind] || PRIZE_LOOK.off1;
    const chosen = (coupon && coupon.tier) || (activeTiers && coupon ? activeTiers[coupon.kind] : '');
    return TIER_NAMES.includes(chosen) ? { symbol: base.symbol, tier: chosen } : base;
  };
  const BLANK_SYMBOLS = ['chiffon', 'rice', 'cookie'];   // 没中奖时三个转轮各停一款，凑不成一排
  const isBlank = (coupon) => Boolean(coupon) && coupon.kind === 'none';
  // 摇杆的两块图，照用户给的参考图画：机身侧面伸出来的奶油色圆柱轴座（端面一颗螺丝），
  // 粉白相间的糖果棒做杆，顶上一颗半透明的粉色玻璃桃心。
  const LEVER_BASE = `<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><defs>
    <linearGradient id="slotLvBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf3"/><stop offset=".45" stop-color="#f6e8da"/><stop offset="1" stop-color="#d8c0ad"/></linearGradient>
    <linearGradient id="slotLvCap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf0e4"/><stop offset="1" stop-color="#e2ccb9"/></linearGradient>
    <radialGradient id="slotLvBolt" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f4f1ec"/><stop offset=".6" stop-color="#a9a199"/><stop offset="1" stop-color="#6f675f"/></radialGradient></defs>
    <ellipse cx="11" cy="32" rx="7.5" ry="24" fill="#e6d2c0"/>
    <ellipse cx="10" cy="32" rx="6.5" ry="23" fill="url(#slotLvCap)"/>
    <path d="M10 13h26a19 19 0 0 1 0 38H10z" fill="url(#slotLvBody)"/>
    <path d="M12 15.5h23" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="44" cy="32" rx="10.5" ry="18.5" fill="url(#slotLvCap)" stroke="#d4bca8" stroke-width=".8"/>
    <circle cx="45" cy="32" r="3.6" fill="url(#slotLvBolt)"/>
    <path d="M42.6 32h4.8" stroke="#5d564f" stroke-width=".9" stroke-linecap="round"/></svg>`;
  const LEVER_ARM = `<svg viewBox="0 0 40 120" aria-hidden="true" focusable="false"><defs>
    <pattern id="slotLvStripe" width="10" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)"><rect width="10" height="13" fill="#fffaf6"/><rect width="10" height="6" fill="#f0739a"/></pattern>
    <linearGradient id="slotLvRound" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a2a45" stop-opacity=".34"/><stop offset=".3" stop-color="#fff" stop-opacity=".5"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#7a2a45" stop-opacity=".36"/></linearGradient>
    <radialGradient id="slotLvKnob" cx=".4" cy=".34" r=".78"><stop offset="0" stop-color="#ffd3df"/><stop offset=".38" stop-color="#ff86ac"/><stop offset=".75" stop-color="#ee5b8d"/><stop offset="1" stop-color="#cf3b74"/></radialGradient>
    <radialGradient id="slotLvShine" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <rect x="14.5" y="30" width="11" height="89" rx="5.5" fill="url(#slotLvStripe)"/>
    <rect x="14.5" y="30" width="11" height="89" rx="5.5" fill="url(#slotLvRound)"/>
    <rect x="15.5" y="33" width="9" height="7" rx="3" fill="#f79ab8" fill-opacity=".9"/>
    <g class="slot-lever-knob">
      <path d="M20 37.5C8.6 29 2.6 22.4 2.6 14.6 2.6 8.4 7.3 3.8 13 3.8c2.9 0 5.4 1.4 7 3.7 1.6-2.3 4.1-3.7 7-3.7 5.7 0 10.4 4.6 10.4 10.8 0 7.8-6 14.400-17.400 22.900z" fill="url(#slotLvKnob)" fill-opacity=".93"/>
      <path d="M20 34.2C10.400 26.900 5.600 21.200 5.600 14.800" fill="none" stroke="#ffd8e4" stroke-opacity=".55" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M33.800 17.500c-1.300 5-5.300 9.400-11.200 13.900" fill="none" stroke="#b62c62" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="11.800" cy="11.200" rx="4.800" ry="3.200" fill="url(#slotLvShine)" transform="rotate(-32 11.800 11.200)"/>
      <ellipse cx="27.600" cy="9.600" rx="2.600" ry="1.700" fill="#fff" fill-opacity=".75" transform="rotate(28 27.600 9.600)"/>
      <circle cx="20" cy="22" r="5" fill="#fff" fill-opacity=".14"/></g></svg>`;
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

  // 烟花：礼物盒掉出来的那一刻，从老虎机背后往上、往两边炸开，颜色跟稀有度走，越好的奖炸得越多。
  // 画布垫在机器图的后面，所以彩纸是从机器轮廓外面冒出来的。最稀有的两档带星星，拆开礼物盒时再炸一轮。
  // 系统开了减少动态效果时不放。
  const CONFETTI = {
    white: { count: 40, colors: ['#b9c4d1', '#dfe6ee', '#9aa7b6', '#f1e6d4'] },
    blue: { count: 62, colors: ['#4a9cf5', '#9cc8ff', '#2f7fe0', '#cfe4ff'] },
    purple: { count: 86, colors: ['#a06be0', '#d2b4ff', '#7c4ad0', '#f0e4ff'] },
    orange: { count: 110, colors: ['#f2994a', '#ffc48a', '#e8742a', '#ffe0c2'] },
    red: { count: 136, colors: ['#e5484d', '#ff9a9e', '#c22b33', '#ffd0d2'] },
    gold: { count: 170, colors: ['#ffb800', '#ffd76a', '#d99a00', '#ffe082', '#fff2b0'], stars: true },
    teal: { count: 210, colors: ['#2fd6c3', '#8ff3e6', '#12b3a2', '#c9fff7', '#ffd76a'], stars: true }
  };
  // 最稀有的两档（金、青）拆开礼物盒时再炸一轮
  const TOP_TIERS = ['gold', 'teal'];
  function fireConfetti(stage, anchor, tier) {
    const spec = CONFETTI[tier];
    if (!spec || !stage || !stage.isConnected || !anchor) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'slot-confetti';
    canvas.setAttribute('aria-hidden', 'true');
    stage.insertBefore(canvas, stage.firstChild);
    const area = stage.getBoundingClientRect(), body = anchor.getBoundingClientRect();
    const width = Math.max(1, stage.clientWidth), height = Math.max(1, stage.scrollHeight);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.height = height + 'px';
    canvas.width = width * ratio; canvas.height = height * ratio;
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    ctx.scale(ratio, ratio);
    // 炸点：机器背后、屏幕那个高度的正中
    const originX = body.left - area.left + body.width / 2;
    const originY = body.top - area.top + stage.scrollTop + body.height * 0.34;
    const reach = Math.max(body.width * 0.62, 120);
    const pieces = [];
    for (let index = 0; index < spec.count; index += 1) {
      // 朝上半圈散开，两侧多一点，这样从机器左右两边冒出来的更明显
      const side = index % 2 ? 1 : -1;
      const angle = -Math.PI / 2 + side * (0.25 + Math.random() * 1.2);
      const speed = (reach / 15) * (0.6 + Math.random() * 0.85);
      pieces.push({
        x: originX + (Math.random() - 0.5) * body.width * 0.3, y: originY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: 5 + Math.random() * 6, spin: (Math.random() - 0.5) * 0.5, turn: Math.random() * Math.PI,
        color: spec.colors[index % spec.colors.length],
        shape: spec.stars && index % 4 === 0 ? 'star' : index % 3 === 0 ? 'dot' : 'strip',
        delay: Math.random() * 220, life: 1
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
        piece.vy += 0.2 * step; piece.vx *= Math.pow(0.985, step); piece.vy *= Math.pow(0.992, step);
        piece.x += piece.vx * step; piece.y += piece.vy * step; piece.turn += piece.spin * step;
        if (elapsed > 1500) piece.life -= 0.02 * step;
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
    // 后台给这种奖写了说明就用后台的，没写用下面的默认
    const custom = coupon.hint && (coupon.hint[getUiLang()] || coupon.hint.zh);
    if (custom) return custom;
    if (coupon.type === 'percent') return t('下单时选用，整单打折。', 'Pick it at checkout for a discount on your whole order.');
    if (coupon.type === 'amount') return t('下单时选用，直接从订单里减。', 'Pick it at checkout and it comes straight off your order.');
    if (coupon.type === 'none') return t('谢谢参与，下次再来试试手气。', 'Thanks for playing. Better luck next time.');
    if (coupon.type === 'free') return t('下单时选用，抵掉订单里最贵的一个甜品（不含整糕）。', 'Pick it at checkout: it covers the priciest dessert in your order (whole cakes excluded).');
    return t('下单时选用，自提时找 Makkie 领试吃。', 'Pick it at checkout, then ask Makkie for your tasting at pickup.');
  }
  function formatDay(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // 票根上竖着写的类型：折扣券（整单打折）/ 代金券（抵钱）/ 抵扣券（抵甜品），叫法只在 coupons.js 里定一处
  function couponCategory(coupon) {
    return window.MakkieCoupons.typeName(coupon);
  }
  // 这张券的样子：一张撕下来的票——左边是票根（类型、条码），中间一道打孔线，右边是内容。
  // 纸的颜色跟稀有度走。抽完当场看到的，和再次打开弹窗看到的是同一张。
  // 没中奖：不是票，一张虚线框的小卡，写后台填的名称和说明（没填用默认）
  function blankHtml(coupon, again) {
    return `
      <div class="slot-card slot-card--blank" role="group" aria-label="${escapeHtml(couponLabel(coupon))}">
        <div class="slot-blank">
          <p class="slot-card-prize">${escapeHtml(couponLabel(coupon))}</p>
          <p class="slot-card-hint">${escapeHtml(couponHint(coupon))}</p>
        </div>
        <div class="slot-card-actions">
          ${again ? `<button type="button" class="slot-button slot-button--primary" data-slot-again>${escapeHtml(t('再摇一次', 'Spin again'))}</button>` : ''}
          <button type="button" class="slot-button" data-close>${escapeHtml(t('知道了', 'Got it'))}</button>
        </div>
      </div>`;
  }
  function cardHtml(coupon, claimed, note, again) {
    return `
      <div class="slot-card" data-tier="${lookOf(coupon).tier}" role="group" aria-label="${escapeHtml(couponLabel(coupon))}">
        <div class="slot-ticket">
          <div class="slot-ticket-stub" aria-hidden="true">
            <span class="slot-ticket-bars"></span>
            <span class="slot-ticket-value"><b>${escapeHtml(couponCategory(coupon))}</b></span>
          </div>
          <div class="slot-ticket-body">
            <p class="slot-card-prize">${escapeHtml(couponLabel(coupon))}</p>
            <p class="slot-card-hint">${escapeHtml(couponHint(coupon))}</p>
            <div class="slot-card-code"><small>${escapeHtml(t('兑换码', 'Code'))}</small><strong>${escapeHtml(coupon.code || '')}</strong></div>
            <p class="slot-card-expiry">${escapeHtml(t('有效期至', 'Valid until'))} ${escapeHtml(formatDay(coupon.expiresAt))}</p>
          </div>
        </div>
        <p class="slot-card-note" data-slot-note>${escapeHtml(note || (claimed
          ? t('已经放进「我的」→ 优惠券。', 'Saved to My account → Coupons.')
          : t('请截图保存兑换码。登录后会自动放进「我的」，也可以以后在「我的」里输入。', 'Screenshot this code. Sign in and it is added to your account, or enter it later under My account.')))}</p>
        <div class="slot-card-actions">
          ${claimed ? '' : `<button type="button" class="slot-button slot-button--primary" data-slot-login>${escapeHtml(t('登录领取', 'Sign in to claim'))}</button>`}
          ${again ? `<button type="button" class="slot-button slot-button--primary" data-slot-again>${escapeHtml(t('再摇一次', 'Spin again'))}</button>` : ''}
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

  // 「摇一下」下面只有一句「参与抽奖即表示同意《抽奖规则》」，点开才看到规则全文（盖在弹窗上面的一页）。
  // 几率由后台按这场活动的设置算好（poll.odds），这里不写死；后台没给（老版本后台）就不列几率表。同名的奖合在一起算。
  function rulesHtml(poll) {
    const odds = new Map();
    (Array.isArray(poll.odds) ? poll.odds : []).forEach((row) => { const name = t(row.zh, row.en); odds.set(name, (odds.get(name) || 0) + (Number(row.percent) || 0)); });
    const table = odds.size ? `<table><thead><tr><th scope="col">${escapeHtml(t('奖品', 'Prize'))}</th><th scope="col">${escapeHtml(t('中奖几率', 'Odds'))}</th></tr></thead><tbody>${
      [...odds].map(([name, percent]) => `<tr><td>${escapeHtml(name)}</td><td>${percent > 0 && percent < 0.1 ? '&lt;0.1' : Number(percent.toFixed(1))}%</td></tr>`).join('')}</tbody></table>` : '';
    const times = Number(poll.perUser) || 1;
    const section = (title, text, extra = '') => `<section><h4>${escapeHtml(title)}</h4>${extra}<p>${escapeHtml(text)}</p></section>`;
    return `<div class="slot-rules" data-slot-rules role="region" aria-labelledby="slotRulesTitle" hidden>
      <div class="slot-rules-head"><h3 id="slotRulesTitle">${escapeHtml(t('抽奖规则', 'Official Rules'))}</h3></div>
      <div class="slot-rules-body" tabindex="0">
        ${section(t('一、参与方式', '1. How to enter'), t(
          `本活动免费参加，无需购买任何商品。登录 Makkie Mua 账号后即可抽奖，${times === 1 ? '每人限抽 1 次' : `每人最多抽 ${times} 次，且最多获得 1 张优惠券`}。经识别属于同一人的多个账号，合并计算。`,
          `Free to enter; no purchase necessary. Sign in to your Makkie Mua account to spin. Limit ${times === 1 ? '1 spin per person' : `${times} spins and 1 coupon per person`}. Multiple accounts identified as belonging to one person count as one.`))}
        ${section(t('二、奖品与中奖几率', '2. Prizes and odds'), (table ? t('以上为活动起始几率，实际几率随剩余奖品变化。', 'These are the starting odds. Actual odds change with the prizes remaining. ') : '')
          + t('奖品数量有限，发完即止。抽奖结果由系统随机产生。', 'Prizes are limited and available while they last. Results are generated at random by our system.'), table)}
        ${section(t('三、优惠券使用', '3. Using your coupon'), t(
          '优惠券存入中奖账号，须在券面有效期内于下单时使用。每张限用一次，每笔订单限用一张，不可兑换现金，不找零。',
          'Coupons are saved to the winning account and must be used at checkout before the expiry date shown. Each coupon may be used once, one coupon per order. Coupons cannot be exchanged for cash, and no change is given.'))}
        ${section(t('四、公平参与', '4. Fair play'), t(
          '禁止以注册多个账号、使用程序或脚本、利用系统漏洞等任何不正当方式参与抽奖。一经发现，Makkie Mua 有权取消其参与资格，并作废由此获得的优惠券。',
          'Entering by unfair means, including multiple accounts, bots or scripts, or exploiting system errors, is prohibited. Makkie Mua may disqualify anyone who does so and void any coupons obtained.'))}
        ${section(t('五、其他', '5. General'), t(
          '如遇系统故障或其他无法控制的情况，Makkie Mua 有权调整、暂停或终止本活动。在适用法律允许的范围内，Makkie Mua 保留对本活动的最终解释权。',
          'Makkie Mua may change, suspend or end this promotion in the event of a system failure or other circumstances beyond its control. To the extent permitted by applicable law, Makkie Mua reserves the right of final interpretation of this promotion.'))}
      </div>
      <div class="slot-rules-foot"><button type="button" class="slot-button slot-button--primary" data-slot-rules-close>${escapeHtml(t('返回抽奖', 'Back'))}</button></div>
    </div>`;
  }

  function render(dialog, poll, ctx) {
    const round = poll.round;
    activeTiers = poll.tiers && typeof poll.tiers === 'object' ? poll.tiers : null;
    const loggedIn = () => Boolean(siteState.auth?.user);
    let busy = false;
    let disposed = false;
    // 测试模式的活动：后台要看到测试密码才给名额、才让抽
    // 测试模式的活动可以一直摇：不恢复上次的结果，抽完出「再摇一次」；次数由后台放开，盒子里的数量照扣
    const testing = Boolean(poll.test);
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
          <div class="slot-lights" aria-hidden="true">${'<i></i>'.repeat(9)}</div>
          <button type="button" class="slot-lever" data-slot-spin aria-label="${escapeHtml(t('拉下摇杆，摇一次', 'Pull the lever to spin'))}"><span class="slot-lever-base">${LEVER_BASE}</span><span class="slot-lever-arm">${LEVER_ARM}</span></button>
          <div class="slot-tray"><button type="button" class="slot-box" data-slot-box hidden aria-label="${escapeHtml(t('拆开盲盒', 'Open the box'))}">${BOX}</button></div>
        </div>
        <div class="slot-result" data-slot-result hidden></div>
      </div>
      <p class="slot-status" role="status" data-slot-status></p>
      <div class="slot-actions"><button type="button" class="slot-button slot-button--primary" data-slot-spin data-slot-main>${escapeHtml(t('摇一下', 'Spin'))}</button><button type="button" class="slot-button slot-button--skip" data-slot-skip hidden>${escapeHtml(t('直接开奖', 'Show result'))}</button></div>
      <p class="slot-terms" data-slot-terms>${escapeHtml(t('参与抽奖即表示同意', 'By spinning, you agree to the '))}<button type="button" data-slot-rules-open>${escapeHtml(t('《抽奖规则》', 'Official Rules'))}</button></p>
      ${rulesHtml(poll)}`;

    const machine = dialog.querySelector('[data-slot-machine]');
    const stage = dialog.querySelector('.slot-stage');
    const status = dialog.querySelector('[data-slot-status]');
    const main = dialog.querySelector('[data-slot-main]');
    const skip = dialog.querySelector('[data-slot-skip]');
    const actions = dialog.querySelector('.slot-actions');
    // 「直接开奖」：摇的过程中可以跳过动画。activeSpin 是当前这一次摇的编号，skippedSpin 记被跳过的那一次
    let activeSpin = 0, skippedSpin = -1, skipSpin = null;
    const result = dialog.querySelector('[data-slot-result]');
    const box = dialog.querySelector('[data-slot-box]');
    const strips = [...dialog.querySelectorAll('[data-slot-strip]')];
    const terms = dialog.querySelector('[data-slot-terms]');   // 抽完、抽过之后收起
    // 规则页盖住整个弹窗：开着时后面的内容不能点、不能聚焦；按 Esc 先收规则页，不关弹窗
    const rules = dialog.querySelector('[data-slot-rules]');
    function toggleRules(open) {
      rules.hidden = !open;
      [...dialog.children].forEach((child) => { if (child !== rules) child.inert = open; });
      if (open) { rules.querySelector('.slot-rules-body').scrollTop = 0; rules.querySelector('.slot-rules-body').focus({ preventScroll: true }); }
      else terms.querySelector('button').focus({ preventScroll: true });
    }
    // 键盘按 Esc 走 keydown，手机返回手势走 cancel，两个都要拦
    function onDismiss(event) {
      if (rules.hidden || (event.type === 'keydown' && event.key !== 'Escape')) return;
      event.preventDefault();
      toggleRules(false);
    }
    const setStatus = (text) => { status.textContent = text || ''; };
    const setSpinEnabled = (enabled) => dialog.querySelectorAll('[data-slot-spin]').forEach((button) => { button.disabled = !enabled; });

    // 抽到之后弹窗上面的标题和说明换成一句「恭喜」；测试模式再摇一次时换回原来的
    const headTitle = dialog.querySelector('.wish-head h2');
    const headNote = dialog.querySelector('.wish-head p');
    const headTitleHtml = headTitle ? headTitle.innerHTML : '';
    function setCongrats(on) {
      if (headTitle) { if (on) headTitle.textContent = t('恭喜', 'Congrats'); else headTitle.innerHTML = headTitleHtml; }
      if (headNote) headNote.hidden = on;
    }

    // 名额发放结束：摇杆和「摇一下」收起，灯带和桃心一颗颗熄灭、屏幕暗下去；标题和那一行字由后台设
    let holdTimer = 0, keepHold = false;
    function showSoldOut() {
      const own = poll.soldOutText || {}, lang = t('zh', 'en');
      poll.soldOut = true;   // 首屏入口跟着换成「已抽完」
      if (machine.classList.contains('is-soldout')) return;   // 已经是抽完的样子：不重画
      setSpinEnabled(false);
      main.hidden = true;
      terms.hidden = true;
      if (headTitle) headTitle.textContent = own.title?.[lang] || t('祝大家圣诞快乐', 'Merry Christmas');
      if (headNote) headNote.hidden = true;
      setStatus(own.note?.[lang] || t('这期抽完啦，谢谢大家，下次早点来。', 'This round is all gone. Thank you, and come a little earlier next time.'));
      machine.classList.add('is-soldout');
      actions.querySelector('[data-slot-shop]')?.remove();
      actions.insertAdjacentHTML('beforeend', `<a class="slot-button slot-button--primary slot-shop-link" data-slot-shop href="shop.html">${escapeHtml(t('去看看甜品', 'See our desserts'))}</a>`);
    }
    // 先按「已抽完」画了，后台却说还有名额（后台加了奖），或这个人其实有券：换回来
    function clearSoldOut() {
      if (!machine.classList.contains('is-soldout')) return;
      poll.soldOut = false;
      machine.classList.remove('is-soldout');
      actions.querySelector('[data-slot-shop]')?.remove();
      setCongrats(false);
      setStatus('');
      main.hidden = false;
      terms.hidden = false;
    }
    // 点开就先留一个名额，免得几个人抢最后一个。留多久由后台定（1 分钟），到时间就让给别人，不续；
    // 没摇就关掉时放回去。后台还没有这个接口时退回只问还剩几个
    async function reserve() {
      clearTimeout(holdTimer);
      const state = await siteApiRequest('/api/slot/hold', { method: 'POST', body: { round, device: deviceId(), test: ctx.testCode || undefined } });
      if (!dialog.open) letGo();   // 等回话的时候弹窗已经关了
      if (disposed || !dialog.open) return state;
      return state;
    }
    function letGo() {
      clearTimeout(holdTimer);
      if (keepHold || busy) return;
      siteApiRequest('/api/slot/release', { method: 'POST', body: { round, device: deviceId() } }).catch(() => {});
    }

    function showCard(coupon, claimed, note) {
      const gone = poll.soldOut;
      clearSoldOut();
      poll.soldOut = gone;   // 看自己的券不影响首屏入口
      if (isBlank(coupon)) {
        // 没中奖：标题不换成「恭喜」
        result.innerHTML = blankHtml(coupon, testing);
        result.hidden = false;
        machine.classList.add('is-done');
        main.hidden = true;
        terms.hidden = true;
        setStatus('');
        return;
      }
      setCongrats(true);
      result.innerHTML = cardHtml(coupon, claimed, note, testing);
      result.hidden = false;
      machine.classList.add('is-done');
      main.hidden = true;
      terms.hidden = true;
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
      const saved = testing ? null : store.get(resultKey(round));
      if (testing) { /* 直接看还能不能抽 */ }
      else if (saved && isBlank(saved.coupon)) { showCard(saved.coupon, true); return; }
      else if (loggedIn()) {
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
        const state = await reserve().catch(() => siteApiRequest(`/api/slot/state?round=${encodeURIComponent(round)}&device=${encodeURIComponent(deviceId())}${testQuery}`));
        if (disposed) return;
        if (!state.remaining) return showSoldOut();
        clearSoldOut();
        if (!state.left) { main.hidden = true; terms.hidden = true; return setStatus(t('这期活动你已经抽过了。', 'You have already had your spin this round.')); }
        if (state.waiting) {
          // 剩下的都被正开着弹窗的人留着：先等着，有人放回来就能摇
          main.hidden = true;
          setStatus(t('有人正在试手气，请稍等。', 'Someone is trying their luck. Please wait a moment.'));
          clearTimeout(holdTimer);
          holdTimer = setTimeout(() => { if (!disposed && dialog.open) init(); }, 15000);
          return;
        }
        // 还剩几个不告诉顾客（后台自己看得到）
        main.hidden = false;
        setStatus('');
        setSpinEnabled(true);
      } catch (error) {
        if (!disposed && !machine.classList.contains('is-soldout')) { main.hidden = true; setStatus(error.message); }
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
    async function stopReels(startedAt, seq) {
      const stale = () => disposed || seq !== activeSpin || skippedSpin === seq;
      if (reduced()) {
        strips.forEach((strip, index) => { settleReel(index, 0); strip.parentElement.classList.add('is-landed'); });
        await wait(60);
      } else {
        for (let index = 0; index < strips.length; index += 1) {
          await wait(Math.max(0, startedAt + REEL_STOP_MS[index] - REEL_SETTLE_MS - performance.now()));
          if (stale()) return;
          settleReel(index, REEL_SETTLE_MS);
          const reel = strips[index].parentElement;
          setTimeout(() => { if (!stale()) reel.classList.add('is-landed'); }, REEL_SETTLE_MS);
        }
        await wait(Math.max(0, startedAt + BOX_DROP_MS - performance.now()));
      }
      if (stale()) return;
      machine.classList.remove('is-spinning');
    }
    function resetReels() {
      strips.forEach((strip) => { strip.classList.remove('is-rolling'); strip.style.transition = 'none'; strip.style.transform = ''; strip.parentElement.classList.remove('is-landed'); });
      machine.classList.remove('is-spinning');
      delete machine.dataset.tier;
    }

    // 测试模式：收起券，机器回到没摇之前的样子，再问一次后台还能不能抽
    function again() {
      activeSpin += 1;   // 上一次摇留下的定时动作作废
      setCongrats(false);
      result.hidden = true;
      result.innerHTML = '';
      machine.classList.remove('is-done', 'is-won');
      box.hidden = true;
      box.classList.remove('is-open');
      delete box.dataset.coupon;
      box._slot = null;
      resetReels();
      main.hidden = false;
      terms.hidden = false;
      init();
    }

    async function spin() {
      if (busy) return;
      // 要先登录才能抽：弹出登录窗；登录好了会回到这里，没登就关掉登录窗也会回到这里
      if (!loggedIn()) { keepHold = true; ctx.login(); return; }   // 去登录时名额还留着
      busy = true;
      let recheck = false;
      setSpinEnabled(false);
      // 摇杆压下去再弹回（不管是拉的摇杆还是按的「摇一下」）
      machine.classList.remove('is-pulled'); void machine.offsetWidth; machine.classList.add('is-pulled');
      // 摇的过程中把「摇一下」换成「直接开奖」
      const seq = ++activeSpin;
      const skipped = new Promise((resolve) => { skipSpin = () => { skippedSpin = seq; resolve(); }; });
      main.hidden = true;
      skip.hidden = false;
      setStatus(t('转起来了…', 'Spinning…'));
      const startedAt = performance.now();
      if (!reduced()) playSound();
      startReels();
      try {
        const data = await siteApiRequest('/api/slot/draw', { method: 'POST', body: { round, device: deviceId(), test: ctx.testCode || undefined } });
        if (disposed) return;
        if (!testing) store.set(resultKey(round), { coupon: data.coupon, claimed: Boolean(data.claimed) });
        // 知道抽到什么了：把每个转轮最后一格换成这种奖对应的甜品，停稳时再亮出稀有度的颜色
        const look = lookOf(data.coupon);
        const blank = isBlank(data.coupon);
        strips.forEach((strip, index) => { const last = strip.lastElementChild && strip.lastElementChild.querySelector('img'); if (last) last.src = symbolSrc(blank ? BLANK_SYMBOLS[index % BLANK_SYMBOLS.length] : look.symbol); });
        if (!blank) machine.dataset.tier = look.tier;
        await Promise.race([stopReels(startedAt, seq), skipped]);
        if (disposed) return;
        const jumped = skippedSpin === seq;
        skipSpin = null;
        skip.hidden = true;
        if (jumped) {
          // 直接开奖：声音停掉，转轮立刻停在结果上，不掉盒子，直接亮出券（或没中奖的卡）
          stopSound();
          strips.forEach((strip, index) => { settleReel(index, 0); strip.parentElement.classList.add('is-landed'); });
          machine.classList.remove('is-spinning');
          if (!blank) {
            machine.classList.add('is-won');
            if (TOP_TIERS.includes(look.tier)) fireConfetti(stage, machine, look.tier);
          }
          showCard(data.coupon, blank ? true : Boolean(data.claimed));
          return;
        }
        if (blank) {
          // 没中奖：不掉盒子、不放烟花，中奖的那段声音也停掉
          stopSound();
          // 先让人看清三个转轮没对上，再出卡片
          setStatus(t('差一点点…', 'So close…'));
          await wait(reduced() ? 0 : 1100);
          if (disposed) return;
          showCard(data.coupon, true);
          return;
        }
        machine.classList.add('is-won');
        fireConfetti(stage, machine, look.tier);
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
        recheck = error.status === 409;
      } finally {
        skipSpin = null;
        skip.hidden = true;
        busy = false;
      }
      // 留的名额过了时间、被别人占了或抽走了：重新问一次，该等的接着等，抽完了就显示抽完
      if (recheck && !disposed && dialog.open) init();
    }

    dialog.addEventListener('click', onClick);
    function onClick(event) {
      if (disposed || !dialog.classList.contains('wish-slot')) return;
      if (event.target.closest('[data-slot-rules-open]')) { toggleRules(true); return; }
      if (event.target.closest('[data-slot-rules-close]')) { toggleRules(false); return; }
      if (event.target.closest('[data-slot-skip]')) { if (skipSpin) skipSpin(); return; }
      if (event.target.closest('[data-slot-spin]')) { spin(); return; }
      if (event.target.closest('[data-slot-box]') && box._slot) {
        const data = box._slot;
        box._slot = null;
        box.classList.add('is-open');
        if (TOP_TIERS.includes(lookOf(data.coupon).tier)) fireConfetti(stage, machine, lookOf(data.coupon).tier);
        setTimeout(() => { if (!disposed) showCard(data.coupon, Boolean(data.claimed)); }, reduced() ? 0 : 380);
        return;
      }
      if (testing && event.target.closest('[data-slot-again]')) { again(); return; }
      if (event.target.closest('[data-slot-login]')) ctx.login();
    }

    dialog.addEventListener('cancel', onDismiss);
    dialog.addEventListener('keydown', onDismiss);
    // 弹窗开着、还没摇的时候被别人抽完了：当场换成抽完的样子。正在摇、已经在看券的不动
    const onSoldOut = (event) => { if (event.detail === round && !disposed && !busy && !main.hidden) { clearTimeout(holdTimer); showSoldOut(); } };
    document.addEventListener('makkie:slot-soldout', onSoldOut);
    dialog.addEventListener('close', stopSound);
    dialog.addEventListener('close', letGo);
    // 点开之前就知道抽完了：第一眼就是抽完的样子，不先露出「摇一下」再跳。这台设备有抽奖结果的，照旧先看结果
    if (poll.soldOut && (testing || !store.get(resultKey(round)))) showSoldOut();
    setSpinEnabled(false);   // 问到还能摇才亮，不先亮一下再变灰
    // 弹窗是先放内容再打开的：等它打开了再去留名额
    setTimeout(init, 0);
    return () => {
      disposed = true;
      stopSound();
      clearTimeout(holdTimer);
      document.removeEventListener('makkie:slot-soldout', onSoldOut);
      dialog.removeEventListener('cancel', onDismiss);
      dialog.removeEventListener('keydown', onDismiss);
      dialog.removeEventListener('close', stopSound);
      dialog.removeEventListener('close', letGo);
      dialog.removeEventListener('click', onClick);
      dialog.classList.remove('wish-slot');
    };
  }

  window.MakkieSlot = { render };
})();
