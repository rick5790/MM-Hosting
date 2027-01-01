// 登录弹窗里「留手机号或邮箱」的表单，以及「我的」里的「完善资料」。首页和下单页共用。
// 不用密码（顾客会忘）：手机号和邮箱二选一，再加昵称。系统按「这台设备上的这个浏览器」记住账号，
// 后台靠手机号 / 邮箱把同一个顾客的订单认到一起，并记下登录时的 IP 和设备类型作参考。
// Google 登录仍由各页原来的代码处理，这里只负责画出它的位置；已登录后改昵称时显示原来的昵称表单。
//
// 后台接口，返回值与 /api/auth/local-login 相同（saveSiteAuth 能直接用）：
//   POST /api/auth/identify          { client_id, phone?, email?, profile: { nickname }, accepted_policy: true, policy_version }
//   POST /api/auth/complete-profile（已登录）{ phone?, email?, accepted_policy: true, policy_version }
//   手机号和邮箱二选一，前端只交选中的那一项。
(function (root) {
  'use strict';

  // 用户勾选同意时对应的隐私政策版本（privacy.html 的「最后更新」日期），随请求交给后台存档。
  var POLICY_VERSION = '2026-12-31';

  var COPY = {
    zh: {
      phoneLabel: '手机号', phonePlaceholder: '例如 626-555-0100',
      emailLabel: '邮箱', emailPlaceholder: 'name@example.com',
      eitherTitle: '使用手机号或邮箱', eitherSub: '二选一，只需填写当前选择的一项',
      phoneNote: '用于识别订单，以及订单和取货联系',
      submit: '继续', save: '保存', back: '返回',
      errPhone: '请输入有效的手机号', errEmail: '邮箱格式不对', errNick: '请填写昵称',
      errConsent: '请先阅读并勾选同意', fail: '没有保存成功，请稍后再试',
      legalBefore: '我已阅读并同意', legalPrivacy: '隐私政策', legalAnd: '和', legalTerms: '条款与细则', legalAfter: '',
      completeEntry: '完善资料：留手机号或邮箱', completeTitle: '完善资料',
      completeSub: '留一个手机号或邮箱，方便我们认出你的订单、联系取货。账号还是现在这个，订单和余额都不变。',
      orderTitle: '请登录后下单', orderSave: '保存，继续下单',
      phoneOnFile: '联系方式', add: '添加', onFile: '已登记',
      editTitle: '修改资料', editSub: '请尽量提供完整资料，方便自提和查询哦',
 nickLabel: '昵称', errNickEdit: '请填写昵称',
      addPhoneTitle: '添加手机号', addEmailTitle: '添加邮箱', addSub: '账号还是现在这个，订单和余额都不变。'
    },
    en: {
      phoneLabel: 'Phone number', phonePlaceholder: 'e.g. 626-555-0100',
      emailLabel: 'Email', emailPlaceholder: 'name@example.com',
      eitherTitle: 'Use a phone number or email', eitherSub: 'Pick one. Only fill in the one you choose.',
      phoneNote: 'Used to recognize your orders and to contact you about orders and pickup',
      submit: 'Continue', save: 'Save', back: 'Back',
      errPhone: 'Enter a valid phone number', errEmail: 'That email doesn’t look right.',
      errNick: 'Enter a nickname', errConsent: 'Please read and tick the box to continue',
      fail: 'Could not save. Please try again.',
      legalBefore: 'I have read and agree to the ', legalPrivacy: 'Privacy Policy', legalAnd: ' and ',
      legalTerms: 'Terms & Conditions', legalAfter: '',
      completeEntry: 'Complete your profile: add a phone or email', completeTitle: 'Complete your profile',
      completeSub: 'Add a phone number or email so we can recognize your orders and reach you about pickup. Your account, orders and balance stay the same.',
      orderTitle: 'Please sign in to order', orderSave: 'Save and continue',
      phoneOnFile: 'Contact', add: 'Add', onFile: 'on file',
      editTitle: 'Edit profile', editSub: 'Please fill in as much as you can. It makes pickup and order lookup easier.',
 nickLabel: 'Nickname', errNickEdit: 'Please enter a nickname',
      addPhoneTitle: 'Add a phone number', addEmailTitle: 'Add an email', addSub: 'Your account, orders and balance stay the same.'
    }
  };

  var esc = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };

  // 手机号：去掉空格、横线、括号后 7–15 位数字，可带 + 国家码。
  // 美国号码边输边补成 626-555-0100。带 + 的国际号码、1 或 0 开头的（国内手机号、带国家码的）、超过 10 位的不动，
  // 免得把别国号码切错；存的时候横杠本来就会去掉。
  var formatPhoneInput = function (input) {
    var old = input.value, digits = old.replace(/[\s\-().]/g, '');
    if (!/^\d*$/.test(digits)) return;
    var us = /^[2-9]\d{0,9}$/.test(digits);
    var next = !us ? digits : digits.slice(0, 3) + (digits.length > 3 ? '-' + digits.slice(3, 6) : '')
      + (digits.length > 6 ? '-' + digits.slice(6) : '');
    if (next === old) return;
    var end = input.selectionEnd == null ? old.length : input.selectionEnd;
    var before = old.slice(0, end).replace(/\D/g, '').length;
    input.value = next;
    var caret = before + (us && before > 3 ? 1 : 0) + (us && before > 6 ? 1 : 0);
    if (document.activeElement === input) input.setSelectionRange(caret, caret);
  };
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
      '.acct-field > .portal-label{font-weight:700;}',
      // Google 登录和下面的手机号 / 邮箱框之间拉开一些：两个「或」离得太近会混在一起。
      '.portal-or.acct-or-wide{margin:2rem 0 1.8rem;}',
      '.acct-field.is-invalid .portal-input{border-color:#b4442f;}',
      '.acct-error{min-height:0;font-size:12.5px;line-height:1.5;color:#b4442f;}',
      '.acct-error:empty{display:none;}',
      '.acct-form-error{margin-top:.2rem;font-size:13px;line-height:1.6;color:#b4442f;text-align:center;}',
      '.acct-form-error:empty{display:none;}',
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
      '.acct-either{display:flex;flex-direction:column;gap:.7rem;padding:1rem 1rem 1.1rem;border-radius:20px;',
      'border:1px solid rgba(124,101,97,.14);background:rgba(124,101,97,.05);text-align:left;}',
      '.acct-either-title{margin:0;font-size:16px;font-weight:700;color:#2d1f0f;line-height:1.3;}',
      '.acct-either-sub{margin:-.45rem 0 0;font-size:12.5px;line-height:1.5;color:#8a7467;}',
      // 手机号 / 邮箱的切换：一条浅色底上两个等宽按钮，选中的那个是白底。
      '.acct-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:14px;background:rgba(124,101,97,.14);}',
      '.acct-seg button{appearance:none;border:0;border-radius:11px;background:none;font:inherit;font-size:14px;color:#8a7467;',
      'padding:.6rem .5rem;cursor:pointer;}',
      '.acct-seg button[aria-pressed="true"]{background:#fffaf6;color:#2d1f0f;font-weight:700;box-shadow:0 1px 2px rgba(45,31,15,.08);}',
      '.acct-either .portal-input{text-align:center;}',
      '.acct-either-note{margin:.05rem 0 0;text-align:center;font-size:12.5px;line-height:1.6;color:#8a7467;}',
      '.acct-actions-single{display:block;margin-top:.2rem;}',
      '.acct-actions-single .shop-submit-button{width:100%;}',
      '.acct-consent{display:flex;flex-direction:column;gap:.3rem;margin-top:.2rem;text-align:left;}',
      '.acct-consent-row{display:flex;align-items:flex-start;gap:.6rem;font-size:13px;line-height:1.6;color:#6f5a4d;cursor:pointer;}',
      '.acct-consent-row input{flex:none;width:18px;height:18px;margin:.12rem 0 0;accent-color:#2d1f0f;}',
      '.acct-consent-row a{color:#2d1f0f;text-decoration:underline;text-underline-offset:3px;}',
      '.acct-submit[disabled]{opacity:.6;cursor:default;}',
      '.acct-chips{display:flex;flex-wrap:wrap;gap:.5rem;margin:.2rem 0 .4rem;}',
      '.acct-chip{display:inline-flex;align-items:center;gap:.4rem;padding:.45rem .8rem;border-radius:999px;border:1px solid rgba(124,101,97,.16);',
      'background:rgba(255,255,255,.7);font:inherit;font-size:13px;font-weight:700;color:#5f4c3d;}',
      '.acct-chip i{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;',
      'background:#5a7c61;color:#fff;font-size:10px;font-style:normal;line-height:1;}',
      '.acct-edit-btn{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;padding:0;border-radius:50%;',
      'border:1px solid rgba(124,101,97,.16);background:rgba(255,255,255,.7);color:#5f4c3d;cursor:pointer;-webkit-tap-highlight-color:transparent;}',
      '.acct-edit-btn:hover{background:rgba(124,101,97,.08);}',
      '.acct-dot{display:inline-block;width:7px;height:7px;margin-left:.4rem;border-radius:50%;background:#c0492f;vertical-align:middle;}',
      '.acct-dot.is-on{background:#5a7c61;}',
      'button.acct-chip{cursor:pointer;border-style:dashed;color:#8a5a1f;-webkit-tap-highlight-color:transparent;}',
      'button.acct-chip:hover{background:rgba(124,101,97,.08);}'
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
  // 手机号和邮箱二选一：一个框里先选「手机号 / 邮箱」，下面只显示选中的那一栏。
  // only：'phone' / 'email' 时没有切换，只填这一项（补缺的那一项；Google 账号的邮箱由 Google 提供，只补手机号）。
  var contactGroup = function (text, values, only) {
    var onlyPhone = only;
    var kind = only || values.kind;
    var input = kind === 'email' ? emailField(text, values)
      : field('phone', text.phoneLabel, '<input class="portal-input" type="tel" inputmode="tel" data-acct-input="phone" '
        + 'autocomplete="tel" placeholder="' + esc(text.phonePlaceholder) + '" value="' + esc(values.phone) + '">');
    var seg = function (name, label) {
      return '<button type="button" data-acct-kind="' + name + '" aria-pressed="' + (kind === name ? 'true' : 'false') + '">'
        + esc(label) + '</button>';
    };
    return '<div class="acct-either">'
      + (onlyPhone ? '' : '<p class="acct-either-title">' + esc(text.eitherTitle) + '</p><p class="acct-either-sub">'
        + esc(text.eitherSub) + '</p><div class="acct-seg">' + seg('phone', text.phoneLabel) + seg('email', text.emailLabel) + '</div>')
      + input + '<p class="acct-either-note">' + esc(text.phoneNote) + '</p></div>';
  };
  // 收集手机号 / 邮箱：必须本人勾选同意才能提交，默认不勾。两个链接在当前页弹出小窗看全文，点窗外就回到表单。
  var consentBlock = function (text, values) {
    return '<div class="acct-consent" data-acct-field="consent"><label class="acct-consent-row">'
      + '<input type="checkbox" data-acct-consent' + (values.consent ? ' checked' : '') + '><span>' + esc(text.legalBefore)
      + '<a href="privacy.html" data-acct-legal="privacy">' + esc(text.legalPrivacy) + '</a>' + esc(text.legalAnd)
      + '<a href="terms.html" data-acct-legal="terms">' + esc(text.legalTerms) + '</a>' + esc(text.legalAfter)
      + '</span></label><span class="acct-error" data-acct-error="consent" role="alert"></span></div>';
  };

  // 「我的」里点的是补哪一项：点「添加邮箱 / 添加手机号」时记下，打开完善资料表单时只问这一项。
  var wantKind = '', lastUser = null;
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', function (event) {
      var button = event.target && event.target.closest && event.target.closest('[data-profile-action="complete"]');
      if (button) wantKind = button.getAttribute('data-acct-want') || '';
    }, true);
  }
  var onlyKind = function (opts) {
    if (opts.hideEmail) return 'phone';
    if (opts.forOrder) return '';
    return wantKind === 'phone' || wantKind === 'email' ? wantKind : '';
  };

  var draw = function (body) {
    var state = body.__acct, opts = state.opts, text = COPY[opts.lang === 'en' ? 'en' : 'zh'], host = opts.copy || {};
    var values = state.values;

    // 修改资料：昵称、手机号、邮箱在同一张表里，已登记的直接填在栏里，改了哪项就交哪项。
    // 栏名后面一个小圆点：已登记是绿点，还没填是红点。
    if (state.view === 'edit') {
      var user = opts.user || {};
      var row = function (name, label, has, inputHtml) {
        return '<label class="acct-field" data-acct-field="' + name + '"><span class="portal-label">' + esc(label)
          + '<i class="acct-dot' + (has ? ' is-on' : '') + '" aria-hidden="true"></i></span>'
          + inputHtml + '<span class="acct-error" data-acct-error="' + name + '" role="alert"></span></label>';
      };
      body.innerHTML = '<div class="portal-title" id="profileOverlayTitle">' + esc(text.editTitle) + '</div>'
        + '<div class="portal-sub">' + esc(text.editSub) + '</div>'
        + '<form class="portal-form" data-acct-form novalidate><div class="acct-fields">'
        + row('nickname', text.nickLabel, !!String(opts.nickname || '').trim(), '<input class="portal-input" type="text" data-acct-input="nickname" autocomplete="nickname" value="'
          + esc(values.nickname) + '">')
        + row('phone', text.phoneLabel, !!user.phone, '<input class="portal-input" type="tel" inputmode="tel" data-acct-input="phone" autocomplete="tel" placeholder="'
          + esc(text.phonePlaceholder) + '" value="' + esc(values.phone) + '">')
        + (opts.hideEmail ? '' : row('email', text.emailLabel, !!user.email, '<input class="portal-input" type="email" inputmode="email" data-acct-input="email" '
          + 'autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="' + esc(text.emailPlaceholder)
          + '" value="' + esc(values.email) + '">'))
        + '</div>' + consentBlock(text, values)
        + '<div class="acct-form-error" data-acct-form-error role="alert"></div>'
        + '<div class="portal-actions">'
        + '<button class="shop-secondary-button" type="button" data-acct-back>' + esc(text.back) + '</button>'
        + '<button class="shop-submit-button acct-submit" type="submit">' + esc(text.save) + '</button>'
        + '</div></form>';
      return;
    }

    // 完善资料：已登录的账号补手机号，邮箱选填（Google 账号的邮箱由 Google 提供，不显示这一栏）。
    if (state.view === 'complete') {
      var only = onlyKind(opts);
      body.innerHTML = '<div class="portal-title" id="profileOverlayTitle">'
        + esc(opts.forOrder ? text.orderTitle : (only === 'email' ? text.addEmailTitle : (only === 'phone' ? text.addPhoneTitle : text.completeTitle))) + '</div>'
        + (opts.forOrder ? '' : '<div class="portal-sub">' + esc(only ? text.addSub : text.completeSub) + '</div>')
        + '<form class="portal-form" data-acct-form novalidate><div class="acct-fields">'
        + contactGroup(text, values, only)
        // 下单时昵称也要确认一遍：已有的昵称先填好，能改。
        + (opts.forOrder ? field('nickname', host.nickname, '<input class="portal-input" type="text" data-acct-input="nickname" '
          + 'autocomplete="nickname" placeholder="' + esc(host.nicknamePlaceholder) + '" value="' + esc(values.nickname) + '">') : '')
        + '</div>'
        + consentBlock(text, values)
        + '<div class="acct-form-error" data-acct-form-error role="alert"></div>'
        + '<div class="portal-actions">'
        + '<button class="shop-secondary-button" type="button" data-acct-back>' + esc(text.back) + '</button>'
        + '<button class="shop-submit-button acct-submit" type="submit">' + esc(opts.forOrder ? text.orderSave : text.save) + '</button>'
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
        + '</div></div>';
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
      + '<div class="acct-actions-single">'
      + '<button class="shop-submit-button acct-submit" type="submit">' + esc(text.submit) + '</button>'
      + '</div></form>';
    if (!opts.wechat && typeof opts.renderGoogle === 'function') opts.renderGoogle();
  };

  // 返回这一栏的报错文字；没问题返回 ''。
  // 修改资料里哪项真的改了：栏里和已登记的一样、或清空了，都算没改。
  var editChanges = function (state) {
    var user = state.opts.user || {}, v = state.values;
    var phoneRaw = v.phone.trim(), emailRaw = state.opts.hideEmail ? '' : v.email.trim();
    var phone = phoneRaw ? parsePhone(phoneRaw) : '';
    var phoneTouched = !!phoneRaw && phoneRaw !== String(user.phone || '') && phone !== String(user.phone || '');
    var emailTouched = !!emailRaw && emailRaw.toLowerCase() !== String(user.email || '').toLowerCase();
    return { phoneTouched: phoneTouched, emailTouched: emailTouched, phone: phone, email: emailRaw };
  };
  // 以前勾选同意过的人，「修改资料」里默认是勾上的：后台记过就认后台的，
  // 另外在这台设备上也记一笔（后台没带这个字段时用）。
  var CONSENT_KEY = 'makkie.web.policyAccepted';
  var rememberConsent = function () {
    try { window.localStorage.setItem(CONSENT_KEY, POLICY_VERSION); } catch (error) { /* 存不了就算了 */ }
  };
  var consentedBefore = function (user) {
    if (user && user.policy_accepted) return true;
    try { return Boolean(window.localStorage.getItem(CONSENT_KEY)); } catch (error) { return false; }
  };
  var check = function (state, name) {
    var text = COPY[state.opts.lang === 'en' ? 'en' : 'zh'], v = state.values;
    // 只校验当前选中的那一栏（手机号或邮箱），它必须填而且格式正确。
    if (state.view === 'edit') {
      // 修改资料：昵称必填；手机号 / 邮箱留空就是不改，填了才校验；不勾选同意就不能保存。
      if (name === 'nickname') return v.nickname.trim() ? '' : text.errNickEdit;
      var ch = editChanges(state);
      if (name === 'phone') return !ch.phoneTouched || ch.phone ? '' : text.errPhone;
      if (name === 'email') return !ch.emailTouched || validEmail(v.email) ? '' : text.errEmail;
      if (name === 'consent') return v.consent ? '' : text.errConsent;
      return '';
    }
    if (name === 'phone') return parsePhone(v.phone) ? '' : text.errPhone;
    if (name === 'nickname') return (state.view !== 'main' && !state.opts.forOrder) || v.nickname.trim() ? '' : text.errNick;
    if (name === 'email') return v.email.trim() && validEmail(v.email) ? '' : text.errEmail;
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
    var edit = state.view === 'edit';
    var complete = state.view === 'complete';
    var kind = (complete && onlyKind(opts)) || state.values.kind;
    var names = edit ? ['nickname', 'phone', 'email', 'consent'] : (complete && !opts.forOrder ? [kind, 'consent'] : [kind, 'nickname', 'consent']);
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
    // 只交选中的那一项；另一栏即使之前填过也不带上。
    if (edit) {
      var user = opts.user || {}, v = state.values;
      var ch = editChanges(state);
      var newPhone = ch.phoneTouched ? ch.phone : '', newEmail = ch.emailTouched ? ch.email : '';
      var nickChanged = v.nickname.trim() !== String(opts.nickname || '').trim();
      var last = null;
      Promise.resolve()
        .then(function () {
          // 昵称沿用原来「修改昵称」的保存方式（由页面提供）。
          if (nickChanged && typeof opts.saveNickname === 'function') return opts.saveNickname(v.nickname.trim()).then(function (auth) { last = auth; });
        })
        .then(function () {
          if (!newPhone && !newEmail) return;
          var data = { accepted_policy: true, policy_version: POLICY_VERSION };
          if (newEmail) data.email = newEmail;
          // 只改邮箱时把已登记的手机号一起带上，后台仍按手机号认这个账号。
          if (newPhone || user.phone) data.phone = newPhone || String(user.phone);
          return opts.request('/api/auth/complete-profile', { method: 'POST', body: data }).then(function (auth) { last = auth; });
        })
        .then(function () {
          state.busy = false;
          rememberConsent();
          if (last) opts.onAuth(last, 'complete');
          else if (typeof opts.onBack === 'function') opts.onBack();
        })
        .catch(function (error) {
          state.busy = false;
          if (button) button.disabled = false;
          var network = !error || error instanceof TypeError || !error.message;
          if (formError) formError.textContent = network ? text.fail : error.message;
        });
      return;
    }
    var payload = { accepted_policy: true, policy_version: POLICY_VERSION };
    if (kind === 'email') payload.email = state.values.email.trim();
    else payload.phone = parsePhone(state.values.phone);
    // 已有手机号再补邮箱：把手机号一起带上，后台仍然按手机号认这个账号，不会改成按邮箱认。
    if (complete && kind === 'email' && lastUser && lastUser.phone) payload.phone = String(lastUser.phone);
    if (!complete) {
      payload.client_id = opts.clientId;
      payload.profile = { nickname: state.values.nickname.trim() };
    }
    Promise.resolve()
      .then(function () {
        // 下单补资料时改了昵称：先按原来「修改昵称」的方式存，再存联系方式。
        var nick = state.values.nickname.trim();
        if (complete && opts.forOrder && nick !== String(opts.nickname || '').trim()) return opts.saveNickname(nick);
      })
      .then(function () {
        return opts.request(complete ? '/api/auth/complete-profile' : '/api/auth/identify', { method: 'POST', body: payload });
      })
      .then(function (auth) {
        state.busy = false;
        rememberConsent();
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

  // 切「手机号 / 邮箱」只换这一个框。整张表重画会把 Google 登录按钮（一个 iframe）也重建一遍，
  // 按钮先消失再加载出来，下面的内容跟着跳一下，看着就是整屏闪（FIX-20261221-04）。
  var redrawContact = function (body) {
    var state = body.__acct, either = body.querySelector('.acct-either');
    if (!either || state.view === 'edit' || state.view === 'nickname') return false;
    var text = COPY[state.opts.lang === 'en' ? 'en' : 'zh'];
    var holder = document.createElement('div');
    holder.innerHTML = contactGroup(text, state.values, state.view === 'complete' ? onlyKind(state.opts) : false);
    if (!holder.firstChild) return false;
    either.parentNode.replaceChild(holder.firstChild, either);
    var formError = body.querySelector('[data-acct-form-error]');
    if (formError) formError.textContent = '';
    return true;
  };

  var bind = function (body) {
    if (body.__acctBound) return;
    body.__acctBound = true;
    body.addEventListener('click', function (event) {
      if (!body.__acct) return;
      var kindButton = event.target.closest('[data-acct-kind]');
      if (kindButton) {
        body.__acct.values.kind = kindButton.getAttribute('data-acct-kind');
        if (!redrawContact(body)) draw(body);
        var chosen = body.querySelector('[data-acct-input="' + body.__acct.values.kind + '"]');
        if (chosen) chosen.focus();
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
      if (name === 'phone' && !event.isComposing) formatPhoneInput(input);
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
    // 下单必须能联系到人：手机号、邮箱至少有一个。以前只填昵称的老账号没有，下单前要补（opts.forOrder）。
    hasContact: function (user) {
      return Boolean(user && (String(user.phone || '').trim() || String(user.email || '').trim()));
    },
    // 后台拒收没有联系方式的订单时，报错里会带「手机号或邮箱」。
    isContactError: function (error) { return /手机号或邮箱/.test(String(error && error.message || '')); },
    // 「我的」里唯一的修改入口：一个铅笔图标，点开是昵称 / 手机号 / 邮箱同一张表（mode: 'edit'）。
    editButtonHtml: function (lang) {
      injectStyle();
      var label = COPY[lang === 'en' ? 'en' : 'zh'].editTitle;
      return '<button class="acct-edit-btn" type="button" data-profile-action="account-edit" aria-label="' + esc(label) + '" title="' + esc(label) + '">'
        + '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        + '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>';
    },
    // 「我的」里的一行：手机号和邮箱都没有的账号显示「完善资料」入口；留过的不显示号码本身，
    // 只显示「手机号 ✓ / 邮箱 ✓」，缺的那一项是「添加」按钮。
    entryHtml: function (user, lang) {
      var text = COPY[lang === 'en' ? 'en' : 'zh'];
      if (!user) return '';
      injectStyle();
      lastUser = user;
      if (user.phone || user.email) {
        var chip = function (kind, label, has) {
          return has
            ? '<span class="acct-chip" title="' + esc(label + ' ' + text.onFile) + '">' + esc(label) + '<i aria-hidden="true">✓</i></span>'
            : '<button class="acct-chip" type="button" data-profile-action="complete" data-acct-want="' + kind + '">+ '
              + esc(text.add) + (lang === 'en' ? ' ' : '') + esc(lang === 'en' ? label.toLowerCase() : label) + '</button>';
        };
        return '<div class="acct-chips">' + chip('phone', text.phoneLabel, !!user.phone) + chip('email', text.emailLabel, !!user.email) + '</div>';
      }
      return '<button class="profile-history-entry" type="button" data-profile-action="complete"><span>'
        + esc(text.completeEntry) + '</span><span class="profile-history-arrow">›</span></button>';
    },
    // opts: { lang, wechat, nickname, nicknameOnly, mode, forOrder, hideEmail, clientId, request, onAuth, onBack, renderGoogle, copy }
    render: function (body, opts) {
      injectStyle();
      var previous = body.__acct;
      body.__acct = {
        opts: opts,
        // 每次打开都从留联系方式开始（完善资料、改昵称各有自己的入口）；填过的内容留着
        view: opts.mode === 'edit' ? 'edit' : (opts.mode === 'complete' ? 'complete' : (opts.nicknameOnly ? 'nickname' : 'main')),
        // 修改资料每次打开都从当前登记的昵称、手机号、邮箱开始，不带上次没填完的内容。
        values: previous && opts.mode !== 'edit' ? previous.values
          : { kind: 'phone', phone: opts.mode === 'edit' && opts.user ? String(opts.user.phone || '') : '', nickname: opts.nickname || '',
            email: opts.mode === 'edit' && opts.user && !opts.hideEmail ? String(opts.user.email || '') : '',
            consent: opts.mode === 'edit' && consentedBefore(opts.user) },
        busy: false
      };
      // 同一个弹窗先前画过别的表单时，昵称可能是空的：补上现在的昵称。
      if (opts.forOrder && !body.__acct.values.nickname.trim()) body.__acct.values.nickname = opts.nickname || '';
      bind(body);
      draw(body);
    }
  };
}(typeof window !== 'undefined' ? window : this));
