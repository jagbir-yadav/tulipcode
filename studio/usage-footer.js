// Preview controls for provider-reported usage.
(function(){
  if(window.__tcUsageFooter)return
  window.__tcUsageFooter=true
  const BAR_HEIGHT=40
  const key='tulip.usage.watch'
  let autoRotate=localStorage.getItem(key)==='true'
  const style = document.createElement("style");
  style.id = "ui-toolbar-styles";
  style.textContent = `
    #ui-bar {
      position:fixed; left:12px; bottom:4px; z-index:30; max-width:calc(100vw - 24px);
      display:flex; align-items:center; gap:0; box-sizing:border-box; height:33px;
      border:1px solid var(--kit-border-base,#7776); border-radius:10px;
      color:var(--kit-text-base,#eee); background:var(--kit-bg-layer-01,#191a1d);
      box-shadow:inset 0 1px 0 #ffffff09,0 2px 5px #0001;
      font:500 12px/1.2 "Segoe UI",sans-serif; user-select:none; -webkit-app-region:no-drag;
    }
    #ui-bar > div {display:flex;align-items:center;min-width:0}
    #ui-bar .tc-network-pill-group::before {content:"";width:1px;height:15px;background:var(--kit-border-base,#7776)}
    #ui-bar button {
      display:flex;align-items:center;justify-content:center;gap:7px;background:transparent;
      color:inherit;font:inherit;white-space:nowrap;border:0;border-radius:8px;cursor:pointer;
      margin:2px;padding:0 10px;height:27px;transition:background .15s;-webkit-app-region:no-drag;
    }
    #ui-bar button:hover:not(:disabled){background:color-mix(in srgb,currentColor 8%,transparent)}
    #ui-bar button:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
    #ui-bar button:disabled{opacity:.65;cursor:default}
    #ui-bar .tc-reset-icon{width:15px;height:15px;opacity:.85}
    #ui-bar .tc-network-switch{display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;min-width:25px}
    #ui-bar .tc-network-thumb{width:6px;height:6px;background:currentColor;border-radius:50%;opacity:.5}
    #ui-bar [aria-pressed=true] .tc-network-thumb{background:#49c58e;opacity:1;box-shadow:0 0 0 3px #49c58e1a}
    @media(prefers-reduced-motion:no-preference){
      #ui-bar [aria-busy=true] .tc-reset-icon{animation:tc-network-spin .95s linear infinite}
      @keyframes tc-network-spin{to{transform:rotate(360deg)}}
    }
    #ui-toast {
      position: fixed; bottom: 52px; left: 50%;
      transform: translateX(-50%) translateY(20px);
      background:var(--kit-bg-layer-02,#191a1d);color:var(--kit-text-base,#eee);border:1px solid var(--kit-border-base,#7776);
      padding: 9px 16px; border-radius: 8px;
      font-size: 12.5px; font-weight: 500;
      box-shadow: 0 8px 24px rgba(0, 0, 0, .25);
      z-index: 1000000; opacity: 0; pointer-events: none;
      transition: all .25s cubic-bezier(.16, 1, .3, 1);
      max-width: 70vw; text-align: center;
    }
    #ui-toast.show { transform: translateX(-50%) translateY(0); opacity: 1; }
  `;
  document.head.appendChild(style);

  function mount() {
    if (document.getElementById("ui-bar")) return;

    const toast = document.createElement("div");
    toast.id = "ui-toast";
    toast.setAttribute("role","status");
    document.body.appendChild(toast);
    let toastTimer = null;
    function showToast(msg, duration = 3500) {
      toast.textContent = msg;
      toast.classList.add("show");
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("show"), duration);
    }

    const bar = document.createElement("div");
    bar.id = "ui-bar";
    bar.innerHTML = `
      <div class="tc-reset-group" id="ui-reset-group" data-tone="protected" data-slot="arcode-reset-pill">
        <button type="button" class="tc-reset-main" id="ui-btn-reset" title="Check usage and provider reset times">
          <svg class="tc-reset-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/></svg>
          <span id="ui-reset-label">Check limits</span>
        </button>
      </div>
      <div class="tc-network-pill-group" id="ui-auto-group" data-enabled="${autoRotate ? "true" : "false"}">
        <button type="button" class="tc-network-main" id="ui-chk-auto" aria-pressed="${autoRotate ? "true" : "false"}" title="Refresh usage at the provider reset time">
          <span>Auto-refresh</span>
          <span class="tc-network-switch" aria-hidden="true"><span class="tc-network-thumb"></span><span id="tc-auto-state"></span></span>
        </button>
      </div>
    `;
    document.body.appendChild(bar);

    const resetBtn = document.getElementById("ui-btn-reset");
    const resetLabel = document.getElementById("ui-reset-label");
    const autoBtn = document.getElementById("ui-chk-auto");


    function render(){
      autoBtn.setAttribute('aria-pressed',String(autoRotate))
      document.getElementById('tc-auto-state').textContent=autoRotate?'On':'Off'
    }
    const root=document.getElementById('root')
    if(root)root.style.height='calc(100dvh - 40px)'
    function openUsage(){
      if(window.dispatchEvent(new Event('tulip:usage',{cancelable:true})))showToast('Open a session to check usage.')
    }
    resetBtn.onclick=openUsage
    let timer
    function schedule(){
      clearTimeout(timer)
      const at=Number(localStorage.getItem('tulip.usage.next'))
      if(!autoRotate||at<=Date.now()||!Number.isFinite(at))return
      const wait=()=>{
        const delay=at+1500-Date.now()
        if(delay>0)timer=setTimeout(wait,Math.min(delay,2147483647))
        else if(autoRotate&&!document.querySelector('[role=dialog],dialog[open]'))openUsage()
      }
      wait()
    }
    window.addEventListener('tulip:usage-time',schedule)
    autoBtn.onclick=()=>{
      autoRotate=!autoRotate
      localStorage.setItem(key,String(autoRotate))
      render()
      schedule()
      if(autoRotate)openUsage()
    }
    render()
    schedule()
  }
  mount()
})()
