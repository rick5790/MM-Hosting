// 农历新年全站装饰：档期跟新年版小人走（MakkieMascotSchedule 的 cny），?mascot=cny 可强制预览。
// 首页灯笼和「羊年大吉」印章、飘落的梅花瓣、大卡片的如意角花、底部祥云 + 年桔树 + 小羊和 Makkie 坐云上的 2027、
// 首页往下滑时它俩坐着祥云飘下来、滑到底放一次烟花。全部不挡点击。
// 小羊和 Makkie 的图在 assets/images/holidays/cny-2027-*.webp；用户定的：羊不用 Makkie 的脸，Makkie 也不加羊角羊毛。
(function () {
  'use strict';

  var schedule = window.MakkieMascotSchedule;
  if (!schedule || schedule.requestedEdition(location.search) !== 'cny') return;
  // 开了「减弱动态效果」：不飘花、不骑羊、不放烟花、灯笼不晃，静止的装饰照常显示。
  var still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var INK = '#4a2614', RED = '#c22a24', DEEP = '#8f1a18', GOLD = '#f0c060';

  var add = function (parent, className, css, html) {
    var el = document.createElement('div');
    el.className = className;
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'pointer-events:none;' + css;
    el.innerHTML = html || '';
    parent.appendChild(el);
    return el;
  };

  var blossom = function (x, y, size, color) {
    var petals = '';
    for (var i = 0; i < 5; i += 1) petals += '<ellipse cx="0" cy="-6" rx="4.7" ry="5.6" transform="rotate(' + i * 72 + ')"/>';
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + size + ')"><g fill="' + (color || '#ee7d8b') + '" stroke="#a83248" stroke-width=".9">'
      + petals + '</g><circle r="2.6" fill="#ffe39a"/></g>';
  };

  // ---------- 图样 ----------
  // 一串三个透光小灯笼 + 中国结 + 流苏（用户选的 C 款，不写字）。渐变只定义一份，放在 hero() 的灯笼框里。
  var lanternDefs = '<svg width="0" height="0" style="position:absolute"><defs>'
    + '<linearGradient id="season-lr" x1="0" x2="1"><stop offset="0" stop-color="#8e0f16"/><stop offset=".3" stop-color="#d4261f"/><stop offset=".5" stop-color="#f04a33"/><stop offset=".72" stop-color="#cf231e"/><stop offset="1" stop-color="#860d14"/></linearGradient>'
    + '<radialGradient id="season-lg" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#ffd27a" stop-opacity=".95"/><stop offset=".55" stop-color="#ff8a3c" stop-opacity=".45"/><stop offset="1" stop-color="#ff5a2c" stop-opacity="0"/></radialGradient>'
    + '<linearGradient id="season-ly" x1="0" x2="1"><stop offset="0" stop-color="#b9771f"/><stop offset=".4" stop-color="#ffe9a6"/><stop offset=".6" stop-color="#f3c45c"/><stop offset="1" stop-color="#a86817"/></linearGradient></defs></svg>';
  var lantern = (function () {
    var one = function (y, k) {
      return '<g transform="translate(45 ' + y + ') scale(' + k + ')"><circle r="44" fill="url(#season-lg)" opacity=".4"/>'
        + '<path d="M-12 -23H12C32 -18 36 -8 36 0S32 18 12 23H-12C-32 18 -36 8 -36 0S-32 -18 -12 -23Z" fill="url(#season-lr)"/><ellipse rx="27" ry="19" fill="url(#season-lg)"/>'
        + '<path d="M-6 -23Q-26 0 -6 23M6 -23Q26 0 6 23M0 -23V23" fill="none" stroke="#8b1016" stroke-width="1.200" opacity=".55"/>'
        + '<rect x="-14.500" y="-26.500" width="29" height="5" rx="2.500" fill="url(#season-ly)"/><rect x="-14.500" y="21.500" width="29" height="5" rx="2.500" fill="url(#season-ly)"/></g>';
    };
    return '<svg viewBox="0 0 90 240" style="display:block;width:100%;overflow:visible">'
      + '<path d="M45 -400V168" stroke="#b9822f" stroke-width="2.600"/>' + one(34, 1.05) + one(88, .86) + one(137, .68)
      + '<g transform="translate(45 178)" fill="none" stroke="#d4261f" stroke-width="4" stroke-linejoin="round"><path d="M0 -13L13 0L0 13L-13 0ZM-13 0C-26 -8 -22 -18 -8 -8M13 0C26 -8 22 -18 8 -8M-13 0C-26 8 -22 18 -8 8M13 0C26 8 22 18 8 8M-6 -6L6 6M6 -6L-6 6"/></g>'
      + '<circle cx="45" cy="178" r="3" fill="#ffe08a"/><path d="M41 202h8l4 34q-8 5 -16 0z" fill="#b81c1c"/><rect x="40.500" y="204" width="9" height="3.500" fill="url(#season-ly)"/>'
      + '<path d="M43 210l-1.500 26M45 210v27M47 210l1.500 26" stroke="#f06a4c" stroke-width=".9" opacity=".8"/><circle cx="45" cy="197" r="4.500" fill="url(#season-ly)" stroke="#7a1218"/></svg>';
  }());

  var kumquat = (function () {
    var fruit = [[60, 26], [44, 46], [74, 44], [34, 68], [59, 62], [86, 66], [24, 90], [47, 88], [72, 86], [97, 90]];
    return '<path d="M60 96v26" stroke="#6b4226" stroke-width="9"/>'
      + '<path d="M60 4C74 8 82 18 80 28 92 34 98 46 94 56 108 64 114 82 108 96 92 108 28 108 12 96 6 82 12 64 26 56 22 46 28 34 40 28 38 18 46 8 60 4Z" '
      + 'fill="#3d8a50" stroke="#1f4f31" stroke-width="3" stroke-linejoin="round"/>'
      + '<path d="M50 20q-6 5-6 12M82 76q8 3 11 10M36 78q-8 2-12 8M66 72q6 2 8 6" fill="none" stroke="#74b878" stroke-width="3" stroke-linecap="round"/>'
      + fruit.map(function (f) { return '<circle cx="' + f[0] + '" cy="' + f[1] + '" r="7" fill="#f59a2c" stroke="#a5560f" stroke-width="1.800"/><circle cx="' + (f[0] - 2.2) + '" cy="' + (f[1] - 2.4) + '" r="1.900" fill="#ffd79a"/>'; }).join('')
      + '<path d="M28 116h64l-7 38H35z" fill="' + RED + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>'
      + '<rect x="23" y="109" width="74" height="12" rx="4" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="2.600"/>'
      + '<path d="M60 123l13 13-13 13-13-13z" fill="' + GOLD + '" stroke="' + DEEP + '" stroke-width="1.500"/>'
      + '<text x="60" y="142" text-anchor="middle" font-size="16" font-weight="700" fill="' + DEEP + '" font-family="Kaiti SC,STKaiti,KaiTi,Songti SC,serif">福</text>';
  }());

  // 祥云：一格可以左右无缝重复，屏幕多宽都不变形
  var cloudTile = function (fill, line, swirl) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="100" viewBox="0 0 240 100"><defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + fill[0] + '"/><stop offset="1" stop-color="' + fill[1] + '"/></linearGradient></defs>'
      + '<path d="M-72 104V60C-70 34 -2 34 0 60C2 28 64 28 66 60C68 38 118 38 120 60C122 26 184 26 186 60C188 36 238 36 240 60C242 28 304 28 306 60V104Z" fill="url(#c)" stroke="' + line + '" stroke-width="3"/>'
      + (swirl ? '<g fill="none" stroke="' + line + '" stroke-width="2.600" stroke-linecap="round">'
        + '<path d="M46 74c0-24 38-26 38-4 0 14-22 14-22 2 0-6 8-8 11-3"/><path d="M152 78c0-24 38-26 38-4 0 14-22 14-22 2 0-6 8-8 11-3"/>'
        + '<path d="M100 84c4-14 26-14 28 0M206 84c4-14 24-14 28-2M6 84c4-12 22-14 26-2"/></g>' : '') + '</svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  };

  // ---------- 首页大图：灯笼 + 印章 ----------
  var hero = function () {
    var box = document.querySelector('.hero');
    if (!box) return;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    // 电脑四串，手机只留外侧两串
    // 灯笼装在导航栏下面的框里，绳子不穿过导航文字
    var rail = add(box, 'season-lanterns', '', lanternDefs);
    var nav = document.querySelector('nav');
    var hang = function () { rail.style.top = (nav ? nav.offsetHeight : 0) + 'px'; };
    hang();
    window.addEventListener('resize', hang);
    ['l1', 'l2', 'r2', 'r1'].forEach(function (id, i) {
      add(rail, 'season-lantern season-lantern--' + id, '', lantern).style.animationDelay = (-i * 1.3) + 's';
    });

    var art = box.querySelector('img.hero-wordmark-art');
    if (art && art.parentNode) {
      var seal = add(art.parentNode, 'season-seal', '', '<svg viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="9" fill="' + RED + '"/>'
        + '<rect x="7.500" y="7.500" width="49" height="49" rx="6" fill="none" stroke="#ffe9c4" stroke-width="2"/>'
        + '<g fill="#fff0d2" font-size="21" font-weight="700" text-anchor="middle" font-family="Kaiti SC,STKaiti,KaiTi,Songti SC,serif">'
        + '<text x="43" y="29">羊</text><text x="43" y="51">年</text><text x="21" y="29">大</text><text x="21" y="51">吉</text></g></svg>');
      var placeSeal = function () {
        var size = Math.max(34, Math.min(58, art.offsetWidth * .17));
        seal.style.width = size + 'px';
        seal.style.left = (art.offsetLeft + art.offsetWidth * .87) + 'px';
        seal.style.top = (art.offsetTop + art.offsetHeight * .62) + 'px';
      };
      if (getComputedStyle(art.parentNode).position === 'static') art.parentNode.style.position = 'relative';
      placeSeal();
      art.addEventListener('load', placeSeal);
      window.addEventListener('resize', placeSeal);
    }
  };

  // ---------- 大卡片：左上梅枝，右上如意角花 ----------
  // 不要加 .contact-code-box：那是微信二维码，压住就扫不出来。
  var CORNER_TARGETS = '.shop-entry-duo > .shop-shell, .menu-shell, .social-shell';
  var corners = function () {
    document.querySelectorAll(CORNER_TARGETS).forEach(function (box) {
      if (box.getAttribute('data-season-cny')) return;
      box.setAttribute('data-season-cny', '1');
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      // 图鉴页的卡片没有大标题，左上角直接是分类名，梅枝会压字，只留右上角花
      if (document.querySelector('.hero')) add(box, 'season-corner season-corner--l', '', '<svg viewBox="0 0 150 96" style="overflow:visible">'
        + '<path d="M-6 20C24 14 40 30 64 26 86 22 100 34 126 30M40 26C46 44 58 50 66 66M88 27C96 16 106 12 116 8" fill="none" stroke="#6b3c22" stroke-width="4.500" stroke-linecap="round"/>'
        + blossom(30, 20, 1.5) + blossom(66, 27, 1.25, '#f6a7ad') + blossom(58, 52, 1.1) + blossom(98, 29, 1.45) + blossom(117, 8, .9, '#f6a7ad') + blossom(127, 31, .8)
        + '<circle cx="68" cy="69" r="4" fill="#d9435a"/><circle cx="82" cy="20" r="3.200" fill="#d9435a"/></svg>');
      add(box, 'season-corner season-corner--r', '', '<svg viewBox="0 0 60 60"><g fill="none" stroke="' + GOLD + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'
        + '<path d="M2 5H55V58"/><path d="M14 14H46V46H26V26H36V36"/></g></svg>');
    });
  };

  // ---------- 页面最底：祥云、一对年桔树、小羊和 Makkie 坐云上 ----------
  var bankBottom = null;
  var bank = function () {
    var footer = document.querySelector('footer');
    if (!footer) return;
    var base = parseFloat(getComputedStyle(footer).paddingBottom) || 0;
    var el = add(document.body, 'season-cny-bank', '',
      '<div class="season-cloud season-cloud--back"></div>'
      + '<svg class="season-kumquat season-kumquat--l" viewBox="0 0 120 156" style="overflow:visible">' + kumquat + '</svg>'
      + '<svg class="season-kumquat season-kumquat--r" viewBox="0 0 120 156" style="overflow:visible">' + kumquat + '</svg>'
      + '<div class="season-cloud season-cloud--front"></div>'
      + '<img class="season-scene" src="assets/images/holidays/cny-2027-scene.webp?v=20261224" alt="" width="900" height="670" decoding="async">');
    var height = 0, scene = el.querySelector('.season-scene'), tall = 0;
    var place = function () {
      var left = Math.max(0, document.documentElement.scrollHeight - innerHeight - (pageYOffset || 0));
      el.style.transform = 'translate3d(0,' + Math.min(left, tall + 30).toFixed(1) + 'px,0)';
      bankBottom = left;
    };
    var layout = function () {
      height = Math.round(Math.max(58, Math.min(98, innerWidth * .07)));
      el.style.height = height + 'px';
      tall = Math.max(height * 2.2, scene.offsetWidth * 670 / 900);
      footer.style.paddingBottom = (base + tall + 12) + 'px';
      place();
    };
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('scroll', place, { passive: true });
    window.addEventListener('load', place);
    window.setTimeout(place, 1200);
  };

  // ---------- 会动的：梅花瓣、金粉、烟花、骑羊 ----------
  var motion = function () {
    var canvas = document.createElement('canvas');
    canvas.className = 'season-petals';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:40;pointer-events:none;';
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    document.body.appendChild(canvas);
    var W = 0, H = 0, ratio = 1, petals = [], sparks = [], fired = false;
    var rand = function (a, b) { return a + Math.random() * (b - a); };
    var COLORS = ['#f2939d', '#e8707f', '#f8bfc2', '#d9485a'];
    var fresh = function (top) {
      return { x: rand(-20, W), y: top ? -16 : rand(0, H), r: rand(3.6, 7.4), vy: rand(17, 38), sway: rand(10, 26), phase: rand(0, 6.3),
        spin: rand(-1.1, 1.1), a: rand(0, 6.3), color: COLORS[Math.floor(Math.random() * 4)], whole: Math.random() < .16 };
    };
    var size = function () {
      ratio = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
      var want = Math.round(Math.max(12, Math.min(30, W / 48)));
      while (petals.length < want) petals.push(fresh(false));
      petals.length = want;
    };
    var petal = function (p, t) {
      ctx.save();
      ctx.translate(p.x + Math.sin(t * .8 + p.phase) * p.sway, p.y);
      ctx.rotate(p.a);
      ctx.fillStyle = p.color; ctx.globalAlpha = .88;
      if (p.whole) {
        for (var i = 0; i < 5; i += 1) { ctx.rotate(Math.PI * .4); ctx.beginPath(); ctx.ellipse(0, -p.r * .85, p.r * .62, p.r * .76, 0, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#ffe39a'; ctx.beginPath(); ctx.arc(0, 0, p.r * .34, 0, 7); ctx.fill();
      } else {
        ctx.scale(1, .45 + .55 * Math.abs(Math.cos(t * 1.1 + p.phase)));        // 翻面
        ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.bezierCurveTo(p.r * 1.1, -p.r * .8, p.r * .9, p.r * .7, 0, p.r); ctx.bezierCurveTo(-p.r * .9, p.r * .7, -p.r * 1.1, -p.r * .8, 0, -p.r); ctx.fill();
      }
      ctx.restore();
    };
    var burst = function (x, y, hue) {
      for (var i = 0; i < 46; i += 1) {
        var angle = i / 46 * 6.283, v = rand(70, 190);
        sparks.push({ x: x, y: y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 20, life: rand(.9, 1.5), age: 0, r: rand(1.3, 2.5), color: Math.random() < .35 ? '#fff0c0' : hue });
      }
    };

    // 小羊和 Makkie 坐祥云：只在首页，跟着滚动从上往下飘，停下就淡出；每次打开只演一次
    var rider = document.querySelector('.hero') ? add(document.body, 'season-rider', '',
      '<img src="assets/images/holidays/cny-2027-ride.webp?v=20261224" alt="" decoding="async">') : null;
    var far = pageYOffset || 0, glide = 0, shownUntil = 0, done = false, lastX = 0;
    var progress = function () { return Math.min(1, far / Math.max(1, document.documentElement.scrollHeight - innerHeight)); };
    glide = progress();
    window.addEventListener('scroll', function () {
      var now = pageYOffset || 0;
      if (now < far - 70) done = true;
      if (now > far) { far = now; if (far > 40 && !done) shownUntil = performance.now() + 900; }
    }, { passive: true });
    var ride = function (now, dt) {
      if (!rider) return;
      glide += (progress() - glide) * (1 - Math.exp(-dt / .28));
      // 快到底时先收掉，页底已经有一对了，不要同时出现两只羊
      if (bankBottom !== null && bankBottom < 320) done = true;
      var on = !done && now < shownUntil;
      rider.style.opacity = on ? '1' : '0';
      if (!on) return;
      var w = rider.offsetWidth, span = W >= 1024 ? W * .5 - w * .6 - 20 : Math.min(W * .32, 340);
      var phase = glide * Math.PI * (W >= 1024 ? 3 : 5);
      var bob = Math.sin(now / 420) * w * .04;
      var x = W * .5 - w / 2 + Math.sin(phase) * span, y = 92 + glide * Math.max(0, H - 92 - w * 1.4) + bob;
      rider.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + (Math.cos(phase) * 5).toFixed(1) + 'deg)';
      if (Math.abs(x - lastX) > 1.5) for (var i = 0; i < 2; i += 1) {
        sparks.push({ x: x + w * rand(.2, .8), y: y + w * rand(.62, .8), vx: rand(-14, 14), vy: rand(-10, 24), life: rand(.6, 1.3), age: 0, r: rand(1.2, 2.8), color: Math.random() < .3 ? '#e8707f' : '#f2c14e' });
      }
      lastX = x;
    };

    size();
    window.addEventListener('resize', size);
    var last = performance.now();
    var frame = function (now) {
      var dt = Math.min(.05, (now - last) / 1000); last = now;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, W, H);
      petals.forEach(function (p, i) {
        p.y += p.vy * dt; p.x += 7 * dt; p.a += p.spin * dt;
        if (p.y > H + 16) petals[i] = p = fresh(true);
        petal(p, now / 1000);
      });
      ride(now, dt);
      if (!fired && bankBottom !== null && bankBottom < 4 && far > 40) {
        fired = true;
        [[.25, .34, '#ff6a52', 0], [.72, .26, '#f7c654', 380], [.48, .42, '#ff9fb0', 800]].forEach(function (b) {
          window.setTimeout(function () { burst(W * b[0], H * b[1], b[2]); }, b[3]);
        });
      }
      sparks = sparks.filter(function (s) {
        s.age += dt; if (s.age > s.life) return false;
        s.vx *= .985; s.vy = s.vy * .985 + 46 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        ctx.globalAlpha = 1 - s.age / s.life; ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
        return true;
      });
      ctx.globalAlpha = 1;
      window.requestAnimationFrame(frame);                 // 页面在后台时浏览器自己会停
    };
    window.requestAnimationFrame(frame);
  };

  var css = document.createElement('style');
  css.textContent = '.season-lanterns{position:absolute;left:0;right:0;height:320px;overflow:hidden;z-index:3;-webkit-mask-image:linear-gradient(transparent,#000 22px);mask-image:linear-gradient(transparent,#000 22px)}'
    + '.season-lantern{position:absolute;top:0;width:clamp(44px,5.6vw,84px);z-index:3;transform-origin:50% -40px;animation:season-swing 4.6s ease-in-out infinite alternate}'
    + '.season-lantern--l1{left:3.5%;top:56px}.season-lantern--l2{left:11.5%;top:14px;scale:.82}'
    + '.season-lantern--r1{right:3.5%;top:56px}.season-lantern--r2{right:11.5%;top:14px;scale:.82}'
    + '@keyframes season-swing{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}'
    + '@media (max-width:899px){.season-lantern--l2,.season-lantern--r2{display:none}.season-lantern--l1{left:5%;top:16px}.season-lantern--r1{right:5%;top:16px}}'
    + '.season-seal{position:absolute;z-index:3;rotate:7deg;filter:drop-shadow(0 2px 4px #4a120e55)}.season-seal svg{display:block;width:100%}'
    + '.season-corner{position:absolute;z-index:2;line-height:0}.season-corner svg{display:block;width:100%}'
    + '.season-corner--l{left:0;top:0;width:clamp(84px,11vw,138px)}.season-corner--r{right:14px;top:14px;width:clamp(28px,3.4vw,44px);opacity:.9}'
    + '.season-cny-bank{position:fixed;left:0;right:0;bottom:0;z-index:39;will-change:transform;transform:translate3d(0,100vh,0)}'
    + '.season-cloud{position:absolute;left:0;right:0;bottom:0;background-repeat:repeat-x;background-position:50% 100%}'
    + '.season-cloud--back{height:112%;background-size:auto 100%;background-position:calc(50% + 70px) 100%}.season-cloud--front{height:84%;background-size:auto 100%}'
    + '.season-kumquat{position:absolute;bottom:40%;height:clamp(84px,11vw,168px)}.season-kumquat--l{left:clamp(6px,7vw,130px)}.season-kumquat--r{right:clamp(6px,7vw,130px)}'
    + '.season-scene{position:absolute;left:50%;bottom:4px;width:clamp(196px,25vw,360px);height:auto;transform:translateX(-50%)}'
    + '.season-rider{position:fixed;left:0;top:0;width:clamp(118px,max(min(13vw,160px),8.5vw),240px);z-index:41;opacity:0;transition:opacity .4s ease;will-change:transform,opacity}'
    + '.season-rider img{display:block;width:100%;height:auto}'
    + '@media (prefers-reduced-motion:reduce){.season-lantern{animation:none}}';
  document.head.appendChild(css);

  var boot = function () {
    hero(); corners(); bank();
    document.querySelector('.season-cloud--back') && (document.querySelector('.season-cloud--back').style.backgroundImage = cloudTile(['#e5352c', '#981318'], '#f3c46a', false));
    document.querySelector('.season-cloud--front') && (document.querySelector('.season-cloud--front').style.backgroundImage = cloudTile(['#fff2c4', '#eeb24a'], '#a8641c', true));
    if (!still) motion();
    // 图鉴、动态是后渲染的，晚出现的大卡片补上角花
    if (window.MutationObserver) new MutationObserver(corners).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}());
