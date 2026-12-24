(() => {
  // 入口有两个落脚点：导航条下面的横条（公告，每条一行）和首屏中间（投票 / 盲盒，并排）
  const dock=document.getElementById('wishEntryDock');
  const barDock=document.getElementById('wishBarDock');
  const siteNav=document.querySelector('nav');
  const dialog = document.createElement('dialog');
  dialog.className = 'wish-dialog';
  document.body.append(dialog);
  const t = (zh,en) => getUiLang()==='en' ? en : zh;
  // list：后台给的全部进行中的活动；poll：弹窗里正开着的那一个
  let list=[], poll, timer, busy=false, login=false, loginRound=null, request=0;
  let showingInvitation = false;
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
    dialog.showModal();
    window.MakkiePageLock?.sync();   // 背后的页面由 assets/page-lock.js 统一钉住
    if(showingInvitation) dialog.querySelector('[data-wish-enter]').focus({preventScroll:true});
    reportSeen();
  }

  function closeWishDialog() {
    dialog.close();
    window.MakkiePageLock?.sync();
  }

  dialog.addEventListener('touchmove', event => {
    if(!event.target.closest('.wish-list,.wish-head,.slot-stage,.slot-rules-body') && event.cancelable) event.preventDefault();
  }, {passive:false});

  function blocked() {
    return Boolean(document.querySelector('.portal-overlay:not([hidden]),.menu-overlay:not([hidden]),.qr-overlay:not([hidden]),#mobileDrawer.is-open,dialog[open],[aria-modal="true"]:not([hidden]):not([hidden] *)')) ||
      document.body.style.overflow==='hidden';
  }
  // 测试模式的活动要先输测试密码。输对的密码按期号记在这台设备上，之后取数、投票、抽奖都带着
  const CODE_KEY='makkie.wish.code.';
  function codeOf(round){ try{return localStorage.getItem(CODE_KEY+round)||'';}catch{return '';} }
  function savedCodes(){
    const out=[];
    try{
      for(let i=0;i<localStorage.length;i+=1){
        const key=localStorage.key(i);
        if(key && key.startsWith(CODE_KEY) && localStorage.getItem(key)) out.push(`code=${encodeURIComponent(key.slice(CODE_KEY.length)+'.'+localStorage.getItem(key))}`);
      }
    }catch{}
    return out.slice(0,12);
  }
  // 这台设备 / 这个账号已经抽过的盲盒期号。投票是否投过直接看后台给的 voted
  const drawnRounds=new Set();
  const finished=activity=>activity.type==='poll' ? (activity.items||[]).some(item=>item.voted)
    : activity.type==='slot' ? (!activity.test && drawnRounds.has(activity.round)) : false;   // 测试模式的盲盒可以一直摇，入口不收
  const isNotice=activity=>activity.type==='announcement';
  const shows=activity=>{
    const lang=getUiLang();
    if(activity.endsAt && Date.now()>=activity.endsAt) return false;
    if(activity.locked) return true;
    // 已经投过票、已经抽过盲盒的，首屏不再放这个入口（弹窗正开着的那个先留着，关掉再收）
    if(finished(activity) && !(dialog.open && poll?.round===activity.round)) return false;
    if(isNotice(activity)) return Boolean(activity.title?.[lang] || activity.note?.[lang]);
    if(activity.type==='slot') return Boolean(window.MakkieSlot);
    return Boolean(activity.items?.length);
  };
  function entryFor(parent,round,build){
    let node=[...parent.children].find(child=>Number(child.dataset.wishRound)===round);
    if(!node){
      node=document.createElement('button');
      node.type='button';
      node.className='wish-entry';
      node.dataset.wishRound=round;
      node.setAttribute('aria-haspopup','dialog');
    }
    build(node);
    return node;
  }
  function sync(parent,nodes){
    for(const child of [...parent.children]) if(!nodes.includes(child)) child.remove();
    nodes.forEach((node,index)=>{ if(parent.children[index]!==node) parent.insertBefore(node,parent.children[index]||null); });
    parent.hidden=!nodes.length;
  }
  // 公告：贴在导航条下面的窄横条，直接写出标题和内容，一直悬着；点它仍可打开弹窗看全文。
  // 投票 / 盲盒：首屏中间的入口，同时有几个就并排；每个第一次看到时展开，之后收成小条。
  function renderEntries(){
    const lang=getUiLang(), live=list.filter(shows);
    sync(barDock,live.filter(activity=>isNotice(activity)&&!activity.locked).map(activity=>entryFor(barDock,activity.round,node=>{
      const kicker=t('公告','Notice')+(activity.test?t(' · 测试',' · test'):''), title=activity.title?.[lang]||'', note=activity.note?.[lang]||'';
      node.classList.add('is-bar');
      const copy=`${title?`<strong>${escapeHtml(title)}</strong>`:''}${note?`<span class="wish-bar-note">${escapeHtml(note.replace(/\s*\n+\s*/g,' '))}</span>`:''}`;
      // 「公告」小标签固定在左边，标题和内容放在后面的窗口里：放得下就按后台设的对齐（居中或靠左），放不下就自动横向滚动
      node.innerHTML=`<small>${escapeHtml(kicker)}</small><span class="wish-bar-window"><span class="wish-bar-run"><span class="wish-bar-copy">${copy}</span></span></span>`;
      node.dataset.align=activity.typography?.titleAlign==='left'?'left':'center';
      node.setAttribute('aria-label',[kicker,title,note].filter(Boolean).join('，'));
    })));
    // 还没输密码的测试活动（不管哪种）也放在首屏，只露「活动测试」四个小字
    const picks=live.filter(activity=>activity.locked||!isNotice(activity));
    sync(dock,picks.map(activity=>entryFor(dock,activity.round,node=>{
      const slot=activity.type==='slot';
      let kicker=slot?t('盲盒','Blind box'):t('投票','Poll'), action=slot?t('试试手气','Try your luck'):t('投一票','Vote');
      let title=activity.title?.[lang]||'';
      // 测试中、还没输密码：只放四个小字，不闪不摇；点进去就是输密码
      node.classList.toggle('is-locked',Boolean(activity.locked));
      if(activity.locked){
        node.classList.remove('is-test','is-soldout','is-attn','is-mini');
        node.innerHTML=`<span class="wish-locked-text">${escapeHtml(t('活动测试','Event test'))}</span>`;
        node.setAttribute('aria-label',t('活动测试，输入密码','Event test, enter code'));
        return;
      }
      if(activity.test) kicker+=t(' · 测试',' · test');
      // 奖都抽走了：入口留着，字换成「已抽完」；不闪不摇，直接是小条
      const gone=slot&&!activity.locked&&Boolean(activity.soldOut);
      if(gone){ action=t('去看看','Take a look'); kicker=t('已抽完','All gone')+(activity.test?t(' · 测试',' · test'):''); }
      node.classList.toggle('is-soldout',gone);
      node.classList.toggle('is-test',Boolean(activity.test));
      node.innerHTML=`<span class="wish-banner-copy"><small>${escapeHtml(kicker)}</small><strong>${escapeHtml(title||kicker)}</strong></span>
        <span class="wish-banner-cta"><span class="wish-banner-cta-text">${escapeHtml(action)}</span><span aria-hidden="true">→</span></span>`;
      node.setAttribute('aria-label',[kicker,title,action].filter(Boolean).join('，'));
    })));
    dock.classList.toggle('is-multi',picks.length>1);
    placeBar();
    fitBars();
    placeDock();
    [...dock.children].forEach(intro);
  }
  // 页面开着时每 20 秒问一下盲盒还有没有：抽完了，首屏入口和开着的弹窗当场换成「已抽完」，不用刷新；后台又加了名额也会换回来
  let stockBusy=false;
  async function checkSlotStock(){
    if(document.hidden||stockBusy) return;
    const slots=list.filter(activity=>activity.type==='slot'&&!activity.locked&&shows(activity));
    if(!slots.length) return;
    stockBusy=true;
    try{
      for(const {round} of slots){
        const code=codeOf(round);
        const state=await siteApiRequest(`/api/slot/state?round=${encodeURIComponent(round)}&device=${encodeURIComponent(deviceId())}${code?`&test=${encodeURIComponent(code)}`:''}`);
        const activity=list.find(item=>item.round===round), gone=Number(state?.remaining)===0;
        if(!activity||!Number.isFinite(Number(state?.remaining))||Boolean(activity.soldOut)===gone) continue;
        activity.soldOut=gone;
        if(poll?.round===round) poll.soldOut=gone;
        renderEntries();
        if(gone) document.dispatchEvent(new CustomEvent('makkie:slot-soldout',{detail:round}));
      }
    }catch{}finally{ stockBusy=false; }   // 断网就等下一次
  }
  setInterval(checkSlotStock,20000);
  document.addEventListener('visibilitychange',checkSlotStock);
  // 公告太长、一行放不下时自动滚动：把内容接上一份自己，匀速往左走，走完一份正好接上，看不出接缝。
  // 速度按长度算，约每秒 42 像素。放得下的不滚。系统开了减少动态效果时不滚，末尾用省略号。
  function fitBars(){
    for(const node of barDock.children){
      const view=node.querySelector('.wish-bar-window'), run=node.querySelector('.wish-bar-run'), copy=node.querySelector('.wish-bar-copy');
      if(!view||!run||!copy) continue;
      run.querySelectorAll('.wish-bar-copy[aria-hidden]').forEach(extra=>extra.remove());
      node.classList.remove('is-marquee');
      run.style.removeProperty('--wish-bar-seconds');
      const over=copy.scrollWidth>view.clientWidth+1;
      if(!over||window.matchMedia('(prefers-reduced-motion: reduce)').matches){ node.classList.toggle('is-clipped',over); continue; }
      node.classList.remove('is-clipped');
      const twin=copy.cloneNode(true);
      twin.setAttribute('aria-hidden','true');
      run.append(twin);
      run.style.setProperty('--wish-bar-seconds',Math.max(8,Math.round((copy.scrollWidth+48)/42))+'s');
      node.classList.add('is-marquee');
    }
  }
  window.addEventListener('resize',fitBars);
  if(document.fonts?.ready) document.fonts.ready.then(fitBars).catch(()=>{});

  // 横条紧贴导航条下沿。导航条的高度随屏幕和滚动状态变，所以量出来再放。
  function placeBar(){
    if(barDock.hidden) return;
    barDock.style.top=(siteNav?Math.max(0,Math.round(siteNav.getBoundingClientRect().bottom)):0)+'px';
  }
  // 首屏入口摆在字标下沿和底部标语上沿的正中间。两者的距离随屏幕变，所以量出来再放；
  // 量不到（没有字标或标语）就用样式里写的默认位置。
  function placeDock(){
    const hero=dock.closest('.hero'), mark=hero?.querySelector('.hero-wordmark-art'), tag=hero?.querySelector('.hero-tagline');
    if(!hero||!mark||!tag||dock.hidden) return;
    const box=hero.getBoundingClientRect(), top=mark.getBoundingClientRect().bottom, bottom=tag.getBoundingClientRect().top;
    if(!(bottom-top>40)){ dock.style.top=''; dock.classList.remove('is-placed'); return; }
    dock.style.top=Math.round((top+bottom)/2-box.top)+'px';
    dock.classList.add('is-placed');
  }
  for(const type of ['resize','load']) window.addEventListener(type,()=>{ placeBar(); placeDock(); });
  window.addEventListener('scroll',placeBar,{passive:true});
  if(siteNav&&'ResizeObserver' in window) new ResizeObserver(placeBar).observe(siteNav);
  dock.closest('.hero')?.querySelector('.hero-wordmark-art')?.addEventListener('load',placeDock);

  // 首屏入口的动效：每期第一次看到时是展开的，闪一下、摇一摇，几秒后收成小条留在原处；
  // 之后再进来直接是小条。几个入口各演各的。
  const INTRO_MS=4600;
  const introDone=new Set(), introTimers=new Map(), introVisible=new Set();
  let introRetry=0;
  const roundOf=node=>Number(node.dataset.wishRound);
  function introSeen(round){
    if(introDone.has(round)) return true;
    try{return Boolean(localStorage.getItem('makkie.wish.intro.'+round));}catch{return true;}
  }
  const introWatch='IntersectionObserver' in window ? new IntersectionObserver(records=>{
    for(const record of records){
      if(record.isIntersecting) introVisible.add(record.target); else introVisible.delete(record.target);
    }
    tryIntro();
  },{threshold:.6}) : null;
  function intro(node){
    if(node.classList.contains('is-locked')) return;
    const round=roundOf(node);
    if(node.classList.contains('is-soldout')||introSeen(round)){ if(!introTimers.has(round)) node.classList.add('is-mini'); return; }
    if(introTimers.has(round)) return;
    node.classList.remove('is-mini');
    // 滑到看得见、而且没有弹窗挡着的时候才开始演；被挡着就过一会儿再看
    if(introWatch) introWatch.observe(node); else { introVisible.add(node); tryIntro(); }
  }
  function tryIntro(){
    clearTimeout(introRetry);
    const waiting=[...introVisible].filter(node=>node.isConnected && !introSeen(roundOf(node)) && !introTimers.has(roundOf(node)));
    if(!waiting.length) return;
    if(dialog.open||blocked()){ introRetry=setTimeout(tryIntro,600); return; }
    for(const node of waiting){
      const round=roundOf(node);
      if(introWatch) introWatch.unobserve(node);
      introVisible.delete(node);
      node.classList.add('is-attn');
      introTimers.set(round,setTimeout(()=>{
        introTimers.delete(round);
        introDone.add(round);
        try{localStorage.setItem('makkie.wish.intro.'+round,'1');}catch{}
        node.classList.remove('is-attn');
        node.classList.add('is-mini');
      },INTRO_MS));
    }
  }
  // 第一次进来弹窗会自动打开；关掉后入口还在屏幕里就接着演
  dialog.addEventListener('close',()=>{
    // 刚投完票 / 刚抽完：关掉弹窗时把对应的入口收掉
    const closed=poll;
    if(closed?.type==='slot'){
      try{ if(localStorage.getItem('makkie.slot.result.'+closed.round)) drawnRounds.add(closed.round); }catch{}
    }
    renderEntries();
    setTimeout(tryIntro,250);
  });
  new MutationObserver(()=>{ renderEntries(); if(dialog.open) render(); })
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
    // 测试中、还没输密码：只给一个输密码的框
    if(poll.locked){
      if(slotCleanup){slotCleanup();slotCleanup=null;}
      dialog.classList.remove('wish-invitation','wish-slot');
      dialog.classList.add('wish-announcement','wish-gate');
      dialog.setAttribute('aria-label',t('活动测试中','Testing in progress'));
      dialog.innerHTML=`${close}<div class="wish-head"><h2 id="wishTitle" tabindex="-1" class="wish-centered">${t('活动测试中','Testing in progress')}</h2>
        <p class="wish-centered">${t('这个活动还在测试，输入测试密码后才能参与。','This activity is still being tested. Enter the test code to take part.')}</p></div>
        <form class="wish-gate-form" data-wish-gate novalidate>
          <input name="code" type="text" inputmode="latin" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="16" aria-label="${t('测试密码','Test code')}" placeholder="${t('测试密码','Test code')}">
          <button type="submit">${t('确认','Confirm')}</button>
          <p role="alert" class="wish-gate-error"></p>
        </form>`;
      return;
    }
    dialog.classList.remove('wish-gate');
    // 老虎机盲盒：弹窗内容交给 slot-machine.js，这里只给它标题、关闭按钮和「去登录」的入口
    if(slotCleanup){slotCleanup();slotCleanup=null;}
    if(poll.type==='slot' && window.MakkieSlot){
      dialog.classList.remove('wish-announcement','wish-invitation');
      slotCleanup=window.MakkieSlot.render(dialog,poll,{closeButton:close,copy,testCode:codeOf(poll.round),login(){
        login=true; loginRound=poll.round;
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
  // 盲盒抽过没有：这台设备存着抽奖结果就算抽过；否则问后台这个账号 / 这台设备还剩几次
  async function slotDone(round){
    try{ if(localStorage.getItem('makkie.slot.result.'+round)) return true; }catch{}
    // 登录着：这一期已经有券了就算抽过（一个账号每期只留一张）
    if(siteState.auth?.user){
      try{
        const mine=await siteApiRequest('/api/slot/coupons');
        if((mine?.coupons||[]).some(coupon=>Number(coupon.round)===Number(round))) return true;
      }catch{}
    }
    try{
      const state=await siteApiRequest(`/api/slot/state?round=${encodeURIComponent(round)}&device=${encodeURIComponent(deviceId())}${codeOf(round)?`&test=${encodeURIComponent(codeOf(round))}`:''}`);
      return Boolean(state) && Number(state.left)===0;
    }catch{ return false; }
  }
  // 取全部进行中的活动。后台还没有这个接口时退回老接口，那边一次只给一个。
  async function fetchActive(){
    try{
      const codes=savedCodes();
      const data=await siteApiRequest('/api/wishlist/active'+(codes.length?'?'+codes.join('&'):''));
      if(data && Array.isArray(data.activities)) return data;
    }catch{}
    let one;
    try{ one=await siteApiRequest('/api/wishlist'+(siteState.auth?.user?'/mine':'')); }
    catch{ one=await siteApiRequest('/api/wishlist'); }
    if(!one) return {activities:[],nextStartsAt:null};
    return one.round ? {activities:[one],nextStartsAt:null} : {activities:[],nextStartsAt:one.startsAt||null};
  }
  function openActivity(activity,invitation=false){
    poll=activity;
    showingInvitation=invitation && activity.type==='poll';
    render();
    if(!dialog.open) showWishDialog(); else reportSeen();
    try{localStorage.setItem('makkie.wish.shown.'+activity.round,'1');}catch{}
  }
  // openRound：点了哪个入口就开哪个；auto：进页面时自动弹一个还没看过的
  async function load(openRound=null,auto=false){
    const seq=++request;
    let data;
    try{ data=await fetchActive(); }catch{ return; }
    if(seq!==request)return;
    const now=Date.now();
    list=data.activities.filter(activity=>activity && activity.round && !(activity.endsAt && activity.endsAt<=now));
    clearTimeout(timer);
    // 最近的一个开始或结束时刻到了就重新取一遍
    const deadline=[data.nextStartsAt,...list.map(activity=>activity.endsAt)].filter(time=>time>now).sort((a,b)=>a-b)[0];
    if(deadline) timer=setTimeout(()=>load(null,true),Math.min(2147483647,deadline-now+50));
    renderEntries();
    // 盲盒抽过没有要问一下后台（或看这台设备存的结果），问到了再把入口收掉
    for(const activity of list){
      if(activity.type!=='slot'||activity.locked||drawnRounds.has(activity.round)) continue;
      slotDone(activity.round).then(done=>{ if(done && seq===request){ drawnRounds.add(activity.round); renderEntries(); } });
    }
    const live=list.filter(shows);
    if(dialog.open){
      const still=live.find(activity=>activity.round===poll?.round);
      if(!still){ closeWishDialog(); }
      else if(!busy && openRound===null) poll=still;
    }
    if(openRound!==null){
      const wanted=live.find(activity=>activity.round===openRound);
      // 盲盒点开时已经用手上的数据画好了；后台的一样就不重画，免得灯带、画面再闪一次
      const same=wanted && dialog.open && wanted.type==='slot' && poll?.round===wanted.round && JSON.stringify(poll)===JSON.stringify(wanted);
      if(wanted && !busy && !same) openActivity(wanted);
      return;
    }
    if(!auto||!live.length||dialog.open||blocked()||busy) return;
    // 这期已经自动弹过、已经投过票、已经抽过盲盒的，都不再自动弹窗；入口还在，想看随时点。一次只弹一个
    // 自动弹窗的先后：进行中的团购弹窗最优先（index.html 里先弹它，它开着的时候这里不弹）；
    // 然后是盲盒，再是投票，最后是公告。同一种里新的在前。
    const rank=activity=>activity.type==='slot'?0:activity.type==='poll'?1:2;
    for(const activity of [...live].sort((a,b)=>rank(a)-rank(b))){
      try{ if(localStorage.getItem('makkie.wish.shown.'+activity.round)) continue; }catch{ return; }
      // 测试中的活动不自动弹：没密码的人弹了也没用，测试的人自己会点
      if(activity.test) continue;
      if((activity.items||[]).some(item=>item.voted)) continue;
      if(activity.type==='slot'){
        if(activity.soldOut) continue;   // 抽完了就不再自动弹
        if(await slotDone(activity.round)) continue;
        if(seq!==request||dialog.open||blocked()||busy) return;
      }
      openActivity(activity,true);
      return;
    }
  }
  for(const parent of [dock,barDock]) parent.addEventListener('click',event=>{
    const node=event.target.closest('.wish-entry');
    if(!node) return;
    const round=roundOf(node), known=list.find(activity=>activity.round===round);
    // 先用手上的数据立刻打开，再去后台取最新的
    if(known && shows(known) && !busy) openActivity(known);
    load(round);
  });
  dialog.addEventListener('submit',async event=>{
    const form=event.target.closest('[data-wish-gate]');
    if(!form) return;
    event.preventDefault();
    const input=form.querySelector('input'), button=form.querySelector('button'), error=form.querySelector('[role=alert]');
    const code=(input.value||'').trim().toUpperCase(), round=poll?.round;
    if(!code||!round||button.disabled) return;
    button.disabled=true; error.textContent='';
    try{
      await siteApiRequest('/api/wishlist/unlock',{method:'POST',body:{round,code}});
      try{localStorage.setItem(CODE_KEY+round,code);}catch{}
      await load(round);
    }catch(reason){
      if(form.isConnected) error.textContent=reason?.message||t('测试密码不对','That code is not right');
    }finally{ if(button.isConnected) button.disabled=false; }
  });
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
      login=true; loginRound=poll.round;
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
      const result=await siteApiRequest('/api/wishlist/vote',{method:'POST',body:{round,id,voted,code:codeOf(round)||undefined}});
      if(poll?.round!==round || !dialog.contains(button)) return;
      poll=result;
      list=list.map(activity=>activity.round===round?result:activity);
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
    start:()=>load(null,true),
    // 从活动里去登录、但没登就把登录窗关了：回到刚才那个活动的弹窗
    cancelLogin(){
      if(!login) return;
      login=false;
      const round=loginRound; loginRound=null;
      if(round!==null) setTimeout(()=>load(round),0);
    },
    resume(){
      if(!login)return false;
      login=false;
      closeOverlay(profileOverlay,profileOverlayBody);
      const round=loginRound; loginRound=null;
      load(round===null?(list.find(shows)?.round??null):round);
      return true;
    }
  };
  if(window.wishlistReady) window.MakkieWish.start();
})();
