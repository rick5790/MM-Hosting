// 农历新年全站装饰：档期跟新年版小人走（MakkieMascotSchedule 的 cny），?mascot=cny 可强制预览。
// 首页灯笼和「羊年大吉」印章、飘落的梅花瓣、大卡片的如意角花、底部祥云 + 年桔树 + 小羊、
// 首页往下滑时 Makkie 骑小羊跳过、滑到底放一次烟花。全部不挡点击。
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
  var lantern = function (text) {
    return '<svg viewBox="0 0 90 170" style="display:block;width:100%;overflow:visible">'
      + '<path d="M45 -400V22" stroke="#8a5a2c" stroke-width="2.4"/>'
      + '<path d="M37 122h16v8H37zM45 130v10M39 140h12l2 26H37z" fill="' + RED + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>'
      + '<path d="M42 143v21M48 143v21" stroke="' + GOLD + '" stroke-width="1.6"/>'
      + '<ellipse cx="45" cy="72" rx="41" ry="43" fill="' + RED + '" stroke="' + INK + '" stroke-width="2.6"/>'
      + '<ellipse cx="45" cy="72" rx="26" ry="43" fill="none" stroke="#e2584a" stroke-width="2"/>'
      + '<path d="M16 50c3-9 9-14 16-17" fill="none" stroke="#ff9a86" stroke-width="4" stroke-linecap="round" opacity=".75"/>'
      + '<rect x="26" y="22" width="38" height="11" rx="3.500" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="2.200"/>'
      + '<rect x="26" y="112" width="38" height="11" rx="3.500" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="2.200"/>'
      + '<text x="45" y="85" text-anchor="middle" font-size="37" font-weight="700" fill="#ffe2a0" '
      + 'font-family="Kaiti SC,STKaiti,KaiTi,Songti SC,serif">' + text + '</text></svg>';
  };

  var sheep = '<path d="M46 98l-2 24M66 102l-1 21M92 102l1 21M110 97l3 24" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/>'
    + '<path d="M28 84C10 82 8 60 24 56 20 38 42 28 54 38 62 22 86 22 92 36 108 28 124 42 118 56 132 66 124 86 108 84 102 100 82 102 74 94 62 106 42 102 40 90 36 92 30 90 28 84Z" '
    + 'fill="#fff7e8" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>'
    + '<path d="M44 60c4-7 13-6 14 1M70 50c5-6 13-4 13 3M58 78c4-6 12-5 13 1" fill="none" stroke="#dcc6a2" stroke-width="3" stroke-linecap="round"/>'
    + '<path d="M104 48c-13-4-20 4-16 12 5 4 12 1 16-4zM140 48c13-4 20 4 16 12-5 4-12 1-16-4z" fill="#f0b98a" stroke="' + INK + '" stroke-width="2.6"/>'
    + '<path d="M101 54c-2-22 43-22 41 0 3 26-9 36-20.500 36S98 80 101 54Z" fill="#f4c88f" stroke="' + INK + '" stroke-width="3"/>'
    + '<path d="M100 44c-6-14 10-22 17-13 7-9 19-4 18 4 9 0 11 9 6 13-7 6-15 2-19-2-6 6-17 6-22-2Z" fill="#fff7e8" stroke="' + INK + '" stroke-width="2.800" stroke-linejoin="round"/>'
    + '<ellipse cx="113" cy="62" rx="2.900" ry="4.200" fill="#3a1f12"/><ellipse cx="131" cy="62" rx="2.900" ry="4.200" fill="#3a1f12"/>'
    + '<path d="M117 71q5 5 10 0" fill="none" stroke="#3a1f12" stroke-width="2.600" stroke-linecap="round"/>'
    + '<ellipse cx="107" cy="71" rx="4.600" ry="3.200" fill="#f39a9a"/><ellipse cx="137" cy="71" rx="4.600" ry="3.200" fill="#f39a9a"/>'
    + '<path d="M103 84q18 13 37 0l2 8q-20 14-41 0z" fill="' + RED + '" stroke="' + INK + '" stroke-width="2.400"/>'
    + '<circle cx="121.500" cy="101" r="6.500" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="2.200"/><path d="M121.500 101v5" stroke="' + INK + '" stroke-width="2"/>';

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
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="100" viewBox="0 0 240 100">'
      + '<path d="M-72 104V60C-70 34 -2 34 0 60C2 28 64 28 66 60C68 38 118 38 120 60C122 26 184 26 186 60C188 36 238 36 240 60C242 28 304 28 306 60V104Z" fill="' + fill + '" stroke="' + line + '" stroke-width="3"/>'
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
    var wide = '(min-width:900px)';
    // 四只：新 年 | 快 乐；手机只留外侧两只，写「新」「春」
    // 灯笼装在导航栏下面的框里，绳子不穿过导航文字
    var rail = add(box, 'season-lanterns', '');
    var nav = document.querySelector('nav');
    var hang = function () { rail.style.top = (nav ? nav.offsetHeight : 0) + 'px'; };
    hang();
    window.addEventListener('resize', hang);
    [['l1', '新'], ['l2', '年'], ['r2', '快'], ['r1', '乐']].forEach(function (item, i) {
      add(rail, 'season-lantern season-lantern--' + item[0], '', lantern(item[1])).style.animationDelay = (-i * 1.3) + 's';
    });
    var last = box.querySelector('.season-lantern--r1 text');
    var sync = function () { last.textContent = matchMedia(wide).matches ? '乐' : '春'; };
    sync();
    window.addEventListener('resize', sync);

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

  // ---------- 页面最底：祥云、年桔树、小羊 ----------
  var bankBottom = null;
  var bank = function () {
    var footer = document.querySelector('footer');
    if (!footer) return;
    var base = parseFloat(getComputedStyle(footer).paddingBottom) || 0;
    var el = add(document.body, 'season-cny-bank', '',
      '<div class="season-cloud season-cloud--back"></div>'
      + '<svg class="season-kumquat" viewBox="0 0 120 156" style="overflow:visible">' + kumquat + '</svg>'
      + '<svg class="season-sheep" viewBox="0 0 164 126" style="overflow:visible">' + sheep + '</svg>'
      + '<div class="season-cloud season-cloud--front"></div>');
    var height = 0;
    var place = function () {
      var left = Math.max(0, document.documentElement.scrollHeight - innerHeight - (pageYOffset || 0));
      el.style.transform = 'translate3d(0,' + Math.min(left, height * 2.4).toFixed(1) + 'px,0)';
      bankBottom = left;
    };
    var layout = function () {
      height = Math.round(Math.max(58, Math.min(98, innerWidth * .07)));
      el.style.height = height + 'px';
      footer.style.paddingBottom = (base + height * .8 + 8) + 'px';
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

    // Makkie 骑小羊：只在首页，跟着滚动从上往下一蹦一蹦跳过去，停下就淡出；每次打开只演一次
    var rider = document.querySelector('.hero') ? add(document.body, 'season-rider', '',
      '<div class="season-ride-flip"><img src="assets/images/brand/makkie-cny.png?v=20261224" alt="" decoding="async"><svg viewBox="0 0 164 126" style="overflow:visible">' + sheep + '</svg></div>') : null;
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
      var on = !done && now < shownUntil;
      rider.style.opacity = on ? '1' : '0';
      if (!on) return;
      var w = rider.offsetWidth, span = W >= 1024 ? W * .5 - w * .6 - 20 : Math.min(W * .32, 340);
      var phase = glide * Math.PI * (W >= 1024 ? 3 : 5);
      var hop = Math.abs(Math.sin(now / 165)) * w * .16;
      var x = W * .5 - w / 2 + Math.sin(phase) * span, y = 92 + glide * Math.max(0, H - 92 - w * 1.75) - hop;
      rider.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + (Math.cos(now / 165) * 4).toFixed(1) + 'deg)';
      rider.firstChild.style.transform = 'scaleX(' + (Math.cos(phase) < 0 ? -1 : 1) + ')';
      if (Math.abs(x - lastX) > 1.5) for (var i = 0; i < 2; i += 1) {
        sparks.push({ x: x + w * rand(.2, .8), y: y + w * rand(1, 1.25), vx: rand(-14, 14), vy: rand(-10, 24), life: rand(.6, 1.3), age: 0, r: rand(1.2, 2.8), color: Math.random() < .3 ? '#e8707f' : '#f2c14e' });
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
    + '.season-cny-bank{position:fixed;left:0;right:0;bottom:0;z-index:39;will-change:transform;transform:translate3d(0,240%,0)}'
    + '.season-cloud{position:absolute;left:0;right:0;bottom:0;background-repeat:repeat-x;background-position:50% 100%}'
    + '.season-cloud--back{height:112%;background-size:auto 100%;background-position:calc(50% + 70px) 100%}.season-cloud--front{height:84%;background-size:auto 100%}'
    + '.season-kumquat{position:absolute;left:clamp(12px,6vw,96px);bottom:34%;height:176%}.season-sheep{position:absolute;right:clamp(12px,6vw,96px);bottom:46%;height:112%}'
    + '.season-rider{position:fixed;left:0;top:0;width:clamp(84px,max(min(10vw,118px),6.2vw),180px);z-index:41;opacity:0;transition:opacity .4s ease;will-change:transform,opacity}'
    + '.season-ride-flip{position:relative}.season-ride-flip img{position:relative;display:block;width:66%;margin:0 0 -40% 2%}.season-ride-flip svg{position:relative;display:block;width:100%}'
    + '@media (prefers-reduced-motion:reduce){.season-lantern{animation:none}}';
  document.head.appendChild(css);

  var boot = function () {
    hero(); corners(); bank();
    document.querySelector('.season-cloud--back') && (document.querySelector('.season-cloud--back').style.backgroundImage = cloudTile('#d9a441', '#a8701c', false));
    document.querySelector('.season-cloud--front') && (document.querySelector('.season-cloud--front').style.backgroundImage = cloudTile(RED, '#f3c873', true));
    if (!still) motion();
    // 图鉴、动态是后渲染的，晚出现的大卡片补上角花
    if (window.MutationObserver) new MutationObserver(corners).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}());
