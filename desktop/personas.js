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
     status.textContent=label+' · '+info.version+(info.configured?'':' · Local preview')
     button.disabled=!info.configured
     if(!info.configured)button.title='No release signing key configured'
     button.onclick=async()=>{
       status.textContent='Checking for updates…'
       button.disabled=true
       try{
         const result=await ui.check()
         status.textContent=label+' · '+(result.status==='ready'?'Update ready':result.status==='up-to-date'?'Up to date':'No release available')
       }catch{status.textContent='Update service unavailable'}
       finally{button.disabled=false}
     }
   })
 }
 new MutationObserver(settings).observe(document.body,{subtree:true,childList:true})
 settings()
 window.tulipPersonas=async function({apply,local}){
   if(document.querySelector('.tc-library'))return
   const modal=el('dialog','tc-library'), heading=el('header',''), close=el('button','tc-dismiss','×')
   modal.setAttribute('aria-label','DOOM persona library')
   close.setAttribute('aria-label','Close library')
   const status=el('span','tc-sync','Syncing…')
   status.setAttribute('role','status')
   heading.append(el('strong','','DOOM'),el('span','','Persona library'),status,close)
   const body=el('div','tc-library-body'),list=el('nav',''),detail=el('section','')
   list.setAttribute('aria-label','Personas')
   body.append(list,detail)
   const footer=el('footer',''),custom=el('button','','Local editor'),save=el('button','tc-apply','Apply & enable')
   const message=el('span','','')
   message.setAttribute('role','alert')
   footer.append(custom,message,save)
   modal.append(heading,body,footer)
   document.body.append(modal)
   modal.onclose=()=>modal.remove()
   close.onclick=()=>modal.close()
   custom.onclick=()=>{modal.close();local()}
   modal.showModal()
   let selected,busy=false
   save.disabled=true
   modal.oncancel=e=>{if(busy)e.preventDefault()}
   save.onclick=async()=>{
     if(!selected||busy)return
     busy=true
     save.disabled=custom.disabled=close.disabled=true
     message.textContent='Applying…'
     try{
       await apply(selected.content)
       modal.close()
     }catch{
       message.textContent='Could not confirm activation. Check the local editor.'
     }finally{busy=false;save.disabled=custom.disabled=close.disabled=false}
   }
   try{
     const data=await ui.catalog()
     if(!modal.open)return
     status.textContent=data.source+(data.revision?' · r'+data.revision:'')
     if(!data.items.length)detail.textContent='No published personas. You can still use the local editor.'
     for(const p of data.items){
       const b=el('button','')
       const art=el(p.art?'img':'span','tc-persona-art',p.art?'':p.name[0])
       if(p.art){art.src=p.art;art.alt=''}
       b.append(art,el('span','',p.name))
       b.onclick=()=>{
         if(busy)return
         selected=p
         for(const item of list.children)item.setAttribute('aria-pressed',String(item===b))
         detail.replaceChildren(el('small','',(p.featured?'FEATURED   /   ':'')+'VERSION '+p.version),
           el('h2','',p.name),el('p','',p.summary),el('pre','',p.content),
           el('p','tc-advisory','Applying replaces your current DOOM instructions and enables them in place of workspace guidance. Save any custom instructions first. Future revisions require your approval.'))
         detail.scrollTop=0
         save.disabled=false
       }
       list.append(b)
       if(!selected)b.click()
     }
   }catch{status.textContent='Offline';detail.textContent='Library unavailable. Open the local editor to continue.'}
 }
})()
