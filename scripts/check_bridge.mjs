import {readFileSync,readdirSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const assets=new URL('../TULIPCODE/desktop-pkg/out/renderer/assets/',import.meta.url)
const source=readFileSync(new URL(readdirSync(assets).find(n=>/^dropzone-.*\.js$/.test(n)),assets),'utf8')
const code=source.slice(source.indexOf('const openLibrary='),source.indexOf(';return(()=>{var e=$l()'))
assert(source.includes('r()?p():openLibrary(true)'))
let url='http://127.0.0.1:3001',panel,active=false
const calls=[]
const setup=runInNewContext(code+';openLibrary',{
 window:{tulipPersonas:p=>panel=p},r:()=>active,l:()=>({http:{url}}),i:x=>active=x,o:()=>{},
 u:()=>({authorization:'LOCAL-TEST-ONLY'}),m:()=>assert.fail('no fallback expected'),URL,AbortSignal,
 fetch:async (endpoint,init)=>{
   assert.equal(endpoint.origin,url)
   assert.equal(init.headers.authorization,'LOCAL-TEST-ONLY')
   calls.push([endpoint.pathname,endpoint.search,init.body])
   return {ok:true,json:async()=>({ok:true,enabled:true})}
 }
})
setup(true)
assert.equal(panel.quick,true)
assert.equal(calls.length,0)
url='http://127.0.0.1:3002'
await assert.rejects(panel.apply('Example'),/Workspace changed/)
assert.equal(calls.length,0)
setup()
assert.equal(panel.quick,false)
await panel.apply('Write tests before fixing a bug.')
assert.equal(calls.length,2)
assert.ok(calls[0][0].endsWith('/content'))
assert.equal(JSON.parse(calls[0][2]).content,'Write tests before fixing a bug.')
assert.equal(calls[1][1],'?enabled=1')
assert.ok(active)
console.log('PASS: compiled desktop adapter waits for approval, rejects changed server and applies to stub engine')

