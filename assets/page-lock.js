// 承重 · 勿删：任何弹出层开着时，把背后的页面钉住。FIX_RECORDS.md 的 FIX-20261222-02。
// 只给 body 设 overflow:hidden 在 iOS Safari 上锁不住：弹窗内容不够长、自己不需要滚动时，手指一划滚的是背后的页面。
// 桌面 Chrome 里看不出这个问题。做法：记下滚动位置，把 body 固定在原地，弹出层全关掉以后再滚回去。
//
// 不需要各处自己调用：这里盯着下面 LAYERS 里的弹出层，有一个开着就钉住。新加一种全屏弹出层时，把它的选择器加进来。
// 要在别的脚本之前加载（下面的 scroll 监听必须排在最前面）。
(function () {
  const LAYERS = ['.portal-overlay', '.menu-overlay', '.qr-overlay', '.mobile-drawer', '.qr-pop-overlay', '.acct-legal-pop', 'dialog'];
  const OPEN = [
    '.portal-overlay:not([hidden])', '.menu-overlay:not([hidden])', '.qr-overlay:not([hidden])',
    '.mobile-drawer.is-open', '.qr-pop-overlay.is-open', '.acct-legal-pop', 'dialog[open]'
  ].join(',');
  const root = document.documentElement;
  let lockedAt = null;

  const style = document.createElement('style');
  style.textContent = 'html.page-scroll-locked{overflow:hidden;overscroll-behavior:none}' +
    'html.page-scroll-locked body{position:fixed;inset:var(--page-scroll-top,0px) 0 auto;width:100%;overflow:hidden}';
  document.head.append(style);

  // 钉住以后浏览器会报「滚动位置变成 0」。不拦的话，雪花会以为页面猛地滚了一下、导航标签会跳出来。
  // 弹窗里面自己的滚动不拦（target 不是 document）。
  window.addEventListener('scroll', (event) => {
    if (lockedAt !== null && event.target === document) event.stopImmediatePropagation();
  }, true);

  function sync() {
    const open = Boolean(document.querySelector(OPEN));
    if (open && lockedAt === null) {
      lockedAt = window.scrollY;
      root.style.setProperty('--page-scroll-top', `-${lockedAt}px`);
      root.classList.add('page-scroll-locked');
    } else if (!open && lockedAt !== null) {
      const top = lockedAt;
      lockedAt = null;
      root.classList.remove('page-scroll-locked');
      root.style.removeProperty('--page-scroll-top');
      window.scrollTo({ top, behavior: 'instant' });
    }
  }

  function watch() {
    const states = new MutationObserver(sync);
    const follow = (node) => states.observe(node, { attributes: true, attributeFilter: ['hidden', 'class', 'open'] });
    document.querySelectorAll(LAYERS.join(',')).forEach(follow);
    // 用到时才建出来的弹出层（二维码、协议全文、活动弹窗）都直接挂在 body 下
    new MutationObserver((records) => {
      let layer = false;
      records.forEach((record) => {
        record.addedNodes.forEach((node) => { if (node.nodeType === 1 && node.matches(LAYERS.join(','))) { follow(node); layer = true; } });
        record.removedNodes.forEach((node) => { if (node.nodeType === 1 && node.matches(LAYERS.join(','))) layer = true; });
      });
      if (layer) sync();
    }).observe(document.body, { childList: true });
    sync();
  }
  if (document.body && document.readyState !== 'loading') watch();
  else document.addEventListener('DOMContentLoaded', watch, { once: true });

  window.MakkiePageLock = { sync };
})();
