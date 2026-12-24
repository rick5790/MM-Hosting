// 冬季全站飘雪：每年 12/15 到次年 1/10（洛杉矶时间，MakkieMascotSchedule.snowsOn），?snow=1 可强制预览。
// 圣诞元素（圣诞树的星星彩球、滑雪小人的圣诞帽）只跟圣诞版小人放到 12/25，之后换成普通雪松和平常的小人；?mascot=christmas 预览圣诞版。
// 画在一张固定全屏、不挡点击的画布上：
// 远处的雪小、慢、淡，近处的雪大、快、略虚，随一阵阵的风横向飘；滚动页面时会被搅乱，停下后慢慢恢复。
(function () {
  'use strict';

  var schedule = window.MakkieMascotSchedule;
  if (!schedule || !schedule.requestedSnow(location.search)) return;
  var festive = schedule.requestedEdition(location.search) === 'christmas';
  // 开了「减弱动态效果」的设备：不飘雪、不出滑雪的小人，但静止的积雪和字样照常显示。
  var still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  var start = function () {
    if (document.querySelector('.season-snow')) return;
    var canvas = document.createElement('canvas');
    canvas.className = 'season-snow';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:40;pointer-events:none;';
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    document.body.appendChild(canvas);

    var ratio = 1, width = 0, height = 0;
    var flakes = [];

    // 柔边雪粒：白芯向外渐隐，下方一点很淡的冷灰阴影，米色底上也看得见。
    var softSprite = function (blur) {
      var size = 64, half = size / 2;
      var sprite = document.createElement('canvas');
      sprite.width = sprite.height = size;
      var s = sprite.getContext('2d');
      // 阴影偏在下方，像被上方的光照着；不做成一圈，免得浅色底上看成空心圆。
      var shade = s.createRadialGradient(half, half + 7, 0, half, half + 7, half * .72);
      shade.addColorStop(0, 'rgba(104,118,140,.5)');
      shade.addColorStop(.6, 'rgba(104,118,140,.22)');
      shade.addColorStop(1, 'rgba(104,118,140,0)');
      s.fillStyle = shade;
      s.fillRect(0, 0, size, size);
      var core = s.createRadialGradient(half, half - 3, 0, half, half - 3, half * (.56 + blur * .3));
      core.addColorStop(0, 'rgba(255,255,255,1)');
      core.addColorStop(.45 - blur * .2, 'rgba(255,255,255,.96)');
      core.addColorStop(1, 'rgba(255,255,255,0)');
      s.fillStyle = core;
      s.fillRect(0, 0, size, size);
      return sprite;
    };

    // 六角冰晶：只给最近的几片大雪用。
    var crystalSprite = function () {
      var size = 96, half = size / 2;
      var sprite = document.createElement('canvas');
      sprite.width = sprite.height = size;
      var s = sprite.getContext('2d');
      s.translate(half, half);
      s.lineCap = 'round';
      var stroke = function (color, lineWidth) {
        s.strokeStyle = color;
        s.lineWidth = lineWidth;
        for (var arm = 0; arm < 6; arm += 1) {
          s.save();
          s.rotate(arm * Math.PI / 3);
          s.beginPath();
          s.moveTo(0, 0);
          s.lineTo(0, -38);
          s.moveTo(0, -16); s.lineTo(-8, -24);
          s.moveTo(0, -16); s.lineTo(8, -24);
          s.moveTo(0, -27); s.lineTo(-6, -33);
          s.moveTo(0, -27); s.lineTo(6, -33);
          s.stroke();
          s.restore();
        }
      };
      stroke('rgba(104,118,140,.42)', 7);
      stroke('rgba(255,255,255,.96)', 3.4);
      return sprite;
    };

    var sprites = [softSprite(0), softSprite(.5), softSprite(1)];
    var crystal = crystalSprite();

    var makeFlake = function (anywhere) {
      var depth = Math.pow(Math.random(), 1.8);      // 0 = 远，1 = 近；远处的多
      var isCrystal = depth > .86 && Math.random() < .55;
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -20 - Math.random() * 60,
        depth: depth,
        size: isCrystal ? 14 + depth * 10 : 3 + depth * 11,
        fall: 22 + depth * 62 + Math.random() * 14,   // px/s
        phase: Math.random() * Math.PI * 2,
        swing: .5 + Math.random() * 1.1,
        sway: 8 + depth * 26,
        alpha: isCrystal ? .85 : .5 + depth * .48,
        spin: isCrystal ? (Math.random() - .5) * .9 : 0,
        angle: Math.random() * Math.PI,
        vx: 0, vy: 0,                                 // 滚动搅起来的额外速度，停下后慢慢衰减
        gustA: .7 + Math.random() * 1.9,
        gustB: .6 + Math.random() * 1.6,
        sprite: isCrystal ? crystal : sprites[depth > .7 ? 2 : (depth > .35 ? 0 : 1)]
      };
    };

    var resize = function () {
      ratio = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      var target = Math.round(Math.max(34, Math.min(120, width * height / 11000)));
      while (flakes.length < target) flakes.push(makeFlake(true));
      flakes.length = target;
    };

    // 滚动页面会把雪搅乱：滚得越快越乱，雪还会被页面带着逆向甩一下；
    // 停下以后乱流在两三秒里慢慢散掉，雪回到原来的飘法。
    var scrollPos = window.pageYOffset || 0, scrollPush = 0, stir = 0;
    window.addEventListener('scroll', function () {
      var y = window.pageYOffset || 0;
      scrollPush += y - scrollPos;
      scrollPos = y;
    }, { passive: true });

    var last = 0, running = false, frame = 0;
    var draw = function (now) {
      if (!running) return;
      var dt = Math.min(.05, (now - last) / 1000 || 0);
      last = now;
      var t = now / 1000;
      // 风：缓慢来回的基础风向，加上偶尔的一阵。
      var wind = Math.sin(t * .13) * 14 + Math.sin(t * .41 + 1.7) * 9;
      var push = Math.max(-160, Math.min(160, scrollPush));
      scrollPush = 0;
      var speed = dt > 0 ? Math.abs(push) / dt : 0;       // 页面滚动速度 px/s
      var wanted = Math.min(1, speed / 1500);
      if (wanted > stir) stir += (wanted - stir) * Math.min(1, dt * 9);
      else stir *= Math.exp(-dt / 1.5);
      if (stir < .002) stir = 0;
      var settle = Math.exp(-dt / 1.1);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (var i = 0; i < flakes.length; i += 1) {
        var f = flakes[i];
        f.y += f.fall * dt;
        f.x += (wind * (.35 + f.depth) + Math.cos(t * f.swing + f.phase) * f.sway) * dt;
        if (stir || f.vx || f.vy) {
          var gust = stir * (170 + f.depth * 330);          // 近处的雪被搅得更厉害
          f.vx += Math.sin(t * f.gustA + f.phase * 3) * gust * dt;
          f.vy += Math.cos(t * f.gustB + f.phase * 5) * gust * .75 * dt;
          f.vy -= push * (.11 + f.depth * .36);             // 被滚动带着逆向甩，近处的跟得多
          f.vx *= settle; f.vy *= settle;
          if (Math.abs(f.vx) < .05 && Math.abs(f.vy) < .05 && !stir) { f.vx = 0; f.vy = 0; }
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.spin) f.angle += f.spin * stir * 4 * dt;
        }
        f.angle += f.spin * dt;
        if (f.y > height + 24) { flakes[i] = f = makeFlake(false); }
        else if (f.y < -90) { f.y += height + 110; }
        if (f.x < -30) f.x += width + 60;
        else if (f.x > width + 30) f.x -= width + 60;
        ctx.globalAlpha = f.alpha;
        if (f.spin) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.angle);
          ctx.drawImage(f.sprite, -f.size / 2, -f.size / 2, f.size, f.size);
          ctx.restore();
        } else {
          ctx.drawImage(f.sprite, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
        }
      }
      frame = window.requestAnimationFrame(draw);
    };
    var setRunning = function (next) {
      if (next === running) return;
      running = next;
      window.cancelAnimationFrame(frame);
      if (running) {
        last = performance.now();
        frame = window.requestAnimationFrame(draw);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () {
      setRunning(document.visibilityState === 'visible');
    });
    setRunning(document.visibilityState === 'visible');
  };

  // 页面最底下的积雪：滑到底时一层厚雪堆在屏幕底边，顶到版权那行字的下面；
  // 左边插一块滑雪板，右边一棵小圣诞树（过了圣诞是没有装饰的雪松）。页脚下留白按雪堆高度加高，不挡文字和点击。
  var drift = function (attempt) {
    var footer = document.querySelector('footer');
    if (!footer) {
      if ((attempt || 0) < 20) window.setTimeout(function () { drift((attempt || 0) + 1); }, 250);
      return;
    }
    if (document.querySelector('.season-snowdrift')) return;
    var basePadding = parseFloat(getComputedStyle(footer).paddingBottom) || 0;

    var bank = document.createElement('div');
    bank.className = 'season-snowdrift';
    bank.setAttribute('aria-hidden', 'true');
    // 雪堆钉在屏幕底边（position:fixed），滑到页面最底时才从下面升上来。
    // 原来是放在页脚最下面、靠页面滚到底才看得见：有的手机浏览器地址栏一展开，页面最底下那一条
    // 就被顶到屏幕外，雪堆露一下又弹回去。钉在屏幕上就不受这个影响（和右下角菜单按钮同一种定位）。
    bank.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:39;pointer-events:none;'
      + 'will-change:transform;transform:translate3d(0,220%,0);';

    var wave = function (fill, d, extra) {
      return '<svg viewBox="0 0 1440 100" preserveAspectRatio="none" style="position:absolute;left:0;bottom:0;'
        + 'width:100%;height:100%;display:block;' + (extra || '') + '"><path fill="' + fill + '" d="' + d + '"/></svg>';
    };
    var board = '<svg viewBox="0 0 60 150" style="position:absolute;left:clamp(14px,6vw,96px);bottom:22%;'
      + 'height:150%;transform:rotate(-13deg);transform-origin:50% 100%;overflow:visible">'
      + '<rect x="14" y="4" width="32" height="150" rx="16" fill="#c9342f" stroke="#4a2614" stroke-width="2.5"/>'
      + '<path d="M16 48h28M16 62h28" stroke="#fff3d6" stroke-width="5"/>'
      + '<path d="M30 20l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="#ffd66b"/>'
      + '<rect x="11" y="78" width="38" height="11" rx="4" fill="#2d1f0f"/>'
      + '<rect x="11" y="108" width="38" height="11" rx="4" fill="#2d1f0f"/>'
      + '<path d="M15 9c5-7 25-7 30 0-4 6-26 6-30 0z" fill="#ffffff" opacity=".95"/>'
      + '</svg>';
    var tree = '<svg viewBox="0 0 120 150" style="position:absolute;right:clamp(14px,6vw,96px);bottom:26%;'
      + 'height:165%;overflow:visible">'
      + '<rect x="52" y="118" width="16" height="30" rx="2" fill="#6b4226" stroke="#4a2614" stroke-width="2"/>'
      + '<path d="M60 14L88 56H74L98 90H82L108 126H12L38 90H22L46 56H32Z" fill="#2f7d4c" stroke="#1f4f31" '
      + 'stroke-width="2.5" stroke-linejoin="round"/>'
      + '<path d="M46 56q14 9 28 0M38 90q22 11 44 0M24 122q36 10 72 0" fill="none" stroke="#ffffff" '
      + 'stroke-width="6" stroke-linecap="round" opacity=".95"/>'
      + (festive ? '<path d="M60 2l3.6 7.6 8.3 1.1-6 5.8 1.5 8.3L60 20.900l-7.400 3.900 1.500-8.300-6-5.800 8.300-1.100z" fill="#ffd66b" '
      + 'stroke="#b98a2c" stroke-width="1.2"/>'
      + '<circle cx="52" cy="46" r="4" fill="#d6282e"/><circle cx="70" cy="72" r="4" fill="#ffd66b"/>'
      + '<circle cx="44" cy="80" r="4" fill="#d6282e"/><circle cx="78" cy="106" r="4" fill="#d6282e"/>'
      + '<circle cx="56" cy="104" r="4" fill="#ffd66b"/><circle cx="34" cy="110" r="4" fill="#7fc4e8"/>'
        : '<path d="M51 28L60 14L69 28q-9 6-18 0z" fill="#ffffff" opacity=".95"/>')
      + '</svg>';

    bank.innerHTML =
      wave('#c9d3df', 'M0 100V46C110 20 200 40 300 30S470 4 590 24s190 26 300 12 200-30 310-10 150 22 240 6V100Z',
        'opacity:.6')
      + board + tree
      + '<svg viewBox="0 0 1440 100" preserveAspectRatio="none" style="position:absolute;left:0;bottom:0;'
      + 'width:100%;height:100%;display:block"><defs><linearGradient id="seasonDriftFill" x1="0" y1="0" x2="0" y2="1">'
      + '<stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dde5ee"/></linearGradient></defs>'
      + '<path fill="url(#seasonDriftFill)" d="M0 100V62C80 40 170 56 270 50S440 24 550 42s180 28 280 16 '
      + '190-28 300-10 190 26 310 8V100Z"/></svg>';
    document.body.appendChild(bank);

    var height = 0;
    // 离页面最底还剩多少就把雪堆往下藏多少；滑块和小树比雪堆高，所以要多藏一截。
    var place = function () {
      var doc = document.documentElement;
      var left = Math.max(0, doc.scrollHeight - window.innerHeight - (window.pageYOffset || 0));
      var hide = Math.min(left, height * 2.2);
      bank.style.transform = 'translate3d(0,' + hide.toFixed(1) + 'px,0)';
    };
    var layout = function () {
      height = Math.round(Math.max(54, Math.min(96, window.innerWidth * .07)));
      bank.style.height = height + 'px';
      // 页脚底下照样留出雪堆的位置：滑到底时雪堆正好落在这块留白上，最高处离版权那行字留一点空。
      footer.style.paddingBottom = (basePadding + height * .76 + 8) + 'px';
      place();
    };
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('scroll', place, { passive: true });
    // 图片、图鉴等内容晚到会改变页面总高，补算几次。
    window.addEventListener('load', place);
    window.setTimeout(place, 1200);
  };

  // 带横边的组件顶上都积一层薄雪：首页入口卡、图鉴外框和每一行、动态卡片、弹窗和弹窗里的卡片等。
  // 雪画在组件里面，跟着组件的圆角裁切，不挡文字和点击；越矮的组件雪越薄，每个的起伏不一样。
  // 弹窗和列表是后渲染的，所以盯着页面变化，新出现的组件补上。
  var CAP_TARGETS = [
    '.shop-entry-duo > .holiday-entry', '.shop-entry-duo > .shop-shell',
    '.menu-shell', '.menu-card', '.social-shell', '.ig-card', '.contact-code-box',
    '.menu-overlay-panel', '.menu-dessert-card', '.cake-pick-card',
    '.qr-overlay-panel', '.qr-pop-panel', '.portal-panel', '.my-order-card', '.my-order-pickup'
  ].join(',');
  var CAP_SHAPES = [
    'M0 0H480V13C462 21 444 9 420 13S380 25 352 14 300 6 268 13 214 23 182 13 128 5 96 12 40 22 0 12Z',
    'M0 0H480V11C452 6 430 20 398 15S346 5 312 12 262 24 226 14 170 6 138 13 82 22 50 14 18 8 0 13Z',
    'M0 0H480V14C458 9 436 22 404 13S352 6 322 14 276 21 244 12 196 5 160 14 104 24 70 13 26 7 0 12Z',
    'M0 0H480V10C450 18 424 7 392 12S340 22 306 15 258 5 222 11 168 21 132 14 86 6 54 12 20 19 0 10Z'
  ];
  var capCount = 0;
  // 组件内沿的圆角半径（外圆角减去边框），雪条按它画自己的左右上角。
  var capRadius = function (box) {
    var style = getComputedStyle(box);
    var raw = style.borderTopLeftRadius || '0';
    var radius = parseFloat(raw) || 0;
    if (raw.indexOf('%') >= 0) radius = box.getBoundingClientRect().width * radius / 100;
    radius -= parseFloat(style.borderLeftWidth) || 0;
    return Math.max(0, Math.round(radius * 10) / 10);
  };
  // 窗口变宽变窄时圆角可能跟着断点变，把已有雪条的圆角对一遍。
  var syncCapRadius = function () {
    var rects = document.querySelectorAll('[data-season-cap-round]');
    for (var i = 0; i < rects.length; i += 1) {
      var cap = rects[i].closest ? rects[i].closest('.season-snowcap') : null;
      if (!cap || !cap.parentNode) continue;
      var round = capRadius(cap.parentNode);
      if (rects[i].getAttribute('rx') === String(round)) continue;
      rects[i].setAttribute('rx', round);
      rects[i].setAttribute('ry', round);
      rects[i].setAttribute('height', round * 2 + 24);
    }
  };
  var caps = function () {
    var targets = document.querySelectorAll(CAP_TARGETS);
    for (var i = 0; i < targets.length; i += 1) {
      var box = targets[i];
      if (box.getAttribute('data-season-cap')) continue;
      var rect = box.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 40) continue;                // 还没显示出来的下次再补
      box.setAttribute('data-season-cap', '1');
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      var n = capCount; capCount += 1;
      var thick = Math.round(Math.max(8, Math.min(20, rect.height * .075)));
      var cap = document.createElement('span');
      cap.className = 'season-snowcap';
      cap.setAttribute('aria-hidden', 'true');
      // 外层铺满组件、继承圆角来裁切；雪只画在最上面一条。
      // mask-image 是第二道保险（和下单卡同一个办法），主要靠下面雪条自己的 clipPath。
      cap.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;display:block;border-radius:inherit;'
        + 'overflow:hidden;z-index:3;pointer-events:none;'
        + '-webkit-mask-image:radial-gradient(white,black);mask-image:radial-gradient(white,black);';
      // 承重 · 勿删：雪条自己按组件的圆角画（SVG 里的 clipPath），不指望外层的 overflow 裁切。
      // 真机上外层裁不住带滤镜的雪条，方角会露在弹窗圆角外面（FIX-20261221-03）；无头 Chrome 复现不了。
      var round = capRadius(box);
      cap.innerHTML = '<svg style="display:block;position:absolute;'
        + 'left:0;top:0;width:100%;height:' + thick + 'px;filter:drop-shadow(0 2px 2px rgba(92,106,130,.28));'
        + (n % 2 ? 'transform:scaleX(-1);' : '') + '">'
        + '<defs><linearGradient id="seasonCapFill' + n + '" x1="0" y1="0" x2="0" y2="1">'
        + '<stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e6edf5"/></linearGradient>'
        + '<clipPath id="seasonCapClip' + n + '"><rect data-season-cap-round x="0" y="0" width="100%" height="'
        + (round * 2 + thick + 2) + '" rx="' + round + '" ry="' + round + '"/></clipPath></defs>'
        + '<g clip-path="url(#seasonCapClip' + n + ')"><svg viewBox="0 0 480 26" preserveAspectRatio="none" width="100%" height="' + thick + '">'
        + '<path fill="url(#seasonCapFill' + n + ')" d="' + CAP_SHAPES[n % CAP_SHAPES.length] + '"/></svg></g></svg>';
      box.appendChild(cap);
    }
  };
  var watchCaps = function () {
    caps();
    window.addEventListener('resize', syncCapRadius);
    if (!window.MutationObserver) return;
    var timer = 0;
    new MutationObserver(function (records) {
      // 有新节点（弹窗内容、订单卡被重画）就当场补雪：这个回调在下一次绘制之前跑，
      // 重画后的卡片不会先光着显示一下再冒出雪来（FIX-20261221-05）。
      // 还没排好版、量不出尺寸的，留给后面延时那一次。
      for (var i = 0; i < records.length; i += 1) {
        if (records[i].addedNodes.length) { caps(); break; }
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(caps, 180);
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-hidden'] });
  };

  // 首页彩蛋：往下滑页面时，踩单板的 Makkie 从屏幕上方一路拐着弯滑到下方，位置跟着滚动进度走。
  // 只在滚动时出现，停下就淡出；每次打开首页只演一次：滑到底就收场，中途往回拉也直接收场，刷新或重新进首页才会再演。
  var rider = function () {
    if (!document.querySelector('.hero')) return;                     // 只有首页

    var el = document.createElement('div');
    el.className = 'season-rider';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;left:0;top:0;width:clamp(72px,max(min(9vw,108px),5.6vw),168px);z-index:41;pointer-events:none;'
      + 'opacity:0;transition:opacity .45s ease;will-change:transform,opacity;';
    el.innerHTML = '<div class="season-rider-tilt" style="transform-origin:50% 92%">'
      + '<img src="assets/images/brand/' + (festive ? 'makkie-christmas-snowboard.png?v=20261217-hat-only' : 'makkie-snowboard.png?v=20261224') + '" alt="" decoding="async" '
      + 'style="display:block;width:100%;height:auto;position:relative;z-index:1">'
      + '<svg viewBox="0 0 150 34" style="display:block;width:150%;margin:-13% 0 0 -25%;overflow:visible">'
      + '<g class="season-rider-spray" fill="#fff" opacity="0"><circle cx="6" cy="20" r="6"/><circle cx="-8" cy="12" r="4.5"/>'
      + '<circle cx="-4" cy="26" r="3.5"/><circle cx="-20" cy="20" r="3"/></g>'
      + '<rect x="6" y="9" width="138" height="17" rx="8.5" fill="#c9342f" stroke="#4a2614" stroke-width="2.5"/>'
      + '<path d="M44 10v15M56 10v15" stroke="#fff3d6" stroke-width="4"/>'
      + '<rect x="66" y="6" width="9" height="23" rx="3" fill="#2d1f0f"/><rect x="92" y="6" width="9" height="23" rx="3" fill="#2d1f0f"/>'
      + '</svg></div>';
    var tilt = el.firstChild;
    var spray = el.querySelector('.season-rider-spray');

    // 雪道：单板划过的地方留一道压痕，每一段 2 秒内慢慢淡掉。
    var TRACK_MS = 2000;
    var trackCanvas = document.createElement('canvas');
    trackCanvas.className = 'season-rider-track';
    trackCanvas.setAttribute('aria-hidden', 'true');
    trackCanvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:40;pointer-events:none;';
    var trackCtx = trackCanvas.getContext('2d');
    var track = [], trackRatio = 1;
    var sizeTrack = function () {
      trackRatio = Math.min(2, window.devicePixelRatio || 1);
      trackCanvas.width = Math.round(window.innerWidth * trackRatio);
      trackCanvas.height = Math.round(window.innerHeight * trackRatio);
    };
    var drawTrack = function (now) {
      if (!trackCtx) return;
      while (track.length && now - track[0].t > TRACK_MS) track.shift();
      trackCtx.setTransform(trackRatio, 0, 0, trackRatio, 0, 0);
      trackCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      trackCtx.lineCap = 'butt';                                       // 半透明的圆头叠起来会成一串珠子
      for (var i = 1; i < track.length; i += 1) {
        var a = track[i - 1], b = track[i];
        if (b.gap) continue;                                           // 淡出后重新出现：不连线
        var life = 1 - (now - b.t) / TRACK_MS;
        if (life <= 0) continue;
        // 先画一道略宽的冷灰边，浅色底上也看得出，再画白色的压痕。
        trackCtx.strokeStyle = 'rgba(104,118,140,' + (life * .16).toFixed(3) + ')';
        trackCtx.lineWidth = b.w;
        trackCtx.beginPath(); trackCtx.moveTo(a.x, a.y + 2); trackCtx.lineTo(b.x, b.y + 2); trackCtx.stroke();
        trackCtx.strokeStyle = 'rgba(255,255,255,' + (life * .6).toFixed(3) + ')';
        trackCtx.lineWidth = b.w;
        trackCtx.beginPath(); trackCtx.moveTo(a.x, a.y); trackCtx.lineTo(b.x, b.y); trackCtx.stroke();
      }
    };

    var furthest = window.pageYOffset || 0;   // 滑到过的最远处
    var shown = false, wasShown = false;
    var x = 0, y = 0, placed = false, done = false, hideTimer = 0, raf = 0, glide = 0, lastStep = 0;

    var finish = function () {
      if (done) return;
      done = true;
      el.style.opacity = '0';
      window.removeEventListener('scroll', onScroll);
      window.setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 600);
    };

    // 电脑大屏（窗口 1024 以上，按窗口实际宽度算，拖大拖小跟着变）：横着滑满整个屏幕，左右各留一点边；
    // 屏幕越大小人也略大一点。来回少拐一个弯，不然横跨整屏时太快看不清。手机和平板竖屏照旧。
    var isWide = function () { return window.innerWidth >= 1024; };
    var progress = function () {
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      return Math.max(0, Math.min(1, furthest / max));
    };
    var target = function (at) {
      var p = at === undefined ? progress() : at;
      // 滑板比小人宽一半，左右各探出四分之一；宽度不算滚动条
      var w = document.documentElement.clientWidth || window.innerWidth, h = window.innerHeight, size = el.offsetWidth || 70;
      var wide = isWide();
      var swing = wide ? w * .5 - size * .75 - 20 : Math.min(w * .34, 360);
      var phase = p * Math.PI * (wide ? 3 : 5);                        // 大屏一个半来回，小屏两个半
      return {
        p: p,
        x: w * .5 - size / 2 + Math.sin(phase) * swing,
        y: 84 + p * Math.max(0, h - 84 - size * 1.75),
        lean: Math.cos(phase)
      };
    };

    var step = function () {
      var now = performance.now();
      if (done) {                                                      // 收场后只把剩下的雪道淡完
        drawTrack(now);
        if (track.length) raf = window.requestAnimationFrame(step);
        else {
          window.removeEventListener('resize', sizeTrack);
          if (trackCanvas.parentNode) trackCanvas.parentNode.removeChild(trackCanvas);
        }
        return;
      }
      var to, speed;
      var dt = Math.min(.05, (now - lastStep) / 1000 || 0);
      lastStep = now;
      if (isWide()) {
        // 大屏：让「滑到哪儿」慢慢追上滚动进度，位置始终在曲线上，雪道是弯的；
        // 直接朝目标点走的话，滚轮一格跨半个屏幕，会划成一条折线。按时间算，高刷新率的屏幕上速度一样。
        if (!placed) { glide = progress(); placed = true; }
        var from = glide;
        glide += (progress() - glide) * (1 - Math.exp(-dt / .3));
        to = target(glide);
        // 一帧走得远（电脑慢、屏幕宽）时沿曲线补几个点，雪道拐弯处不出折角
        var gapX = Math.abs(to.x - x), half = el.offsetWidth || 80;
        if (shown && wasShown) {
          for (var n = Math.min(16, Math.floor(gapX / 24)), k = 1; k < n; k += 1) {
            var mid = target(from + (glide - from) * k / n);
            track.push({ x: mid.x + half / 2, y: mid.y + half * 1.3, t: now, w: half * .15, gap: false });
          }
        }
        speed = (Math.abs(to.x - x) + Math.abs(to.y - y)) * 3;
        x = to.x; y = to.y;
      } else {
        to = target();
        if (!placed) { x = to.x; y = to.y - 40; placed = true; }
        x += (to.x - x) * .12;
        y += (to.y - y) * .12;
        speed = Math.abs(to.x - x) + Math.abs(to.y - y);
        glide = to.p;
      }
      el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      tilt.style.transform = 'rotate(' + (to.lean * 16).toFixed(1) + 'deg) scaleX(' + (to.lean < 0 ? -1 : 1) + ')';
      spray.setAttribute('opacity', Math.min(.9, speed / 26).toFixed(2));
      if (shown) {
        var size = el.offsetWidth || 80;
        var point = { x: x + size / 2, y: y + size * 1.3, t: now, w: size * .15, gap: !wasShown };
        var prev = track[track.length - 1];
        if (!prev || point.gap || Math.abs(point.x - prev.x) + Math.abs(point.y - prev.y) > 2.5) track.push(point);
      }
      wasShown = shown;
      drawTrack(now);
      raf = window.requestAnimationFrame(step);
    };

    function onScroll() {
      var now = window.pageYOffset || 0;
      if (now < furthest - 70) { finish(); return; }                  // 往回拉：收场，不再出现
      if (now <= furthest) return;
      furthest = now;
      if (furthest < 40) return;
      if (!el.parentNode) {
        sizeTrack();
        window.addEventListener('resize', sizeTrack);
        document.body.appendChild(trackCanvas);
        document.body.appendChild(el);
        raf = window.requestAnimationFrame(step);
      }
      el.style.opacity = '1';
      shown = true;
      window.clearTimeout(hideTimer);
      var atEnd = target().p > .985;
      hideTimer = window.setTimeout(function () {
        if (atEnd) finish(); else { el.style.opacity = '0'; shown = false; }
      }, atEnd ? 1400 : 900);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
  };

  // 首页 Makkie Mua 字样换成笔画顶上积了雪的那张（scripts/mascots/build-wordmark-snow.py 生成）。
  var wordmark = function () {
    var art = document.querySelector('img.hero-wordmark-art');
    if (art) art.src = 'assets/images/brand/Makkie_Mua_Text_Christmas.png?v=20261217';
  };

  var boot = function () {
    if (!still) start();
    drift(0);
    // 脚本在首屏之前加载，等文档解析完再判断是不是首页。
    var ready = function () { watchCaps(); if (!still) rider(); wordmark(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
    else ready();
  };
  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot);
}(typeof window !== 'undefined' ? window : this));
