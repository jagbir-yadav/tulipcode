import {readFileSync,readdirSync} from 'node:fs'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {saveAgent} from '../desktop/agents.mjs'
import {pickerSession} from '../desktop/catalog.mjs'
const assets=new URL((process.env.TEST_PACKAGE||'../TULIPCODE/desktop-pkg')+'/out/renderer/assets/',import.meta.url)
const source=readFileSync(new URL(readdirSync(assets).find(n=>/^dropzone-.*\.js$/.test(n)),assets),'utf8')
const code=source.slice(source.indexOf('const openLibrary='),source.indexOf(';return(()=>{var e=$l()'))
assert(source.includes('n.$$click=()=>openLibrary(true)'))
const folder=await mkdtemp(join(tmpdir(),'tc-agent-'))
const item={name:'DoomV1',id:'doom',version:2,content:'Write tests first.\n'.repeat(11500)}
const catalog=pickerSession()
const refresh=()=>catalog.preview({source:'Live',items:[item],defaultId:'doom'})
const api={
 async installAgent(id,version){
  const p=catalog.takePublished(id,version)
  return saveAgent(folder,p.name,p.content)
 }
}
let url='http://127.0.0.1:3001',panel,legacy=false,managed,reads=0
const ctl={scope:'project',options:['build','plan'],current:'plan',select:n=>ctl.current=n,
 async refresh(){if(++reads===2)ctl.options.push(item.name)}}
const setup=runInNewContext(code+';openLibrary',{
 window:{tulipCloud:api,tulipPersonas:p=>panel=p},r:()=>legacy||managed===ctl.current,l:()=>({http:{url}}),
 controls:()=>ctl,gone:false,legacy:()=>legacy,setLegacy:v=>legacy=v,setManaged:v=>managed=v,
 localStorage:{setItem(){}},setTimeout:fn=>fn(),URL,AbortSignal,u:()=>({}),
 fetch:async (endpoint,init)=>{if(endpoint.pathname==='/api/location/reload'){assert.equal(init.method,'POST');return {ok:true}}assert.equal(endpoint.search,'?enabled=0'); return {ok:true,json:async()=>({enabled:false})}}
})
try{
 refresh();setup(true)
 assert.equal(panel.quick,true)
 url='http://127.0.0.1:3002'
 await assert.rejects(panel.apply(null,item),/Workspace changed/)
 setup(true)
 await panel.apply(null,item)
 assert.equal(ctl.current,'DoomV1')
 const file=join(folder,'agents','DoomV1.md')
 assert((await readFile(file,'utf8')).endsWith(item.content))
 setup(true);assert.equal(panel.active,true)
 await panel.off();assert.equal(ctl.current,'build')
 legacy=true;ctl.current='plan';setup(true);await panel.off()
 assert(!legacy&&ctl.current==='build')
 await saveAgent(folder,item.name,'Updated.')
 assert((await readFile(file,'utf8')).endsWith('Updated.\n'))
 await writeFile(file,'Personal notes')
 await assert.rejects(saveAgent(folder,item.name,'Other'))
 assert.equal(await readFile(file,'utf8'),'Personal notes')
 for(const name of ['../bad','plan','BUILD','CON','a:b','Doom.md'])await assert.rejects(saveAgent(folder,name,'x'))
 await assert.rejects(saveAgent(folder,'Valid','{file:private}'))
 console.log('PASS: long agent, discovery delay, switch to Build, legacy off, workspace guard and file protection')
}finally{await rm(folder,{recursive:true,force:true})}

// Simulate a legacy service outage while the local agent catalog stays available.
const statusCode=source.slice(source.indexOf('f=async(server,signal)=>'),source.indexOf('const openLibrary='))
for(const status of [200,404,0]){
 const server={http:{url:'http://127.0.0.1:3000'}}
 let ready=false,enabled=false,cleanup
 const check=runInNewContext('let '+statusCode+';f',{
  l:()=>server,u:()=>({}),o:x=>ready=x,setLegacy:x=>enabled=x,gone:false,
  H:cb=>cb(),q:cb=>cleanup=cb,URL,AbortController,setTimeout,clearTimeout,
  fetch:async()=>{if(!status)throw Error('offline');return {ok:status===200,json:async()=>({enabled:true})}}
 })
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(ready,true)
 assert.equal(enabled,status===200)
 cleanup()
}
console.log('PASS: DOOM control ready after legacy status success, HTTP 404 and offline')
