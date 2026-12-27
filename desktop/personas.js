// Catalog data stays in the Electron main process until requested. Only an explicit
// Apply goes back through the existing engine bridge, never to the catalog server.
(()=>{
 const el=(tag,cls,text)=>{
   const n=document.createElement(tag)
   n.className=cls
   if(text!==undefined)n.textContent=text
   if(tag==='button')n.type='button'
   return n
 }
 const ui=window.tulipCloud
 function settings(){
   const row=document.querySelector('.tc-about .tc-build')
   if(!row||row.dataset.cloud||!ui)return
   row.dataset.cloud='true'
   const status=el('small','tc-channel')
   row.after(status)
   const button=row.querySelector('button')
   ui.info().then(info=>{
     const label=info.channel==='stable'?'Stable':'Beta'
     status.textContent=label+' Â· '+info.version+(info.configured?'':' Â· Local preview')
     button.disabled=!info.configured
     if(!info.configured)button.title='No release signing key configured'
     button.onclick=async()=>{
       status.textContent='Checking for updatesâ€¦'
       button.disabled=true
       try{
         const result=await ui.check()
         status.textContent=label+' Â· '+(result.status==='ready'?'Update ready':result.status==='up-to-date'?'Up to date':'No release available')
       }catch{status.textContent='Update service unavailable'}
       finally{button.disabled=false}
     }
   })
 }
 new MutationObserver(records=>{
   for(const r of records)for(const n of r.addedNodes){
     if(n.nodeType===1&&(n.matches('.tc-build')||n.querySelector('.tc-build')))return settings()
   }
 }).observe(document.body,{subtree:true,childList:true})
 settings()
 let loading=false,notice,timer
 function announce(text,persist=false){
   clearTimeout(timer)
   notice?.remove()
   notice=el('div','tc-preset-status',text)
   notice.setAttribute('role','status')
   document.body.append(notice)
   if(!persist)timer=setTimeout(()=>notice.remove(),4500)
 }
 const pref='tulip.doom.source',draft='tulip.doom.local',last='tulip.doom.approved'
 const localMode=()=>localStorage.getItem(pref)==='local'
 const published=data=>data.source==='Live'&&data.items.find(item=>item.id===data.defaultId)
 window.tulipPersonas=async function({apply,quick=false,active=false}){
   if(loading||document.querySelector('.tc-editor[open]'))return
   if(quick){
     loading=true
     try{
       if(localMode()){
         const text=localStorage.getItem(draft)
         if(!text?.trim())return announce('Use the pencil to write your local persona.')
         await apply(text)
         return announce('DOOM enabled · My persona')
       }
       announce('DOOM · Checking for updates…',true)
       const data=await ui.catalog()
       const p=published(data)
       if(data.source!=='Live')return announce('Offline. Reconnect or choose My persona with the pencil.')
       if(!p)return announce('No online persona yet. Use the pencil to write your own.')
       const ref=JSON.stringify([p.id,p.version])
       const previous=localStorage.getItem(last)
       if(previous&&previous!==ref&&!confirm('Enable the revised '+p.name+' instructions? They replace workspace guidance while DOOM is on.'))return announce('DOOM remains off.')
       const content=await ui.select(p.id,p.version)
       if(!content)throw Error('Missing persona')
       await apply(content)
       localStorage.setItem(last,ref)
       announce('DOOM enabled · '+p.name)
     }catch{announce('Could not confirm activation. Check the connection and try again.')}
     finally{loading=false}
     return
   }
   const modal=el('dialog','tc-editor')
   modal.setAttribute('aria-label','DOOM settings')
   const header=el('header',''),close=el('button','tc-dismiss','×')
   close.setAttribute('aria-label','Close settings')
   header.append(el('h2','','DOOM'),close)
   const group=el('div','tc-switch'),online=el('button','','Online'),mine=el('button','','My persona')
   group.append(online,mine)
   const summary=el('section','tc-name','Checking for the published persona…')
   const editor=el('textarea','tc-custom')
   editor.value=localStorage.getItem(draft)||''
   editor.placeholder='Write your own instructions…'
   editor.setAttribute('aria-label','My persona')
   editor.maxLength=12000
   const note=el('p',''),save=el('button','tc-save','Save'),footer=el('footer','')
   footer.append(save)
   let local=localMode()
   function render(){
     editor.hidden=!local;summary.hidden=local
     mine.setAttribute('aria-pressed',String(local))
     online.setAttribute('aria-pressed',String(!local))
     save.disabled=local&&!editor.value.trim()
     note.textContent=(local?'Saved on this device only.':'The publisher’s instructions replace workspace guidance while DOOM is on.')+(active?' Turn DOOM off and on to apply changes.':'')
   }
   close.onclick=()=>modal.close()
   online.onclick=()=>{local=false;render()}
   mine.onclick=()=>{local=true;render();editor.focus()}
   editor.oninput=render
   save.onclick=()=>{
     try{
       if(local)localStorage.setItem(draft,editor.value)
       localStorage.setItem(pref,local?'local':'online')
       modal.close()
       announce(active?'Saved. Turn DOOM off and on to apply.':'Saved. Click DOOM to activate.')
     }catch{note.textContent='Could not save on this device.'}
   }
   modal.onclose=()=>modal.remove()
   modal.append(header,group,summary,editor,note,footer)
   document.body.append(modal);render();modal.showModal()
   try{
     const data=await ui.catalog(),p=published(data)
     summary.textContent=p?p.name:data.source==='Live'?'No persona published':'Offline'
   }catch{summary.textContent='Offline'}
 }
})()
