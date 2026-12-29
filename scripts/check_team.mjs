import assert from 'node:assert/strict'
import {mkdtemp,rm,readFile,writeFile,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {defaults} from '../shared/team.mjs'
import {installTeam} from '../desktop/team-install.mjs'
import {pickerSession} from '../desktop/catalog.mjs'
const root=await mkdtemp(join(tmpdir(),'tc-bundle-'))
const item={name:'DoomV1',content:'Review the code.',team:defaults,id:'doom',version:1}
try{
 const session=pickerSession()
 const view=session.preview({source:'Offline copy',items:[item],defaultId:'doom'})
 assert.equal(view.items[0].team,undefined)
 assert.equal(view.items[0].hasTeam,true)
 assert.equal(await installTeam(root,session.takePublished('doom',1)),'tc-DoomV1')
 assert.equal((await readdir(join(root,'agents'))).length,6)
 assert.equal((await readdir(join(root,'commands'))).length,9)
 await installTeam(root,item)
 const file=join(root,'agents','tc-warden.md')
 const old=await readFile(file,'utf8')
 assert.match(old,/effect: deny/)
 await assert.rejects(installTeam(root,{...item,team:{...defaults,scout:'{env:KEY}'}}))
 await installTeam(root,{...item,team:{...defaults,warden:'Second version'}})
 assert.match(await readFile(file,'utf8'),/Second version/)
 await installTeam(root,item)
 assert.equal(await readFile(file,'utf8'),old)
 await writeFile(file,'customer edit')
 await assert.rejects(installTeam(root,null),/edited/)
 assert.equal(await readFile(file,'utf8'),'customer edit')
 await writeFile(file,old)
 await installTeam(root,null)
 await assert.rejects(readFile(file),{code:'ENOENT'})
 console.log('PASS package install, metadata, update, restore, edit protection and withdrawal')
}finally{await rm(root,{recursive:true,force:true})}
