/* Tulip Code — reversible Auto JB transition. Read the existing control's committed
   state only. No server requests, project writes or extra source of toggle state. */
(() => {
  'use strict'
  const root = document.documentElement
  const markSelector = '[data-slot="wordmark-box"]'
  const controlSelector = 'button.oc-autojb-main[aria-pressed]'
  const osMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let allowMotion = true
  try { allowMotion = JSON.parse(localStorage.getItem('arcode:effects:v2'))?.motion !== false } catch {}
  const reduced = () => osMotion.matches || !allowMotion
  const clamp = t => Math.max(0, Math.min(1, t))
  const smooth = (a,b,t) => { const u = clamp((t-a)/(b-a)); return u*u*(3-2*u) }
  const glow = (a,b,c,t) => smooth(a,b,t)*(1-smooth(b,c,t))
  const TAU = 2*Math.PI
  function randomStream(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
  }

  // All randomness is in scene construction. Every frame is a pure sample
  // of the same timeline, including when the switch flips mid-transition.
  function surface(w, h, scale=1) {
    const c = document.createElement('canvas')
    c.width = Math.round(w*scale)
    c.height = Math.round(h*scale)
    const g = c.getContext('2d')
    g.scale(scale, scale)
    return c
  }
  function halo(g,x,y,rx,ry,color,alpha) {
    if (alpha < .002 || rx < .01 || ry < .01) return
    g.save()
    g.globalAlpha = clamp(alpha)
    g.translate(x,y)
    g.scale(rx,ry)
    const grad = g.createRadialGradient(0,0,0,0,0,1)
    grad.addColorStop(0,color)
    grad.addColorStop(1,'transparent')
    g.fillStyle=grad
    g.fillRect(-1,-1,2,2)
    g.restore()
  }

  // Recursive midpoint displacement gives long sharp faults with smaller
  // granular breaks. Each fork starts when its parent reaches the junction.
  function split(rng, a, b, rough, depth, pts) {
    if (!depth) { pts.push(b); return }
    const offset=(rng()-.5)*rough
    const dx=b[0]-a[0], dy=b[1]-a[1]
    const mid=[a[0]+dx*.5-dy*offset, a[1]+dy*.5+dx*offset]
    split(rng,a,mid,rough*.88,depth-1,pts)
    split(rng,mid,b,rough*.88,depth-1,pts)
  }
  function crack(rng, list, a, b, width, start, span, forks, rough=.41,parent=null,forkAt=0) {
    const len=Math.hypot(b[0]-a[0],b[1]-a[1])
    const points=[a]
    split(rng,a,b,rough,Math.max(2,Math.min(6,Math.ceil(Math.log2(len/6)))),points)
    const line = {points,width,start,span,parent,forkAt,strength:.69+rng()*.31}
    list.push(line)
    for(let k=0;k<forks;k++){
      const j=Math.max(1,Math.floor((points.length-1)*(.06+.84*(k+.25+rng()*.52)/forks)))
      const p=points[j]
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0])+(k%2?1:-1)*(.41+rng()*.93)
      const reach=len*(.09+rng()*.22)
      const end=[p[0]+Math.cos(angle)*reach,p[1]+Math.sin(angle)*reach]
      crack(rng,list,p,end,width*(.28+rng()*.33),start+span*j/(points.length-1),
            span*(.18+rng()*.31),forks>3&&k%2===0?2:0,rough*.95,line,j)
    }
  }
  function trace(line, progress) {
    const pts=line.points, n=pts.length-1, end=progress*n
    const cut=Math.floor(end)
    const path=new Path2D()
    path.moveTo(...pts[0])
    for(let j=1;j<=cut;j++) path.lineTo(...pts[j])
    if(cut<n){
      const a=pts[cut], b=pts[cut+1], t=end-cut
      path.lineTo(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
    }
    return path
  }
  // A tapered shard profile follows each primary fault. Uneven sidewalls
  // keep the edge highlights discontinuous, like chipped glass.
  function fractureFace(line, progress) {
    const {points, width}=line
    const left=[], right=[], chips=new Path2D()
    const end=progress*(points.length-1)
    for(let j=0;j<=Math.ceil(end);j++){
      const prev=points[Math.max(0,j-1)]
      const curr=points[j], next=points[Math.min(j+1,points.length-1)]
      const f=Math.min(1,end-j+1)
      const x=prev[0]+(curr[0]-prev[0])*f, y=prev[1]+(curr[1]-prev[1])*f
      const dx=next[0]-prev[0],dy=next[1]-prev[1]
      const r=width*(.68+.59*Math.abs(Math.sin(j*5.43)))*(1-Math.min(j,end)/(end+.01))
      const length=Math.hypot(dx,dy)||1
      const nx=dy/length*r, ny=-dx/length*r
      left.push([x+nx,y+ny])
      right.push([x-nx,y-ny])
      if(j>0 && j%3===1 && r>.28){
        const side=j%2 ? left : right
        const sign=j%2 ? 1 : -1
        chips.moveTo(...side[j-1])
        chips.lineTo(...side[j])
        chips.lineTo(x+sign*nx*3.3-dx*.26,y+sign*ny*3.3-dy*.26)
        chips.closePath()
      }
    }
    const gap=new Path2D()
    gap.moveTo(...left[0])
    for(const pt of left)gap.lineTo(...pt)
    for(const pt of right.reverse())gap.lineTo(...pt)
    gap.closePath()
    return {gap,chips}
  }
  function veins(g,lines,time,alpha,solid=false) {
    if(alpha<.002) return
    g.save()
    g.lineJoin='bevel'
    g.lineCap='round'
    for(const line of lines){
      const t=clamp((time-line.start)/line.span)
      if(!t) continue
      const path=t===1 ? (line.path??=trace(line,1)) : trace(line,t)
      const a=clamp(alpha*line.strength), w=line.width
      function stroke(width,color,intensity){
        g.strokeStyle=color
        g.lineWidth=width
        g.globalAlpha=a*intensity
        g.stroke(path)
      }
      if(!solid && w>1.05) {
        const face = t===1 ? (line.face??=fractureFace(line,1)) : fractureFace(line,t)
        g.fillStyle='#030b09'
        g.globalAlpha=a
        g.fill(face.gap)
        g.lineWidth=.5
        g.strokeStyle='#55ff9a'
        g.globalAlpha=a*.43
        g.stroke(face.gap)
        g.fillStyle='#50e59e'
        g.globalAlpha=a*.23
        g.fill(face.chips)
        g.globalAlpha=a*.6
        g.stroke(face.chips)
        g.fillStyle='#2fff80'
        g.globalAlpha=a*.58
        g.fill(face.gap)
      }else if(solid) {
        stroke(w*2.65+.35,'#00160e',.92)
        stroke(w*1.8,'#004f30',.88)
      }
      if(w>.6) {
        stroke(w*10,'#06ff68',.055)
        stroke(w*4.3,'#0cff78',.17)
      }
      stroke(w*(solid?1.4:.84),'#20ff76',.84)
      stroke(Math.max(.28,w*(solid?.62:.375)),'#e0ffbf',.99)
      if(t<1 && w>1){
        const pt=line.points[Math.floor(t*(line.points.length-1))]
        halo(g,...pt,15*w,10*w,'#35ff83',a*.53)
        halo(g,...pt,4*w,4*w,'#deffd9',a)
      }
    }
    g.restore()
  }

  // Brushed, faceted green surfaces beneath the same SVG letter mask as the
  // interactive wordmark. The eye aperture and letter counters stay clear.
  function etch(light) {
    const rng=randomStream(735)
    const tile=surface(468,84,2), g=tile.getContext('2d')
    const base=g.createLinearGradient(0,0,0,84)
    const colors=light ? ['#40ad70','#07563d','#0a2f25','#0b6944','#073626']
                       : ['#cbffe1','#63ee94','#106648','#38ce76','#06352d']
    colors.forEach((color,i)=>base.addColorStop([0,.27,.52,.72,1][i],color))
    g.fillStyle=base
    g.fillRect(0,0,468,84)
    for(let i=0;i<350;i++){
      const x=rng()*468, y=rng()*84
      g.fillStyle=rng()>.5?'#d9ffee':'#001f1b'
      g.globalAlpha=rng()*.14
      g.beginPath()
      g.moveTo(x,y)
      g.lineTo(x+rng()*36,y-rng()*22)
      g.lineTo(x+rng()*23,y+rng()*19)
      g.fill()
    }
    for(let i=0;i<10500;i++){
      g.globalAlpha=rng()*.33
      g.fillStyle=rng()>.6?'#a3ffc3':'#002318'
      g.fillRect(rng()*468,rng()*84,.55,.55)
    }
    g.globalAlpha=1
    const lines=[]
    for(const side of [-1,1]){
      crack(rng,lines,[234,48],[234+side*237,28+rng()*33],1.25,0,1,11,.26)
    }
    for(let x=14;x<468;x+=18+rng()*16){
      const y=31+rng()*29
      crack(rng,lines,[x,y],[x+35*rng()-17,-3],.55+rng()*.9,0,1,3,.61)
      crack(rng,lines,[x,y],[x+40*rng()-20,86],.6+rng(),0,1,3,.62)
    }
    veins(g,lines,5,light?.84:1,true)
    if(!light){
      g.globalCompositeOperation='lighter'
      for(let n=0;n<25;n++){
        const x=rng()*468,y=25+rng()*41
        halo(g,x,y,20,10,'#42ff74',rng()*.42)
        halo(g,x,y,6,2,'#b5ffb2',rng()*.66)
      }
    }
    tile.routes=flowGraph(lines,127,true)
    return tile
  }

  function makeScene(w,h,mark,button) {
    const rng=randomStream(64919)
    const cx=mark ? mark.left+mark.width*.5 : button.left+button.width*.5
    const cy=mark ? mark.top+mark.height*.59 : button.top-5
    const bx=button.left+button.width*.74, by=button.top+button.height*.5
    const size=Math.min(w/1450,h/820,1.38)
    const scale=Math.max(.48,size)
    const edges=[], impact=[], feeder=[], haloLines=[], debris=[], dust=[]
    const reach=mark ? mark.width*.5 : 72
    if(mark){
      crack(rng,feeder,[bx,by],[cx,cy],1.9,.015,.175,6,.29)
    }
    // The shockwave and tiny fractures just beyond the glyph boundaries.
    for(let i=0;i<15;i++){
      const angle=(i+rng()*.55)*TAU/15
      const r=(.44+rng()*.75)*scale*(mark?1:.43)
      const out=[cx+Math.cos(angle)*w*.62*r,cy+Math.sin(angle)*h*.54*r]
      crack(rng,impact,[cx,cy],out,.65+rng()*1.5,.19+.053*rng(),.16+rng()*.23,4,.31)
    }
    if(mark)for(let side of [-1,1]){
      for(let i=0;i<3;i++){
        const a=[cx+side*reach*(.81+rng()*.17),cy+(-.05+rng()*.1)*reach]
        crack(rng,haloLines,a,[a[0]+side*reach*(.12+rng()*.35),a[1]+(i-1)*reach*.19],
          .65+rng()*.6,.39+.05*rng(),.17,3,.57)
      }
      for(let i=0;i<5;i++){
        const x=cx+side*reach*(.04+i*.195)
        const y=cy+reach*(i%2?.075:-.071)
        const end=[x+(rng()-.5)*reach*.18, y+(i%2?1:-1)*reach*(.07+rng()*.135)]
        crack(rng,haloLines,[x,y],end,.54+rng()*.42,.22+.042*i,.14,2,.66)
      }
    }
    // Independent, asymmetric fractures in all four corners and along the rim.
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const corner=(x,y)=>[sx===1?x:w-x,sy===1?y:h-y]
      const start=.32+rng()*.12
      const radius=(.72+rng()*.48)*scale
      for(let j=0;j<6;j++){
        const angle=.055+j*.283+rng()*.1
        const length=(j===0?450:j===5?350:110+rng()*165)*radius
        const end=corner(length*Math.cos(angle),length*Math.sin(angle))
        crack(rng,edges,corner(0,0),end,(1+rng()*1.45)*Math.sqrt(scale),start+rng()*.067,.21+rng()*.235,6,.5)
      }
      for(let j=0;j<58;j++){
        const x=rng()*310*radius, y=rng()*(1-x/(310*radius))*180*radius
        dust.push({p:corner(x,y),size:.3+rng()*1.65,a:rng(),start:start+rng()*.25})
      }
    }
    for(let side=0;side<4;side++){
      const edge=(along,inward)=>[[along,inward],[w-inward,along],[w-along,h-inward],[inward,h-along]][side]
      const length=side%2?h:w
      for(let i=0;i<5;i++){
        const x=(i+.22+rng()*.53)*length/5
        const start=.46+.135*rng()
        crack(rng,edges,edge(x,-2),edge(x+(rng()-.5)*164*scale,(18+rng()*67)*scale),.5+rng()*.79,start,.12+rng()*.12,3,.62)
      }
    }
    for(let i=0;i<151;i++){
      const angle=TAU*rng(), speed=(50+Math.pow(rng(),1.65)*460)*scale*(mark?1:.47)
      debris.push({vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.8-60*scale,
        radius:(.52+Math.pow(rng(),3)*5.45)*scale,spin:16*rng()-8,
        turn:angle,delay:.18+rng()*.087,life:.18+rng()*.42})
    }
    const routes=flowGraph([...edges,...haloLines],309)
    return {w,h,cx,cy,bx,by,scale,reach,routes,edges,impact,feeder,haloLines,debris,dust,mark}
  }

  function shards(g,scene,t){
    for(const s of scene.debris){
      const u=(t-s.delay)/s.life
      if(u<=0||u>=1) continue
      const d=1-Math.pow(1-u,2.4)
      const x=scene.cx+s.vx*d, y=scene.cy+s.vy*d+u*u*155*scene.scale
      const a=(1-smooth(.2,1,u)), r=s.radius
      g.save()
      g.translate(x,y)
      g.rotate(s.turn+u*s.spin)
      g.globalAlpha=a
      if(r>2.2){
        g.beginPath()
        g.moveTo(-1.3*r,.2*r)
        g.lineTo(.36*r,-r*.65)
        g.lineTo(r*1.7,0)
        g.lineTo(r*.15,r*.65)
        g.closePath()
        g.fillStyle='#062b21'
        g.fill()
        g.strokeStyle='#38ef91'
        g.lineWidth=.6
        g.stroke()
        g.beginPath()
        g.moveTo(-1.3*r,.2*r)
        g.lineTo(.36*r,-r*.65)
        g.lineTo(0,.11*r)
        g.fillStyle='#a3ffd6'
        g.fill()
      }else{
        g.fillStyle='#b4ffad'
        g.fillRect(-r,0,Math.max(1,r*(7-6*d)),r*.87)
      }
      g.restore()
    }
  }

  function paint(g,s,t,light,quiet) {
    const {w,h,bx,by,cx,cy,scale,reach}=s
    const hit=glow(.157,.205,.35,t)*.7
    const power=smooth(.18,.56,t)
    const rim=smooth(.32,.62,t)
    const rest=1-smooth(.62,.98,t)
    const on=quiet ? .52 : 1
    g.clearRect(0,0,w,h)
    g.globalCompositeOperation='source-over'
    if(rim>0){
      const r=Math.min(w,h)*.4
      for(const x of [0,w]) for(const y of [0,h]){
        halo(g,x,y,r*1.55,r,'#04c75f',rim*(.125+rest*.245)*on)
        halo(g,x,y,r*.7,r*.7,'#35ff68',rim*(.11+rest*.24)*on)
      }
      veins(g,s.edges,t,rim*(.295+rest*.67)*on*(light?.77:1))
      for(const d of s.dust) {
        const a=smooth(d.start,d.start+.13,t)*d.a*(.43+.53*rest)*on
        g.globalAlpha=a
        g.fillStyle='#abff96'
        g.fillRect(d.p[0],d.p[1]+18*rest,d.size,d.size*.79)
      }
      g.globalAlpha=1
    }
    if(s.mark){
      halo(g,cx,cy,reach*1.54,reach*.36,'#03eb76',power*.18*on)
      veins(g,s.haloLines,t,power*(.41+rest*.43)*on)
    }
    // The character's impact already supplies all the traveling energy.
    // Don't play another burst at the wordmark as the editor returns.
    if(t>=1 || quiet || cutTime!==null) return
    const charge=glow(0,.066,.32,t)
    halo(g,bx,by,104,37,'#19ff83',charge*.59)
    halo(g,bx,by,28,10,'#d5ffaf',charge*.72)
    veins(g,s.feeder,t,1-smooth(.18,.38,t))
    veins(g,s.impact,t,glow(.19,.285,.7,t)*.77)
    shards(g,s,t)
    g.globalCompositeOperation='lighter'
    halo(g,cx,cy,410*scale,185*scale,'#04eb62',hit*.47)
    g.save()
    g.translate(cx,cy)
    g.rotate(-.285)
    halo(g,0,0,550*scale,5*scale,'#53ff94',hit*.78)
    g.restore()
    halo(g,cx,cy,95*scale,48*scale,'#98ffbd',hit*.92)
    halo(g,cx,cy,26*scale,82*scale,'#bdffda',hit*.73)
    const surge=glow(.21,.36,.65,t)
    if(s.mark&&surge>0)for(const dir of [-1,1]){
      const x=cx+dir*reach*smooth(.2,.52,t)
      halo(g,x,cy,39,52,'#0bff89',surge*.49)
      halo(g,x,cy,62,2,'#89ff92',surge*.81)
    }
    g.globalCompositeOperation='source-over'
  }

  // Derive conduction distances from the actual jagged paths rather than
  // approximating a pulse with a radial screen-space glow. The delay at
  // each fork is the distance to that junction along its parent.
  function flowGraph(lines,seed,inner=false){
    const rng=randomStream(seed)
    return lines.map(line=>{
      const pts=line.points
      const distances=[0]
      for(let i=1;i<pts.length;i++){
        distances.push(distances[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]))
      }
      const length=distances.at(-1)
      let train,offset
      if(line.parent){
        const branch=line.parent.route
        train=branch.train
        offset=branch.offset+branch.distances[line.forkAt]
      }else{
        const span=inner?5.2:3.9+rng()*3.5
        const speed=inner?113:83+rng()*64
        const phase=inner ? (5.05-Math.abs(pts[0][0]-234)/speed+span)%span : rng()*span
        train={span,speed,phase,tail:inner?59:Math.min(88,22+length*.25)}
        offset=0
      }
      line.route={train,offset,length,distances,line}
      return line.route
    }).filter(route=>route.length>8 && route.line.width>.31)
  }
  function pulse(g,routes,seconds,intensity){
    g.save()
    g.globalCompositeOperation='lighter'
    g.lineJoin='round'
    g.lineCap='round'
    for(const {train,offset,length,line,distances} of routes){
      const {speed,span,phase,tail}=train
      const cycle=(seconds+phase)%span
      const front=(cycle+.022*Math.sin(cycle*4.9))*speed-offset
      if(front<=0 || front>=length+tail)continue
      const a=intensity*line.strength*(line.parent?.65:.89)*
              smooth(-2,14,front)*(1-smooth(length*.86,length+tail,front))
      if(a<.012)continue
      const path=line.path??=trace(line,1)
      const width=Math.max(.6,line.width)
      // Overlapping dashes share a leading edge, leaving a short bright core
      // and a softer green trail behind the front.
      function dash(fraction,r,color,amount){
        const run=fraction*tail
        g.setLineDash([run,length+tail*2])
        g.lineDashOffset=run-front
        g.lineWidth=r
        g.strokeStyle=color
        g.globalAlpha=a*amount
        g.stroke(path)
      }
      dash(1,width*5,'#08f553',.063)
      dash(.87,width*1.52,'#15f864',.36)
      dash(.53,width,'#33ff61',.58)
      dash(.22,width*.77,'#abff88',.92)
      if(front>=length || line.width<.86)continue
      let i=1
      while(i<distances.length-1 && distances[i]<front)i++
      const f=(front-distances[i-1])/(distances[i]-distances[i-1]||1)
      const p=line.points[i-1],q=line.points[i]
      const x=p[0]+(q[0]-p[0])*f,y=p[1]+(q[1]-p[1])*f
      halo(g,x,y,12*width,9*width,'#1cff5f',a*.32)
      halo(g,x,y,2*width,2*width,'#aaff88',a*.76)
    }
    g.restore()
  }
  // Keep the settled fracture artwork cached. A separate light pass runs
  // at 24fps and stops completely on blur, hidden or reduced-motion views.
  let current=null, heartbeat=0, beatFrame=0, beatTime=0
  function pauseFlow(){
    if(beatFrame)cancelAnimationFrame(beatFrame)
    beatFrame=beatTime=0
    current?.remove()
    current=null
    if(glyphs && texture && t===1)glyphs.getContext('2d').drawImage(texture,0,0,468,84)
  }
  // Keep the last painted frame while the composer or response needs the GPU.
  let busyUntil=0
  function giveEditorPriority(){
    if(current)busyUntil=performance.now()+360
  }
  document.addEventListener('beforeinput',giveEditorPriority,true)
  document.addEventListener('scroll',giveEditorPriority,{capture:true,passive:true})
  document.addEventListener('tc-output-active',giveEditorPriority)
  function flowing(){
    return t===1 && target && scene && !obscured && !reduced() && !document.hidden && document.hasFocus()
  }
  function beat(now){
    beatFrame=0
    if(!flowing()){pauseFlow();return}
    beatFrame=requestAnimationFrame(beat)
    if(now<busyUntil || (beatTime && now-beatTime<40))return
    heartbeat+=beatTime?Math.min(90,now-beatTime)*.001:0
    beatTime=now
    const g=current.getContext('2d')
    g.clearRect(0,0,scene.w,scene.h)
    pulse(g,scene.routes,heartbeat,light?.54:.95)
    if(glyphs&&texture&&scene.mark){
      const ink=glyphs.getContext('2d')
      ink.drawImage(texture,0,0,468,84)
      pulse(ink,texture.routes,heartbeat,light?.55:.95)
    }
  }
  function startFlow(){
    if(!flowing()||current)return
    const res=Math.min(1.25,devicePixelRatio||1,Math.sqrt(900000/(scene.w*scene.h)))
    current=surface(scene.w,scene.h,res)
    current.className='tc-current'
    layer.append(current)
    beatFrame=requestAnimationFrame(beat)
  }

  const cutin=typeof tulipGuardian==='undefined'?null:tulipGuardian
  // Place the first corner pulses just behind the outgoing discharge.
  const holdMs=(cutin?.impact??2495)-445
  const cue=new Audio(new URL('activation.mp3',document.currentScript.src).href)
  cue.preload='auto'
  cue.volume=.68
  let requestedUntil=0
  document.addEventListener('click',e=>{
    if(e.target.closest?.(controlSelector)===control && control?.getAttribute('aria-pressed')==='false')
      requestedUntil=performance.now()+8000
  },true)
  function silence(){
    cue.pause()
    cue.currentTime=0
  }
  addEventListener('tulipcode:mute-activation',silence)
  let cutTime=null
  let caption=null
  function endCut(){
    if(caption && caption.button.isConnected && !caption.button.title) {
      caption.button.title=caption.title
    }
    root.removeAttribute('data-tc-cut')
    caption=null
    cutTime=null
  }
  let control=null, mark=null, layer=null, screen=null, glyphs=null, texture=null
  let target=0, t=0, frame=0, lastTime=0, scene=null, light=false
  let initialized=false, layoutDirty=true
  let obscured=false
  const visibility=new IntersectionObserver(entries=>{
    const entry=entries.at(-1)
    if(entry.target!==layer)return
    obscured=!entry.isIntersecting
    if(obscured){
      pauseFlow()
      silence()
      // Never resume the cinematic in the middle when a picker closes.
      if(cutTime!==null || t!==target){endCut();t=target;schedule()}
    }else startFlow()
  })
  const sizeWatcher=new ResizeObserver(()=>relayout())
  function relayout(){
    pauseFlow()
    layoutDirty=true
    if(t>0 || target) schedule()
  }
  function mount(){
    if(!layer) {
      layer=document.createElement('div')
      layer.className='tc-fracture'
      layer.setAttribute('aria-hidden','true')
      layer.inert=true
      screen=surface(1,1)
      layer.append(screen)
      document.body.append(layer)
      visibility.observe(layer)
    }
    if(mark && !glyphs){
      glyphs=surface(468,84,2)
      glyphs.className='tc-etch'
      glyphs.setAttribute('aria-hidden','true')
      mark.append(glyphs)
    }
  }
  function dispose(){
    pauseFlow()
    visibility.disconnect()
    obscured=false
    layer?.remove()
    glyphs?.remove()
    layer=screen=glyphs=texture=scene=null
    layoutDirty=true
    root.removeAttribute('data-tc-charged')
  }
  function measure(){
    const w=innerWidth, h=innerHeight
    if(!w||!h) return false
    const dpr=Math.min(devicePixelRatio||1,Math.sqrt(3000000/(w*h)))
    screen.width=Math.round(w*dpr)
    screen.height=Math.round(h*dpr)
    screen.getContext('2d').scale(dpr,dpr)
    const box=mark?.getBoundingClientRect()
    const b=control?.getBoundingClientRect()
    scene=makeScene(w,h,box?.width?box:null,b?.width?b:{left:w*.5,top:h*.65,width:0,height:0})
    light=root.dataset.arcodeAppearance==='light'||getComputedStyle(root).colorScheme==='light'
    if(mark && (!texture||texture.isLight!==light)){
      texture=etch(light)
      texture.isLight=light
    }
    layoutDirty=false
    return true
  }
  function draw(){
    if(!t){ dispose();return }
    mount()
    if((layoutDirty || !scene)&&!measure()) return
    const quiet=reduced()
    layer.classList.toggle('tc-session',!scene.mark && t===1)
    layer.classList.toggle('tc-settled',t===1)
    const shock=glow(.16,.265,.66,t)
    const edge=glow(.15,.435,.97,t)
    layer.style.setProperty('--tc-blur',String((quiet?0:.13*smooth(.26,.72,t)+edge*.85).toFixed(3)))
    layer.style.setProperty('--tc-protect',String((.74*smooth(.6,1,t)).toFixed(3)))
    if(glyphs&&texture) {
      const g=glyphs.getContext('2d')
      g.clearRect(0,0,468,84)
      const amount=smooth(.174,.548,t)
      if(amount>0){
        g.drawImage(texture,0,0,468,84)
        if(amount<1){
          const mask=g.createRadialGradient(234,48,0,234,48,270)
          mask.addColorStop(0,'black')
          mask.addColorStop(amount*.91,'black')
          mask.addColorStop(Math.min(1,amount*.91+.09),'transparent')
          g.globalCompositeOperation='destination-in'
          g.fillStyle=mask
          g.fillRect(0,0,468,84)
          g.globalCompositeOperation='source-over'
        }
      }
      glyphs.style.opacity=String((quiet?.65:.87)+.13*shock)
      glyphs.style.transform=shock>0?'translate('+(.85*shock*Math.sin(t*207))+'px,'+(.7*shock*Math.cos(t*168))+'px)':''
    }
    const ink=screen.getContext('2d')
    paint(ink,scene,t,light,quiet)
    if(cutTime!==null && !quiet)cutin.play(ink,scene,cutTime)
  }
  function tick(now){
    frame=0
    if(document.hidden || reduced()){t=target;endCut()}
    if(t!==target){
      const dt=lastTime?Math.min(90,now-lastTime):12
      if(cutTime!==null){
        cutTime+=dt
        // Hold the editor's charge while the hand reaches out. The rim
        // starts conducting as the release reaches the corners.
        t=clamp((Math.min(cutTime,280)+Math.max(0,cutTime-280-holdMs))/2060)
        if(cutTime>=cutin.duration)endCut()
      }else t=clamp(t+(target ? dt/2060 : -dt/1510))
    }
    lastTime=now
    draw()
    if(t!==target) schedule()
    else {lastTime=0;startFlow()}
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(tick)}
  function commit(on){
    const next=Number(on)
    if(initialized && next===target)return
    if(!on) silence()
    if(on && initialized && performance.now()<requestedUntil && !document.hidden){
      let sound=true
      try{sound=localStorage.getItem('tulipcode:activation-sound')!=='off'}catch{}
      if(sound){cue.currentTime=0;cue.play().catch(()=>{})}
    }
    requestedUntil=0
    pauseFlow()
    if(cutTime!==null)endCut()
    if(initialized && on && t===0 && !reduced() && !document.hidden && cutin?.ready()){
      cutTime=0
      root.setAttribute('data-tc-cut','')
      // Native hover text would otherwise hang over the character's face.
      if(control?.title){
        caption={button:control,title:control.title}
        control.title=''
      }
    }
    // Hydrating a saved preference is not an activation.
    if(!initialized || reduced() || document.hidden)t=next
    initialized=true
    target=next
    root.toggleAttribute('data-tc-charged',on)
    if(target||t) schedule()
    else dispose()
  }
  const status=new MutationObserver(readControl)
  function readControl(){
    if(!control?.isConnected || control.disabled) return
    const pressed=control.getAttribute('aria-pressed')
    if(pressed==='true'||pressed==='false')commit(pressed==='true')
  }
  function scan(){
    const next=document.querySelector(controlSelector)
    const wordmark=document.querySelector(markSelector)
    if(next!==control){
      status.disconnect()
      if(control)sizeWatcher.unobserve(control)
      control=next
      if(control){
        status.observe(control,{attributes:true,attributeFilter:['disabled','aria-pressed']})
        sizeWatcher.observe(control)
      }
      readControl()
      relayout()
    }
    if(wordmark!==mark){
      if(mark)sizeWatcher.unobserve(mark)
      glyphs?.remove()
      glyphs=null
      mark=wordmark
      if(mark)sizeWatcher.observe(mark)
      relayout()
    }
  }
  // Solid remounts the composer between draft and session views.
  // Ignore unrelated DOM churn (streaming output, cursor effects).
  const query=controlSelector+','+markSelector
  const tree=new MutationObserver(records=>{
    if((control&&!control.isConnected)||(mark&&!mark.isConnected))return scan()
    if(control&&mark)return
    for(const rec of records) for(const el of rec.addedNodes){
      if(el.nodeType===1 && (el.matches(query)||el.querySelector(query)))return scan()
    }
  })
  tree.observe(document.body,{childList:true,subtree:true})
  new MutationObserver(relayout).observe(root,{attributes:true,attributeFilter:['data-arcode-appearance','data-arcode-theme','data-color-scheme']})
  addEventListener('resize',relayout)
  addEventListener('arcode:effects-changed',e=>{allowMotion=e.detail?.motion!==false;relayout()})
  osMotion.addEventListener('change',relayout)
  window.addEventListener('blur',pauseFlow)
  window.addEventListener('focus',startFlow)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){t=target;lastTime=0;endCut();pauseFlow();silence()}
    if(layer||target)schedule()
  })
  scan()
})()
