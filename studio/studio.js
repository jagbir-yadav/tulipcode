(() => {
 const one=(s,p=document)=>p.querySelector(s)
 const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e}
 // A local presentation preference. Replies remain native markdown in both modes.
 const root=document.documentElement
  const styleKey='tulipcode:reply-style'
 const readPref=key=>{try{return localStorage.getItem(key)}catch{return null}}
 const useStyle=style=>{root.dataset.tcReplies=style==='classic'?'classic':'doomsday'}
 useStyle(readPref(styleKey))
 let effects=true
 try{effects=JSON.parse(readPref('arcode:effects:v2'))?.motion!==false}catch{}
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const quiet=()=>!effects||reduce.matches||root.dataset.motion==='reduce'
 function syncMotion(){
  root.toggleAttribute('data-tc-quiet',quiet())
  const replay=one('.tc-replay')
  if(replay)replay.hidden=quiet()
 }
 syncMotion()
 reduce.addEventListener('change',syncMotion)
 addEventListener('arcode:effects-changed',e=>{effects=e.detail?.motion!==false;syncMotion()})
 new MutationObserver(syncMotion).observe(root,{attributes:true,attributeFilter:['data-motion']})

 function replies(d,body){
  const panel=node('section','tc-replies')
  panel.setAttribute('aria-label','Assistant reply preview')
  // Use the same slots as the chat. This local sample doesn't call a model.
  panel.innerHTML=`
   <div class="tc-reply-options">
    <div class="tc-styles" role="group" aria-label="Reply style">
     <button type="button" data-style="doomsday">Doomsday</button>
     <button type="button" data-style="classic">Classic</button>
    </div>
    <button type="button" class="tc-replay"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v6h6M4 10a8.5 8.5 0 1 1 .7 6"/></svg>Replay</button>
   </div>
   <div class="tc-sample" data-slot="session-turn-assistant-content">
    <div data-component="reasoning-part">
     <div data-component="context-tool-group-trigger"><span data-slot="context-tool-group-title"><span data-component="text-shimmer">Thought</span></span></div>
     <div data-component="markdown"><p>The label should stay still. I’ll animate the status light on its own.</p></div>
    </div>
    <div data-component="tool-part-wrapper"><div data-component="tool-trigger">
     <span data-slot="basic-tool-tool-title">Read</span>
     <span data-slot="basic-tool-tool-subtitle">src/status.css</span>
    </div></div>
    <div data-component="text-part">
     <div data-slot="text-part-body">
      <div data-component="markdown" dir="auto">
       <p>Give the indicator a <strong>four-second pulse</strong> by animating its <code>opacity</code>.</p>
       <div data-component="markdown-code"><pre class="highlights"><code><span>@keyframes</span> breathe { <span>50%</span> { opacity: <b>0.45</b> } }
.status-light { animation: breathe <b>4s</b> ease-in-out infinite }</code></pre></div>
      </div>
     </div>
     <div data-slot="text-part-copy-wrapper" data-keep-copy-visible hidden></div>
    </div>
   </div>`
  body.append(panel)
  const status=node('span','tc-reply-status')
  status.setAttribute('role','status')
  one('.oc-appearance-footer',d).prepend(status)
  const buttons=panel.querySelectorAll('[data-style]')
  const replay=one('.tc-replay',panel)
  const sample=one('[data-component=text-part] [data-component=markdown]',panel)
  const thought=one('[data-component=reasoning-part] [data-component=markdown]',panel)
  const label=one('[data-component=text-shimmer]',panel)
  const tool=one('[data-component=tool-part-wrapper]',panel)
  const thoughtText=thought.textContent
  const original=sample.cloneNode(true)
  const render=()=>{
   for(const b of buttons){
    const active=b.dataset.style===root.dataset.tcReplies
    b.setAttribute('aria-pressed',String(active))
    if(active)status.textContent=b.textContent+' · Agent preview'
   }
  }
  render();syncMotion()
  let timer
  function stop(){
   clearTimeout(timer)
   if(!panel.hasAttribute('data-replaying'))return
   panel.removeAttribute('data-replaying')
   thought.removeAttribute('data-streaming')
   one('p',thought).textContent=thoughtText
   label.textContent='Thought'
   label.removeAttribute('data-active')
   tool.style.visibility=''
   sample.parentElement.parentElement.style.visibility=''
   sample.removeAttribute('data-streaming')
   sample.replaceChildren(...original.cloneNode(true).childNodes)
  }
  function play(){
   stop()
   if(quiet())return
   panel.setAttribute('data-replaying','')
   const p=one('p',sample), code=one('[data-component=markdown-code]',sample)
   const answer=Array.from(p.childNodes).flatMap(n=>n.nodeType===3?n.textContent.match(/\S+\s*|\s+/g):[n])
   const tokens=thoughtText.match(/\S+\s*/g)
   let target=one('p',thought)
   thought.setAttribute('data-streaming','')
   label.textContent='Thinking'
   label.dataset.active='true'
   target.replaceChildren()
   tool.style.visibility='hidden'
   sample.parentElement.parentElement.style.visibility='hidden'
   p.replaceChildren()
   code.hidden=true
   function next(){
    if(quiet()||!d.open||d.dataset.panel!=='replies')return stop()
    if(!tokens.length&&target!==p){
     thought.removeAttribute('data-streaming')
     label.textContent='Thought'
     label.removeAttribute('data-active')
     tool.style.visibility=''
     target=p
     tokens.push(...answer)
     timer=setTimeout(next,610)
     return
    }
    if(!tokens.length){
     code.hidden=false
     code.classList.add('tc-sample-reveal')
     timer=setTimeout(stop,950)
     return
    }
    if(target===p&&!sample.hasAttribute('data-streaming')){
     sample.parentElement.parentElement.style.visibility=''
     sample.setAttribute('data-streaming','')
    }
    const word=tokens.shift()
    const el=typeof word==='string'?node('span','',word):word
    el.setAttribute('data-markdown-word','')
    el.setAttribute('data-markdown-enter','')
    target.append(el)
    timer=setTimeout(next,108)
   }
   timer=setTimeout(next,280)
  }
  replay.onclick=play
  for(const b of buttons)b.onclick=()=>{
   stop()
   useStyle(b.dataset.style)
   try{localStorage.setItem(styleKey,root.dataset.tcReplies)}catch{}
   render()
  }
  return stop
 }
 function appearance(d){
  const tabs=node('div','tc-tabs')
  const body=one('.oc-appearance-body',d)
  const search=one('input[type=search]',d)
  const entries=[['themes','Themes'],['replies','Agent & replies'],['custom','Background & sound'],['effects','Motion & cursor']]
  const stopReplay=replies(d,body)
  function select(key){
   stopReplay()
   d.dataset.panel=key;body.scrollTop=0
   for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.id===key))
  }
  for(const [key,label] of entries){
   const b=node('button','',label);b.dataset.id=key;b.type='button';b.onclick=()=>select(key);tabs.append(b)
  }
  one('.oc-appearance-header',d).after(tabs)
  search.setAttribute('aria-label','Search themes')
  const area=node('div','tc-test')
  area.append(node('span','','Move your pointer here to preview'))
  area.onpointermove=e=>{
   const r=area.getBoundingClientRect()
   area.style.setProperty('--x',e.clientX-r.left+'px')
   area.style.setProperty('--y',e.clientY-r.top+'px')
  }
  one('.oc-effects-controls',d).append(area)
  const sound=node('label','tc-activation-sound')
  const enabled=node('input','')
  enabled.type='checkbox'
  enabled.checked=readPref('tulipcode:activation-sound')!=='off'
  enabled.onchange=()=>{
   try{localStorage.setItem('tulipcode:activation-sound',enabled.checked?'on':'off')}catch{}
   if(!enabled.checked)window.dispatchEvent(new Event('tulipcode:mute-activation'))
  }
  sound.append(enabled,'Auto JB activation voice and effects')
  one('.oc-custom-cards-grid',d)?.prepend(sound)
  select('themes')
  const reset=()=>select('themes')
  d.addEventListener('close',reset)
 }
 let box,eyes
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 function scan(){
  for(const label of document.querySelectorAll('button.oc-autojb-main:not([data-doom]) > .whitespace-nowrap')){
   const button=label.parentElement
   button.dataset.doom=''
   button.setAttribute('aria-label','DOOM · Toggle published project instructions')
   button.title='DOOM · Enable or disable the published default. Enabling replaces current instructions and overrides workspace guidance.'
   label.textContent='DOOM'
  }
  const b=one('[data-slot=wordmark-box]')
  if(b && b!==box){
   box=b;eyes=node('span','tc-eyes');eyes.setAttribute('aria-hidden','true')
   eyes.innerHTML='<svg viewBox="0 0 234 42" width="100%" height="100%"><svg x="215" y="16" width="11" height="6" overflow="hidden"><g fill="currentColor"><rect x="2.6" y="1.4" width="1.65" height="3.2" rx=".35"/><rect x="6.75" y="1.4" width="1.65" height="3.2" rx=".35"/></g></svg></svg>'
   box.append(eyes)
   box.setAttribute('aria-label','tulipcode')
  }
  const d=one('dialog.oc-appearance')
  if(d&&!one('.tc-tabs',d))appearance(d)
 }
 let pending=false
 const mounts='button.oc-autojb-main,.oc-autojb-main > .whitespace-nowrap,[data-slot=wordmark-box],dialog.oc-appearance'
 new MutationObserver(records=>{
  if(pending)return
  for(const r of records)for(const n of r.addedNodes){
   if(n.nodeType!==1||!(n.matches(mounts)||n.querySelector(mounts)))continue
   pending=true
   requestAnimationFrame(()=>{pending=false;scan()})
   return
  }
 }).observe(document.body,{childList:true,subtree:true})
 scan()
 let frame=0,x,y,hide
 addEventListener('pointermove',e=>{
  if(!box?.isConnected||motion.matches)return
  x=e.clientX;y=e.clientY
  if(frame)return
  frame=requestAnimationFrame(()=>{
   frame=0
   const r=box.getBoundingClientRect(),dx=x-r.left-r.width*.942,dy=y-r.top-r.height*.45
   const dist=Math.hypot(dx,dy),scale=Math.max(35,dist)
   if(dist<Math.max(95,r.width*.34)){clearTimeout(hide);hide=0;eyes.classList.add('awake')}else if(!hide){hide=setTimeout(()=>{eyes?.classList.remove('awake');hide=0},450)}
   one('g',eyes).setAttribute('transform','translate('+dx/scale*1.55+' '+dy/scale*.85+')')
  })
 },{passive:true})
 document.addEventListener('pointerleave',()=>{if(!hide)hide=setTimeout(()=>{eyes?.classList.remove('awake');hide=0},450)})
})()



