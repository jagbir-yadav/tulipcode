const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('tulipCloud',{
 catalog:()=>ipcRenderer.invoke('tulip:catalog'),
 select:(id,version)=>ipcRenderer.invoke('tulip:select',id,version),
 info:()=>ipcRenderer.invoke('tulip:info'),
 check:()=>ipcRenderer.invoke('arcode:update-check',{force:true})
})
