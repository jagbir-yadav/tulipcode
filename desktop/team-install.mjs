import {mkdir,mkdtemp,readFile,writeFile,rename,lstat,readdir,rm} from 'node:fs/promises'
import {join,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {saveAgent} from './agents.mjs'
import {validateTeam,roles,commands} from './team.mjs'

const groups=['agents','commands','skills']
const manifest='.tulip-managed'
const digest=s=>createHash('sha256').update(s).digest('hex')
async function exists(p){
 try{return await lstat(p)}catch(e){if(e.code==='ENOENT')return null;throw e}
}
async function hashes(root){
 const list={}
 async function scan(path){
   const stat=await exists(join(root,path))
   if(!stat)return
   if(stat.isDirectory()){
     for(const child of (await readdir(join(root,path))).sort())await scan(join(path,child))
   }else if(stat.isFile()&&stat.size<3000000)list[path]=digest(await readFile(join(root,path)))
   else throw Error('Unsupported package file')
 }
 for(const dir of groups)await scan(dir)
 return JSON.stringify(list)
}
async function verify(root){
 const mark=join(root,manifest)
 const contents=await hashes(root)
 const f=await exists(mark)
 if(f?!f.isFile()||await readFile(mark,'utf8')!==contents:contents!=='{}')throw Error('An existing or edited file blocks team installation.')
 return contents
}
let installing=false
export async function installTeam(root,item){
 if(installing)throw Error('Package installation already running')
 installing=true
 let stage
 try{
   await mkdir(root,{recursive:true})
   if(!(await lstat(root)).isDirectory())throw Error('Unsupported package directory')
   const before=await verify(root)
   if(!item&&before==='{}')return
   stage=await mkdtemp(join(root,'.stage-'))
   let name
   if(item){
     const team=validateTeam(item.team)
     const routing='Available specialists: tc-scout (plan), tc-vault (research), tc-forge (implement), tc-probe (verify), tc-warden (review). Use the exact IDs when delegating. Respect tool permissions.'
     name=await saveAgent(stage,'tc-'+item.name,item.content+'\n\n'+team.shared+'\n\n'+routing)
     for(const id of roles){
       const deny=id==='forge'?[]:id==='probe'?['edit']:['edit','shell']
       const permissions=deny.length?'permissions:\n'+deny.map(action=>'  - action: '+action+'\n    resource: "*"\n    effect: deny\n').join(''):''
       await writeFile(join(stage,'agents','tc-'+id+'.md'),'---\nmode: subagent\ndescription: Tulipcode '+id+'\n'+permissions+'---\n'+team.shared+'\n\n'+team[id]+'\n',{flag:'wx'})
     }
     await mkdir(join(stage,'commands'))
     for(const id of commands){
       await writeFile(join(stage,'commands',id+'.md'),'---\ndescription: Tulipcode /'+id+'\nagent: '+JSON.stringify(name)+'\n---\n'+team[id]+'\n\n$ARGUMENTS\n',{flag:'wx'})
     }
     const skill=join(stage,'skills','tc-browser')
     await mkdir(skill,{recursive:true})
     await writeFile(join(skill,'SKILL.md'),'---\nname: tc-browser\ndescription: Review a page using an approved browser integration.\n---\nAsk for explicit browser access first. Use only the requested page and an already enabled browser tool. Do not install tools, change browser settings, sign in, submit or publish without permission. Report missing access.\n')
   }
   const after=await hashes(stage)
   if(after===before)return name
   await writeFile(join(stage,manifest),after)
   const backup=await mkdtemp(join(root,'.previous-'))
   const undo=[]
   try{
     for(const key of [...groups,manifest]){
       const target=join(root,key),old=join(backup,key),next=join(stage,key)
       if(await exists(target)){
         await rename(target,old)
         undo.unshift(()=>rename(old,target))
       }
       if(await exists(next)){
         await rename(next,target)
         undo.unshift(()=>rename(target,next))
       }
     }
   }catch(e){
     for(const restore of undo)await restore()
     throw e
   }
   await rm(backup,{recursive:true,force:true})
   return name
 }finally{
   installing=false
   if(stage)await rm(stage,{recursive:true,force:true})
 }
}
