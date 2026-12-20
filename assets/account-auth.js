// 登录弹窗里「留手机号或邮箱」的表单，以及「我的」里的「完善资料」。首页和下单页共用。
// 不用密码（顾客会忘）：手机号和邮箱至少填一个，再加昵称。系统按「这台设备上的这个浏览器」记住账号，
// 后台靠手机号 / 邮箱把同一个顾客的订单认到一起，并记下登录时的 IP 和设备类型作参考。
// Google 登录和「只用昵称下单」仍由各页原来的代码处理：这里只负责画出它们的位置。
//
// 后台接口，返回值与 /api/auth/local-login 相同（saveSiteAuth 能直接用）：
//   POST /api/auth/identify          { client_id, phone?, email?, profile: { nickname }, accepted_policy: true, policy_version }
//   POST /api/auth/complete-profile（已登录）{ phone?, email?, accepted_policy: true, policy_version }
//   手机号和邮箱至少要有一个。
(function (root) {
  'use strict';

  // 用户勾选同意时对应的隐私政策版本（privacy.html 的「最后更新」日期），随请求交给后台存档。
  var POLICY_VERSION = '2026-12-19';

  var COPY = {
    zh: {
      phoneLabel: '手机号', phonePlaceholder: '例如 626-555-0100',
      emailLabel: '邮箱', emailPlaceholder: 'name@example.com',
      eitherOr: '或',
      phoneNote: '仅用于识别你的订单，以及订单和取货联系。',
      submit: '继续', save: '保存', back: '返回',
      nicknameOnly: '都不留，只用昵称下单', backToAccount: '留手机号或邮箱',
      errPhone: '请输入有效的手机号', errEmail: '邮箱格式不对', errNeedOne: '手机号和邮箱至少填一个', errNick: '请填写昵称',
      errConsent: '请先阅读并勾选同意', fail: '没有保存成功，请稍后再试',
      legalBefore: '我已阅读并同意', legalPrivacy: '隐私政策', legalAnd: '和', legalTerms: '条款与细则', legalAfter: '',
      completeEntry: '完善资料：留手机号或邮箱', completeTitle: '完善资料',
      completeSub: '留一个手机号或邮箱，方便我们认出你的订单、联系取货。账号还是现在这个，订单和余额都不变。',
      phoneOnFile: '联系方式'
    },
    en: {
      phoneLabel: 'Phone number', phonePlaceholder: 'e.g. 626-555-0100',
      emailLabel: 'Email', emailPlaceholder: 'name@example.com',
      eitherOr: 'or',
      phoneNote: 'Used only to recognize your orders and to contact you about orders and pickup.',
      submit: 'Continue', save: 'Save', back: 'Back',
      nicknameOnly: 'Skip both and order with a nickname', backToAccount: 'Add a phone number or email',
      errPhone: 'Enter a valid phone number', errEmail: 'That email doesn’t look right.',
      errNeedOne: 'Enter a phone number or an email',
      errNick: 'Enter a nickname', errConsent: 'Please read and tick the box to continue',
      fail: 'Could not save. Please try again.',
      legalBefore: 'I have read and agree to the ', legalPrivacy: 'Privacy Policy', legalAnd: ' and ',
      legalTerms: 'Terms & Conditions', legalAfter: '',
      completeEntry: 'Complete your profile: add a phone or email', completeTitle: 'Complete your profile',
      completeSub: 'Add a phone number or email so we can recognize your orders and reach you about pickup. Your account, orders and balance stay the same.',
      phoneOnFile: 'Contact'
    }
  };

  var esc = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };

  // 手机号：去掉空格、横线、括号后 7–15 位数字，可带 + 国家码。
  var parsePhone = function (raw) {
    var digits = String(raw || '').trim().replace(/[\s\-().]/g, '');
    return /^\+?\d{7,15}$/.test(digits) ? digits : '';
  };
  var validEmail = function (raw) {
    var value = String(raw || '').trim();
    return !value || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  };

  var styled = false;
  var injectStyle = function () {
    if (styled) return;
    styled = true;
    var style = document.createElement('style');
    style.textContent = [
      '.acct-fields{display:flex;flex-direction:column;gap:.9rem;}',
      '.acct-field{display:flex;flex-direction:column;gap:.45rem;text-align:left;}',
      '.acct-field > .portal-label{text-align:center;}',
      // 输入框里的字和提示文字（「例如 626-555-0100」）也居中。
      '.acct-field .portal-input{text-align:center;}',
      // Google 登录和下面的手机号 / 邮箱框之间拉开一些：两个「或」离得太近会混在一起。
      '.portal-or.acct-or-wide{margin:2rem 0 1.8rem;}',
      '.acct-field.is-invalid .portal-input{border-color:#b4442f;}',
      '.acct-error{min-height:0;font-size:12.5px;line-height:1.5;color:#b4442f;}',
      '.acct-error:empty{display:none;}',
      '.acct-form-error{margin-top:.2rem;font-size:13px;line-height:1.6;color:#b4442f;text-align:center;}',
      '.acct-form-error:empty{display:none;}',
      '.acct-link-row{margin-top:1rem;text-align:center;}',
      '.acct-link{appearance:none;border:0;background:none;font:inherit;font-size:13.5px;color:#8a7467;cursor:pointer;',
      'text-decoration:underline;text-underline-offset:3px;padding:.35rem .5rem;}',
      '.acct-link:hover{color:#2d1f0f;}',
      // 下单页的样式表里没有「或」这条分隔线，这里补上（首页已有同样的规则）。
      '.portal-or{display:flex;align-items:center;gap:.9rem;margin:1.1rem 0;color:#9a7d65;font-size:12.5px;letter-spacing:.06em;}',
      '.portal-or::before,.portal-or::after{content:"";flex:1;height:1px;background:rgba(45,31,15,.1);}',
      '.acct-legal-pop{position:fixed;inset:0;z-index:400;display:grid;place-items:center;padding:20px;background:rgba(20,10,4,.5);}',
      '.acct-legal-card{position:relative;width:min(100%,680px);max-height:min(84vh,820px);display:flex;flex-direction:column;',
      'border-radius:24px;background:#fffaf6;color:#2d1f0f;box-shadow:0 28px 90px rgba(0,0,0,.3);overflow:hidden;}',
      '.acct-legal-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem 1.1rem 1rem 1.4rem;',
      'border-bottom:1px solid rgba(45,31,15,.08);}',
      '.acct-legal-title{font-size:1.15rem;font-weight:700;line-height:1.3;}',
      '.acct-legal-x{flex:none;width:40px;height:40px;border-radius:999px;border:1px solid rgba(45,31,15,.1);background:#fff;',
      'color:#2d1f0f;font-size:20px;line-height:1;cursor:pointer;}',
      '.acct-legal-body{overflow:auto;padding:1.2rem 1.4rem 1.6rem;-webkit-overflow-scrolling:touch;}',
      '.acct-legal-updated{font-size:13px;color:#9a7d65;margin-bottom:1.1rem;}',
      '.acct-legal-body h2{font-size:1.08rem;font-weight:800;margin:1.5rem 0 .6rem;line-height:1.3;}',
      '.acct-legal-body h3{font-size:.98rem;font-weight:700;color:#4f3b2f;margin:1rem 0 .35rem;}',
      '.acct-legal-body p,.acct-legal-body li{font-size:14.5px;line-height:1.8;color:#4f423b;}',
      '.acct-legal-body p{margin:0 0 .9rem;}',
      '.acct-legal-body ul{list-style:disc;padding-left:1.3rem;margin:0 0 .9rem;}',
      '.acct-legal-body a{color:#7c6561;text-decoration:underline;}',
      '.acct-either{display:flex;flex-direction:column;gap:.6rem;padding:.9rem .9rem 1rem;border-radius:20px;',
      'border:1px solid rgba(124,101,97,.14);background:rgba(124,101,97,.04);}',
      '.acct-either-or{display:flex;align-items:center;gap:.8rem;color:#9a7d65;font-size:13px;font-weight:700;letter-spacing:.08em;}',
      '.acct-either-or::before,.acct-either-or::after{content:"";flex:1;height:1px;background:rgba(45,31,15,.14);}',
      '.acct-either-or span{padding:.1rem .7rem;border-radius:999px;background:#f1e4d7;color:#5f4c3d;}',
      '.acct-either-note{margin:.1rem 0 0;text-align:center;font-size:12.5px;line-height:1.6;color:#8a7467;}',
      '.acct-consent{display:flex;flex-direction:column;gap:.3rem;margin-top:.2rem;text-align:left;}',
      '.acct-consent-row{display:flex;align-items:flex-start;gap:.6rem;font-size:13px;line-height:1.6;color:#6f5a4d;cursor:pointer;}',
      '.acct-consent-row input{flex:none;width:18px;height:18px;margin:.12rem 0 0;accent-color:#2d1f0f;}',
      '.acct-consent-row a{color:#2d1f0f;text-decoration:underline;text-underline-offset:3px;}',
      '.acct-submit[disabled]{opacity:.6;cursor:default;}'
    ].join('');
    document.head.appendChild(style);
  };

  var field = function (name, label, inputHtml) {
    return '<label class="acct-field" data-acct-field="' + name + '"><span class="portal-label">' + esc(label) + '</span>'
      + inputHtml
      + '<span class="acct-error" data-acct-error="' + name + '" role="alert"></span></label>';
  };
  var emailField = function (text, values) {
    return field('email', text.emailLabel, '<input class="portal-input" type="email" inputmode="email" data-acct-input="email" '
      + 'autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="' + esc(text.emailPlaceholder) + '" value="'
      + esc(values.email) + '">');
  };
  // 手机号和邮箱是「二选一」：两栏之间一条「或」，下面一句居中的用途。
  // onlyPhone：Google 账号补资料时没有邮箱栏，只剩手机号。
  var contactGroup = function (text, values, onlyPhone) {
    var phone = field('phone', text.phoneLabel, '<input class="portal-input" type="tel" inputmode="tel" data-acct-input="phone" '
      + 'autocomplete="tel" placeholder="' + esc(text.phonePlaceholder) + '" value="' + esc(values.phone) + '">');
    if (onlyPhone) return phone + '<p class="acct-either-note">' + esc(text.phoneNote) + '</p>';
    return '<div class="acct-either">' + phone
      + '<div class="acct-either-or" aria-hidden="true"><span>' + esc(text.eitherOr) + '</span></div>'
      + emailField(text, values)
      + '<p class="acct-either-note">' + esc(text.phoneNote) + '</p></div>';
  };
  // 收集手机号 / 邮箱：必须本人勾选同意才能提交，默认不勾。两个链接在当前页弹出小窗看全文，点窗外就回到表单。
  var consentBlock = function (text, values) {
    return '<div class="acct-consent" data-acct-field="consent"><label class="acct-consent-row">'
      + '<input type="checkbox" data-acct-consent' + (values.consent ? ' checked' : '') + '><span>' + esc(text.legalBefore)
      + '<a href="privacy.html" data-acct-legal="privacy">' + esc(text.legalPrivacy) + '</a>' + esc(text.legalAnd)
      + '<a href="terms.html" data-acct-legal="terms">' + esc(text.legalTerms) + '</a>' + esc(text.legalAfter)
      + '</span></label><span class="acct-error" data-acct-error="consent" role="alert"></span></div>';
  };

  var draw = function (body) {
    var state = body.__acct, opts = state.opts, text = COPY[opts.lang === 'en' ? 'en' : 'zh'], host = opts.copy || {};
    var values = state.values;

    // 完善资料：已登录的账号补手机号，邮箱选填（Google 账号的邮箱由 Google 提供，不显示这一栏）。
    if (state.view === 'complete') {
      body.innerHTML = '<div class="portal-title" id="profileOverlayTitle">' + esc(text.completeTitle) + '</div>'
        + '<div class="portal-sub">' + esc(text.completeSub) + '</div>'
        + '<form class="portal-form" data-acct-form novalidate><div class="acct-fields">'
        + contactGroup(text, values, opts.hideEmail) + '</div>'
        + consentBlock(text, values)
        + '<div class="acct-form-error" data-acct-form-error role="alert"></div>'
        + '<div class="portal-actions">'
        + '<button class="shop-secondary-button" type="button" data-acct-back>' + esc(text.back) + '</button>'
        + '<button class="shop-submit-button acct-submit" type="submit">' + esc(text.save) + '</button>'
        + '</div></form>';
      return;
    }

    var head = '<div class="portal-title" id="profileOverlayTitle">' + esc(host.profileTitle) + '</div>'
      + '<div class="portal-sub">' + esc(host.profileSub) + '</div>';

    // 只用昵称：和原来的表单一模一样，保存仍走各页自己的 data-profile-action="save"。
    if (state.view === 'nickname') {
      body.innerHTML = head
        + '<div class="portal-form"><label class="portal-field portal-field--center">'
        + '<span class="portal-label">' + esc(host.nickname) + '</span>'
        + '<input id="profileNicknameInput" class="portal-input" type="text" value="' + esc(opts.nickname || '') + '" '
        + 'placeholder="' + esc(host.nicknamePlaceholder) + '"></label>'
        + '<div class="portal-actions">'
        + '<button class="shop-secondary-button" type="button" data-profile-close>' + esc(host.close) + '</button>'
        + '<button class="shop-submit-button" type="button" data-profile-action="save">' + esc(host.saveProfile) + '</button>'
        + '</div></div>'
        + (opts.nicknameOnly ? '' : '<div class="acct-link-row"><button class="acct-link" type="button" data-acct-view="main">'
          + esc(text.backToAccount) + '</button></div>');
      return;
    }

    var google = opts.wechat
      ? '<div class="portal-wechat-hint">' + esc(host.wechatNoGoogle) + '</div>'
      : '<div class="portal-google-block" id="googleSignInButton"></div><div class="portal-or acct-or-wide"><span>' + esc(host.or) + '</span></div>';
    body.innerHTML = head + google
      + '<form class="portal-form" data-acct-form novalidate><div class="acct-fields">'
      + contactGroup(text, values, false)
      + field('nickname', host.nickname, '<input class="portal-input" type="text" data-acct-input="nickname" '
        + 'autocomplete="nickname" placeholder="' + esc(host.nicknamePlaceholder) + '" value="' + esc(values.nickname) + '">')
      + '</div>'
      + consentBlock(text, values)
      + '<div class="acct-form-error" data-acct-form-error role="alert"></div>'
      + '<div class="portal-actions">'
      + '<button class="shop-secondary-button" type="button" data-profile-close>' + esc(host.close) + '</button>'
      + '<button class="shop-submit-button acct-submit" type="submit">' + esc(text.submit) + '</button>'
      + '</div></form>'
      + '<div class="acct-link-row"><button class="acct-link" type="button" data-acct-view="nickname">' + esc(text.nicknameOnly)
      + '</button></div>';
    if (!opts.wechat && typeof opts.renderGoogle === 'function') opts.renderGoogle();
  };

  // 返回这一栏的报错文字；没问题返回 ''。
  var check = function (state, name) {
    var text = COPY[state.opts.lang === 'en' ? 'en' : 'zh'], v = state.values;
    // 手机号和邮箱至少一个；填了的那个必须格式正确。Google 账号补资料时没有邮箱栏，手机号必填。
    var hasPhone = !!v.phone.trim(), hasEmail = !!v.email.trim() && !(state.view === 'complete' && state.opts.hideEmail);
    if (name === 'phone') {
      if (hasPhone) return parsePhone(v.phone) ? '' : text.errPhone;
      return hasEmail ? '' : (state.view === 'complete' && state.opts.hideEmail ? text.errPhone : text.errNeedOne);
    }
    if (name === 'nickname') return state.view !== 'main' || v.nickname.trim() ? '' : text.errNick;
    if (name === 'email') return validEmail(v.email) ? '' : text.errEmail;
    if (name === 'consent') return v.consent ? '' : text.errConsent;
    return '';
  };
  var showError = function (body, name, message) {
    var box = body.querySelector('[data-acct-field="' + name + '"]');
    var slot = body.querySelector('[data-acct-error="' + name + '"]');
    if (box) box.classList.toggle('is-invalid', !!message);
    if (slot) slot.textContent = message || '';
  };

  var submit = function (body) {
    var state = body.__acct, opts = state.opts, text = COPY[opts.lang === 'en' ? 'en' : 'zh'];
    if (state.busy) return;
    var complete = state.view === 'complete';
    var names = complete ? ['phone', 'email', 'consent'] : ['phone', 'email', 'nickname', 'consent'];
    if (complete && opts.hideEmail) names = ['phone', 'consent'];
    var firstBad = '';
    names.forEach(function (name) {
      var message = check(state, name);
      showError(body, name, message);
      if (message && !firstBad) firstBad = name;
    });
    if (firstBad) {
      var bad = body.querySelector(firstBad === 'consent' ? '[data-acct-consent]' : '[data-acct-input="' + firstBad + '"]');
      if (bad) bad.focus();
      return;
    }
    var formError = body.querySelector('[data-acct-form-error]');
    var button = body.querySelector('.acct-submit');
    state.busy = true;
    if (button) button.disabled = true;
    if (formError) formError.textContent = '';
    // 留下「本人勾选同意」的记录：后台连同时间一起存。
    var payload = { phone: state.values.phone.trim() ? parsePhone(state.values.phone) : '', accepted_policy: true, policy_version: POLICY_VERSION };
    if (!(complete && opts.hideEmail)) payload.email = state.values.email.trim();
    if (!complete) {
      payload.client_id = opts.clientId;
      payload.profile = { nickname: state.values.nickname.trim() };
    }
    Promise.resolve()
      .then(function () {
        return opts.request(complete ? '/api/auth/complete-profile' : '/api/auth/identify', { method: 'POST', body: payload });
      })
      .then(function (auth) {
        state.busy = false;
        opts.onAuth(auth, complete ? 'complete' : 'phone');
      })
      .catch(function (error) {
        state.busy = false;
        if (button) button.disabled = false;
        // 连不上服务器时浏览器给的是英文的 Failed to fetch，换成自己的话。
        var network = !error || error instanceof TypeError || !error.message;
        if (formError) formError.textContent = network ? text.fail : error.message;
      });
  };

  // 隐私政策 / 条款：在当前页弹一个小窗显示全文（从 privacy.html / terms.html 里取正文），
  // 点窗外、右上角的 × 或按 Esc 关闭，回到没填完的表单。取不到正文时退回成新开一页。
  var LEGAL = { privacy: 'privacy.html', terms: 'terms.html' };
  var closeLegal = function () {
    var pop = document.querySelector('.acct-legal-pop');
    if (!pop) return;
    document.removeEventListener('keydown', pop.__onKey, true);
    if (pop.parentNode) pop.parentNode.removeChild(pop);
    if (pop.__opener && pop.__opener.focus) pop.__opener.focus();
  };
  var openLegal = function (kind, lang, opener) {
    var url = LEGAL[kind];
    if (!url) return;
    closeLegal();
    var pop = document.createElement('div');
    pop.className = 'acct-legal-pop';
    pop.__opener = opener;
    pop.innerHTML = '<div class="acct-legal-card" role="dialog" aria-modal="true" aria-labelledby="acctLegalTitle">'
      + '<div class="acct-legal-head"><div class="acct-legal-title" id="acctLegalTitle"></div>'
      + '<button class="acct-legal-x" type="button" data-acct-legal-close aria-label="' + (lang === 'en' ? 'Close' : '关闭')
      + '">×</button></div><div class="acct-legal-body" tabindex="0"></div></div>';
    // 点卡片以外的地方关闭；窗里的点击不往外传，免得被页面当成「点了登录弹窗外面」。
    pop.addEventListener('click', function (event) {
      event.stopPropagation();
      if (event.target === pop || event.target.closest('[data-acct-legal-close]')) closeLegal();
    });
    pop.__onKey = function (event) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      closeLegal();
    };
    document.addEventListener('keydown', pop.__onKey, true);
    document.body.appendChild(pop);
    var titleEl = pop.querySelector('.acct-legal-title'), bodyEl = pop.querySelector('.acct-legal-body');
    var text = COPY[lang === 'en' ? 'en' : 'zh'];
    titleEl.textContent = kind === 'privacy' ? text.legalPrivacy : text.legalTerms;
    bodyEl.textContent = lang === 'en' ? 'Loading…' : '加载中…';
    pop.querySelector('[data-acct-legal-close]').focus();
    fetch(url, { credentials: 'same-origin' })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.text();
      })
      .then(function (html) {
        var page = new DOMParser().parseFromString(html, 'text/html');
        var pick = lang === 'en' ? '.legal-en' : '.legal-zh';
        var doc = page.querySelector('.legal-doc' + pick);
        if (!doc) throw new Error('no legal text');
        var updated = page.querySelector('.legal-updated ' + pick);
        bodyEl.innerHTML = (updated ? '<div class="acct-legal-updated">' + esc(updated.textContent) + '</div>' : '') + doc.innerHTML;
        bodyEl.scrollTop = 0;
      })
      .catch(function () {
        closeLegal();
        window.open(url, '_blank', 'noopener');
      });
  };

  var bind = function (body) {
    if (body.__acctBound) return;
    body.__acctBound = true;
    body.addEventListener('click', function (event) {
      if (!body.__acct) return;
      var view = event.target.closest('[data-acct-view]');
      if (view) {
        body.__acct.view = view.getAttribute('data-acct-view');
        draw(body);
        return;
      }
      if (event.target.closest('[data-acct-back]')) {
        if (typeof body.__acct.opts.onBack === 'function') body.__acct.opts.onBack();
        return;
      }
      var legal = event.target.closest('[data-acct-legal]');
      if (legal) {
        event.preventDefault();                                // 不跳走，也不顺手把勾选框勾上
        openLegal(legal.getAttribute('data-acct-legal'), body.__acct.opts.lang === 'en' ? 'en' : 'zh', legal);
      }
    });
    body.addEventListener('change', function (event) {
      var box = event.target.closest('[data-acct-consent]');
      if (!box || !body.__acct) return;
      body.__acct.values.consent = box.checked;
      if (box.checked) showError(body, 'consent', '');
    });
    body.addEventListener('input', function (event) {
      var input = event.target.closest('[data-acct-input]');
      if (!input || !body.__acct) return;
      var name = input.getAttribute('data-acct-input');
      body.__acct.values[name] = input.value;
      // 已经报错的那一栏，改对了就立刻收起提示。
      var box = body.querySelector('[data-acct-field="' + name + '"]');
      if (box && box.classList.contains('is-invalid') && !check(body.__acct, name)) showError(body, name, '');
    });
    // 离开输入框时才报错，不在打字途中打断。
    body.addEventListener('focusout', function (event) {
      var input = event.target.closest('[data-acct-input]');
      if (!input || !body.__acct || !input.value) return;
      var name = input.getAttribute('data-acct-input');
      showError(body, name, check(body.__acct, name));
    });
    body.addEventListener('submit', function (event) {
      if (!event.target.closest('[data-acct-form]')) return;
      event.preventDefault();
      submit(body);
    });
  };

  root.MakkieAccountAuth = {
    parsePhone: parsePhone,
    // 「我的」里的一行：手机号和邮箱都没有的账号显示「完善资料」入口，留过的显示联系方式。
    entryHtml: function (user, lang) {
      var text = COPY[lang === 'en' ? 'en' : 'zh'];
      if (!user) return '';
      var contact = [user.phone, user.email].filter(Boolean).join(' · ');
      if (contact) {
        return '<div class="portal-sub" style="margin:.2rem 0 .4rem;text-align:left">' + esc(text.phoneOnFile) + '：'
          + esc(contact) + '</div>';
      }
      return '<button class="profile-history-entry" type="button" data-profile-action="complete"><span>'
        + esc(text.completeEntry) + '</span><span class="profile-history-arrow">›</span></button>';
    },
    // opts: { lang, wechat, nickname, nicknameOnly, mode, hideEmail, clientId, request, onAuth, onBack, renderGoogle, copy }
    render: function (body, opts) {
      injectStyle();
      var previous = body.__acct;
      body.__acct = {
        opts: opts,
        // 每次打开都从留联系方式开始（完善资料、改昵称各有自己的入口）；填过的内容留着
        view: opts.mode === 'complete' ? 'complete' : (opts.nicknameOnly ? 'nickname' : 'main'),
        values: previous ? previous.values : { phone: '', nickname: opts.nickname || '', email: '', consent: false },
        busy: false
      };
      bind(body);
      draw(body);
    }
  };
}(typeof window !== 'undefined' ? window : this));
