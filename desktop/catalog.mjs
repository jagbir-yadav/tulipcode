import {readFile,writeFile,rename,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {validateRelease} from './release.mjs'

// Keep full presets out of the picker. A session is per renderer and is
// invalidated on refresh. This is a UI boundary, not client-side secrecy.
export function pickerSession(){
  let choices=new Map(),published
  return {
    preview({items,revision,source,defaultId}){
      published=source==="Live"||source==="Offline copy"&&items.some(p=>p.id===defaultId&&p.team)?defaultId:null
      choices=new Map(items.map(p=>[p.id,p]))
      return {source,revision,defaultId,items:items.map(({id,name,summary,version,art,featured,team})=>
        ({id,name,summary,version,art,featured,hasTeam:!!team}))}
    },
    takePublished(id,version){
      const item=choices.get(id)
      if(!item||id!==published||version!==item.version)throw Error('Refresh the published agent.')
      choices.clear()
      return item
    },
    select(id,version){
      const item=choices.get(id)
      if(!item||item.version!==version)throw Error('Reopen the library to refresh this preset.')
      choices.clear()
      return item.content
    }
  }
}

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
    if(!valid(p.id,40)||!valid(p.name,48)||!valid(p.summary,140)||!valid(p.content,500000)||!Number.isSafeInteger(p.version)||p.version<1||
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
      const url=origin+'/api/v1/personas'
      let response
      try{response=await request(url)}catch(error){
        if(!['TimeoutError','TypeError'].includes(error.name)&&!/^HTTP (502|503|504)$/.test(error.message))throw error
        await new Promise(resolve=>setTimeout(resolve,400))
        response=await request(url)
      }
      const {items,revision,defaultId}=clean(response)
      if(cached&&revision<cached.revision)throw Error('Outdated catalog')
      const current={origin,items,revision,defaultId,synced:Date.now()}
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
