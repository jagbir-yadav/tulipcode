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
     status.textContent=label+' \u00b7 '+info.version+(info.configured?'':' \u00b7 Local preview')
     button.disabled=!info.configured
     if(!info.configured)button.title='No release signing key configured'
     button.onclick=async()=>{
       status.textContent='Checking for updates\u2026'
       button.disabled=true
       try{
         const result=await ui.check()
         status.textContent=label+' \u00b7 '+(result.status==='ready'?'Update ready':result.status==='up-to-date'?'Up to date':'No release available')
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
 function approve(item){
   clearTimeout(timer)
   notice?.remove()
   return new Promise(resolve=>{
     const dialog=el('dialog','tc-editor tc-approve')
     dialog.setAttribute('aria-label','Enable DOOM')
     const header=el('header',''),close=el('button','tc-dismiss')
     close.setAttribute('aria-label','Close')
     header.append(el('h2','','Enable '+item.name+'?'),close)
     const body=el('p','',item.hasTeam?'Five specialists and nine commands will be saved on this device. Browser access stays separate.':'Save this agent on this device and switch to it?')
     const footer=el('footer',''),cancel=el('button','','Cancel'),enable=el('button','tc-save','Enable DOOM')
     footer.append(cancel,enable)
     dialog.append(header,body,footer)
     close.onclick=cancel.onclick=()=>dialog.close()
     enable.onclick=()=>dialog.close('enable')
     dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='enable')}
     document.body.append(dialog)
     dialog.showModal()
   })
 }
 const pref='tulip.doom.source',draft='tulip.doom.local',last='tulip.doom.approved'
 const localMode=()=>localStorage.getItem(pref)==='local'
 async function previewUnavailable(){
   try{return (await ui.info()).configured===false}catch{return false}
 }
 const previewHint='Local preview is active. Fully quit and reopen Tulipcode after updating.'
 const published=data=>data.items.find(item=>item.id===data.defaultId&&(data.source==='Live'||data.source==='Offline copy'&&item.hasTeam&&localStorage.getItem(last)===JSON.stringify([item.id,item.version,'team'])))
 window.tulipPersonas=async function({apply,off,quick=false,active=false}){
   if(loading||document.querySelector('.tc-editor[open]'))return
   if(quick){
     loading=true
     try{
       if(active){
         await off()
         return announce('DOOM off \u00b7 Build')
       }
       if(localMode()){
         const text=localStorage.getItem(draft)
         if(!text?.trim())return announce('Use the pencil to write your local persona.')
         await apply(text)
         return announce('DOOM enabled \u00b7 My persona')
       }
       announce('DOOM \u00b7 Checking for updates\u2026',true)
       const data=await ui.catalog()
       const p=published(data)
       if(!p&&data.source!=='Live')return announce(await previewUnavailable()?previewHint:'Offline. Reconnect or choose My persona with the pencil.')
       if(!p)return announce('No online persona yet. Use the pencil to write your own.')
       const ref=JSON.stringify(p.hasTeam?[p.id,p.version,'team']:[p.id,p.version])
       const previous=localStorage.getItem(last)
       if((p.hasTeam||previous)&&previous!==ref&&!await approve(p))return
       announce('Connecting to '+p.name+'\u2026',true)
       await apply(null,p)
       localStorage.setItem(last,ref)
       announce('DOOM enabled \u00b7 '+p.name)
     }catch(error){
       const reason=String(error.message).split('Error: ').pop()
       announce(/^(An existing|Agent saved|Agent name|Choose a unique|Local agents|Invalid instructions|Workspace changed|Build unavailable)/.test(reason)?reason:'Could not switch agents. Check the workspace and retry.')
     }
     finally{loading=false}
     return
   }
   const modal=el('dialog','tc-editor')
   modal.setAttribute('aria-label','DOOM settings')
   const header=el('header',''),close=el('button','tc-dismiss')
   close.setAttribute('aria-label','Close settings')
   header.append(el('h2','','DOOM'),close)
   const group=el('div','tc-switch'),online=el('button','','Online'),mine=el('button','','My persona')
   group.append(online,mine)
   const summary=el('section','tc-name')
   const status=el('small','tc-source')
   const retry=el('button','tc-retry','Retry')
   const title=el('strong','','Checking for the published persona\u2026')
   const details=el('div','')
   details.append(title,status)
   summary.append(details,retry)
   summary.setAttribute('aria-live','polite')
   retry.hidden=true
   let ready=false
   const editor=el('textarea','tc-custom')
   editor.value=localStorage.getItem(draft)||''
   editor.placeholder='Write your own instructions\u2026'
   editor.setAttribute('aria-label','My persona')
   editor.maxLength=12000
   const note=el('p',''),save=el('button','tc-save','Save'),footer=el('footer','')
   footer.append(save)
   let local=localMode()
   function render(){
     editor.hidden=!local;summary.hidden=local
     mine.setAttribute('aria-pressed',String(local))
     online.setAttribute('aria-pressed',String(!local))
     save.disabled=local?!editor.value.trim():!ready
     note.textContent=(local?'Saved on this device only.':'The publisher\u2019s instructions replace workspace guidance while DOOM is on.')+(active?' Turn DOOM off and on to apply changes.':'')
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
   async function refresh(){
     retry.hidden=true
     ready=false
     render()
     status.textContent='Connecting...'
     let data
     try{data=await ui.catalog()}catch{}
     if(!modal.open)return
     const current=data?.items?.find(item=>item.id===data.defaultId)
     const live=data?.source==='Live'
     ready=!!(data&&published(data))
     title.textContent=current?.name||(live?'No persona published':'Unable to reach the catalog')
     status.textContent=ready?(current.hasTeam?(live?'Online':'Saved copy')+' · 5 specialists · 9 commands':'Online'):live?'Check again later':current?'Cached name. Reconnect to enable DOOM.':'Check your connection and retry.'
     if(!ready&&!live&&await previewUnavailable()){
       title.textContent='Local catalog unavailable'
       status.textContent=previewHint
     }else if(!data){
       title.textContent='Desktop connection unavailable'
       status.textContent='Fully quit Tulipcode and reopen it.'
     }
     retry.hidden=ready
     render()
   }
   retry.onclick=refresh
   await refresh()
 }
})()
