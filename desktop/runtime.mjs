import {app,ipcMain} from 'electron'
import {readFileSync} from 'node:fs'
import {connect,pickerSession} from './catalog.mjs'
const json=file=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'))
const config=json('tulip-config.json')
export const tulipCloud=connect({...config,folder:app.getPath('userData'),seeds:json('personas.json')})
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

