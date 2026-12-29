import {app,ipcMain} from 'electron'
import {readFileSync} from 'node:fs'
import {connect,pickerSession} from './catalog.mjs'
const json=file=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'))
const config=json('tulip-config.json')
export const tulipCloud=connect({...config,folder:app.getPath('userData'),seeds:json('personas.json')})
import {installTeam} from './team-install.mjs'
const teamRoot=join(process.env.OPENCODE_DESKTOP_TEST_ROOT||app.getPath('appData'),'tulipcode','coding-team')
process.env.OPENCODE_CONFIG_DIR ||= teamRoot
const pickers=new WeakMap()
ipcMain.handle('tulip:catalog',async({sender})=>{
  const session=pickerSession()
  pickers.set(sender,session)
  return session.preview(await tulipCloud.catalog())
})
ipcMain.handle('tulip:select',({sender},id,version)=>{
  const session=pickers.get(sender)
  if(!session)throw Error('Open the library first.')
  return session.select(id,version)
})
ipcMain.handle('tulip:info',()=>({version:app.getVersion(),channel:config.channel,configured:!!config.key}))

import {saveAgent} from './agents.mjs'
import {join} from 'node:path'
ipcMain.handle('tulip:install-agent',async({sender,senderFrame},id,version)=>{
  if(senderFrame!==sender.mainFrame||!senderFrame.url.startsWith('oc://renderer/'))throw Error('Desktop only')
  const session=pickers.get(sender)
  if(!session)throw Error('Refresh the catalog.')
  const item=session.takePublished(id,version)
  if(process.env.OPENCODE_CONFIG_DIR===teamRoot){
    if(item.team)return installTeam(teamRoot,item)
    await installTeam(teamRoot,null)
  }else if(item.team)throw Error('Local agents use a custom configuration directory. Keep it or remove the override to use a team.')
  return saveAgent(join(process.env.XDG_CONFIG_HOME||join(app.getPath('home'),'.config'),'opencode'),item.name,item.content)
})
