/* The fist of Doom. Draw the cels at the display's sample density, including
   the 3840 x 2160 master. All shot coordinates are in a 1920 x 1080 gate. */
const tulipGuardian = (() => {
  'use strict'
  const sky=new Image()
  sky.src=new URL('storm.png',document.currentScript.src)
  let loaded=false
  sky.decode().then(()=>{loaded=true}).catch(()=>{})
  const sat=x=>Math.max(0,Math.min(1,x))
  const ease=(a,b,t)=>{const f=sat((t-a)/(b-a));return f*f*(3-2*f)}
  const peak=(a,b,c,t)=>ease(a,b,t)*(1-ease(b,c,t))
  const mix=(a,b,t)=>a+(b-a)*t
  const {sin,cos,PI}=Math
  const tau=PI*2, ink='#020509'
  let seed=6047
  function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  const paths=new Map()
  let g
  function outline(d){
    if(!paths.has(d))paths.set(d,new Path2D(d))
    return paths.get(d)
  }
  function fill(c,d,s=0,line=ink){
    const p=typeof d==='string'?outline(d):d
    g.fillStyle=c;g.fill(p)
    if(s){g.lineWidth=s;g.strokeStyle=line;g.stroke(p)}
  }
  function draw(c,d,s=1){
    g.strokeStyle=c;g.lineWidth=s
    g.stroke(typeof d==='string'?outline(d):d)
  }
  function ramp(x,y,u,v,...stops){
    const r=g.createLinearGradient(x,y,u,v)
    stops.forEach((c,i)=>r.addColorStop(i/(stops.length-1),c))
    return r
  }
  function glow(x,y,w,h,c,a=1,angle=0){
    if(a<.002||w<=0||h<=0)return
    g.save()
    g.translate(x,y);g.rotate(angle);g.scale(w,h)
    const r=g.createRadialGradient(0,0,0,0,0,1)
    r.addColorStop(0,c);r.addColorStop(.34,c+'80');r.addColorStop(1,c+'00')
    g.globalAlpha*=sat(a);g.fillStyle=r;g.fillRect(-1,-1,2,2);g.restore()
  }
  function edge(x,y,u,v,w,c){
    const k=w/(Math.hypot(u-x,v-y)||1),dx=(v-y)*k,dy=(x-u)*k
    g.beginPath();g.moveTo(x,y);g.lineTo(x*.59+u*.41+dx,y*.59+v*.41+dy)
    g.lineTo(u,v);g.lineTo(x*.35+u*.65-dx*.46,y*.35+v*.65-dy*.46)
    g.fillStyle=c;g.fill()
  }
  function pin(x,y,r,lit='#efffff'){
    g.save();g.translate(x,y);g.scale(r,r)
    fill(ink,'M-1 -.44 L-.4 -1 1 -.74 1.2 .53 .36 1.22 -.74 1Z')
    fill('#576666','M-.77 -.58 L.31 -.79 .85 -.38 .59 .51 -.53 .66Z')
    fill(lit,'M-.72 -.6 L.25 -.81 .58 -.5 -.7 .1Z')
    fill('#142926','M-.37 .3 L.85 -.31 .44 .59 -.59 .6Z')
    g.restore()
  }

  // Separate planes of the iron mask. The reflected light on either cheek
  // differs because the source is below the face, on the viewer's left.
  function mask(t,power,hit){
    const flare=peak(330,502,860,t)+hit*.74
    const ignite=ease(302,505,t)
    g.save()
    g.translate(-25,16-17*ignite)
    g.rotate(-.065+.04*ease(1300,2210,t)-.046*hit)
    g.scale(.97,.94+.045*ignite)
    fill(ink,'M-181 -105 Q-136 -196 0 -197 Q165 -173 183 -93 L174 64 121 201 42 276 -44 276 -131 191 -175 59Z',10)
    for(const side of [-1,1]){
      const left=side<0
      g.save();g.scale(side,1)
      const pale=left?'#e2fff0':'#accac1', steel=left?'#778b89':'#4f6668'
      const dark=left?'#263d40':'#192328',reflect=left?'#88ffbb':'#3eb190'
      fill(ramp(36,-120,100,8,'#0a1415','#223333',steel,dark),
        'M-2 -189 Q103 -197 169 -127 L179 -46 154 61 108 149 58 200 -2 185Z')
      // Brow ridge, temples and deep eye recess.
      fill('#080f14','M-1 -31 L46 -54 134 -131 165 -135 180 -58 164 32 102 78 48 66 4 29Z')
      fill(ramp(16,0,157,-80,dark,steel,pale,steel),
        'M2 -23 L46 -36 130 -97 162 -108 164 -72 140 -61 61 -19 29 10 0 9Z',4)
      fill(pale,'M11 -21 L52 -42 132 -98 154 -104 103 -76 72 -50 40 -29Z')
      fill(dark,'M43 -21 L145 -88 159 -101 146 -75 72 -39 33 -2Z')
      fill('#03080c','M-2 -87 L51 -132 40 -114 91 -151 10 -59 68 -97 -3 -25Z')
      fill('#0a1116','M127 -107 L170 -146 176 -72 152 -58Z')
      fill(steel,'M146 -112 L160 -129 169 -81 160 -87Z')
      draw('#000709','M8 -30 L72 -75 112 -121 M32 -53 L73 -90 M76 -65 L109 -91 M119 -81 L137 -94',1.7)
      fill('#000306','M33 12 L68 -19 148 -51 138 -3 112 18 72 34 46 27Z')
      // Cheek and jaw plates with black cutouts like the supplied mask.
      fill(ramp(73,95,163,38,steel,pale,steel,'#09141a'),
        'M41 46 L96 29 147 3 156 -50 178 -67 181 -12 174 54 145 73 115 59 73 87Z',4)
      fill(pale,'M45 46 L89 33 143 4 115 29 146 17 78 57Z')
      fill(dark,'M163 -34 L163 19 122 46 102 45 137 26 96 39 141 14Z')
      fill(ink,'M46 51 L90 61 125 48 142 64 112 89 88 101 71 142 51 116Z')
      fill(dark,'M77 69 L106 63 114 73 94 78 70 126Z')
      fill(ramp(80,148,161,178,dark,steel,'#061316'),
        'M152 57 L174 43 151 141 113 205 65 242 78 194 101 120Z',5)
      fill(pale,'M151 65 L164 53 149 101 137 126 143 98 116 147Z')
      fill('#051014','M161 80 L134 158 102 192 133 140Z')
      fill(ramp(42,134,119,195,pale,steel,steel,'#0c2021'),
        'M31 52 L52 58 72 86 77 126 103 158 114 208 64 249 38 244 39 198 73 171 57 148 24 133Z',4)
      fill(dark,'M57 74 L68 85 73 132 96 160 100 184 77 169 64 138Z')
      fill('#071215','M73 183 L89 175 100 192 72 225 59 234Z')
      fill(pale,'M87 181 L94 194 76 210 86 192Z M43 55 L54 64 60 100Z')
      fill(ramp(0,199,62,260,'#475d5d','#152c30',steel),
        'M-2 188 L52 190 67 207 59 243 32 268 -2 268Z')
      fill(ink,'M2 205 L54 196 63 209 52 216 12 213 40 212Z')
      fill(pale,'M14 198 L57 191 62 198 47 197Z M44 229 L55 221 48 243 23 263 38 240Z')
      // Vent grille in the lower face.
      fill('#030609','M-1 145 L49 144 70 156 73 177 49 192 -1 190Z',3)
      fill(steel,'M-1 182 L47 180 72 171 63 184 40 189 -1 188Z')
      for(let i=0;i<4;i++){
        const x=6+i*13
        edge(x,151,x-1,177,3.2,steel);edge(x-2,152,x-3,171,.83,pale)
      }
      edge(64,164,52,154,2.1,pale)
      draw(ink,'M89 48 L132 27 M97 48 L128 34 M113 52 L134 41 M66 119 L66 104 M114 182 L144 127 M124 170 L148 117 M73 212 L72 230 M79 219 L74 231 M140 -70 L145 -96',1.5)
      for(const [x,y,r] of [[138,-73,6],[159,-14,5],[135,44,4],[96,165,5],[47,206,4],[52,47,3]])pin(x,y,r,pale)
      g.save();g.globalAlpha=power
      fill(reflect,'M175 45 L149 141 126 177 143 135Z M147 16 L103 48 77 54 129 24Z M115 205 L59 253 72 236Z M43 262 L58 237 53 251Z M2 188 L52 186 32 190Z')
      g.restore()
      fill('#05231b','M39 11 L77 -12 140 -40 116 -1 76 19 49 23Z')
      g.save()
      g.globalCompositeOperation='lighter'
      const bright=ignite*(.65+.25*power)+.15*flare
      glow(90,-3,137,62,'#00fc63',.45*bright+.39*flare,-.34)
      glow(88,-5,84,23,'#37ff54',bright,-.38)
      g.globalAlpha=ignite
      fill('#3bff73','M42 11 L133 -32 115 -1 77 15 55 18Z')
      fill('#f7ffcf','M48 10 L124 -25 102 -2 69 12Z')
      edge(42,13,170,-49,1.8,'#ceff94')
      g.restore()
      g.restore()
    }
    fill(ramp(-45,10,45,0,'#26393b','#cae3cf','#3e5d5b','#0a1419'),
      'M-46 23 L-28 4 29 4 44 24 36 102 1 144 -37 103Z',5)
    fill('#092027','M0 17 L28 10 21 96 0 138Z')
    fill('#dbffef','M-35 17 L-18 11 -27 91 -30 65Z M-29 13 L-20 8 22 9 3 14Z')
    fill('#6e8c88','M6 23 L23 16 16 72 1 124Z')
    fill('#0a171d','M-46 27 L-34 26 -35 91 -22 117 -40 104Z')
    draw('#011112','M-16 26 L-22 80 M-12 35 L-19 65 M29 47 L27 74',1.3)
    g.save();g.globalCompositeOperation='lighter'
    glow(-99,124,160,237,'#00f270',power*.35,-.54)
    glow(-56,101,101,180,'#8fffb2',hit*.5)
    glow(0,-4,637,3,'#8fff9f',flare*.87,-.012)
    glow(-91,0,205,11,'#48ff92',flare*.67)
    g.restore()
    g.restore()
  }

  function hood(t,power,hit){
    g.save()
    g.translate(1190,368+32*(1-ease(230,820,t))+11*hit)
    g.rotate(-.04+.045*ease(850,1820,t)+.046*peak(2360,2500,2720,t))
    fill('#010606','M-423 271 Q-302 67 -287 -86 Q-255 -282 -82 -326 Q132 -378 242 -171 L307 27 414 257 196 322 33 363 -210 340Z',12)
    mask(t,power,hit)
    // Unequal lengths and lit edges on the two folds of the hood.
    const fabric=ramp(-319,-201,204,250,'#80bb74','#196444','#053027','#031716','#0d3327')
    fill(fabric,'M-520 218 Q-381 134 -350 53 Q-334 -31 -299 -107 C-255 -237 -173 -307 -77 -339 Q-20 -362 61 -330 Q229 -275 268 -119 L306 12 Q343 121 407 166 L496 211 405 252 464 283 Q286 337 48 339 L199 273 218 222 183 256 112 286 Q202 220 210 154 L241 178 193 65 185 -62 Q105 -180 -8 -212 Q-141 -180 -214 -56 L-236 58 -290 185 -225 141 -207 204 -107 289 -274 214 -218 293 -324 251 -307 307 -462 249Z',8)
    fill('#070f10','M-7 -212 Q-156 -166 -214 -56 L-236 58 -289 185 -183 58 -168 -44 -133 -79 -152 -54 -170 32 -137 -35 -99 -81 -86 -127 6 -184 113 -123 185 -41 180 29 203 143 224 92 205 -75 89 -191Z')
    fill('#010a0b','M-331 77 Q-182 -245 -5 -237 Q-115 -187 -177 -76 L-150 -99 -204 -29 -222 66 -288 177 -226 23 -305 121 -254 1Z')
    fill('#132f24','M-179 -89 Q-131 -171 -8 -211 L-126 -153 -206 -38Z')
    fill('#76b88c','M-314 -68 Q-218 -291 -55 -340 Q58 -370 161 -265 Q75 -329 -12 -327 L-134 -270 -99 -298 -198 -206 -176 -248Z')
    fill('#52a371','M-382 135 Q-327 -31 -274 -144 L-208 -210 -288 -102 -258 -126 -310 -23 -252 -88 -309 17 -298 -3Z')
    fill('#153e2a','M-293 -66 Q-134 -283 7 -272 L-74 -242 -59 -260 -170 -176 -144 -207 -230 -115 -205 -159Z')
    fill('#031513','M-250 -153 L-180 -206 -119 -281 -144 -234 -73 -304 47 -300 -23 -297 -92 -272 -126 -237 -109 -259Z')
    fill('#09211a','M56 -316 Q225 -257 264 -109 L271 -72 204 -187 227 -122 125 -243 156 -197 40 -272 121 -245Z')
    fill('#235739','M190 -224 Q244 -194 287 -24 L226 -166 238 -113Z')
    fill('#010b0d','M-29 -229 Q108 -235 247 26 L198 -30 198 48 118 -120 55 -172Z')
    fill('#0b1918','M91 -231 Q246 -115 281 88 L234 -10 284 155 232 112 274 217 189 267 306 242 242 288 417 231 376 204 278 207 328 181 277 70 316 117 237 -79Z')
    fill('#23583c','M291 10 Q354 168 437 181 L397 203 312 172 395 186 331 153Z')
    fill('#020d0c','M-489 208 Q-305 146 -233 20 L-281 144 -200 82 -261 183 -386 194 -282 215 -187 243 -211 276 -349 224 -313 273Z')
    fill('#176841','M-471 194 L-315 126 -401 178 -312 157 -407 207 -334 221Z')
    fill('#051a14','M-230 132 L-191 60 -173 199 -132 251 -185 201 -213 153 -282 192Z')
    fill('#112e26','M-182 141 Q-118 305 114 264 L-44 309 -153 273 -81 313 121 287 221 238 169 285 276 246 Q114 385 -202 298 L-321 243 -128 283Z',5)
    fill('#031211','M-227 268 L-51 304 58 285 133 293 244 251 131 315 -55 329Z M-197 199 L-145 268 -199 237Z')
    fill('#275840','M-255 267 Q-72 336 108 308 L-11 331 -129 318Z M-264 217 L-193 177 -213 199Z')
    draw('#020e0d','M-329 36 Q-281 -109 -130 -228 M-288 31 Q-253 -53 -196 -122 M-333 116 Q-259 9 -256 -23 M-207 -205 L-116 -290 M-197 -224 L-146 -281 M176 -207 Q249 -123 255 -74 M124 -233 L211 -152 M252 -89 L315 108 M318 138 L333 157 M240 263 L380 213 M-387 190 L-337 168 M-329 203 L-275 199',2.5)
    for(let i=0;i<17;i++){
      const x=-288+i*5
      edge(x,-36-i*6,x+25+i*1.2,-81-i*5,1+(i%4)*.31,'#001511aa')
    }
    fill('#c8f4bb','M-344 39 Q-273 -222 -133 -300 L-216 -225 -222 -207 -268 -159 -251 -175 -300 -89 -285 -106Z M-147 -293 Q-65 -355 9 -343 L-72 -324 -52 -333Z')
    g.save();g.globalAlpha=.25+.71*power
    fill('#6dff94','M-412 147 L-344 40 -348 64 -303 6 -344 95Z M-314 102 L-238 -15 -268 44Z M-383 169 L-270 126 -317 151Z M-239 218 L-174 267 -224 247Z M-210 8 L-180 -71 -182 -37Z M-206 130 L-193 103 -180 167Z')
    edge(-193,-78,-106,-155,2,'#b1ffb6')
    edge(-436,194,-315,136,4,'#90ffa9')
    g.restore();g.restore()
  }
  function clasp(x,y,a){
    g.save();g.translate(x,y);g.rotate(a);g.scale(.87,1)
    fill(ramp(-60,-83,73,62,'#e0d589','#80572a','#161508','#67502d'),
      'M-95 0 A95 95 0 1 1 95 0 A95 95 0 1 1 -95 0',9)
    fill(ramp(-60,-51,45,88,'#7b5421','#eec576','#66411b','#1c1811'),
      'M-82 0 A82 82 0 1 1 82 0 A82 82 0 1 1 -82 0',4)
    fill(ramp(-30,-45,36,61,'#201a10','#876033','#443019','#201608'),
      'M-65 0 A65 65 0 1 1 65 0 A65 65 0 1 1 -65 0',3)
    fill('#ffe5a0','M-90 -13 Q-78 -89 -4 -92 L-37 -81 -67 -61Z M-74 18 Q-41 81 20 78 L-12 82 -51 63Z')
    fill('#b79a57','M-49 -12 L-21 -42 6 -49 -25 -22 -47 9Z')
    for(let i=0;i<12;i++){g.rotate(PI/6);pin(0,73,4,'#ffd885')}
    g.restore()
  }
  function mantle(t,power,hit){
    g.save()
    g.translate(1190,700+8*sin(t*.003)+9*hit)
    const wind=sin(t*.004)*35-67*hit
    const cloth=ramp(-400,20,736,380,'#145f42','#0d4431','#001211','#053825','#010807')
    fill(cloth,'M-950 670 L-800 248 -749 188 Q-716 1 -528 -122 L-234 -222 263 -191 495 -134 Q725 -103 841 209 L1258 608Z',12)
    g.save();g.translate(523,-107);g.rotate(wind*.0016)
    fill('#042319','M0 0 C260 10 312 241 592 115 L465 217 Q734 129 802 -73 L844 539 -11 419Z',8)
    fill('#195838','M125 57 Q290 188 495 155 L302 222 558 144 371 229 229 244Z')
    fill('#020906','M72 111 Q267 318 640 188 L463 266 672 215 412 311 580 286 200 374Z')
    g.restore()
    // Segmented gunmetal spaulders, surcoat and breastplate.
    for(const side of [-1,1]){
      g.save();g.scale(side,1)
      fill(ramp(466,-112,724,162,'#798d83','#304441','#081017','#354a49','#031313'),
        'M398 -105 Q646 -197 764 168 L705 158 718 234 680 226 709 312 505 393 389 218Z',10)
      fill('#051315','M545 -83 L638 -7 581 -42 704 95 664 49 752 153 626 132 657 112 568 34 583 106 482 34Z')
      fill('#99bcb3','M519 -111 Q648 -111 714 55 L651 -27 675 11 600 -69Z M722 88 L744 154 701 135Z')
      fill(cloth,'M527 -97 C530 25 622 92 746 193 L617 162 781 436 250 534 362 92Z',6)
      fill('#030c0c','M520 31 L652 162 603 129 661 259 546 111 612 254 715 441 434 470 491 168 449 233 470 36Z')
      fill('#176643','M539 49 L622 110 682 155 592 117 634 196Z M381 451 L456 118 481 87 428 316Z')
      fill('#031114','M-2 36 L359 -5 431 60 346 581 -3 564Z')
      for(let i=0;i<5;i++){
        g.save();g.translate(0,90+i*92);g.scale(1-i*.035,1)
        fill(ramp(70,0,88,116,'#47584a','#0d2b22','#030e0d','#071713'),
          'M-4 14 L257 -24 349 -59 395 -41 373 24 301 52 -3 101Z',6)
        fill('#081415','M12 17 L257 -11 356 -43 270 -4 47 25Z M17 33 L210 7 68 43 288 4 154 51 19 76Z')
        edge(1,16,258,-24,2,'#72a685');pin(317,-9,7)
        g.restore()
      }
      fill('#051e16','M-3 -128 L336 -197 508 -107 397 139 308 99 358 24 127 71 -5 59Z')
      fill('#135136','M8 32 L335 -104 199 -23 359 -70 267 -32 399 -63 206 16Z')
      fill('#010c0b','M-10 7 L314 -134 164 -41 377 -99 172 -38 374 -66 93 22Z')
      g.restore()
    }
    for(let i=-14;i<=14;i++){
      g.save()
      const k=i/14
      g.translate(k*386,114-k*k*130)
      g.rotate(-k*.62)
      if(i%2===0)g.scale(1,.53)
      draw(ink,'M-11 -11 H13 Q32 -11 32 0 T14 11 H-13 Q-31 11 -31 0 T-11 -11Z',13)
      draw('#a48045','M-11 -11 H13 Q32 -11 32 0 T14 11 H-13 Q-31 11 -31 0 T-11 -11Z',6)
      edge(-32,3,-16,-13,2.5,'#ffe0a1');edge(-14,10,6,10,2,'#f8efb6')
      g.restore()
    }
    clasp(-395,-30,-.36);clasp(400,-50,.38)
    g.restore()
    hood(t,power,hit)
  }



  // Palm-facing right gauntlet. Each digit is a three-link kinematic chain.
  // Flexion happens in depth, so the middle and terminal phalanges turn over
  // and overlap their own knuckles when the ball is crushed.
  const fingers=[
    [-137,33,  77,-.58,[111,76,66]],
    [-56,-6,   89,-.25,[137,99,78]],
    [34,-29,   94, .09,[147,103,88]],
    [126,-4,   91, .42,[133,91,78]]
  ]
  function project(x,y,z){
    const d=1590/(1590-z)
    return {x:x*d,y:y*d,d,z}
  }
  function digit(i,grip,fist){
    const [x0,y0,w,yaw,lens]=fingers[i]
    const joints=[project(x0,y0,0)]
    let x=x0,y=y0,z=0
    for(let j=0;j<3;j++){
      const open=[.05,.17,.34][j], cup=[.25,.68,1.05][j]
      const pitch=mix(mix(open,cup,grip),[1.37,2.96,3.98][j]+(i-1)*.031,fist)
      const a=yaw*(1-.38*grip-.54*fist)-.04*fist
      const len=lens[j]
      x+=len*(sin(a)*cos(pitch)-.12*grip*(i-1.5)*j*.36*(1-fist))
      y-=len*cos(a)*cos(pitch)
      z+=len*sin(pitch)
      joints.push(project(x,y,z))
    }
    return [0,1,2].map(j=>({start:joints[j],end:joints[j+1],r:w*(.53-.026*j),j,i}))
  }
  function thumb(grip,f){
    // Opposition brings the thumb across the bent index and middle fingers.
    const base=project(126,164,46)
    const mid=project(mix(233,124,f),mix(89,125,f),mix(74,209,f))
    const top=project(mix(277-27*grip,42,f),mix(-14+32*grip,73,f),mix(95+grip*40,265,f))
    const end=project(mix(298-grip*94,-42,f),mix(-116+47*grip,18,f),mix(96+grip*117,244,f))
    return [{start:base,end:mid,r:65,i:4,j:0},{start:mid,end:top,r:58,i:4,j:1},{start:top,end,r:51,i:4,j:2}]
  }
  function plate({start:a,end:b,r,j,i},power){
    const w=r*(a.d+b.d)*.5
    const len=Math.hypot(b.x-a.x,b.y-a.y)
    const tilt=Math.atan2(b.x-a.x,a.y-b.y)
    const inverted=a.y<b.y
    g.save();g.translate((a.x+b.x)/2,(a.y+b.y)/2)
    g.rotate(tilt);g.scale(w/50,(len+w*1.15)/150)
    const tip=j===2
    fill(ink,'M-44 65 L-48 -54 -28 -82 24 -82 48 -61 47 59 34 78 -25 81Z',7)
    fill(ramp(-55,-49,50,-62,'#b6d9bb','#374a4c','#101a20','#050d11','#7d9490'),
      tip?'M-49 45 L-46 -49 -29 -77 16 -81 44 -63 49 43 29 63 -21 65Z':'M-52 47 L-50 -58 -31 -72 31 -72 51 -55 49 50 21 68 -28 63Z',4)
    fill('#04090f','M-48 31 L-34 36 -22 44 20 39 43 27 47 48 23 64 -32 57 -49 45Z')
    fill('#88a39a','M-41 38 L-26 40 -18 51 17 49 35 41 21 56 -26 55Z')
    fill('#283c41','M-41 -23 L-26 -54 17 -67 38 -40 30 10 15 26 -20 32 -34 9Z')
    fill(ramp(-25,-44,42,24,'#adc0ab','#506465','#172928'),
      'M-34 -34 L-19 -60 16 -65 39 -45 31 -33 7 -32 -32 25Z')
    fill('#041015','M-34 -32 L-29 -48 27 -63 -18 -42 -36 14Z M-8 31 L24 -28 27 -5 16 18 36 -3 26 25Z')
    fill('#d6ead5','M-48 -46 L-31 -66 16 -73 -22 -61 -36 -50 -44 -10Z M-23 -35 L3 -50 -15 -36 -30 1Z')
    if(inverted){
      fill(ramp(-11,-28,23,47,'#2d4c45','#667d71','#263737'),
        'M-40 -18 L-19 -43 20 -50 44 -26 40 10 21 32 -14 39 -36 25Z',3)
      fill('#081614','M-38 16 L-12 26 23 19 40 -3 25 29 -17 35Z')
      edge(23,-44,40,-17,3.5,'#d8ffef')
    }
    draw('#02080b','M-28 12 L2 -27 M-19 9 L-7 -10 M6 30 L32 3 M19 28 L26 20 M-44 26 L-39 -12',1.7)
    if(!tip)pin(35,-37,5)
    if(power>.001){
      g.save()
      // Edge facing the core receives the hardest bounce.
      if((i<2)!==inverted)g.scale(-1,1)
      g.globalAlpha=power
      fill('#48ff9c','M-49 29 L-48 -51 -30 -71 6 -73 -25 -62 -38 -41 -43 19Z M-41 37 L-23 46 -7 50 -27 50Z')
      edge(-48,0,-45,-44,3,'#d2ffc4')
      g.globalCompositeOperation='lighter'
      glow(-23,-13,54,110,'#24f466',.38)
      g.restore()
    }
    g.restore()
    // End-on views show the knuckle cap even when the bone is foreshortened.
    const cap=Math.max(1-ease(.8,1.65,len/w),ease(55,90,b.z-a.z))
    if(cap>0){
      g.save();g.translate(b.x,b.y)
      g.globalAlpha=cap
      g.rotate(.13*(i-1.5));g.scale(w/50,w/54)
      fill(ramp(-33,-43,29,48,'#94aaa3','#303f46','#152223','#030607'),
        'M-49 -18 L-27 -47 22 -49 46 -29 48 18 26 44 -16 49 -45 30Z',4)
      fill('#0a1016','M-41 -21 L-27 -34 13 -37 -21 -25 -37 1 -36 20 -46 9Z M29 -30 L45 -19 44 17 18 30 31 8Z')
      fill('#bccfba','M-26 -45 L21 -46 32 -33 8 -38 -22 -39 -45 -14Z')
      edge(-30,-14,14,-30,2.6,power>.45?'#96ffb1':'#5f7b77')
      if(tip)fill('#3b4b49','M-20 -21 L10 -24 24 -7 16 18 -17 22 -30 6Z',3)
      else pin(5,3,8)
      g.restore()
    }
  }
  function arm(power){
    fill(ramp(-360,418,110,537,'#97c4af','#314948','#060f15','#1d3835','#04080b'),
      'M-132 153 Q-195 277 -374 390 L-592 698 166 743 145 426 125 208Z',12)
    fill('#020b0d','M-323 388 L-98 262 135 258 127 399 97 570 65 379 -183 482 -42 354Z')
    fill('#a6bdb1','M-561 683 L-359 389 -154 267 -349 414 -335 406Z')
    for(let i=3;i>=0;i--){
      g.save();g.translate(-i*23,212+i*54);g.rotate(.15-i*.06);g.scale(1+i*.1,1)
      fill(ramp(-194,0,175,2,'#a8c3bb','#25383a','#060d14','#304947','#071211'),
        'M-182 -29 L-67 -8 64 -7 161 -41 159 23 66 62 -48 65 -191 23Z',7)
      fill('#030709','M-166 -9 L-48 29 64 19 159 -21 124 14 68 40 -35 49Z')
      edge(-178,14,-55,48,4,power>.5?'#77ffaa':'#9cb6ac')
      pin(111,17,8);pin(-139,21,7);g.restore()
    }
    fill(ramp(-181,102,202,16,'#435c56','#12222a','#02070b','#1d3333','#657d67'),
      'M-173 5 L-71 -58 144 -60 196 8 163 170 119 253 18 274 -103 241 -175 175 -198 61Z',9)
    fill('#071112','M-176 31 L-104 52 -11 44 64 91 -41 112 -143 85 -110 106 22 127 -73 193 -148 162Z M77 66 L155 24 121 67 133 111 76 172 6 185 52 127Z')
    fill('#324744','M-161 99 L-102 144 10 164 -67 188 -151 153Z M-80 232 L15 203 73 213 32 245Z')
    fill('#192a2f','M46 111 L99 68 140 84 161 156 103 215 61 235 -24 224 32 158Z',6)
    fill('#48645d','M-177 62 L-162 149 -73 224 -161 188 -180 152Z M45 124 L87 89 139 88 96 99 57 145Z')
    draw('#00080b','M-111 59 L-48 87 M-121 68 L-91 84 M-41 225 L57 181 M-35 232 L24 205 M17 64 L-24 38 M-156 143 L-138 184',3)
    g.save();g.globalAlpha=power
    fill('#58ff88','M-191 61 L-162 141 -113 190 -160 170Z M46 101 L112 77 68 108 15 188Z M-118 123 L-46 145 -109 138Z')
    g.restore()
  }
  function hand(t,power,grip,crush,radius){
    arm(power)
    const bones=[]
    for(let i=0;i<4;i++){
      const delay=i*25
      const f=ease(2100+delay,2460+delay,t)
      bones.push(...digit(i,grip,f))
    }
    bones.push(...thumb(grip,ease(2200,2530,t)))
    bones.sort((a,b)=>(a.start.z+a.end.z)-(b.start.z+b.end.z))
    const near=bone=>bone.start.z+bone.end.z>305 && (crush>.24 || bone.i===4)
    for(const bone of bones)if(!near(bone))plate(bone,power)
    orb(t,radius,power,crush)
    for(const bone of bones)if(near(bone))plate(bone,power)
    // Light leaks from the gaps as the hidden core is compressed.
    const pressure=peak(2250,2495,2690,t)
    if(!pressure)return
    g.save();g.globalCompositeOperation='lighter'
    g.globalAlpha=pressure
    glow(-9,55,201,130,'#00fe65',.38)
    for(let i=0;i<3;i++){
      const [a,b]=[i,i+1].map(index=>bones.find(p=>p.i===index&&p.j===1))
      const x=(a.start.x+b.start.x)*.5,y=(a.start.y+b.start.y)*.5
      const dx=(a.end.x+b.end.x)*.5,dy=(a.end.y+b.end.y)*.5
      glow(x,y,38,89,'#00ff68',.77)
      edge(x,y-31,dx,dy,2.6,'#bcffb0')
      if(i!==2)edge(x,y+45,x+26*(i-1),y-84,1.4,'#c4ffb2')
    }
    glow(21,61,172,23,'#41ff72',.86,.52)
    edge(-117,-19,134,128,3.1,'#92ffa8')
    g.restore()
  }



  const streamers=Array.from({length:43},()=>({
    tilt:random()*tau, a:random()*tau, z:.3+random()*.67,
    r:.32+random()*.77, length:.63+random()*2.85,
    v:2.9+random()*6.2, line:1+random()**3*9
  }))
  const ash=Array.from({length:208},()=>({
    x:random()*2570,y:random()*1650,z:.1+random()**2*1.9,
    phase:random()*tau,hue:random(),r:.43+random()**3*3.4
  }))
  function gust(t,hit,front){
    g.save()
    g.globalCompositeOperation='lighter'
    const s=t*.001
    for(const p of ash){
      if(front!==(p.z>1.13))continue
      const drift=s*112+ease(168,720,t)*120+ease(2480,3130,t)*320
      const x=(p.x+drift*p.z)%2570-360
      const y=(p.y+3300-s*105*p.z)%1650-250+sin(p.phase+s*3)*28
      const len=p.z*(4+2.3*p.r+60*hit)
      g.globalAlpha=(.31+.22*sin(p.phase+s*5))*(front?.92:1)
      edge(x,y,x+len,y-len*(.24+.37*cos(p.phase+s)),p.r*p.z,
        p.hue<.41?'#fbb34b':p.hue<.83?'#60ffa7':'#d7ffe3')
      if(p.r>2.4)glow(x,y,p.r*6,p.r*2,p.hue<.41?'#ed5c1e':'#64ff90',.23,-.49)
    }
    g.restore()
  }

  // Advect streaks around tilted great circles. The back halves are dimmer
  // than the front so the core reads as a volume while it rolls in the palm.
  function orb(t,radius,power,crush){
    if(radius<1)return
    const k=t*.001
    g.save();g.translate(-5,-67+crush*128+sin(k*8)*6)
    const r=radius
    g.globalCompositeOperation='lighter'
    glow(0,0,r*3.5,r*3.1,'#04ff56',.46)
    glow(0,0,r*2,r*2,'#1aff73',.62)
    g.globalCompositeOperation='source-over'
    const core=g.createRadialGradient(-.1*r,-.1*r,0,0,0,r*1.12)
    for(const [v,c] of [[0,'#ffffff'],[.22,'#edffda'],[.41,'#99ffa6'],[.63,'#0ee580'],[.82,'#008a4bd7'],[.89,'#51ff93f1'],[1,'#01ad6511']])core.addColorStop(v,c)
    g.fillStyle=core;g.fillRect(-r*1.2,-r*1.2,r*2.4,r*2.4)
    g.globalCompositeOperation='lighter'
    for(const p of streamers){
      const a=p.tilt+k*1.7,phi=p.a+(k+crush*.65)*p.v
      const ct=cos(a),st=sin(a)
      const off=.12*sin(phi*2)
      const path=new Path2D(),outside=[]
      for(let j=0;j<=22;j++){
        const u=j/22, angle=phi+u*p.length
        const curl=p.r*(1+.024*cos(7*angle+p.tilt*5))+.13*u*u
        const w=sin(PI*u)*p.line*.007*(1.09+cos(phi+u))
        const x=cos(angle),y=sin(angle)*p.z
        const dx=r*(ct*x-st*y), dy=r*(st*x+ct*y)
        path.lineTo(dx*curl-off*r*st,dy*curl+off*r*ct)
        outside.push([dx*(curl+w)-off*r*st,dy*(curl+w)+off*r*ct])
      }
      for(let j=22;j>=0;j--)path.lineTo(...outside[j])
      g.globalAlpha=.25+.65*sat(.5+.5*sin(phi+.6))
      fill(p.line>6?'#51ff87':'#d6ffcd',path)
      if(p.r>.9)draw('#56ff7d',path,.85)
    }
    // Inward spirals collapse with the fist. They have no circular shock rim.
    for(let i=0;i<39;i++){
      const p=ash[i], u=(p.phase+t*.00162)%1
      const d=r*(1+u*u*(.56+p.z))
      const angle=p.x+k*3.4-u*2.13
      const x=cos(angle)*d,y=sin(angle)*d
      g.globalAlpha=(1-u)*power
      edge(x,y,x+sin(angle)*p.r*4+u*x*.13,y-cos(angle)*p.r*4+u*y*.13,
        1+p.r*1.1,i%3?'#8bffac':'#e9ffaf')
    }
    g.globalAlpha=1
    glow(-5,-9,r*.76,r*.81,'#89ff92',.71)
    glow(0,0,r*3.2,r*.044,'#afffbb',.42+.2*sin(k*16),-.15)
    glow(0,0,r*.47,r*1.7,'#66fcbd',.25,.32)
    g.restore()
  }

  // Traces to the exact corner roots in fracture.js. The same advancing
  // head drives the thick glow, filament and delayed little offshoots.
  const bolts=Array.from({length:8},(_,i)=>{
    const offsets=[[0,0]]
    function subdivide(a,b,z,depth){
      if(!depth){offsets.push(b);return}
      const f=.27+random()*.46
      const m=[mix(a[0],b[0],f),mix(a[1],b[1],f)+(random()-.5)*z]
      subdivide(a,m,z*.59,depth-1)
      subdivide(m,b,z*.59,depth-1)
    }
    subdivide([0,0],[1,0],.18,6)
    return {offsets,delay:[10,64,0,46,56,82,12,72][i],width:2+random()*3}
  })
  function discharge(s,t,x,y){
    if(t<2495)return
    const {w,h}=s,scale=Math.min(w/1650,h/910)
    const ends=[[0,0],[w,0],[w,h],[0,h],[w*.27,-2],[w+2,h*.4],[w*.6,h+2],[-2,h*.73]]
    const beat=peak(2495,2570,2930,t)
    g.save();g.globalCompositeOperation='lighter'
    g.lineCap='round';g.lineJoin='round'
    for(let i=0;i<8;i++){
      const {offsets,delay,width}=bolts[i]
      const m=t-delay
      const front=ease(2495,2870,m)*64
      const tail=ease(2675,3350,m)*64
      if(front<=tail)continue
      const dx=ends[i][0]-x,dy=ends[i][1]-y
      const factor=scale*width*(i<4?.8:.54)
      const path=new Path2D(),twig=new Path2D()
      let px=x,py=y
      for(let j=Math.floor(tail);j<=Math.floor(front);j++){
        const [u,v]=offsets[j]
        const k=v+.003*sin(u*PI)*sin(j*9+t*.033)
        px=x+u*dx-k*dy;py=y+u*dy+k*dx
        path.lineTo(px,py)
        if(j%9===5){
          twig.moveTo(px,py)
          const sign=(j%2?1:-1),depart=Math.min(12,Math.floor(front)-j)
          for(let n=1;n<=depart;n++){
            const v2=sign*(n*.007+(offsets[j+n][1]-v)*.59), u2=(offsets[j+n][0]-u)*.53
            twig.lineTo(px+u2*dx-v2*dy,py+u2*dy+v2*dx)
          }
        }
      }
      g.globalAlpha=(1-ease(2810,3350,m))*(i<4?.95:.71)
      draw('#04f96c0a',path,factor*12)
      draw('#04f96c1e',path,factor*5)
      draw('#14fc7b57',path,factor*2.4)
      draw('#29ff81',path,factor*1.2)
      draw('#deffcb',path,factor*.46)
      draw('#2cff9c',twig,Math.max(.6,factor*.38))
      glow(px,py,73*scale,62*scale,'#13ff60',.77)
      glow(px,py,14*scale,10*scale,'#eeffbc',.9)
    }
    g.globalAlpha=1
    glow(x,y,524*scale,285*scale,'#0fff67',beat*.86)
    glow(x,y,103*scale,104*scale,'#88ff9c',beat)
    glow(x,y,750*scale,6*scale,'#ecffd3',beat*.95,-.21)
    glow(x,y,260*scale,5*scale,'#ddffbc',beat*.87,1.2)
    // Trails emerging between the fingers stay anchored to the fist.
    const a=ease(2500,3060,t)
    for(let i=0;i<94;i++){
      const p=ash[i],d=(40+a*(90+650*p.z))*scale
      const lx=cos(p.phase)*d, ly=sin(p.phase)*d
      g.globalAlpha=beat*.81
      edge(x+lx,y+ly,x+lx*(.69+.04*p.z),y+ly*(.69+.04*p.z),p.r*scale*1.16,i%4?'#69ffa2':'#f9ffca')
    }
    g.restore()
  }

  // Fine ink distress, grain and atmosphere sit at different depths.
  const wear=Array.from({length:580},()=>({
    x:random()*1920,y:random()*1080,len:random()**3*41+2,width:.25+random()*.94,
    shade:random(),slope:random()-.47
  }))
  let grain
  function finish(t,power,hit,x,y){
    for(const p of wear){
      const dx=p.x-1190,dy=p.y-353
      if(dx*dx*.78+dy*dy>106000 && (p.y<677||p.x<925))continue
      const d=p.len, dir=dx<0?-1:1
      edge(p.x,p.y,p.x+dir*d,p.y-d*(.7+p.slope),p.width,p.shade<.7?'#00050988':'#dcffe955')
    }
    // Sky key, low bounce from the spell and amber rim from the citadel.
    g.save();g.globalCompositeOperation='lighter'
    glow(991,94,283,470,'#4cff98',.13+.11*hit,.7)
    glow(772,373,407,348,'#65ff98',.062+.09*power)
    glow(1860,504,277,507,'#f0b25e',.12,-.74)
    glow(990,486,256,218,'#36ff7b',.16*power)
    glow(x,y,574,457,'#09fa63',.16*power)
    glow(1571,47,596,285,'#337b75',.16,.6)
    for(let i=0;i<8;i++){
      const f=t*.001
      glow(15+i*293+sin(i+f)*85,1083+cos(f*2+i)*84,474,127,'#32da92',.067,-.13)
    }
    g.restore()
    const shade=g.createRadialGradient(905,467,155,905,448,1084)
    shade.addColorStop(0,'#00040500');shade.addColorStop(.45,'#00060212')
    shade.addColorStop(.78,'#0005117a');shade.addColorStop(1,'#01060af5')
    g.fillStyle=shade;g.fillRect(-525,-400,3000,1820)
    g.fillStyle=ramp(0,731,0,1120,'#02050700','#01060858','#01080ae7')
    g.fillRect(-400,731,2800,1000)
    gust(t,hit,true)
  }
  function texture(w,h){
    if(!grain){
      const paper=document.createElement('canvas')
      paper.width=paper.height=192
      const ctx=paper.getContext('2d')
      const tile=ctx.createImageData(192,192)
      for(let i=0;i<tile.data.length;i+=4){
        tile.data[i]=tile.data[i+1]=tile.data[i+2]=random()<.5?255:0
        tile.data[i+3]=random()*14
      }
      ctx.putImageData(tile,0,0);grain=g.createPattern(paper,'repeat')
    }
    g.save();g.globalCompositeOperation='overlay';g.fillStyle=grain
    g.fillRect(0,0,w,h);g.restore()
  }

  function play(ctx,s,t){
    if(!loaded||t<1||t>=3470)return
    const {w,h}=s
    g=ctx;g.save()
    const reach=ease(460,1230,t)
    const grip=ease(990,1670,t)
    const crush=ease(2120,2530,t)
    const hit=peak(2485,2560,2840,t)
    const power=ease(990,1510,t)*(1-ease(2640,3050,t))
    const radius=(153+3*sin(t*.014))*ease(1060,1690,t)*(1-ease(2180,2500,t))
    const handX=560+108*(1-reach)+58*crush-15*hit
    const handY=652+517*(1-reach)-37*grip-36*crush-33*hit+7*sin(t*.006)
    const scale=.55+.45*reach+.09*crush
    const tilt=-.16-.12*(1-grip)+.105*crush
    const intro=1-ease(410,1100,t), advance=ease(1220,2230,t)
    const impact=peak(2250,2470,2680,t)
    const base=Math.min(w/1380,h/860,Math.max(w/1920,h/1080))
    const z=base*(1.012+1.01*intro+.102*advance+.19*impact-.102*ease(2525,2920,t))
    const focusX=951+212*intro-61*advance-35*impact
    const focusY=539-173*intro-46*advance+14*impact
    const dx=w*.5+hit*cos(t*.103)*6*base-focusX*z
    const dy=h*.5+hit*sin(t*.08)*10*base-focusY*z
    const x=dx+(handX-45*scale*sin(tilt))*z,y=dy+(handY+45*scale*cos(tilt))*z
    // Open from black onto the eyes. Fade through shadow after the impact,
    // leaving the green current as the bridge back to the editor.
    const end=ease(2940,3470,t)
    g.fillStyle='#010509';g.globalAlpha=ease(0,120,t)*(1-end);g.fillRect(0,0,w,h)
    g.globalAlpha=1
    if(t<2940){
      const open=ease(60,436,t)
      const span=Math.min(h,w*.76)*open
      g.save();g.beginPath();g.rect(0,(h-span)*.5,w,span);g.clip()
      const b=Math.max(w/1920,span/1080)*(1.03+.075*intro)
      g.drawImage(sky,(w-1920*b)*.5-b*18*intro,(h-1080*b)*.5,1920*b,1080*b)
      g.save();g.translate(dx,dy);g.scale(z,z)
      const thunder=peak(263,441,612,t)+.4*peak(658,700,831,t)
      glow(511,205,849,430,'#b0ffae',.53*thunder)
      gust(t,hit,false)
      mantle(t,power,hit)
      g.save()
      g.translate(handX,handY);g.rotate(tilt);g.scale(scale,scale)
      hand(t,power,grip,crush,radius)
      g.restore()
      finish(t,power,hit,handX,handY)
      g.restore()
      texture(w,h)
      g.fillStyle='#010509'
      g.globalAlpha=1-ease(60,337,t)+ease(2705,2940,t)
      g.fillRect(0,0,w,h)
      g.restore()
    }
    discharge(s,t,x,y)
    g.restore()
  }
  // Draw a separate tightly framed cel from the same ink paths once. The
  // composer can display it before the large storm backdrop has decoded.
  function paintPortrait(){
    const canvas=document.createElement('canvas')
    canvas.width=192
    canvas.height=120
    g=canvas.getContext('2d')
    g.fillStyle='#111618'
    g.fillRect(0,0,192,120)
    g.translate(87,55)
    g.scale(.179,.179)
    g.rotate(-.07)
    g.translate(-1165,-370)
    mantle(920,.22,0)
    document.documentElement.style.setProperty('--tc-doom-portrait','url("'+canvas.toDataURL()+'")')
    g=null
  }
  paintPortrait()
  return {play,ready:()=>loaded,duration:3470,impact:2495}
})()

