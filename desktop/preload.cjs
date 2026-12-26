const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('tulipCloud',{
 catalog:()=>ipcRenderer.invoke('tulip:catalog'),
 info:()=>ipcRenderer.invoke('tulip:info'),
 check:()=>ipcRenderer.invoke('arcode:update-check',{force:true})
})
