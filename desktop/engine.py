"""Adapter for the pinned Arcode engine. No engine credentials cross the catalog boundary."""
from pathlib import Path
import json, os, shutil
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent

def replace_once(src,old,new):
    if src.count(old)!=1:
        raise RuntimeError('Engine contract changed: '+old[:65])
    return src.replace(old,new,1)

def integrate(pkg):
    main=pkg/'out/main'
    web=pkg/'out/renderer'
    for folder,names in [(HERE,['catalog.mjs','runtime.mjs']),(ROOT/'shared',['release.mjs','personas.json'])]:
        for name in names: shutil.copyfile(folder/name,main/name)
    for name in ['personas.js','personas.css']:shutil.copyfile(HERE/name,web/name)
    config=json.loads(os.environ.get('TULIP_BUILD_CONFIG','{"origin":"http://127.0.0.1:47321","channel":"stable","key":null,"version":"1.0.0"}'))
    (main/'tulip-config.json').write_text(json.dumps(config),'utf8')
    package=pkg/'package.json'
    manifest=json.loads(package.read_text('utf8'))
    manifest.update(version=config['version'],author={'name':'tulipcode contributors'})
    package.write_text(json.dumps(manifest,indent=2),'utf8')
    (pkg.parent/'VERSION').write_text(config['version']+'\n','utf8')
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
    preload=pkg/'out/preload/index.cjs'
    text=preload.read_text('utf8')
    if "'tulip:catalog'" not in text:
        preload.write_text(text+'\n;(()=>{\n'+(HERE/'preload.cjs').read_text('utf8')+'\n})();','utf8')
    drop,=(web/'assets').glob('dropzone-*.js')
    text=drop.read_text('utf8')
    if 'window.tulipPersonas' not in text:
        hook="""n.$$click=()=>r()?p():openLibrary(true),i.$$click=()=>openLibrary(),
        """
        bridge="""const openLibrary=(quick=false)=>{
          const server=l()
          if(!server?.http?.url||!window.tulipPersonas)return
          const apply=async content=>{
            if(l()?.http?.url!==server.http.url)throw Error('Workspace changed')
            const post=async(path,body)=>{
              if(l()?.http?.url!==server.http.url)throw Error('Workspace changed')
              const response=await fetch(new URL('/_arcodeapp/abliterated'+path,server.http.url),
              {method:'POST',headers:{...u(server),'content-type':'application/json'},body,signal:AbortSignal.timeout(10000)})
              if(!response.ok)throw Error('Engine unavailable')
              return response.json()
            }
            if(!(await post('/content',JSON.stringify({content}))).ok)throw Error('Not saved')
            const result=await post('?enabled=1')
            if(!result.ok||!result.enabled)throw Error('Not enabled')
            i(true);o(true)
          }
          return window.tulipPersonas({apply,quick,active:r()})
        };"""
        text=replace_once(text,'return(()=>{var e=$l(),n=e.firstChild,i=n.nextSibling;return n.$$click=p,i.$$click=m,',
            bridge+'return(()=>{var e=$l(),n=e.firstChild,i=n.nextSibling;return '+hook)
        drop.write_text(text,'utf8')
    page=web/'index.html'
    text=page.read_text('utf8')
    if './personas.js' not in text:
        page.write_text(text.replace('</head>','<link rel="stylesheet" href="./personas.css"></head>').replace('</body>','<script defer src="./personas.js"></script></body>'),'utf8')


