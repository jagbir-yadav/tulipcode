"""Adapter for the pinned Arcode engine. No engine credentials cross the catalog boundary."""
from pathlib import Path
import json, os, shutil, hashlib, re
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent

def replace_once(src,old,new):
    if src.count(old)!=1:
        raise RuntimeError('Engine contract changed: '+old[:65])
    return src.replace(old,new,1)

def integrate(pkg):
    main=pkg/'out/main'
    web=pkg/'out/renderer'
    for folder,names in [(HERE,['catalog.mjs','runtime.mjs','agents.mjs','team-install.mjs','reset-engine.js']),(ROOT/'shared',['release.mjs','personas.json','team.mjs'])]:
        for name in names: shutil.copyfile(folder/name,main/name)
    for name in ['personas.js','personas.css']:shutil.copyfile(HERE/name,web/name)
    config=json.loads(os.environ.get('TULIP_BUILD_CONFIG','{"origin":"http://127.0.0.1:47321","channel":"stable","key":null,"version":"1.0.0"}'))
    (main/'tulip-config.json').write_text(json.dumps(config),'utf8')
    package=pkg/'package.json'
    manifest=json.loads(package.read_text('utf8'))
    manifest.update(version=config['version'],author={'name':'tulipcode contributors'})
    package.write_text(json.dumps(manifest,indent=2),'utf8')
    (pkg.parent/'VERSION').write_text(config['version']+'\n','utf8')
    isolate_team_service(main)
    bridge=pkg/'resources/bridge-app/package.json'
    meta=json.loads(bridge.read_text('utf8'))
    meta.update(name='tulipcode-team-bridge',productName='tulipcode Team Bridge')
    bridge.write_text(json.dumps(meta),'utf8')
    entry=main/'index.js'
    code=entry.read_text('utf8')
    if 'tulipCloud.release()' not in code:
        start=code.index('var Sn=`/releases/free-latest.json`')
        end=code.index('function Tn(e,t)',start)
        code='import {tulipCloud} from "./runtime.mjs";\n'+code[:start]+"""
async function wn(){try{return await tulipCloud.release()}catch{return}}
"""+code[end:]
        code=replace_once(code,'N.join(ce.tmpdir(),`arcode-update`)','N.join(v.getPath(`userData`),`updates`)')
        code=replace_once(code,'let n=[`/SILENT`,`/SUPPRESSMSGBOXES`,`/CLOSEAPPLICATIONS`,`/FORCECLOSEAPPLICATIONS`]','''if(!(await En(e.installerPath,e.meta.sha256)))return {ok:false,message:"Installer integrity check failed"};let n=[`/TULIPUPDATE=1`,`/SILENT`,`/NOCLOSEAPPLICATIONS`]''')
        code=replace_once(code,'r=N.join(t,`arcode-Setup-${n}.exe`)','r=N.join(t,`tulipcode-Setup-${n}.exe`)')
        code=code.replace('startsWith(`arcode-Setup-`)','startsWith(`tulipcode-Setup-`)')
        code=replace_once(code,'let i;try{i=pe(e.installerPath,n,','if(!n.some(arg=>arg.startsWith("/DIR=")))return t("Cannot update this location. Run the installer manually.");let i;try{i=pe(e.installerPath,n,')
        entry.write_text(code,'utf8')
    if './reset-engine.js' not in code:
        code=replace_once(code,'sn(),Fn(),Ue(),process.env.ELECTRON_RENDERER_URL','sn(),Fn(),Ue(),_arcBoot(),process.env.ELECTRON_RENDERER_URL')
        code='process.env.ARCODEAPP_DISABLE_WARP="1";process.env.ARCODEAPP_AUTO_ROTATE="0";import { arcBoot as _arcBoot } from "./reset-engine.js";\n'+code
        entry.write_text(code,'utf8')
    preload=pkg/'out/preload/index.cjs'
    text=preload.read_text('utf8')
    if 'opencode:infinite-rotate' not in text:
        text=replace_once(text,'openPrivate:t=>e.ipcRenderer.invoke(`arcode:open-private`,t)}});',
            'openPrivate:t=>e.ipcRenderer.invoke(`arcode:open-private`,t),'
            'resetLimit:()=>e.ipcRenderer.invoke(`opencode:reset-limit`),'
            'reloadWindow:()=>e.ipcRenderer.invoke(`opencode:reload-window`),'
            'getInfo:()=>e.ipcRenderer.invoke(`opencode:get-info`),'
            'rotateWarp:()=>e.ipcRenderer.invoke(`opencode:infinite-rotate`),'
            'infiniteStatus:()=>e.ipcRenderer.invoke(`opencode:infinite-status`),'
            'cleanLimits:()=>e.ipcRenderer.invoke(`opencode:infinite-clean`),'
            'setAuto:t=>e.ipcRenderer.invoke(`opencode:infinite-set-auto`,t),'
            'restartApp:()=>e.ipcRenderer.invoke(`opencode:restart-app`)}});')
    if "'tulip:catalog'" not in text:
        text=text+'\n;(()=>{\n'+(HERE/'preload.cjs').read_text('utf8')+'\n})();'
    preload.write_text(text,'utf8')
    drop,=(web/'assets').glob('dropzone-*.js')
    text=drop.read_text('utf8')
    if 'window.tulipPersonas' not in text:
        text=replace_once(text,'O={list:u,visible:d,current()',"""O={list:u,visible:d,
          scope:()=>JSON.stringify([p(),l()]),
          refresh:async()=>{const args={directory:p()};n.location.agent.invalidate(args);await n.location.agent.sync(args)},
          current()""")
        text=replace_once(text,'select:t.agent.set}', 'select:t.agent.set,scope:t.agent.scope(),refresh:t.agent.refresh}')
        text=replace_once(text,'view:{placeholder:te,get agent()', 'view:{placeholder:te,get doomAgent(){return e.controls().agents},get agent()')
        text=replace_once(text,'W(cu,{})','W(cu,{controls:()=>a.doomAgent})')
        text=replace_once(text,'function cu(){let e=it(),t=d(),n=an(),[r,i]=U(!1)',"""function cu({controls}){
          let gone=false
          q(()=>{gone=true})
          const [legacy,setLegacy]=U(false),[managed,setManaged]=U(localStorage.getItem('tulip.doom.agent'))
          const r=()=>legacy()||!!managed()&&controls()?.current===managed(),i=setLegacy
          let e=it(),t=d(),n=an()""")
        text=usage_shortcut(patch_status(text))
        hook="""n.$$click=()=>openLibrary(true),i.$$click=()=>openLibrary(),
        """
        bridge=(HERE/'switch.js').read_text('utf8').strip()+';'
        text=replace_once(text,'return(()=>{var e=$l(),n=e.firstChild,i=n.nextSibling;return n.$$click=p,i.$$click=m,',
            bridge+'return(()=>{var e=$l(),n=e.firstChild,i=n.nextSibling;return '+hook)
        text=text.replace('Auto JB AGENTS.md is the active project instruction','DOOM on - Switch to Build').replace('Use the workspace AGENTS.md','DOOM - Activate selected persona')
        drop.write_text(text,'utf8')
    page=web/'index.html'
    text=page.read_text('utf8')
    if './personas.js' not in text:
        text=text.replace('</head>','<link rel="stylesheet" href="./personas.css"></head>').replace('</body>','<script defer src="./personas.js"></script></body>')
    for asset in ('personas.js','personas.css','reset-toolbar.js'):
        if not (web/asset).exists():continue
        version=str(int(hashlib.sha256((web/asset).read_bytes()).hexdigest()[:12],16))
        text=re.sub(re.escape('./'+asset)+r'(?:\?v=\d+)?(?=")','./'+asset+'?v='+version,text)
    page.write_text(text,'utf8')




def patch_status(text):
    # Online agents do not require the legacy local instruction service.
    start=text.index('f=async()=>{let e=l();',text.index('function cu({controls})'))
    end=text.index('const openLibrary=',start) if 'const openLibrary=' in text[start:] else text.index('return(()=>{var e=$l()',start)
    return text[:start]+"""f=async(server,signal)=>{
          try{
            const res=await fetch(new URL('/_arcodeapp/abliterated',server.http.url),{headers:u(server),signal})
            const enabled=res.ok&&(await res.json()).enabled===true
            if(!signal.aborted)setLegacy(enabled)
          }catch{}finally{
            if(!gone&&l()===server)o(true)
          }
        }
        H(()=>{
          const server=l()
          o(false);setLegacy(false)
          if(!server?.http?.url)return
          const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),3000)
          q(()=>{clearTimeout(timer);ac.abort()})
          void f(server,ac.signal).finally(()=>clearTimeout(timer))
        })
        ;"""+text[end:]


def usage_shortcut(text):
    anchor='t.register(`composer`,()=>[u({id:`model.choose`'
    return replace_once(text,anchor,'''
        const onUsageRequest=event=>{
          if(event.defaultPrevented)return
          event.preventDefault()
          t.trigger('usage.view')
        }
        window.addEventListener('tulip:usage',onUsageRequest)
        q(()=>window.removeEventListener('tulip:usage',onUsageRequest))
        '''+anchor)


def isolate_team_service(main):
    # An older service does not inherit this build's OPENCODE_CONFIG_DIR.
    chunk,=main.glob('desktop-*.js')
    s=chunk.read_text('utf8')
    if 'tulip-team-service' in s:return
    s=replace_once(s,'s=L.getPath(`userData`);s!==void 0&&(process.env.XDG_STATE_HOME=s)',
        's=t.join(L.getPath(`userData`),`tulip-team-service`);s!==void 0&&(process.env.XDG_STATE_HOME=s)')
    s=replace_once(s,'zy=3085;function By(', 'zy=0;function By(')
    chunk.write_text(s,'utf8')
