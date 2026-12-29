const openLibrary=(quick=false)=>{
  const server=l(), start=controls(), scope=start?.scope
  if(!server?.http?.url||!window.tulipPersonas||!scope)return
  const check=()=>{
    const now=controls()
    if(gone||l()?.http?.url!==server.http.url||now?.scope!==scope)throw Error('Workspace changed')
    return now
  }
  const build=()=>check().select(check().options.find(id=>id.toLowerCase()==='build')||'build')
  const disableLegacy=async()=>{
    check()
    const res=await fetch(new URL('/_arcodeapp/abliterated?enabled=0',server.http.url),
      {method:'POST',headers:u(server),signal:AbortSignal.timeout(10000)})
    if(!res.ok||(await res.json()).enabled!==false)throw Error('Cannot disable previous instructions')
    setLegacy(false)
  }
  const apply=async(content,item)=>{
    check()
    if(!item){
      const post=async(path,body)=>{
        check()
        const res=await fetch(new URL('/_arcodeapp/abliterated'+path,server.http.url),
          {method:'POST',headers:{...u(server),'content-type':'application/json'},body,signal:AbortSignal.timeout(10000)})
        if(!res.ok)throw Error('Cannot save local instructions')
        return res.json()
      }
      if(!(await post('/content',JSON.stringify({content}))).ok)throw Error('Not saved')
      if(!(await post('?enabled=1')).enabled)throw Error('Not enabled')
      setLegacy(true)
      return
    }
    if(!['localhost','127.0.0.1','[::1]'].includes(new URL(server.http.url).hostname))throw Error('Local agents require a local workspace.')
    const name=await window.tulipCloud.installAgent(item.id,item.version)
    check()
    // Refresh the running service before invalidating the renderer's list.
    const reload=await fetch(new URL('/api/location/reload',server.http.url),{
      method:'POST',headers:u(server),signal:AbortSignal.timeout(12000)
    })
    if(!reload.ok)throw Error('Agent saved. The local service could not reload its settings.')
    for(let attempt=0;attempt<9;attempt++){
      await new Promise(resolve=>setTimeout(resolve,attempt===0?400:500))
      await check().refresh()
      const ctl=check()
      const selected=ctl.options.find(id=>id===name)||ctl.options.find(id=>id.toLowerCase()===name.toLowerCase())
      if(!selected)continue
      ctl.select(selected)
      if(check().current!==selected)throw Error('The agent did not switch.')
      localStorage.setItem('tulip.doom.agent',selected)
      setManaged(selected)
      return
    }
    throw Error('Agent saved. Reload the workspace configuration and retry.')
  }
  const off=async()=>{
    if(legacy())await disableLegacy()
    build()
    if(check().current?.toLowerCase()!=='build')throw Error('Build unavailable')
  }
  return window.tulipPersonas({apply,off,quick,active:r()})
}
