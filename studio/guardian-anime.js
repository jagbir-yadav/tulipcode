/* The Night Gardener. Three locally bundled cels plus animated light,
   projected fragments, a moving ink matte and a two-piece sword cut.
   Coordinates inside each shot are in the artwork's 1881 x 836 space. */
const tulipGuardian=(()=>{
  'use strict'
  const frames=['draw','gaze','strike'].map(name=>{
    const image=new Image()
    image.decoding='async'
    image.src=new URL('./guardian-'+name+'.png',document.currentScript.src).href
    return image
  })
  let loaded=false
  Promise.all(frames.map(img=>img.decode())).then(()=>{loaded=true}).catch(()=>{})
  const limit=n=>Math.min(1,Math.max(0,n))
  const ease=(a,b,t)=>{const u=limit((t-a)/(b-a));return u*u*(3-2*u)}
  const peak=(a,b,c,t)=>ease(a,b,t)*(1-ease(b,c,t))
  const decay=t=>1-(1-limit(t))**3
  let seed=298812
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const embers=Array.from({length:102},()=>({
    x:random()*2530,y:random()*1210,z:.23+random()**2*1.55,phase:random()*6.28
  }))
  const strokes=Array.from({length:63},()=>({
    x:random()*2440,y:random()*1350,r:.15+random()**3,len:50+random()*545
  }))
  // A slash with a tapered point and a softer penumbra on its trailing side.
  function edge(g,x1,y1,x2,y2,size,color,alpha){
    if(alpha<.001)return
    const dx=x2-x1, dy=y2-y1, k=size/(Math.hypot(dx,dy)||1)
    g.globalAlpha=limit(alpha);g.fillStyle=color
    g.beginPath()
    g.moveTo(x1,y1)
    g.lineTo(x1+dx*.57-dy*k,y1+dy*.57+dx*k)
    g.lineTo(x2,y2)
    g.lineTo(x1+dx*.33+dy*k*.42,y1+dy*.33-dx*k*.42)
    g.fill()
  }
  function glow(g,x,y,w,h,color,a,tilt=0){
    if(a<=0)return
    g.save()
    g.globalAlpha=limit(a)
    g.translate(x,y);g.rotate(tilt);g.scale(w,h)
    const grd=g.createRadialGradient(0,0,0,0,0,1)
    grd.addColorStop(0,color);grd.addColorStop(.44,color+'65');grd.addColorStop(1,color+'00')
    g.fillStyle=grd;g.fillRect(-1,-1,2,2);g.restore()
  }
  function wind(g,t,speed){
    // Nearer embers cross faster and fall away from the blade's path.
    for(const p of embers){
      const a=p.phase, depth=p.z, life=.52+.48*Math.sin(t*6+a)
      const x=((p.x+(t*154+speed*503)*depth)%2530)-340
      const y=(p.y+2420-(t*100+speed*90)*depth)%1210-180+Math.sin(a+t*4)*13
      const len=(2+speed*35+p.z*4)*depth
      edge(g,x,y,x+len,y-len*(.35+.16*Math.sin(a+t)),depth*1.23,
        depth>1.1?'#d6ffb5':'#48ff96',life*.77)
    }
  }
  function speedLines(g,t,amount){
    if(amount<=0)return
    for(const s of strokes){
      const x=(s.x+t*(500+6200*s.r))%2440-530
      const y=s.y-280-.28*(x-850)
      const len=s.len*(.6+amount)
      edge(g,x,y,x+len,y-.28*len,1.6*s.r,'#a4ffce',amount*.53)
    }
  }
  function gaze(g,t){
    const ignite=decay((t-928)/210)
    const flare=peak(990,1160,1480,t)
    // The black upper guards slide up from the inner corners.
    for(const side of [-1,1]){
      g.save()
      g.translate(944,429)
      g.scale(side,1)
      g.fillStyle='#060809'
      g.beginPath()
      g.moveTo(50,3);g.lineTo(249,-80);g.lineTo(249,-110)
      g.lineTo(140,-52);g.closePath()
      g.globalAlpha=1-ignite
      g.fill()
      g.globalCompositeOperation='lighter'
      glow(g,137,-33,191,55,'#28ff63',.36*ignite+.36*flare,-.32)
      glow(g,137,-33,75,12,'#adffb1',flare*.79,-.32)
      const tip=65+ignite*176
      edge(g,62,0,tip,-(tip-62)*.42,3.5,'#f4fff1',.92*ignite)
      edge(g,128,-31,900,-105,1.7,'#7fff98',flare*.86)
      edge(g,135,-30,630,-72,8,'#55fe95',flare*.23)
      g.restore()
    }
  }
  function shot(g,index,t){
    g.save()
    g.globalAlpha=1
    g.drawImage(frames[index],0,0,1881,836)
    if(index===1)gaze(g,t)
    g.globalCompositeOperation='lighter'
    if(index===0){
      const f=ease(358,875,t)
      const x=446+1387*f,y=792-639*f+Math.sin(f*Math.PI)*48
      const shine=peak(345,650,932,t)
      glow(g,x,y,219,31,'#64ff85',shine*.85,-.46)
      glow(g,x,y,14,86,'#baffc0',shine*.79,.31)
      glow(g,940,251,136,24,'#0aff93',ease(665,910,t)*.4)
      const thunder=peak(390,521,680,t)
      glow(g,355,139,312,204,'#64ff98',thunder*.42)
      glow(g,1510,141,449,198,'#31ff82',thunder*.33)
    }
    if(index===2){
      const sweep=ease(1430,1830,t)
      const x=464+sweep*1450
      glow(g,x,617-(x-464)*.29,503,62,'#57ff9b',.81,-.28)
      edge(g,472,612,x,612-(x-472)*.29,33,'#aeffca',.64)
    }
    const speed=peak(765,923,1070,t)+peak(1345,1495,1930,t)
    wind(g,t*.001, ease(300,910,t)*.38+ease(1365,1860,t)*.75)
    speedLines(g,t*.001,speed)
    g.restore()
  }

  function play(g,scene,t){
    if(!loaded || t<138 || t>=2100)return
    const {w,h,cx,cy}=scene
    const index=t<916?0:t<1450?1:2
    const open=decay((t-155)/345)
    const close=ease(1780,2090,t)
    const light=peak(135,257,505,t)+peak(1735,1850,2100,t)
    const cut=peak(818,914,1005,t)+peak(1360,1450,1540,t)
    const height=Math.min(h*.84,Math.max(h*.49,w/2.25))
    const center=h*.497+(cy-h*.497)*close
    const angle=-.285
    g.save()
    g.globalAlpha=ease(145,347,t)*(1-close)*.94
    g.fillStyle='#010406'
    g.fillRect(0,0,w,h)
    // A diagonal cut opens just wide enough for the eyes, then the world.
    const top=center-open*height*.5,bottom=center+open*height*.5
    const skew=Math.min(w*.133,h*.18)*(1-open)
    g.save()
    g.beginPath()
    g.moveTo(0,top+skew);g.lineTo(w,top-skew)
    g.lineTo(w,bottom-skew);g.lineTo(0,bottom+skew);g.closePath()
    g.clip()
    const scale=Math.max(w/1881,height/836)
    const push=index===0?1.09-.087*decay((t-180)/540)+.066*ease(690,920,t):
        index===1?1.28+.15*decay((t-916)/550)+.47*ease(1280,1450,t):
        1.22-.215*decay((t-1450)/288)
    const zoom=scale*push
    const shake=peak(1440,1465,1610,t)*Math.min(h*.006,6)
    const offsetX=index===2?Math.min(0,w*.5-zoom*940)*.8:0
    const drift=index===0?46*(1-ease(200,650,t)):index===1?22:0
    function pose(){
      g.translate(w*.5+offsetX+Math.cos(t*.091)*shake,
        center+drift*zoom+Math.sin(t*.115)*shake)
      g.scale(zoom,zoom);g.translate(-940,-418)
      shot(g,index,t)
    }
    if(close>0){
      // The final blade splits the shot into two separate panes, sliding
      // off opposite edges to uncover the exact wordmark strike point.
      const reach=w+h
      for(const side of [-1,1]){
        g.save()
        g.translate(cx,center)
        g.rotate(angle)
        g.beginPath()
        g.rect(-reach,side*close*reach*.45,2*reach,side*reach)
        g.clip()
        g.translate(-side*close*w*.23,side*close*reach*.45)
        g.rotate(-angle)
        g.translate(-cx,-center)
        pose()
        g.restore()
      }
    }else pose()
    g.restore()
    if(light>0||cut>0){
      g.globalCompositeOperation='lighter'
      const beam=light+cut
      const tilt=t<500?-2*skew/w:angle
      const y0=center-cx*tilt,y1=center+(w-cx)*tilt
      edge(g,0,y0,w,y1,1+Math.pow(beam,4)*8,'#d4ffe9',beam)
      edge(g,0,y0+7,w,y1+7,2,'#33ff95',beam*.67)
      glow(g,cx,center,w*.68,h*.059,'#15ff72',beam*.71,tilt)
      speedLines(g,t*.001,beam*.68)
    }
    g.restore()
  }
  return {play,ready:()=>loaded}
})()
