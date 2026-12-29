// Present the two native dialogs as pages of a single settings window.
// Solid retains the controls, persistence, focus scopes and service calls.
(() => {
  const find=(sel,el=document)=>el.querySelector(sel)
  const icons={
    layers:'m3 7 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5',
    down:'m6 9 6 6 6-6',
    external:'M6 18 18 6M7 6h11v11',
    developer:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
    telegram:'M2 11 21 3l-4 18-6-5-4 3v-5l10-8-12 7Z',
    usage:'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5M8 15v-2m4 2V9m4 6v-4',
    gear:'M9 4l1-2h4l1 2 2 1 2-.3 2 3.5-1.4 1.7v4.2l1.4 1.7-2 3.5-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.5 1.4-1.7V9.9L3 8.2l2-3.5L7 5z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
    theme:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 3v18 M15 6v12 M18 9v6',
    about:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 11v5m0-9v.5',
    auto:'m12 2-8 12h7l-1 8 10-13h-8z',
    cloud:'M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-12 1 3.6 3.6 0 0 0 2 7Z',
    globe:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M3 12h18 M12 3Q4 12 12 21 20 12 12 3Z',
    direct:'M5 19 19 5M7 5h12v12'
  }
  const svg=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[id]+'"/></svg>'
  const make=(tag,cls,html)=>{
    const el=document.createElement(tag)
    el.className=cls
    if(html)el.innerHTML=html
    if(tag==='button')el.type='button'
    return el
  }
  function name(el,label){
    el.title=label
    el.setAttribute('aria-label',label)
  }
  const pages=[['theme','Appearance'],['shield','Network Shield'],['about','About']]
  let tools
  const theme=()=>find('.oc-toolbar .oc-theme-trigger')||tools?.querySelector('.oc-theme-trigger')
  const shield=()=>find('.oc-toolbar .oc-egress-pill-main')
  const version=()=>find('.oc-toolbar .oc-version-pill')
  const appearance=()=>find('dialog.oc-appearance')
  const pane=()=>find('.oc-egress-body')?.closest('[data-slot=dialog-content]')
  function choose(id){
    const d=appearance()
    if(!d?.open||!find('.tc-settings-nav',d))return
    const about=id==='about'
    d.toggleAttribute('data-tc-about',about)
    d.setAttribute('aria-labelledby',about?'tc-about-heading':'oc-appearance-title')
    for(const b of d.querySelectorAll('[data-page]'))b.setAttribute('aria-current',b.dataset.page===id?'page':'false')
    if(about){
      find('.tc-replay',d)?.blur()
      find('[data-page=about]',d).focus()
    }
  }
  let returnFocus=null, opening=false
  // Shield mounts asynchronously through a Solid portal. Leave the top-layer
  // dialog in place until its replacement has a sidebar and is ready to paint.
  function openShield(dialog){
    if(opening)return
    const trigger=shield()
    if(!trigger)return
    opening=true
    const observer=new MutationObserver(()=>{
      const network=pane()
      if(!network)return
      release()
      decorateShield(network)
      if(dialog?.open)find('.oc-close',dialog).click()
      find('[data-page=shield]',network)?.focus({preventScroll:true})
    })
    function release(){
      observer.disconnect()
      clearTimeout(timeout)
      opening=false
    }
    const timeout=setTimeout(release,4000)
    observer.observe(document.body,{childList:true,subtree:true})
    trigger.click()
  }
  function navigate(id){
    const dialog=appearance(), network=pane()
    if(id==='shield'){
      if(!network)openShield(dialog)
      return
    }
    if(network){
      // Do both in the same task. Waiting for a later animation frame here
      // allowed the workspace to flash through when switching back.
      find('[data-slot=dialog-close-button]',network).click()
    }
    if(!dialog?.open)theme()?.click()
    choose(id)
    if(network)find('[data-page='+id+']',dialog)?.focus({preventScroll:true})
  }
  function sidebar(host,current){
    const nav=make('nav','tc-settings-nav','<strong>Settings</strong>')
    nav.setAttribute('aria-label','Settings')
    for(const [id,label] of pages){
      const icon=id==='shield'?'<img src="./shield.png" width="19" height="19" alt="">':svg(id)
      const b=make('button','',icon+'<span>'+label+'</span>')
      b.dataset.page=id
      b.setAttribute('aria-current',id===current?'page':'false')
      b.onclick=()=>navigate(id)
      nav.append(b)
    }
    host.append(nav)
    host.classList.add('tc-settings')
  }
  function decorateAppearance(d){
    sidebar(d,'theme')
    const about=make('section','tc-about',
      '<div class="tc-cover"><img src="./tulipcode-mark.png" alt=""><strong>tulipcode</strong></div>'+
      '<h2 id="tc-about-heading">About tulipcode</h2><p>Desktop coding agent built on OpenCode.</p>'+
      '<div class="tc-build"><div><strong>Version</strong><span></span></div><button type="button">Check for updates</button></div>'+
      '<a class="tc-contact" href="https://t.me/+fEol3PFTnCpkMWNl" target="_blank" rel="noopener noreferrer">'+
      svg('telegram')+'<strong>Telegram channel</strong>'+svg('external')+'</a>'+
      '<a class="tc-contact" href="https://t.me/ZEROTRACEE" target="_blank" rel="noopener noreferrer">'+
      svg('developer')+'<strong>Developer</strong><span>@ZEROTRACEE</span>'+svg('external')+'</a>')
    find('button',about).onclick=()=>version()?.click()
    const close=make('button','tc-about-close','×')
    name(close,'Close settings')
    close.onclick=()=>find('.oc-close',d).click()
    about.prepend(close)
    d.append(about)
    d.addEventListener('close',()=>{
      if(d.open)return
      d.removeAttribute('data-tc-about')
      d.setAttribute('aria-labelledby','oc-appearance-title')
      for(const b of d.querySelectorAll('[data-page]'))b.setAttribute('aria-current',b.dataset.page==='theme'?'page':'false')
    })
  }
  function fold(section,label){
    if(!section||find('.tc-disclosure',section))return
    const head=find('.oc-egress-section-head',section)
    const b=make('button','tc-disclosure',label+'<span aria-hidden="true">⌄</span>')
    const set=open=>{
      b.setAttribute('aria-expanded',String(open))
      section.classList.toggle('tc-folded',!open)
    }
    b.onclick=()=>set(b.getAttribute('aria-expanded')!=='true')
    head.before(b)
    section.classList.add('tc-fold')
    set(false)
  }
  function decorateShield(p){
    if(!p.classList.contains('tc-settings')){
      sidebar(p,'shield')
      p.classList.add('tc-shield')
    }
    const grid=find('.oc-egress-simple-grid',p)
    if(!grid)return
    const mode=grid.closest('.oc-egress-section')
    const proxies=mode.nextElementSibling
    fold(proxies,'Custom proxies')
    fold(proxies?.nextElementSibling,'Connection preferences')
    const keys=['auto','cloud','globe','direct']
    grid.querySelectorAll('.oc-egress-mode-card').forEach((card,i)=>{
      if(!find('.tc-mode-icon',card))card.prepend(make('span','tc-mode-icon',svg(keys[i]||'globe')))
    })
  }
  function providers(accounts){
    const toggle=make('button','tc-providers',svg('layers')+'<span>Providers</span>'+svg('down'))
    const panel=make('div','tc-provider-list')
    panel.id='tc-provider-list'
    panel.popover='auto'
    panel.setAttribute('role','group')
    panel.setAttribute('aria-label','Provider accounts')
    name(toggle,'Providers')
    toggle.popoverTargetElement=panel
    toggle.setAttribute('aria-controls',panel.id)
    toggle.setAttribute('aria-expanded','false')
    panel.onbeforetoggle=e=>{
      const open=e.newState==='open'
      toggle.setAttribute('aria-expanded',String(open))
      if(!open)return
      const r=toggle.getBoundingClientRect()
      panel.style.top=(r.bottom+8)+'px'
      panel.style.right=Math.max(8,Math.min(innerWidth-232,innerWidth-r.right))+'px'
    }
    panel.onclick=e=>{if(e.target.closest('button'))panel.hidePopover()}
    panel.addEventListener('focusout',e=>{
      if(e.relatedTarget&&!panel.contains(e.relatedTarget)&&e.relatedTarget!==toggle)panel.hidePopover()
    })
    toggle.onkeydown=e=>{
      if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
      e.preventDefault()
      panel.showPopover()
      accounts[e.key==='ArrowDown'?0:accounts.length-1].focus()
    }
    panel.onkeydown=e=>{
      const i=accounts.indexOf(document.activeElement)
      if(e.key==='Escape'){
        e.preventDefault()
        panel.hidePopover()
        toggle.focus()
      }else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault()
        accounts[(i+(e.key==='ArrowDown'?1:-1)+accounts.length)%accounts.length].focus()
      }
    }
    // Keep the live account buttons so sign-in, usage labels and status stay native.
    accounts[0].before(toggle,panel)
    panel.append(...accounts)
  }
  function positionTools(trigger){
    const bar=find('.oc-toolbar')
    if(!tools||!tools.contains(trigger)){
      tools?.remove()
      tools=make('div','tc-tools')
      tools.setAttribute('data-corvu-no-drag','')
      trigger.before(tools)
      const usage=make('button','tc-usage-check',svg('usage'))
      const hint=make('span','tc-readout')
      hint.setAttribute('role','status')
      name(usage,'Check provider usage')
      let hide
      usage.onclick=()=>{
        clearTimeout(hide)
        hint.textContent=''
        if(window.dispatchEvent(new Event('tulip:usage',{cancelable:true}))){
          hint.textContent='Open a session to check usage'
          hide=setTimeout(()=>{hint.textContent=''},2400)
        }
      }
      tools.append(hint,usage,trigger)
    }
    const header=find('[data-slot=titlebar-v2]')
    const account=header&&find('.oc-account-pill',header)
    if(account&&!account.closest('.tc-provider-list'))providers([...header.querySelectorAll('.oc-account-pill')])
    const panel=header&&find('.tc-provider-list',header)
    if(panel){
      if(panel.nextElementSibling!==tools)panel.after(tools)
    }else if(bar&&tools.parentNode!==bar)bar.append(tools)
  }
  function toolbar(trigger,group){
    positionTools(trigger)
    if(!find('.tc-gear',trigger)){
      name(trigger,'Settings')
      trigger.append(make('span','tc-gear',svg('gear')))
    }
    if(!group||group.classList.contains('tc-compact'))return
    const status=find('.oc-egress-pill-rotate',group)
    const button=make('button','tc-reactor','<img src="./shield.png" alt="" draggable="false"><i aria-hidden="true"></i><span>SHIELD</span>')
    const label=make('span','tc-readout')
    label.setAttribute('role','status')
    let finish=0,clear=0,checking=false,started=0,haze
    function pulse(){
      if(document.documentElement.hasAttribute('data-tc-quiet')||document.hidden)return
      haze?.remove()
      const layer=make('div','tc-network-pulse','<div></div>')
      layer.setAttribute('aria-hidden','true')
      layer.inert=true
      document.body.append(layer)
      haze=layer
      setTimeout(()=>layer.remove(),1300)
    }
    function sync(){
      const action=group.dataset.tcNetworkAction||'setup'
      const state=group.dataset.tcNetworkStatus||'Unavailable'
      const busy=action==='checking'||status.disabled
      const setup=action==='setup'
      const title=busy?'Shield · Checking network status':setup?'Set up Network Shield':'Shield · Refresh network status'
      name(button,title+' · '+state)
      button.setAttribute('aria-busy',String(busy))
      button.setAttribute('aria-disabled',String(busy))
      button.dataset.action=action
      button.dataset.tone=group.dataset.tone
      if(checking&&!busy){
        clearTimeout(finish)
        finish=setTimeout(()=>{
          if(button.getAttribute('aria-busy')==='true')return
          checking=false
          button.dataset.result=group.dataset.tone==='protected'?'ok':'attention'
          if(haze)haze.dataset.result=button.dataset.result
          label.textContent=group.dataset.tcNetworkStatus||'Unavailable'
          clear=setTimeout(()=>{delete button.dataset.result;label.textContent=''},1300)
        },Math.max(0,550-(performance.now()-started)))
      }
    }
    button.onclick=()=>{
      if(button.getAttribute('aria-disabled')==='true'||checking)return
      if(button.dataset.action==='setup'){
        returnFocus=button
        navigate('shield')
        return
      }
      clearTimeout(clear)
      delete button.dataset.result
      label.textContent='Checking…'
      checking=true
      started=performance.now()
      button.dataset.result='busy'
      pulse()
      status.click()
      sync()
    }
    trigger.before(label,button)
    group.classList.add('tc-compact')
    new MutationObserver(sync).observe(group,{attributes:true,subtree:true,attributeFilter:['disabled','data-tc-network-action','data-tc-network-status','data-tone']})
    sync()
  }
  addEventListener('resize',()=>find('.tc-provider-list:popover-open')?.hidePopover())
  let lastPane=null
  function scan(){
    const trigger=theme()
    if(!trigger)return
    toolbar(trigger,find('.oc-toolbar .oc-egress-pill-group'))
    const d=appearance(),p=pane()
    if(d&&!d.classList.contains('tc-settings'))decorateAppearance(d)
    if(d){
      const v=version(),line=find('.tc-build span',d)
      const text=v?.textContent.trim()||'Unavailable'
      if(line.textContent!==text)line.textContent=text
      find('.tc-build button',d).hidden=!v
    }
    if(p)decorateShield(p)
    if(lastPane&&!lastPane.isConnected&&!p){
      const focus=returnFocus||trigger
      returnFocus=null
      if(!d?.open&&!find('[role=dialog]'))focus.focus({preventScroll:true})
    }
    lastPane=p
  }
  let queued=false
  const mounts='.oc-toolbar,.oc-theme-trigger,.oc-egress-pill-group,.oc-egress-body,.oc-egress-simple-grid,.oc-account-pill,.oc-version-pill,dialog.oc-appearance,[data-slot=titlebar-v2]'
  function relevant(r){
    if(r.target.parentElement?.closest('.oc-version-pill,.oc-egress-body'))return true
    if(r.target.nodeType===1&&r.target.matches('.oc-version-pill,.oc-egress-body'))return true
    for(const n of r.addedNodes)if(n.nodeType===1&&(n.matches(mounts)||n.querySelector(mounts)))return true
    return false
  }
  new MutationObserver(records=>{
    if(queued||(!(lastPane&&!lastPane.isConnected)&&!records.some(relevant)))return
    queued=true
    requestAnimationFrame(()=>{queued=false;scan()})
  }).observe(document.body,{childList:true,subtree:true,characterData:true})
  scan()
})()
