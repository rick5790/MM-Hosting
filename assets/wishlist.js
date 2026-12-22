(() => {
  const entry = document.getElementById('wishEntry');
  const dialog = document.createElement('dialog');
  dialog.className = 'wish-dialog';
  document.body.append(dialog);
  const t = (zh,en) => getUiLang()==='en' ? en : zh;
  let poll, timer, busy=false, login=false, request=0;
  let showingInvitation = false;
  let lockedScrollY = null;
  let slotCleanup = null;

  // 这台设备的匿名编号：只用来让后台数「多少人看过」，不含任何个人信息
  function deviceId(){
    try{
      let id=localStorage.getItem('makkie.device');
      if(!/^[A-Za-z0-9_-]{16,64}$/.test(id||'')){
        id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
        localStorage.setItem('makkie.device',id);
      }
      return id;
    }catch{return '';}
  }
  // 弹窗打开时告诉后台「看过了」，每期每台设备只报一次；失败不影响弹窗
  function reportSeen(){
    const round=poll?.round;
    if(!round) return;
    const key='makkie.wish.seen.'+round+(siteState.auth?.user?'.u':'');
    try{ if(localStorage.getItem(key)) return; }catch{ return; }
    const device=deviceId();
    if(!device) return;
    siteApiRequest('/api/wishlist/seen',{method:'POST',body:{round,device}})
      .then(()=>{ try{localStorage.setItem(key,'1');}catch{} }).catch(()=>{});
  }
  function showWishDialog() {
    const root = document.documentElement;
    const scrollY = window.scrollY;
    dialog.showModal();
    lockedScrollY = scrollY;
    root.style.setProperty('--wish-scroll-top', `-${scrollY}px`);
    root.classList.add('wish-scroll-locked');
    if(showingInvitation) dialog.querySelector('[data-wish-enter]').focus({preventScroll:true});
    reportSeen();
  }

  function restoreWishScroll() {
    if(lockedScrollY === null || dialog.open) return;
    const root = document.documentElement;
    const scrollY = lockedScrollY;
    lockedScrollY = null;
    root.classList.remove('wish-scroll-locked');
    root.style.removeProperty('--wish-scroll-top');
    window.scrollTo({top:scrollY,behavior:'instant'});
  }

  function closeWishDialog() {
    dialog.close();
    restoreWishScroll();
  }

  dialog.addEventListener('close', restoreWishScroll);
  dialog.addEventListener('touchmove', event => {
    if(!event.target.closest('.wish-list,.wish-head,.slot-stage') && event.cancelable) event.preventDefault();
  }, {passive:false});

  function blocked() {
    return Boolean(document.querySelector('.portal-overlay:not([hidden]),.menu-overlay:not([hidden]),.qr-overlay:not([hidden]),#mobileDrawer.is-open,dialog[open],[aria-modal="true"]:not([hidden]):not([hidden] *)')) ||
      document.body.style.overflow==='hidden';
  }
  function label(){
    const notice=poll?.type==='announcement';
    if(notice){
      entry.hidden=!(poll.title?.[getUiLang()] || poll.note?.[getUiLang()]) || Boolean(poll.endsAt && Date.now()>=poll.endsAt);
      if(entry.hidden)closeWishDialog();
    }
    const title=poll?.title?.[getUiLang()]||'';
    // 首页入口是一条横幅：左边小标签 + 标题，右边动作；点开还是原来的弹窗
    const slot=poll?.type==='slot';
    const kicker=notice?t('公告','Notice'):slot?t('盲盒','Blind box'):t('投票','Poll');
    const action=notice?t('查看','Read'):slot?t('抽一次','Spin'):t('投一票','Vote');
    entry.innerHTML=`<span class="wish-banner-copy"><small>${escapeHtml(kicker)}</small><strong>${escapeHtml(title||kicker)}</strong></span>
      <span class="wish-banner-cta"><span class="wish-banner-cta-text">${escapeHtml(action)}</span><span aria-hidden="true">→</span></span>`;
    entry.setAttribute('aria-label',[kicker,title,action].filter(Boolean).join('，'));
    placeDock();
    intro();
  }
  // 入口摆在字标下沿和底部标语上沿的正中间。两者的距离随屏幕变，所以量出来再放；
  // 量不到（没有字标或标语）就用样式里写的默认位置。
  const dock=entry.parentElement;
  function placeDock(){
    const hero=dock.closest('.hero'), mark=hero?.querySelector('.hero-wordmark-art'), tag=hero?.querySelector('.hero-tagline');
    if(!hero||!mark||!tag||entry.hidden) return;
    const box=hero.getBoundingClientRect(), top=mark.getBoundingClientRect().bottom, bottom=tag.getBoundingClientRect().top;
    if(!(bottom-top>40)){ dock.style.top=''; dock.classList.remove('is-placed'); return; }
    dock.style.top=Math.round((top+bottom)/2-box.top)+'px';
    dock.classList.add('is-placed');
  }
  window.addEventListener('resize',placeDock);
  window.addEventListener('load',placeDock);
  dock.closest('.hero')?.querySelector('.hero-wordmark-art')?.addEventListener('load',placeDock);

  // 首屏入口：每期第一次看到时是展开的，闪一下、摇一摇，几秒后收成小条留在原处；
  // 之后再进来直接是小条。点它随时能打开弹窗。
  const INTRO_MS=4600;
  let introRound=null, introTimer=0, introWatch=null;
  function introSeen(){
    if(introRound===poll.round) return true;
    try{return Boolean(localStorage.getItem('makkie.wish.intro.'+poll.round));}catch{return true;}
  }
  function playIntro(){
    if(entry.hidden||!poll||introSeen()||introTimer||dialog.open||blocked()) return;
    const round=poll.round;
    entry.classList.remove('is-mini');
    entry.classList.add('is-attn');
    introTimer=setTimeout(()=>{
      introTimer=0;
      introRound=round;
      try{localStorage.setItem('makkie.wish.intro.'+round,'1');}catch{}
      entry.classList.remove('is-attn');
      entry.classList.add('is-mini');
    },INTRO_MS);
  }
  function intro(){
    if(entry.hidden||!poll) return;
    if(introSeen()){ if(!introTimer) entry.classList.add('is-mini'); return; }
    if(introTimer) return;
    entry.classList.remove('is-mini');
    // 滑到看得见、而且没有弹窗挡着的时候才开始演；被挡着就过一会儿再看
    if(!('IntersectionObserver' in window)){ playIntro(); return; }
    if(introWatch) return;
    introWatch=new IntersectionObserver(records=>{
      introVisible=records[records.length-1].isIntersecting;
      if(introVisible) tryIntro();
    },{threshold:.6});
    introWatch.observe(entry);
  }
  let introVisible=false, introRetry=0;
  function tryIntro(){
    clearTimeout(introRetry);
    if(!introVisible||entry.hidden||!poll||introSeen()||introTimer) return;
    if(dialog.open||blocked()){ introRetry=setTimeout(tryIntro,600); return; }
    if(introWatch){ introWatch.disconnect(); introWatch=null; }
    playIntro();
  }
  // 第一次进来弹窗会自动打开；关掉后入口还在屏幕里就接着演
  dialog.addEventListener('close',()=>setTimeout(tryIntro,250));
  new MutationObserver(()=>{ label(); if(dialog.open) render(); })
    .observe(document.body,{attributes:true,attributeFilter:['data-lang']});
  // 参加人数由后台按账号去重后给出；后台没给时整行不显示，不拿票数冒充人数
  function totalText(){
    const voters=Number(poll?.voters);
    if(!Number.isFinite(voters)) return '';
    return t(`已有 ${voters} 人参加投票`,voters===1?'1 person has voted':`${voters} people have voted`);
  }
  function render(){
    const lang=getUiLang();
    const groups=new Map();
    for(const item of showingInvitation ? [] : poll.items){
      if(!groups.has(item.category)) groups.set(item.category,[]);
      groups.get(item.category).push(item);
    }
    const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.4 7 1-5 5 .9 7.1L12 18l-6 3.5 1-7.1-5-5 7-1Z"/></svg>';
    const list=Array.from(groups.values(),items=>{
      const category=lang==='en'?items[0].categoryEn:items[0].categoryZh;
      return `<section><h3>${escapeHtml(category||'')}</h3>${items.map(i=>{
        const name=escapeHtml(i[lang]||'');
        return `<div class="wish-row">
          ${i.image?`<img alt="" loading="lazy" src="${escapeHtml(i.image)}">`:'<span></span>'}
          <div><small>${escapeHtml(i.code)}</small><strong>${name}</strong></div>
          <button type="button" data-vote="${i.id}" aria-pressed="${i.voted}" aria-label="${i.voted?t('撤回','Undo'):t('投票','Vote')} ${name} ${i.votes}">
            ${icon}<span data-vote-count>${i.votes}</span></button></div>`;
      }).join('')}</section>`;
    }).join('');
    const style=poll.typography||{};
    dialog.setAttribute('aria-label',poll.title?.[lang]||
      (poll.type==='announcement'?t('公告','Notice'):t('投票','Poll')));
    const notice=poll.type==='announcement';
    dialog.classList.toggle('wish-announcement',notice);
    dialog.classList.toggle('wish-invitation',showingInvitation);
    const close=`<button type="button" class="wish-close" data-close aria-label="${t('关闭','Close')}">×</button>`;
    const copy=`<h2 id="wishTitle" tabindex="-1">${escapeHtml(poll.title?.[lang]||'')}</h2>
      <p>${escapeHtml(poll.note?.[lang]||'')}</p>`;
    // 老虎机盲盒：弹窗内容交给 slot-machine.js，这里只给它标题、关闭按钮和「去登录」的入口
    if(slotCleanup){slotCleanup();slotCleanup=null;}
    if(poll.type==='slot' && window.MakkieSlot){
      dialog.classList.remove('wish-announcement','wish-invitation');
      slotCleanup=window.MakkieSlot.render(dialog,poll,{closeButton:close,copy,login(){
        login=true;
        closeWishDialog();
        renderProfileOverlay();
      }});
    } else
    if(notice){
      dialog.innerHTML=`${close}<div class="wish-head">${copy}</div>
        <div class="wish-acknowledge"><button type="button" data-close>${t('知道了','Got it')}</button></div>`;
    } else if(showingInvitation){
      dialog.innerHTML=`<div class="wish-head">${close}${copy}</div>
        <div class="wish-invitation-actions">
          <button type="button" data-close>${t('先逛逛','Maybe later')}</button>
          <button type="button" data-wish-enter>${t('投一票','Vote')}</button>
        </div>`;
    } else {
      dialog.innerHTML=`<div class="wish-head">${close}${copy}</div>
        <div class="wish-list">${list}</div><p class="wish-total" data-wish-total>${totalText()}</p>
        <p role="status" class="wish-status"></p>`;
    }
    for(const [field,selector] of [['title','#wishTitle'],['note','.wish-head p']]){
      const node=dialog.querySelector(selector);
      const size=style[field+'Size'];
      if(size)node.style.fontSize=size+'px';
      node.classList.toggle('wish-centered',style[field+'Align']==='center');
    }
  }
  async function load(open=false,auto=false){
    const seq=++request;
    let data;
    try{
      data=await siteApiRequest('/api/wishlist'+(siteState.auth?.user?'/mine':''));
    }catch{
      try{data=await siteApiRequest('/api/wishlist');}catch{return;}
    }
    if(seq!==request)return;
    poll=data;
    clearTimeout(timer);
    const now=Date.now();
    const pending=poll?.startsAt>now;
    const deadline=pending?poll.startsAt:poll?.endsAt;
    if(deadline>now) timer=setTimeout(()=>{
      if(poll?.endsAt && Date.now()>=poll.endsAt){
        entry.hidden=true;
        closeWishDialog();
      }
      load(false,true);
    },Math.min(2147483647,deadline-now+50));
    // 没有任何活动时接口返回空，入口不显示（原来会露出一个没有标题的「投票」）
    entry.hidden=!poll || pending || Boolean(poll?.endsAt && poll.endsAt<=now) ||
      (poll?.type==='poll' && !poll?.items?.length) || (poll?.type==='slot' && !window.MakkieSlot);
    if(entry.hidden){closeWishDialog();return;}
    label();
    if(entry.hidden||blocked()||busy)return;
    const key='makkie.wish.shown.'+poll.round;
    if(auto){
      try{if(localStorage.getItem(key)||poll.items.some(i=>i.voted))return;}catch{return;}
    } else if(!open)return;
    showingInvitation = auto && poll.type === 'poll';
    render();
    showWishDialog();
    try{localStorage.setItem(key,'1');}catch{}
  }
  entry.addEventListener('click',()=>load(true));
  dialog.addEventListener('click',async e=>{
    if(e.target===dialog||e.target.closest('[data-close]')){closeWishDialog();return;}
    if(e.target.closest('[data-wish-enter]')){
      showingInvitation = false;
      render();
      dialog.querySelector('#wishTitle').focus({preventScroll:true});
      return;
    }
    const button=e.target.closest('[data-vote]');
    if(!button||busy)return;
    if(!siteState.auth?.user){
      login=true;
      closeWishDialog();
      renderProfileOverlay();
      return;
    }
    busy=true;
    const id=Number(button.dataset.vote);
    const round=poll.round;
    const voted=button.getAttribute('aria-pressed')!=='true';
    const status=dialog.querySelector('[role=status]');
    button.classList.remove('wish-pop');
    button.setAttribute('aria-busy','true');
    try {
      const result=await siteApiRequest('/api/wishlist/vote',{method:'POST',body:{round,id,voted}});
      if(poll?.round!==round || !dialog.contains(button)) return;
      poll=result;
      const byId=new Map(result.items.map(item=>[item.id,item]));
      const lang=getUiLang();
      for(const control of dialog.querySelectorAll('[data-vote]')){
        const item=byId.get(Number(control.dataset.vote));
        if(!item) continue;
        const count=control.querySelector('[data-vote-count]');
        const value=String(item.votes);
        if(count.textContent!==value) count.textContent=value;
        const pressed=String(item.voted);
        if(control.getAttribute('aria-pressed')!==pressed) control.setAttribute('aria-pressed',pressed);
        const label=`${item.voted?t('撤回','Undo'):t('投票','Vote')} ${item[lang]||''} ${item.votes}`;
        if(control.getAttribute('aria-label')!==label) control.setAttribute('aria-label',label);
      }
      const totalNode=dialog.querySelector('[data-wish-total]');
      if(totalNode) totalNode.textContent=totalText();
      if(voted)button.classList.add('wish-pop');
      status.textContent=voted?t('已投票','Vote saved'):t('已撤回','Vote removed');
    } catch {
      if(dialog.contains(button)) status.textContent=t('投票未保存，请重新打开投票或登录后再试。','Vote not saved. Reopen the poll or sign in again.');
    } finally {busy=false;button.removeAttribute('aria-busy');}
  });
  window.MakkieWish={
    start:()=>load(false,true),
    cancelLogin(){login=false;},
    resume(){
      if(!login)return false;
      login=false;
      closeOverlay(profileOverlay,profileOverlayBody);
      load(true);
      return true;
    }
  };
  if(window.wishlistReady) window.MakkieWish.start();
})();
