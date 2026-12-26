import {readFile,writeFile,rename,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {validateRelease} from './release.mjs'

export async function getJson(url,limit=2000000){
  const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(6000),cache:'no-store',credentials:'omit'})
  if(!res.ok)throw Error('HTTP '+res.status)
  const chunks=[]
  let size=0
  for await(const chunk of res.body){
    if((size+=chunk.length)>limit)throw Error('Response too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
function clean(data){
  if(!Number.isSafeInteger(data?.revision)||!Array.isArray(data.items)||data.items.length>50)throw Error('Invalid catalog')
  const valid=(s,n)=>typeof s==='string'&&s.length<=n&&s.trim().length>0
  for(const p of data.items){
    if(!valid(p.id,40)||!valid(p.name,48)||!valid(p.summary,140)||!valid(p.content,12000)||!Number.isSafeInteger(p.version)||p.version<1||
       p.art&&(!valid(p.art,100000)||!/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(p.art)))throw Error('Invalid persona')
  }
  return data
}
export function connect({origin,key,folder,seeds,channel='stable',request=getJson}){
  const base=new URL(origin)
  if(base.origin!==origin||base.protocol!=='https:'&&base.hostname!=='127.0.0.1')throw Error('Invalid origin')
  const file=join(folder,'tulip-personas.json')
  let pending
  async function load(){
    let cached
    try{
      const data=JSON.parse(await readFile(file,'utf8'))
      if(data.origin===origin)cached=clean(data)
    }catch{}
    try{
      const {items,revision}=clean(await request(origin+'/api/v1/personas'))
      if(cached&&revision<cached.revision)throw Error('Outdated catalog')
      const current={origin,items,revision,synced:Date.now()}
      try{
        await mkdir(folder,{recursive:true})
        const tmp=file+'.'+process.pid+'.tmp'
        await writeFile(tmp,JSON.stringify(current),{mode:0o600})
        await rename(tmp,file)
      }catch{}
      return {...current,source:'Live'}
    }catch{
      return cached?{...cached,source:'Offline copy'}:{items:seeds,revision:0,source:'Built-in'}
    }
  }
  return {
    catalog:()=>pending??=(load().finally(()=>{pending=null})),
    release:async()=>{
      if(!key)return
      const envelope=await request(origin+'/api/v1/releases/'+channel,20000)
      return validateRelease(envelope,key,channel)
    }
  }
}
