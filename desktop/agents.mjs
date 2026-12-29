import {createHash,randomUUID} from 'node:crypto'
import {mkdir,lstat,readFile,writeFile,rename,unlink,copyFile,constants} from 'node:fs/promises'
import {join} from 'node:path'

const reserved=/^(?:build|plan|explore|general|summary|title|compaction|agents|con|prn|aux|nul|com[0-9]|lpt[0-9])$/i
export async function saveAgent(config,name,content){
  if(typeof name!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,47}$/u.test(name)||name!==name.trim()||reserved.test(name))
    throw Error('Choose a unique agent name with letters, numbers, spaces, underscores or hyphens.')
  if(typeof content!=='string'||!content.trim()||content.length>500000||/\x00|\{(?:file|env):/i.test(content))
    throw Error('Invalid instructions or unsupported file or environment references.')
  const folder=join(config,'agents')
  await mkdir(folder,{recursive:true})
  if(!(await lstat(folder)).isDirectory())throw Error('Unsupported agent directory.')
  const path=join(folder,name+'.md')
  const render=body=>'---\ndescription: Tulipcode DOOM instructions\nmode: primary\n# tulipcode-managed '+createHash('sha256').update(body).digest('hex')+'\n---\n'+body
  const text=render(content.trim()+'\n')
  const stat=await lstat(path).catch(e=>{if(e.code!=='ENOENT')throw e})
  if(stat){
    if(!stat.isFile()||stat.size>2100000)throw Error('Agent name already in use.')
    const previous=await readFile(path,'utf8')
    if(previous===text)return name
    if(previous!==render(previous.split('\n').slice(5).join('\n')))throw Error('An existing or edited agent uses that name.')
  }
  const tmp=join(folder,'.'+randomUUID()+'.tmp')
  await writeFile(tmp,text,{flag:'wx',mode:0o600})
  try{
    if(stat)await rename(tmp,path)
    else await copyFile(tmp,path,constants.COPYFILE_EXCL)
  }finally{await unlink(tmp).catch(()=>{})}
  return name
}

