/* Follow the renderer's real writing position. Never insert nodes in a
   response, mutate its text, or hold up the stream to create an effect. */
(()=>{
  'use strict'
  const root=document.documentElement
  const stream='[data-component=markdown][data-streaming]'
  const active='[data-component=reasoning-part],[data-component=text-part]'
  const blocking='[role=dialog],[role=menu],[data-component=dialog-v2],dialog[open]'
  const contrast=matchMedia('(forced-colors:active)')
  const enabled=()=>root.dataset.tcReplies==='doomsday'&&!root.hasAttribute('data-tc-quiet')&&
    !document.hidden&&!contrast.matches
  const canvas=document.createElement('canvas')
  canvas.className='tc-tip'
  canvas.width=268;canvas.height=112
  canvas.setAttribute('aria-hidden','true')
  const ctx=canvas.getContext('2d')
  ctx.scale(2,2)
  const last=new WeakMap()
  let frame=0, pending=null, line=null, born=0, running=null
  const motes=Array.from({length:10},(_,i)=>({
    dx:Math.sin(i*7.8)*27-9,dy:4+(i*11)%22,delay:(i*17)%91
  }))
  function stop(){
    cancelAnimationFrame(frame)
    frame=0
    pending=running=line=null
    canvas.remove()
    CSS.highlights?.delete('tc-writing')
  }
  function sample(el,now){
    if(!el.matches(stream)||!el.closest(active))return
    // Only inspect the active tail, never scan past paragraphs or code.
    let n=el
    while(n.lastChild)n=n.lastChild
    if(n.nodeType!==Node.TEXT_NODE||!n.length||!n.parentElement||
       n.parentElement.closest('pre,code,button,svg,.katex'))return
    // During live announcements the host marks the whole *visual* row
    // aria-hidden. Exclude only decorative spans inside the markdown.
    const decoration=n.parentElement.closest('[aria-hidden=true]')
    if(decoration&&el.contains(decoration))return
    const from=last.get(n)??Math.max(0,n.length-12)
    last.set(n,n.length)
    if(from>=n.length)return
    const range=new Range()
    range.setStart(n,from);range.setEnd(n,n.length)
    const box=Array.from(range.getClientRects()).at(-1)
    if(!box||!box.width||box.bottom<0||box.top>innerHeight)return
    const y=(box.top+box.bottom)*.5
    const under=document.elementFromPoint(box.right-2,y)
    if(!under||!el.contains(under))return
    const dialog=el.closest('dialog')
    if(!dialog&&document.querySelector(blocking))return
    if(CSS.highlights&&!n.parentElement.closest('[data-markdown-enter]'))
      CSS.highlights.set('tc-writing',new Highlight(range))
    const host=dialog||document.body
    if(canvas.parentElement!==host)host.append(canvas)
    line=range;running=el;born=now
  }
  function tick(now){
    frame=0
    if(!enabled())return stop()
    if(pending){const el=pending;pending=null;sample(el,now)}
    const age=now-born
    if(!running?.isConnected||!running.matches(stream)||age>410)return stop()
    const box=Array.from(line.getClientRects()).at(-1)
    if(!box||box.bottom<0||box.top>innerHeight)return stop()
    const x=box.right,y=box.top+box.height*.5
    canvas.style.left=(x-67)+'px'
    canvas.style.top=(y-28)+'px'
    ctx.clearRect(0,0,134,56)
    ctx.save()
    ctx.translate(67,28)
    ctx.globalAlpha=(1-age/410)**2
    const haze=ctx.createRadialGradient(0,0,0,0,0,17)
    haze.addColorStop(0,'#9effba63');haze.addColorStop(1,'#3bec7500')
    ctx.fillStyle=haze;ctx.fillRect(-17,-17,34,34)
    ctx.fillStyle='#86ffc4'
    ctx.fillRect(-10,-.45,27,.9)
    ctx.fillStyle='#dcffea'
    ctx.fillRect(0,-5,1,10)
    for(const [i,d] of motes.entries()){
      const t=(age-d.delay)/318
      if(t<0||t>1)continue
      ctx.globalAlpha=.86*(1-t)
      ctx.fillStyle=i%3?'#92ffb8':'#ffd994'
      ctx.fillRect(d.dx*t,-d.dy*t+5*t*t,1.3,1.15)
    }
    ctx.restore()
    frame=requestAnimationFrame(tick)
  }
  // Coalesce token bursts into one geometry read per frame. An existing
  // app animation supplies individual word events, while some models
  // append plain character data to a single node.
  function track(node){
    if(!enabled())return
    const target=node.closest(stream)
    if(!target)return
    if(!pending)document.dispatchEvent(new Event("tc-output-active"))
    pending=target
    if(!frame)frame=requestAnimationFrame(tick)
  }
  document.addEventListener('animationstart',e=>{
    if(e.animationName==='tc-forge')track(e.target)
  })
  new MutationObserver(changes=>{
    if(!enabled())return
    for(const c of changes){
      const el=c.target.nodeType===1?c.target:c.target.parentElement
      if(el&&(c.type==='characterData'||c.addedNodes.length))track(el)
    }
  }).observe(document.body,{subtree:true,characterData:true,childList:true})
  document.addEventListener('visibilitychange',stop)
  window.addEventListener('blur',stop)
  document.addEventListener('scroll',stop,true)
})()
