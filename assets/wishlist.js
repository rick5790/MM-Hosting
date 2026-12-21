(() => {
  const entry = document.getElementById('wishEntry');
  const dialog = document.createElement('dialog');
  dialog.className = 'wish-dialog';
  document.body.append(dialog);
  const t = (zh,en) => getUiLang()==='en' ? en : zh;
  let poll, timer, busy=false, login=false, request=0;
  function blocked() {
    return Boolean(document.querySelector('.portal-overlay:not([hidden]),.menu-overlay:not([hidden]),.qr-overlay:not([hidden]),#mobileDrawer.is-open,dialog[open],[aria-modal="true"]:not([hidden]):not([hidden] *)')) ||
      document.body.style.overflow==='hidden';
  }
  function label(){
    const notice=poll?.type==='announcement';
    if(notice){
      entry.hidden=!(poll.title?.[getUiLang()] || poll.note?.[getUiLang()]) || Boolean(poll.endsAt && Date.now()>=poll.endsAt);
      if(entry.hidden)dialog.close();
    }
    const title=poll?.title?.[getUiLang()]||'';
    entry.textContent=[title,notice?t('查看公告 →','Read notice →'):t('投一票 →','Vote →')].filter(Boolean).join('  ');
  }
  new MutationObserver(()=>{ label(); if(dialog.open) render(); })
    .observe(document.body,{attributes:true,attributeFilter:['data-lang']});
  function render(){
    const lang=getUiLang();
    const groups=new Map();
    for(const item of poll.items){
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
            ${icon}<span>${i.votes}</span></button></div>`;
      }).join('')}</section>`;
    }).join('');
    const style=poll.typography||{};
    dialog.setAttribute('aria-label',poll.title?.[lang]||
      (poll.type==='announcement'?t('公告','Notice'):t('投票','Poll')));
    dialog.innerHTML=`<div class="wish-head"><button type="button" data-close aria-label="${t('关闭','Close')}">×</button>
      <h2 id="wishTitle">${escapeHtml(poll.title?.[lang]||'')}</h2>
      <p>${escapeHtml(poll.note?.[lang]||'')}</p></div>
      <div class="wish-list">${list}</div><p role="status" class="wish-status"></p>`;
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
        dialog.close();
      }
      load(false,true);
    },Math.min(2147483647,deadline-now+50));
    entry.hidden=pending || Boolean(poll?.endsAt && poll.endsAt<=now) ||
      (poll?.type!=='announcement' && !poll?.items?.length);
    if(entry.hidden){dialog.close();return;}
    label();
    if(entry.hidden||blocked()||busy)return;
    const key='makkie.wish.shown.'+poll.round;
    if(auto){
      try{if(localStorage.getItem(key)||poll.items.some(i=>i.voted))return;}catch{return;}
    } else if(!open)return;
    render();
    dialog.showModal();
    try{localStorage.setItem(key,'1');}catch{}
  }
  entry.addEventListener('click',()=>load(true));
  dialog.addEventListener('click',async e=>{
    if(e.target===dialog||e.target.closest('[data-close]')){dialog.close();return;}
    const button=e.target.closest('[data-vote]');
    if(!button||busy)return;
    if(!siteState.auth?.user){
      login=true;
      dialog.close();
      renderProfileOverlay();
      return;
    }
    busy=true;
    const id=Number(button.dataset.vote);
    const voted=button.getAttribute('aria-pressed')!=='true';
    button.setAttribute('aria-busy','true');
    try {
      poll=await siteApiRequest('/api/wishlist/vote',{method:'POST',body:{round:poll.round,id,voted}});
      const top=dialog.querySelector('.wish-list').scrollTop;
      render();
      dialog.querySelector('.wish-list').scrollTop=top;
      const updated=dialog.querySelector('[data-vote="'+id+'"]');
      if(dialog.open) updated?.focus({preventScroll:true});
      if(voted)updated?.classList.add('wish-pop');
      dialog.querySelector('[role=status]').textContent=voted?t('已投票','Vote saved'):t('已撤回','Vote removed');
    } catch {
      dialog.querySelector('[role=status]').textContent=t('投票未保存，请重新打开投票或登录后再试。','Vote not saved. Reopen the poll or sign in again.');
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
