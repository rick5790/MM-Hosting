#!/bin/sh
# 承重代码检查 —— 拦住「重写整行时顺手删掉、本地又看不出来」的那一类回归。
#
# 这里每一条都对应一次真实事故，不是假想的风险。加新条目的规矩：
#   只加「删了不会报错、本地 Chrome 桌面看着一切正常、要真机/特定浏览器才暴露」的东西。
#   能被眼睛在 diff 里一眼看见的问题不用进来。
#
# 用法：  sh scripts/check-invariants.sh
# 装成提交前自动跑：  sh scripts/install-hooks.sh

cd "$(dirname "$0")/.." || exit 2

fail=0

# want <文件> <必须出现的字符串> <说明>
want() {
  if ! grep -qF "$2" "$1"; then
    printf '✗ %s\n  缺失: %s\n  影响: %s\n\n' "$1" "$2" "$3"
    fail=1
  fi
}

# want_count <文件> <字符串> <期望次数> <说明>
want_count() {
  got=$(grep -cF "$2" "$1")
  if [ "$got" != "$3" ]; then
    printf '✗ %s\n  "%s" 出现 %s 次，应为 %s 次\n  影响: %s\n\n' "$1" "$2" "$got" "$3" "$4"
    fail=1
  fi
}

want index.html '(device-width: 466px) and (device-height: 678px) and (min-width: 381px) and (max-width: 383px) and (orientation: portrait) and (pointer: coarse)' \
  '右侧悬浮菜单仅适配 Duo 外屏竖屏 Safari，不能扩散到内屏、385px 分屏或普通手机'
want index.html 'document.body.appendChild(navMenuButton)' \
  '悬浮按钮需离开带 transform 的导航，否则 fixed 会被困在顶栏内'
want index.html 'navMenuHome.parent.insertBefore(navMenuButton, navMenuHome.next)' \
  '离开外屏竖屏布局后必须归还原导航按钮，不能丢失菜单入口'
want index.html 'html.has-side-navigation .mobile-drawer.is-open .mobile-drawer-panel{transform:translateX(0);}' \
  '右侧抽屉必须能从 translateX(100%) 回到屏幕内'
want index.html 'sideNavigationQuery.addEventListener('\''change'\'', syncSideNavigation)' \
  '展开或旋转后必须恢复原来的导航布局'

want index.html 'refreshCakeLanguage();' \
  '蛋糕询单不能只翻译入口，已打开的款式/口味/日期/确认/成功页也要随语言切换'
want scripts/ci/run-checks.sh 'node scripts/ci/check-cake-i18n.mjs' \
  '蛋糕双语与原口味提交值的回归必须进入 CI，不能只检查中文首页'

want assets/shop-page.js 'data-shop-action="review"' \
  '购物车为空时确认订单必须原生禁用，不能只依赖点击后的提示'
want assets/shop-page.js 'disabled aria-disabled="true"' \
  '确认订单按钮必须带原生 disabled 和无障碍禁用状态'
want assets/shop-page.js "if (getCartTotalQuantity() <= 0) return;" \
  '确认订单事件仍需保留空购物车防护，避免通过脚本或事件绕过 disabled 状态'
want assets/subpages.css '.shop-submit-button:disabled{background:#b8afa9;' \
  '空购物车的确认按钮需要有明确的禁用视觉和不可点击光标'
want shop.html 'assets/shop-page.js?v=20261231-contact' \
  '空购物车确认按钮变更必须刷新 shop-page.js 缓存'

want assets/subpages.css '  .confirm-pay-logo{width:40px;height:34px;border-radius:10px;}' \
  '结算窄屏把付款图标那列缩到 40px，图标也要一起缩，否则压住旁边的字'

# ---------- 下单卡片的丝绸背景 ----------
shop_media_rule=$(sed -n '/^\.shop-card-media{/,/^}/p' assets/subpages.css)
shop_image_rule=$(sed -n '/^\.shop-card-image{/,/^}/p' assets/subpages.css)
for declaration in 'aspect-ratio:5/4;' 'flex-shrink:0;' 'overflow:hidden;'; do
  if ! printf '%s\n' "$shop_media_rule" | grep -qF "$declaration"; then
    printf '✗ 商品图片容器缺少 %s，Firefox 下原图可能撑高卡片\n' "$declaration"
    fail=1
  fi
done
for declaration in 'position:absolute;' 'inset:0;' 'width:100%;' 'height:100%;' 'object-fit:cover;'; do
  if ! printf '%s\n' "$shop_image_rule" | grep -qF "$declaration"; then
    printf '✗ 商品图片缺少 %s，Firefox 下图片可能溢出比例容器\n' "$declaration"
    fail=1
  fi
done
want index.html 'mask-image:radial-gradient(white,black)' \
  '两张下单卡的圆角裁不住 WebGL 画布，真机上圆角里套硬边方块（c00e047 干过一次）'

want assets/season-snow.js "mask-image:radial-gradient(white,black);'" \
  '弹窗顶上的积雪条在真机上裁不住圆角，方角露在弹窗外面（FIX-20261221-03）'
want assets/season-snow.js 'clip-path="url(#seasonCapClip' \
  '积雪条不再自己按圆角画，只剩外层裁切，真机上方角会露出来（FIX-20261221-03）'

want index.html 'border-radius:inherit' \
  '丝绸画布自身的圆角兜底没了，只剩 mask hack 单点支撑'

want_count index.html '.shop-silk-canvas{display:none;}' 1 \
  '丝绸只该在 prefers-reduced-motion 里关。多一处 = 又在某个断点把手机/窄屏的效果关掉了（ee2b164 干过一次）'

if grep -q 'lowPowerLayout.matches) return' index.html; then
  printf '✗ index.html\n  initShopSilkBackground 又在窄屏/触屏直接 return\n  影响: 手机上两张下单卡没有丝绸背景。要省电请降分辨率或按视口暂停，不要整个关掉\n\n'
  fail=1
fi

# ---------- 首页吉祥物 ----------
want index.html 'probeAlpha' \
  'WebM alpha 丢失的探测没了。WebKit 会把透明区填成黄底，直接盖住毛玻璃'

want index.html 'Math.min(video.videoWidth, video.videoHeight)' \
  'iPhone 透明修复又把 16:9 WebM 整帧压成了正方形，小人会变形且发糊'

want index.html 'var renderSize = Math.max(320' \
  'iPhone 透明修复又退回低清画布，高像素屏上的小人会发糊'

want index.html 'useStaticLogo' \
  '微信 / 不支持 WebM 时没有静态 logo 退路，首屏小人直接开天窗'

want assets/mascot-schedule.js 'assets/videos/mascots/default/makkie-waving-fixed.webm?v=20260922-organized-holiday-assets-72' \
  '首页默认 mascot 又引用旧版挥手动画，fixed 版本不会被加载'

want assets/mascot-schedule.js "timeZone: 'America/Los_Angeles'" \
  '节日 mascot 不再按 Los Angeles 日期切换，访客设备时区会导致提前或延后展示'

want index.html 'MakkieMascotSchedule' \
  '节日 mascot 的日期选择器被删掉，所有日期都会退回默认版本'

want index.html 'class="hero-mascot-glass"' \
  '首页 mascot 的毛玻璃组件外层被移除，节日视频会直接浮在背景上'

want index.html 'background:rgba(249,241,229,.26);' \
  '首页 mascot 毛玻璃的半透明背景被移除，只剩无底色边框'

want index.html 'backdrop-filter:blur(18px) saturate(.88);' \
  '首页 mascot 毛玻璃模糊效果被移除'

want index.html 'width:min(36vw,180px);' \
  '首页 mascot 又恢复为过大的 220px 尺寸，毛玻璃圆会遮住太多背景'

for asset in \
  assets/videos/mascots/default/makkie-waving-fixed.webm \
  assets/videos/mascots/seasonal/makkie-mid-autumn-2026.webm \
  assets/videos/mascots/seasonal/makkie-halloween.webm \
  assets/videos/mascots/seasonal/makkie-christmas.webm \
  assets/videos/mascots/seasonal/makkie-new-year.webm \
  assets/videos/mascots/seasonal/makkie-cny-2027.webm
do
  if [ ! -f "$asset" ]; then
    printf '✗ %s\n  节日 mascot 资源缺失，命中对应日期时首页会空白\n\n' "$asset"
    fail=1
  fi
done

# Safari / iPhone 丢掉 WebM 透明通道时，首页靠「从边缘抠掉底色」补救；视频透明处底下藏的颜色不对
# （跨年版曾是黑色）就会抠出毛边和黑块，而且桌面 Chrome 完全看不出来。每个视频换过之后都要用
# scripts/mascots/check-under-alpha.py 查一遍并登记。
for asset in assets/videos/mascots/default/*.webm assets/videos/mascots/seasonal/*.webm; do
  [ -f "$asset" ] || continue
  if ! grep -q "^$(git hash-object "$asset") " scripts/mascots/under-alpha-checked.txt; then
    printf '✗ %s\n  这个小人视频换过但没登记：先跑 scripts/mascots/check-under-alpha.py，确认 Safari 上不会抠出毛边或黑块\n\n' "$asset"
    fail=1
  fi
done

if [ -e assets/videos/mascots/default/makkie-waving-clean.webm ]; then
  printf '✗ assets/videos/mascots/default/makkie-waving-clean.webm\n  旧版挥手动画仍在仓库中，容易被误引用并增加发布体积\n\n'
  fail=1
fi

want index.html '@keyframes hero-logo-hop' \
  '降级用的静态 logo 不会动了'

want index.html "mascotVideo.dataset.mascotEdition !== 'mid-autumn'" \
  '中秋小白兔不再受节日日期控制，非中秋日期也会加载彩蛋'

want index.html 'window.requestIdleCallback(mountMidAutumnEgg' \
  '中秋彩蛋不再等浏览器空闲后挂载，可能拖慢首屏关键渲染'

want index.html 'observer.observe(hero);' \
  '中秋彩蛋离开首屏后仍持续动画，浪费手机电量和渲染资源'

want index.html '.mid-autumn-easter-egg.is-page-hidden *{animation-play-state:paused!important;}' \
  '页面切到后台时中秋彩蛋仍持续动画'

want index.html '.mid-autumn-rabbit-track,.mid-autumn-rabbit,.mid-autumn-egg__charm{animation:none!important;}' \
  '中秋彩蛋失去 prefers-reduced-motion 的静态降级'
want index.html 'assets/images/holidays/mid-autumn-2026/rabbit-1.png' \
  '首页中秋彩蛋不再使用兔子 1 素材'
want index.html 'assets/images/holidays/mid-autumn-2026/rabbit-3.png' \
  '本周预定卡片不再显示兔子 3 灯笼装饰'
want index.html 'shopRabbit.loading = '\''lazy'\''' \
  '本周预定兔子装饰失去懒加载，非首屏图片会抢占关键资源'
want index.html '.shop-shell--mid-autumn.is-active .mid-autumn-shop-rabbit' \
  '本周预定兔子装饰不再按可见区域启停动画'

# ---------- iPhone / Duo / 折叠屏布局 ----------
want index.html '(min-width:981px) and (max-width:1180px) and (pointer:coarse)' \
  '展开触屏超过 980px 后又退回拥挤桌面导航，浏览器工具栏会挤占首屏'
want index.html "nav::before{content:'';position:absolute;left:0;right:0;bottom:100%;" \
  '标题栏叠在网页上的 App 内置浏览器里，页面内容会从导航条上方透出来'
want assets/subpages.css "nav::before{content:'';position:absolute;left:0;right:0;bottom:100%;" \
  '标题栏叠在网页上的 App 内置浏览器里，页面内容会从导航条上方透出来'
want index.html 'nav .top-tabs{display:none;}' \
  '展开屏幕的页面入口未收进现有汉堡菜单，顶部仍有两行导航'
want index.html 'padding-top:calc(var(--home-nav-height,68px) + 1.5rem);' \
  '展开触屏首屏不再跟随单行导航高度预留顶部间距'
want index.html 'padding-top:calc(var(--home-nav-height,128px) + 2rem);' \
  '821–980px 双行固定导航未为首页首屏保留实测高度及间距，吉祥物会被遮住'
want index.html 'homeNavResizeObserver.observe(stickyNav);' \
  '导航高度不再随旋转、字体和语言变化同步，平板首屏可能再次被导航遮住'
want index.html "document.documentElement.style.setProperty('--home-nav-height'," \
  '首页首屏缺少实测导航高度变量'
want index.html 'calc(var(--home-nav-height,68px) + .5rem)' \
  '短横屏未给固定导航保留真实高度和间距'
for html in ./*.html; do
  want "$html" 'width=device-width, initial-scale=1.0, viewport-fit=cover' \
    'iPhone 刘海、横屏安全区和折叠屏视口不能延伸到完整屏幕，左右内容可能被系统区域挤压'
done

want index.html 'min-height:100dvh;' \
  '首页又只依赖静态 vh/svh，iPhone 地址栏收放后首屏会被裁切或留下大块空白'
want index.html '6.8 · iPhone / Duo / foldable viewport hardening' \
  '首页针对极窄屏、短横屏和铰链视口的覆盖被删了，桌面检查不会发现'
want assets/subpages.css '6.8 · iPhone / Duo / foldable viewport hardening' \
  '子页面针对极窄屏、短横屏和铰链视口的覆盖被删了，桌面检查不会发现'
want index.html '@media (horizontal-viewport-segments:2)' \
  'Duo 一类双屏设备失去物理铰链避让，居中内容会落在铰链下面'
want assets/subpages.css '@media (horizontal-viewport-segments:2)' \
  '子页面在双屏设备上失去物理铰链避让'
want index.html '@media (spanning:single-fold-vertical)' \
  '旧版 Edge/Surface Duo 的铰链避让被删了'
want assets/subpages.css '@media (spanning:single-fold-vertical)' \
  '子页面失去旧版 Edge/Surface Duo 的铰链避让'
want index.html "const mobileTabsQuery = window.matchMedia('(max-width: 820px), (max-width: 980px) and (max-height: 500px) and (orientation: landscape)');" \
  '展开折叠屏和 iPhone 横屏又会误用桌面导航，容易挤出视口'

for html in collection.html contact.html instagram.html intro.html layers.html privacy.html shop.html terms.html; do
  want "$html" 'assets/subpages.css?v=20261225-nav-top' \
    '子页面仍可能从浏览器缓存拿到 6.7 样式，看不到折叠屏修复'
  want "$html" 'assets/subpages.js?v=20261231-phone' \
    '子页面需要加载新版共享语言与图鉴逻辑'
done

# ---------- 首页品牌搜索与语言 ----------
want index.html '"alternateName": ["MakkieMua", "makkiemua.com"]' \
  '首页 WebSite 结构化数据失去无空格品牌别名，Google 更难把 makkiemua 查询与首页关联'
want index.html 'alt="Makkie Mua (MakkieMua)"' \
  '首页可见品牌 H1 失去 Makkie Mua / MakkieMua 的等价名称'
want index.html 'function getPreferredBilingualLanguage()' \
  '首页丢失可复用已保存偏好的语言初始化'
want assets/subpages.js 'function getPreferredLanguage()' \
  '子页面丢失可复用已保存偏好的语言初始化'
want index.html 'data-collection-redesign="home"' '首页缺少新版图鉴入口'
want collection.html 'data-collection-redesign="catalog"' '图鉴页缺少新版系列入口'
want_count assets/collection-redesign.js 'touchTrigger' 0 '触屏点首页系列时需要直接进入图鉴，不能恢复两次点击'

want index.html 'collectionGroupOrderByZh' \
  '首页图鉴实时数据又会按接口顺序覆盖首屏顺序，加载后卡片会跳位'
want assets/subpages.js 'collectionGroupOrderByZh' \
  '独立图鉴页实时数据又会按接口顺序覆盖首屏顺序，加载后卡片会跳位'
want index.html 'menu-card--creative' \
  '首页创意甜品卡片失去专用微光标题标记'
want assets/subpages.css 'menu-card-title--creative' \
  '独立图鉴页创意甜品标题失去 Layer 风格的微光效果'
want index.html "if (a.title.zh === '创意甜品') return -1;" \
  '首页图鉴的创意甜品不再固定为第一个分类'
want assets/subpages.js "if (a.title.zh === '创意甜品') return -1;" \
  '独立图鉴页的创意甜品不再固定为第一个分类'

# ---------- 手机汉堡侧栏社交入口 ----------
want index.html 'class="mobile-drawer-socials"' \
  '首页手机侧栏的 SOCIALS 卡片被删了，桌面检查不会发现'
want assets/subpages.js 'class="mobile-drawer-socials"' \
  '子页面手机侧栏不再生成 SOCIALS 卡片'
want index.html 'data-mobile-socials-title>社交媒体' \
  '首页手机侧栏的社交媒体标题不再跟随语言显示中文'
want index.html 'data-mobile-cake-entry' \
  '首页手机侧栏缺少直达蛋糕询单的入口'
want assets/subpages.js 'index.html?cake=inquiry' \
  '子页面手机侧栏缺少回到首页打开蛋糕询单的入口'
want index.html 'width:60vw;min-width:0;max-width:60vw;' \
  '首页手机侧栏没有保持为屏幕一半宽度'
want assets/subpages.css 'width:60vw;' \
  '子页面手机侧栏没有保持为屏幕一半宽度'
want assets/subpages.js "currentLang === 'en' ? 'SOCIALS' : '社交媒体'" \
  '子页面手机侧栏的社交媒体标题不再跟随语言切换'
want assets/subpages.css '.mobile-drawer-socials{display:none;}' \
  'SOCIALS 卡片失去桌面隐藏兜底，可能跑到非手机布局'
want index.html '手机侧栏切换语言时保持抽屉打开' \
  '首页手机侧栏切换语言后又自动关闭'
want assets/subpages.js '切换语言后恢复原有打开状态与焦点' \
  '子页面重建导航后没有恢复手机侧栏，切换语言会让侧栏消失'

# ---------- 图鉴图片首开速度 ----------
want collection.html '<link rel="preconnect" href="https://admin.makkiemua.com" crossorigin>' \
  '进入图鉴时没有提前建立图片域名连接，首次打开分类会多等一轮 DNS/TLS'

want assets/subpages.js "warmCollectionGroup(targetId, 'high')" \
  '点击图鉴分类前没有提升首屏图片请求优先级，弹窗会先出现空白图片格'

want assets/subpages.js 'loading="${index < visibleCount ? '\''eager'\'' : '\''lazy'\''}"' \
  '图鉴弹窗首屏图片又全部退回 lazy，只有打开后浏览器才开始慢慢排队'

want assets/subpages.js '保留已经解码的图片 DOM' \
  '关闭图鉴又销毁图片节点，重复打开同一分类会重新请求和解码'

want assets/subpages.js "cache: 'no-store'" \
  '独立图鉴页又允许 Safari 缓存目录 JSON，后台新增的图鉴可能隔天仍不出现'

want assets/subpages.js "window.addEventListener('pageshow'" \
  '独立图鉴页从 Safari 返回缓存恢复时不再主动同步后台目录'

want index.html "cache: 'no-store'" \
  '首页图鉴又允许 Safari 缓存目录 JSON，后台新增的图鉴可能隔天仍不出现'

want index.html "window.addEventListener('pageshow'" \
  '首页从 Safari 返回缓存恢复时不再主动同步后台图鉴目录'
want index.html 'collectionGroupEnglishByZh' \
  '首页实时图鉴覆盖后，英文分类会退回中文'
want assets/subpages.js 'collectionItemEnglishByZh' \
  '独立图鉴页遇到缺失或错误的 name_en 时会继续显示中文'
want assets/subpages.js "['豆乳年糕胖曲奇', 'Soy Milk Rice Cake Makkie']" \
  '豆乳年糕胖曲奇的英文名会重新粘在一起'
want assets/subpages.js 'stackedEn:' \
  '英文层次页仍会加载带中文标注的 SVG'
want 'assets/images/dessert-layers/illustrations/1-斑斓芭乐巴斯克-展开-en.svg' 'Guava Basque Cheesecake' \
  '英文层次图的芭乐巴斯克标注缺失'

# ---------- Google Analytics 电商漏报 ----------
for html in ./*.html; do
  want "$html" 'assets/analytics.js?v=20261216-ga4-funnel' \
    '该页面未加载统一 GA4 标签，访问与转化会从报表中消失'
done

want assets/analytics.js "send('purchase'" \
  'GA4 没有 purchase 事件，“电商购买次数 / 下单量”会一直为 0'
want assets/analytics.js 'transaction_id:' \
  'purchase 缺少唯一订单号，GA4 无法正确识别和去重交易'
want assets/shop-page.js 'MakkieAnalytics.purchase' \
  '独立商城下单成功后没有上报 purchase'
want index.html 'MakkieAnalytics.purchase' \
  '首页商城下单成功后没有上报 purchase'
want index.html 'MakkieAnalytics.cakeInquiry' \
  '蛋糕询单成功后没有上报 generate_lead'

# ---------- 吉祥物彩蛋 ----------
want intro.html 'makkieMascotZone' '关于我们的浮动彩蛋没了'
want contact.html 'makkieMascotZone' '联系我们的浮动彩蛋没了'
want assets/subpages.css '.story-page{padding:2.2rem 1.5rem 6.2rem;background:var(--bg);position:relative;}' \
  '关于我们少了 position:relative，彩蛋会飞到整页右下角'
want assets/subpages.css '.contact-page{padding:1.5rem 1.5rem 5rem;background:var(--bg);position:relative;}' \
  '联系我们少了 position:relative，彩蛋会飞到整页右下角'

# ---------- 弹出层开着时钉住背后的页面 ----------
# iOS 上只用 overflow:hidden 锁不住，桌面 Chrome 看不出来（FIX-20261222-02）。全站统一由 page-lock.js 负责。
want assets/page-lock.js 'html.page-scroll-locked body{position:fixed;' \
  '弹出层开着时背后的页面没有钉住，iPhone 上手指一划滚的是后面'
want assets/page-lock.js "window.scrollTo({ top, behavior: 'instant' })" \
  '关掉弹出层后页面回不到原来的位置'
for html in index.html shop.html collection.html contact.html instagram.html intro.html layers.html privacy.html terms.html; do
  want "$html" 'assets/page-lock.js?v=' \
    '这一页没有加载 page-lock.js，弹窗和抽屉打开时背后的页面会跟着滑'
done
want assets/wishlist.css '.wish-head { flex-shrink:0;' \
  '投票弹窗标题区又能被长列表压扁，副标题会被截掉'

if [ "$fail" = 0 ]; then
  echo '✓ 承重代码检查通过'
fi
exit "$fail"
