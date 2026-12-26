import {app,ipcMain} from 'electron'
import {readFileSync} from 'node:fs'
import {connect} from './catalog.mjs'
const json=file=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'))
const config=json('tulip-config.json')
export const tulipCloud=connect({...config,folder:app.getPath('userData'),seeds:json('personas.json')})
ipcMain.handle('tulip:catalog',()=>tulipCloud.catalog())
ipcMain.handle('tulip:info',()=>({version:app.getVersion(),channel:config.channel,configured:!!config.key}))

