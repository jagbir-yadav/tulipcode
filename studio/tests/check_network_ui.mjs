// Run the installed footer against a local stub. No app service or credentials.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const assets = new URL('../../TULIPCODE/desktop-pkg/out/renderer/assets/', import.meta.url)
const bundle = name => readFileSync(new URL(name, assets), 'utf8')
const {chunks}=JSON.parse(readFileSync(new URL('../../engine/lock.json',import.meta.url)))
const main = bundle(chunks.main)
const dialog = bundle(chunks.network)
const route = bundle(chunks.timeline)
const usage = bundle(chunks.usage)
assert.doesNotMatch(usage,/reset-limits|location\.reload/)
assert.match(usage,/Refresh usage/)
assert.match(usage,/usage\.sync\(n.location\)/)
assert.equal(route.split("usage.textContent='Check usage'").length-1,2)
const clock=runInNewContext(route.slice(route.lastIndexOf('function tcResetLabel('))+';tcResetLabel')
assert.equal(clock(7200100,3600000),'Reset in 1h 1m')
assert.equal(clock(undefined,0),'')
assert.equal(clock(1000,2000),'Reset time passed')
assert.equal(clock(120001,120000),'Reset in 1m')
const status = readFileSync(new URL('../network-status.js', import.meta.url), 'utf8').replaceAll('\r\n','\n')
assert.ok(main.includes(status), 'Run install_studio.py to install the current status handler')
assert.doesNotMatch(main + dialog, /Auto-Reset Ready|Usage Limit Reset Failed|Reset Limit Now|Reset usage \/ Switch IP/)
assert.equal(route.split('data-tc-limit-action').length - 1, 2)

const config = {enabled:true,mode:'auto',activeMethod:'auto',autoRotateOnLimit:true,sshTunnels:[]}
const failed = {lastStatus:'error',lastError:'No SSH tunnels configured',currentIp:'192.0.2.1'}
const connected = {lastStatus:'ok',currentIp:'192.0.2.2'}
// Check the actual Solid toolbar binding, including setup on a stale probe.
const binding = main.slice(main.indexOf('const snapshot=n(), cfg=snapshot?.config'),main.indexOf('var r=m(),a=p().ready'))
const action = runInNewContext(status+'\n;((data,busy=false)=>{const t={},n=()=>data,i=()=>busy,p=()=>M$n(data),H=(el,k,v)=>el[k]=v;'+binding+';return t["data-tc-network-action"]})',{k9:m=>m})
const warp={enabled:true,mode:'cloudflare-warp',activeMethod:'cloudflare-warp'}
assert.equal(action({config:warp,state:connected,capabilities:{warpInstalled:false}}),'setup')
assert.equal(action({config:warp,state:connected,capabilities:{warpInstalled:true,warpConnected:true}}),'refresh')
assert.equal(action({config,state:failed}),'setup')
assert.equal(action({config,state:connected}),'refresh')
assert.equal(action({config,state:connected},true),'checking')
assert.equal(action({config:{enabled:false,mode:'direct'},state:connected}),'setup')
const {describe,detail} = runInNewContext(status + '\n;({describe:M$n,detail:tcConnectionDetail})', {k9:m=>m})
assert.equal(describe({config,state:failed}).ready,false)
assert.equal(describe({config,state:failed}).badgeLabel,'Last switch failed')
assert.doesNotMatch(detail(config,failed.lastError), /SSH/)
assert.equal(describe({config:{...config,mode:'ssh-tunnel'},state:failed}).badgeLabel,'Setup needed')
assert.equal(describe({config:{...config,enabled:false},state:failed}).badgeLabel,'Off')
assert.equal(describe({config,state:{lastStatus:'idle'}}).ready,false)
assert.equal(describe({config,state:connected}).ready,true)
assert.equal(describe({config,state:{...connected,rotating:true}}).tone,'rotating')

// Capture the real click handler at the boundary where Solid would mount the
// UI. Stub out registration of polling effects and record every service call.
const footer = main.slice(main.indexOf('function W$n()'),main.indexOf('return(()=>{var t=z$n()'))
const requests=[], notices=[]
let service = {config,state:failed}
const handler = runInNewContext(status+'\n'+footer+'return {refresh:f,label:g}} W$n()', {
  DR:()=>({}), _V:()=>({}), Te:()=>{}, N:()=>{}, P:get=>get, k9:m=>m,
  j:value=>[()=>value,next=>{value=next}],
  HJ:notice=>notices.push(notice),
  F$n:async(_client,path,method='GET')=>{
    requests.push([path,method])
    if (!service) throw Error('offline')
    return service
  },
})
const click = () => handler.refresh({stopPropagation(){}})
await click()
assert.equal(handler.label(),'Last switch failed')
assert.doesNotMatch(JSON.stringify(notices), /192\.0\.2|SSH|Auto-Reset/)
assert.match(notices.at(-1).description,/provider/)
service = {config,state:connected}
await click()
assert.equal(handler.label(),'••••••••')
service = null
await click()
assert.equal(handler.label(),'Unavailable')
assert.equal(notices.at(-1).variant,'error')
assert.deepEqual(requests,Array(3).fill(['/_arcodeapp/egress','GET']))
console.log('PASS: read-only refresh, stale IP, auto vs SSH, direct, unverified, connected, busy, offline and limit actions')


const nextReset=runInNewContext(usage.slice(usage.lastIndexOf('function tcNextUsageReset('))+';tcNextUsageReset')
assert.equal(nextReset({budgets:[{resetsAt:9000}],go:{weekly:{resetsAt:3000},monthly:{resetsAt:40}}},1000),3000)
assert.equal(nextReset({budgets:[{resetsAt:0},{resetsAt:Infinity}]},1000),undefined)
assert.equal(nextReset(null,1000),undefined)
let now=1000,reads=0,cleanupUsage
const jobs=new Map()
const init=usage.slice(usage.indexOf('function G(n){'),usage.indexOf('let l=()=>r.location.usage.limits'))
const mount=runInNewContext(init+'};G',{
 y:()=>({location:{usage:{invalidate(){},sync:async()=>{reads++},limits:()=>({budgets:[{resetsAt:3000}]})}}}),
 t:()=>null,d:()=>[{},()=>{}],w:f=>f(),C:f=>cleanupUsage=f,tcNextUsageReset:nextReset,Date:{now:()=>now},
 setTimeout:(f,ms)=>{jobs.set(f,ms);return f},clearTimeout:f=>jobs.delete(f)
})
mount({})
await new Promise(resolve=>setImmediate(resolve))
assert.equal(reads,1)
const [job,delay]=[...jobs.entries()][0]
assert.equal(delay,3500)
now+=delay;job()
await new Promise(resolve=>setImmediate(resolve))
assert.equal(reads,2)
assert.equal(jobs.size,0)
now=1000;mount({})
await new Promise(resolve=>setImmediate(resolve))
cleanupUsage()
assert.equal(jobs.size,0)
console.log('PASS: usage refreshes once at the earliest provider reset and stops on close')
