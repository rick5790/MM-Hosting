// 登录弹窗里的「登录 / 注册」表单：邮箱或手机号 + 密码（注册多一个确认密码和昵称）。
// 首页（index.html）和下单页（assets/shop-page.js）共用这一份，沿用弹窗现有的 portal-* 样式和配色。
// Google 登录和「只用昵称下单」仍由各页原来的代码处理：这里只负责画出它们的位置。
//
// 后台需要两个接口，返回值与 /api/auth/local-login 相同（saveSiteAuth 能直接用）：
//   POST /api/auth/register        { identifier, identifier_type: 'email'|'phone', password, client_id, profile: { nickname },
//                                    accepted_policy: true, policy_version }
//   POST /api/auth/password-login  { identifier, password, client_id }
//   POST /api/auth/complete-profile（已登录）{ identifier, password, accepted_policy: true, policy_version }
//     给现有账号补登录手机号 / 邮箱和密码，账号本身不变。
(function (root) {
  'use strict';

  // 用户勾选同意时对应的隐私政策版本（privacy.html 的「最后更新」日期），随注册请求交给后台存档。
  var POLICY_VERSION = '2026-12-19';

  var COPY = {
    zh: {
      tabLogin: '登录', tabRegister: '注册',
      idLabel: '邮箱或手机号', idPlaceholder: '邮箱地址或手机号',
      pwLabel: '密码', pwPlaceholderLogin: '请输入密码', pwPlaceholderNew: '至少 8 位',
      pw2Label: '确认密码', pw2Placeholder: '请再输入一次密码',
      submitLogin: '登录', submitRegister: '注册',
      nicknameOnly: '不注册，只用昵称下单', backToAccount: '用邮箱或手机号登录',
      show: '显示密码', hide: '隐藏密码',
      errId: '请输入有效的邮箱或手机号', errPwEmpty: '请输入密码', errPwShort: '密码至少 8 位',
      errPw2: '两次输入的密码不一致', errNick: '请填写昵称',
      failLogin: '登录失败，请检查账号和密码', failRegister: '注册失败，请稍后再试',
      legalBefore: '我已阅读并同意', legalPrivacy: '隐私政策', legalAnd: '和', legalTerms: '条款与细则', legalAfter: '',
      idNote: '仅用于登录账号，以及订单和取货联系。', errConsent: '请先阅读并勾选同意',
      completeEntry: '完善资料：设置登录手机号或邮箱', completeTitle: '完善资料',
      completeSub: '补上手机号或邮箱并设置密码，之后可以用它登录这个账号，订单和余额都不变。',
      completeSubmit: '保存', back: '返回', loginAccount: '登录账号', failComplete: '保存失败，请稍后再试'
    },
    en: {
      tabLogin: 'Sign in', tabRegister: 'Sign up',
      idLabel: 'Email or phone', idPlaceholder: 'Email address or phone number',
      pwLabel: 'Password', pwPlaceholderLogin: 'Enter your password', pwPlaceholderNew: 'At least 8 characters',
      pw2Label: 'Confirm password', pw2Placeholder: 'Enter the password again',
      submitLogin: 'Sign in', submitRegister: 'Sign up',
      nicknameOnly: 'Skip sign-up and order with a nickname', backToAccount: 'Sign in with email or phone',
      show: 'Show password', hide: 'Hide password',
      errId: 'Enter a valid email or phone number', errPwEmpty: 'Enter your password',
      errPwShort: 'Use at least 8 characters', errPw2: 'The passwords don’t match', errNick: 'Enter a nickname',
      failLogin: 'Sign-in failed. Check your account and password.', failRegister: 'Sign-up failed. Please try again.',
      legalBefore: 'I have read and agree to the ', legalPrivacy: 'Privacy Policy', legalAnd: ' and ', legalTerms: 'Terms & Conditions', legalAfter: '',
      idNote: 'Used only to sign you in and to contact you about orders and pickup.', errConsent: 'Please read and tick the box to continue',
      completeEntry: 'Complete your profile: add a sign-in phone or email', completeTitle: 'Complete your profile',
      completeSub: 'Add a phone number or email and set a password. You can then use it to sign in to this same account. Your orders and balance stay the same.',
      completeSubmit: 'Save', back: 'Back', loginAccount: 'Sign-in account', failComplete: 'Could not save. Please try again.'
    }
  };

  var esc = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };

  // 邮箱或手机号：手机号去掉空格、横线、括号后 7–15 位数字，可带 + 国家码。
  var parseIdentifier = function (raw) {
    var value = String(raw || '').trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return { type: 'email', value: value.toLowerCase() };
    var digits = value.replace(/[\s\-().]/g, '');
    if (/^\+?\d{7,15}$/.test(digits)) return { type: 'phone', value: digits };
    return null;
  };

  var styled = false;
  var injectStyle = function () {
    if (styled) return;
    styled = true;
    var style = document.createElement('style');
    style.textContent = [
      '.acct-tabs{display:grid;grid-template-columns:1fr 1fr;margin:0 0 1rem;border-bottom:1px solid rgba(45,31,15,.1);}',
      '.acct-tab{appearance:none;border:0;background:none;font:inherit;font-size:15px;font-weight:600;color:#9a7d65;',
      'padding:.7rem .5rem;margin-bottom:-1px;border-bottom:2px solid transparent;cursor:pointer;}',
      '.acct-tab[aria-selected="true"]{color:#2d1f0f;border-bottom-color:#2d1f0f;}',
      '.acct-fields{display:flex;flex-direction:column;gap:.9rem;}',
      '.acct-field{display:flex;flex-direction:column;gap:.45rem;text-align:left;}',
      '.acct-input-wrap{position:relative;display:block;}',
      '.acct-input-wrap .portal-input{padding-right:3rem;}',
      '.acct-eye{position:absolute;top:50%;right:.5rem;transform:translateY(-50%);width:2.25rem;height:2.25rem;border:0;',
      'border-radius:999px;background:none;color:#9a7d65;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;}',
      '.acct-eye:hover{color:#2d1f0f;}',
      '.acct-eye svg{width:20px;height:20px;display:block;}',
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
      '.acct-note{font-size:12.5px;line-height:1.5;color:#8a7467;}',
      '.acct-consent{display:flex;flex-direction:column;gap:.3rem;margin-top:.2rem;text-align:left;}',
      '.acct-consent-row{display:flex;align-items:flex-start;gap:.6rem;font-size:13px;line-height:1.6;color:#6f5a4d;cursor:pointer;}',
      '.acct-consent-row input{flex:none;width:18px;height:18px;margin:.12rem 0 0;accent-color:#2d1f0f;}',
      '.acct-consent-row a{color:#2d1f0f;text-decoration:underline;text-underline-offset:3px;}',
      '.acct-submit[disabled]{opacity:.6;cursor:default;}'
    ].join('');
    document.head.appendChild(style);
  };

  var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
    + 'stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/>'
    + '<circle cx="12" cy="12" r="3"/></svg>';

  var field = function (name, label, inputHtml) {
    return '<label class="acct-field" data-acct-field="' + name + '"><span class="portal-label">' + esc(label) + '</span>'
      + inputHtml + '<span class="acct-error" data-acct-error="' + name + '" role="alert"></span></label>';
  };
  var passwordInput = function (name, placeholder, autocomplete, value, text) {
    return '<span class="acct-input-wrap"><input class="portal-input" type="password" data-acct-input="' + name + '" '
      + 'autocomplete="' + autocomplete + '" placeholder="' + esc(placeholder) + '" value="' + esc(value) + '">'
      + '<button class="acct-eye" type="button" data-acct-eye aria-label="' + esc(text.show) + '" aria-pressed="false">'
      + EYE + '</button></span>';
  };

  var draw = function (body) {
    var state = body.__acct, opts = state.opts, text = COPY[opts.lang === 'en' ? 'en' : 'zh'], host = opts.copy || {};
    var values = state.values;
    var head = '<div class="portal-title" id="profileOverlayTitle">' + esc(host.profileTitle) + '</div>'
      + '<div class="portal-sub">' + esc(host.profileSub) + '</div>';

    // 完善资料：已登录的老账号补上登录手机号 / 邮箱和密码。
    if (state.tab === 'complete') {
      body.innerHTML = '<div class="portal-title" id="profileOverlayTitle">' + esc(text.completeTitle) + '</div>'
        + '<div class="portal-sub">' + esc(text.completeSub) + '</div>'
        + '<form class="portal-form" data-acct-form novalidate><div class="acct-fields">'
        + field('identifier', text.idLabel, '<input class="portal-input" type="text" inputmode="email" data-acct-input="identifier" '
          + 'autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="' + esc(text.idPlaceholder) + '" value="'
          + esc(values.identifier) + '"><span class="acct-note">' + esc(text.idNote) + '</span>')
        + field('password', text.pwLabel, passwordInput('password', text.pwPlaceholderNew, 'new-password', values.password, text))
        + field('confirm', text.pw2Label, passwordInput('confirm', text.pw2Placeholder, 'new-password', values.confirm, text))
        + '</div>'
        + '<div class="acct-consent" data-acct-field="consent"><label class="acct-consent-row">'
        + '<input type="checkbox" data-acct-consent' + (values.consent ? ' checked' : '') + '><span>' + esc(text.legalBefore)
        + '<a href="privacy.html" data-acct-legal="privacy">' + esc(text.legalPrivacy) + '</a>' + esc(text.legalAnd)
        + '<a href="terms.html" data-acct-legal="terms">' + esc(text.legalTerms) + '</a>' + esc(text.legalAfter)
        + '</span></label><span class="acct-error" data-acct-error="consent" role="alert"></span></div>'
        + '<div class="acct-form-error" data-acct-form-error role="alert"></div>'
        + '<div class="portal-actions">'
        + '<button class="shop-secondary-button" type="button" data-acct-back>' + esc(text.back) + '</button>'
        + '<button class="shop-submit-button acct-submit" type="submit">' + esc(text.completeSubmit) + '</button>'
        + '</div></form>';
      return;
    }

    // 只用昵称：和原来的表单一模一样，保存仍走各页自己的 data-profile-action="save"。
    if (state.tab === 'nickname') {
      body.innerHTML = head
        + '<div class="portal-form"><label class="portal-field portal-field--center">'
        + '<span class="portal-label">' + esc(host.nickname) + '</span>'
        + '<input id="profileNicknameInput" class="portal-input" type="text" value="' + esc(opts.nickname || '') + '" '
        + 'placeholder="' + esc(host.nicknamePlaceholder) + '"></label>'
        + '<div class="portal-actions">'
        + '<button class="shop-secondary-button" type="button" data-profile-close>' + esc(host.close) + '</button>'
        + '<button class="shop-submit-button" type="button" data-profile-action="save">' + esc(host.saveProfile) + '</button>'
        + '</div></div>'
        + (opts.nicknameOnly ? '' : '<div class="acct-link-row"><button class="acct-link" type="button" data-acct-tab="login">'
          + esc(text.backToAccount) + '</button></div>');
      return;
    }

    var register = state.tab === 'register';
    var google = opts.wechat
      ? '<div class="portal-wechat-hint">' + esc(host.wechatNoGoogle) + '</div>'
      : '<div class="portal-google-block" id="googleSignInButton"></div><div class="portal-or"><span>' + esc(host.or) + '</span></div>';
    var tab = function (name, label) {
      return '<button class="acct-tab" type="button" role="tab" data-acct-tab="' + name + '" aria-selected="'
        + (state.tab === name ? 'true' : 'false') + '">' + esc(label) + '</button>';
    };
    body.innerHTML = head + google
      + '<div class="acct-tabs" role="tablist">' + tab('login', text.tabLogin) + tab('register', text.tabRegister) + '</div>'
      + '<form class="portal-form" data-acct-form novalidate><div class="acct-fields">'
      + field('identifier', text.idLabel, '<input class="portal-input" type="text" inputmode="email" data-acct-input="identifier" '
        + 'autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="' + esc(text.idPlaceholder) + '" value="'
        + esc(values.identifier) + '">' + (register ? '<span class="acct-note">' + esc(text.idNote) + '</span>' : ''))
      + (register ? field('nickname', host.nickname, '<input class="portal-input" type="text" data-acct-input="nickname" '
        + 'autocomplete="nickname" placeholder="' + esc(host.nicknamePlaceholder) + '" value="' + esc(values.nickname) + '">') : '')
      + field('password', text.pwLabel, passwordInput('password', register ? text.pwPlaceholderNew : text.pwPlaceholderLogin,
        register ? 'new-password' : 'current-password', values.password, text))
      + (register ? field('confirm', text.pw2Label, passwordInput('confirm', text.pw2Placeholder, 'new-password',
        values.confirm, text)) : '')
      + '</div>'
      // 注册要收集邮箱或手机号：必须本人勾选同意才能提交，默认不勾。两个链接在当前页弹出小窗看全文，点窗外就回到表单。
      + (register ? '<div class="acct-consent" data-acct-field="consent"><label class="acct-consent-row">'
        + '<input type="checkbox" data-acct-consent' + (values.consent ? ' checked' : '') + '><span>' + esc(text.legalBefore)
        + '<a href="privacy.html" data-acct-legal="privacy">' + esc(text.legalPrivacy) + '</a>' + esc(text.legalAnd)
        + '<a href="terms.html" data-acct-legal="terms">' + esc(text.legalTerms) + '</a>' + esc(text.legalAfter)
        + '</span></label><span class="acct-error" data-acct-error="consent" role="alert"></span></div>' : '')
      + '<div class="acct-form-error" data-acct-form-error role="alert"></div>'
      + '<div class="portal-actions">'
      + '<button class="shop-secondary-button" type="button" data-profile-close>' + esc(host.close) + '</button>'
      + '<button class="shop-submit-button acct-submit" type="submit">' + esc(register ? text.submitRegister : text.submitLogin)
      + '</button></div>'
      + '</form>'
      + '<div class="acct-link-row"><button class="acct-link" type="button" data-acct-tab="nickname">' + esc(text.nicknameOnly)
      + '</button></div>';
    if (!opts.wechat && typeof opts.renderGoogle === 'function') opts.renderGoogle();
  };

  // 返回这一栏的报错文字；没问题返回 ''。
  var check = function (state, name) {
    var text = COPY[state.opts.lang === 'en' ? 'en' : 'zh'], v = state.values;
    var register = state.tab === 'register' || state.tab === 'complete';   // 两者都是设新密码、都要勾选同意
    if (name === 'identifier') return parseIdentifier(v.identifier) ? '' : text.errId;
    if (name === 'nickname') return state.tab !== 'register' || v.nickname.trim() ? '' : text.errNick;
    if (name === 'password') {
      if (!v.password) return text.errPwEmpty;
      return register && v.password.length < 8 ? text.errPwShort : '';
    }
    if (name === 'confirm') return !register || v.confirm === v.password ? '' : text.errPw2;
    if (name === 'consent') return !register || v.consent ? '' : text.errConsent;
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
    var register = state.tab === 'register', complete = state.tab === 'complete';
    var names = register ? ['identifier', 'nickname', 'password', 'confirm', 'consent']
      : (complete ? ['identifier', 'password', 'confirm', 'consent'] : ['identifier', 'password']);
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
    var id = parseIdentifier(state.values.identifier);
    var formError = body.querySelector('[data-acct-form-error]');
    var button = body.querySelector('.acct-submit');
    state.busy = true;
    if (button) button.disabled = true;
    if (formError) formError.textContent = '';
    var payload = register
      ? { identifier: id.value, identifier_type: id.type, password: state.values.password, client_id: opts.clientId,
        profile: { nickname: state.values.nickname.trim() },
        // 留下「本人勾选同意」的记录：后台应连同时间一起存。
        accepted_policy: true, policy_version: POLICY_VERSION }
      : (complete
        ? { identifier: id.value, password: state.values.password, accepted_policy: true, policy_version: POLICY_VERSION }
        : { identifier: id.value, password: state.values.password, client_id: opts.clientId });
    Promise.resolve()
      .then(function () {
        var path = register ? '/api/auth/register' : (complete ? '/api/auth/complete-profile' : '/api/auth/password-login');
        return opts.request(path, { method: 'POST', body: payload });
      })
      .then(function (auth) {
        state.busy = false;
        state.values.password = '';
        state.values.confirm = '';
        opts.onAuth(auth, register ? 'register' : (complete ? 'complete' : 'password'));
      })
      .catch(function (error) {
        state.busy = false;
        if (button) button.disabled = false;
        // 连不上服务器时浏览器给的是英文的 Failed to fetch，换成自己的话。
        var network = !error || error instanceof TypeError || !error.message;
        if (formError) formError.textContent = network
          ? (register ? text.failRegister : (complete ? text.failComplete : text.failLogin)) : error.message;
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
      var tab = event.target.closest('[data-acct-tab]');
      if (tab) {
        body.__acct.tab = tab.getAttribute('data-acct-tab');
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
        return;
      }
      var eye = event.target.closest('[data-acct-eye]');
      if (eye) {
        var text = COPY[body.__acct.opts.lang === 'en' ? 'en' : 'zh'];
        var input = eye.parentNode.querySelector('input');
        var reveal = input.type === 'password';
        input.type = reveal ? 'text' : 'password';
        eye.setAttribute('aria-pressed', reveal ? 'true' : 'false');
        eye.setAttribute('aria-label', reveal ? text.hide : text.show);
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
    parseIdentifier: parseIdentifier,
    // 「我的」里的一行：还没设密码的账号显示「完善资料」入口，设过的显示登录账号。
    entryHtml: function (user, lang) {
      var text = COPY[lang === 'en' ? 'en' : 'zh'];
      if (!user) return '';
      if (user.has_password) {
        return user.login_identifier
          ? '<div class="portal-sub" style="margin:.2rem 0 .4rem;text-align:left">' + esc(text.loginAccount) + '：'
            + esc(user.login_identifier) + '</div>'
          : '';
      }
      return '<button class="profile-history-entry" type="button" data-profile-action="complete"><span>'
        + esc(text.completeEntry) + '</span><span class="profile-history-arrow">›</span></button>';
    },
    // opts: { lang, wechat, nickname, nicknameOnly, clientId, request, onAuth, renderGoogle, copy }
    render: function (body, opts) {
      injectStyle();
      var previous = body.__acct;
      body.__acct = {
        opts: opts,
        // 每次打开都从「登录」开始（完善资料、改昵称各有自己的入口）；填过的内容留着
        tab: opts.mode === 'complete' ? 'complete' : (opts.nicknameOnly ? 'nickname' : 'login'),
        values: previous ? previous.values : { identifier: '', nickname: opts.nickname || '', password: '', confirm: '', consent: false },
        busy: false
      };
      bind(body);
      draw(body);
    }
  };
}(typeof window !== 'undefined' ? window : this));
