// Test the actual staged downloader against deterministic in-memory responses.
// No real executable is run. No provider, live feed or user data is involved.
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as crypto from 'node:crypto'
import {tmpdir} from 'node:os'
const bundle=fs.readFileSync(new URL('../TULIPCODE/desktop-pkg/out/main/index.js',import.meta.url),'utf8')
function cut(from,to){
 const start=bundle.indexOf(from),end=bundle.indexOf(to,start)
 assert.ok(start>=0&&end>start,from)
 return bundle.slice(start,end)
}
const folder=fs.mkdtempSync(path.join(tmpdir(),'tulip-updates-'))
const fixture=Buffer.from('tulipcode test payload')
const meta={version:'1.1.0',url:'https://example.invalid/test.exe',sha256:crypto.createHash('sha256').update(fixture).digest('hex')}
let bytes=Buffer.from('bad bytes')
try{
 const src='let hn,G,gn;'+cut('function xn(e,t)','async function wn(')+
   cut('async function wn(','function On(')+cut('async function jn(','async function Mn(')+
   cut('async function Nn(','async function Pn(')+';({Nn,jn})'
 const context={
  tulipCloud:{release:()=>meta},On:()=>{},Mn:()=>{},dn:10000,
  AbortController,Buffer,clearTimeout,setTimeout,Tt:class{},v:{getPath:()=>folder,getVersion:()=>'1.0.0'},
  g:{getAllWindows:()=>[]},D:fs,N:path,w:crypto,fetch:async()=>new Response(bytes,{headers:{'content-length':String(bytes.length)}})
 }
 const flow=runInNewContext(src,context)
 assert.equal((await flow.Nn()).status,'unavailable')
 bytes=fixture
 assert.equal((await flow.Nn()).status,'ready')
 const installer=path.join(folder,'updates','tulipcode-Setup-1.1.0.exe')
 assert.deepEqual(fs.readFileSync(installer),fixture)
 fs.writeFileSync(installer,'corrupt')
 const result=await flow.jn()
 assert.equal(result.ok,false)
 assert.match(result.message,/integrity/)
 console.log('PASS: actual updater rejects wrong download, stages verified bytes and blocks changed installer')
}finally{fs.rmSync(folder,{recursive:true,force:true})}
