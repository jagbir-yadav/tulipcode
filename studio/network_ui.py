"""Apply the local UI fixes to the packaged Solid renderer and future rebrands.

The upstream release ships compiled modules. Match the expected templates
exactly and prepare every change in memory before updating the installed files.
"""
from pathlib import Path
import json

STUDIO = Path(__file__).parent
MARK = '/* tulipcode:network-ui-v1 */'


def replace(src, before, after):
    count = src.count(before)
    if count != 1:
        raise ValueError(f'Expected one renderer anchor {before[:65]!r}, found {count}')
    return src.replace(before, after)


def section(src, start, end):
    i = src.index(start)
    return src[i:src.index(end, i + len(start))]


def main(src):
    status = (STUDIO / 'network-status.js').read_text('utf8')
    src = replace(src, section(src, 'function M$n(e)', 'function N$n(e)'), status + '\n')
    src = replace(src, 'Open Network Shield and Usage Reset settings"title="Network Shield &amp; Auto Usage Reset',
                  'Open network settings"title="Network settings')
    src = replace(src, 'Switch IP and reset usage now"title="Reset usage / Switch IP now',
                  'Refresh network status"title="Refresh network status')
    old = section(src, 'function W$n()', 'function G$n(')
    # Keep the existing GET, polling, and stale-request protection. The footer
    # refresh control no longer performs a network switch behind a reset label.
    ui = replace(old, 'if(!a||o!==l)return;', 'if(o!==l)return false;if(!a?.state||!a.config){r(null);return}')
    ui = replace(ui, 'catch{o===l&&r(null)}', 'catch{if(o!==l)return false;r(null)}')
    ui = replace(ui, 'Usage Limit Reset (${k9(u.method)})', 'Network switched (${k9(u.method)})')
    ui = replace(ui, '`Usage Limit Reset Failed`,description:u.fromIp',
                 '`Network switch failed`,description:!u.ok?tcConnectionDetail(a.config,u.detail):u.fromIp')
    ui = replace(ui, section(ui, 'let f=async r=>', ',p=P(()=>'), """let f=async event=>{
      event.stopPropagation()
      if(i()||n()?.state.rotating)return
      a(true)
      try{await tcRefreshStatus(d,n,HJ)}finally{a(false)}
    }""")
    ui = replace(ui, 'pillLabel:`Switching…`,badgeLabel:`Switching IP…`',
                 'pillLabel:`Shield`,badgeLabel:`Checking…`')
    ui = replace(ui, 'badgeLabel:`Network Shield`,ready:!0', 'badgeLabel:`Unavailable`,ready:!1')
    ui = replace(ui, 'if(!e)return`Connecting`;', 'if(!e||!p().ready)return p().badgeLabel;')
    ui = replace(ui, 'return e.config.enabled&&e.config.mode!==`direct`&&e.config.autoRotateOnLimit?`Auto-Reset Ready`:`Off`',
                 'return p().badgeLabel')
    ui = replace(ui, 'return n()?.state.currentIp', 'return p().ready&&n()?.state.currentIp')
    ui = replace(ui, 'a=!o()&&n()?.state.currentIp?', 'a=p().ready&&!o()&&n()?.state.currentIp?')
    return replace(src, old, ui)


def dialog(src):
    # Keep the number/order of elements used by Solid's template bindings.
    replacements = [
        ('Usage Shield &amp; Auto-Reset', 'Network Shield'),
        (section(src, '<strong>Zero setup needed:', '</span></div>'),
         '<strong>Free messages</strong> renew on the <strong>provider’s schedule</strong>. '
         'Changing your connection cannot reset that allowance. Check the reset time in chat or choose another model.'),
        ('Most people never need to change this from Automatic', 'Choose how this app connects.'),
        ('Keep both checked for hands-free usage resets', 'These preferences affect connection changes and retries.'),
        ('Reset tulipcode usage limits automatically', 'Try a network switch when a limit is reported'),
        ('Continue my chat automatically after resetting', 'Resume chat after a network switch'),
        ('Automatic (Recommended)', 'Automatic'),
        ('Hands-Free', 'Auto'),
        ('Best for almost everyone. Automatically keeps tulipcode usage reset running with zero setup.',
         'Uses the available network methods. Requires a working connection.'),
        ('Use your normal internet connection directly without usage limit resetting.',
         'Use your normal internet connection.'),
        ('Fast Cloudflare privacy tunnel. Recommended primary path for smooth tulipcode limits.',
         'Use a Cloudflare WARP connection.'),
        ('badge:t?.torPortOpen?`Ready`', 'badge:t?.torPortOpen?`Listening`'),
        ('Already built inside tulipcode — works right away even if WARP is blocked on your network.',
         'Uses the built-in network service. Test the connection to verify internet access.'),
        ('e?.enabled&&e.mode===`auto`?`Active`:`Auto`',
         'e?.enabled&&e.mode===`auto`?`Selected`:`Auto`'),
        ('var e=w(()=>!!V()?.currentIp);return()=>e()?w(()=>!!rt())()?V().currentIp:`Hidden (Active)`:`Checking…`',
         "return()=>lt()?'Testing…':V()?.rotating?'Switching…':tcChecked()&&V()?.currentIp?"
         "(rt()?V().currentIp:'IP hidden'):cn().badgeLabel"),
        ('cn=x(()=>oe({config:z(),state:V(),capabilities:U()}))',
         "tcChecked=()=>V()?.lastStatus==='ok'&&!V()?.lastError&&!V()?.rotating,"
         "cn=x(()=>oe({config:z(),state:V(),capabilities:U()}))"),
        ('get when(){return V()?.currentIp}', 'get when(){return tcChecked()&&V()?.currentIp}'),
        ('get when(){return V()?.currentColo}', 'get when(){return tcChecked()&&V()?.currentColo}'),
        ('get when(){return V()?.currentCountry}', 'get when(){return tcChecked()&&V()?.currentCountry}'),
        ('!!V()?.lastProbeAt', 'tcChecked()&&!!V()?.lastProbeAt'),
        ('Click Test Connection to check right now', 'Use Test Connection to verify access.'),
        ('e().activeMethod!==`direct`', "!['direct','auto'].includes(e().activeMethod)"),
        ('e().autoRotateOnLimit?`Auto-reset active`:`Manual mode`',
         'e().enabled&&e().autoRotateOnLimit?`Auto switch`:`Manual mode`'),
        ('Recommended: uses WARP, VPN or Tor automatically on limits', 'Use available network methods automatically'),
        (section(src, 'Already set up automatically. When tulipcode', '`'),
         'Manage connections here. Message limits and reset times are set by your model provider.'),
        (' resets this hour', ' switches this hour'),
        ('Resetting…', 'Switching…'),
        ('Reset Limit Now', 'Switch network'),
        ('No rotations recorded yet. Rotations trigger automatically on message/rate limits or when you click Rotate IP Now.',
         'No network switches recorded yet.'),
        ('`IP & Identity Rotated`:`Rotation Failed`,description:n.result?.toIp?',
         "`Network switched`:`Network switch failed`,description:!n.ok&&(t||n.config?.mode)==='auto'?"
         "'Automatic switching failed. Check your network settings.':n.result?.toIp?"),
    ]
    for before, after in replacements:
        src = replace(src, before, after)
    return src


def timeline(src):
    # Reuse the adjacent budget-limit controls and the existing model.choose
    # command. Preserve the provider's localized message and time in both views.
    for container, separator, button in [('W_', 'G_', 'K_'), ('Ix', 'Lx', 'Rx')]:
        original = 'q(V,{get when(){return o()},children:e=>(()=>{var t='+container+'();return R(t,e),t})()})'
        action = """q(V,{get when(){return o()},children:notice=>{
          const box=CONTAINER()
          R(box,notice,null)
          R(box,q(H,{get when(){return e.actions?.chooseModel},children:choose=>{
            const btn=BUTTON()
            btn.setAttribute('data-tc-limit-action','')
            btn.$$click=()=>choose()()
            R(btn,()=>r.t('ui.sessionTurn.budgetLimit.switchModel'))
            return [SEPARATOR(),btn]
          }}),null)
          return box
        }})"""
        src = replace(src, original, action.replace('CONTAINER', container)
                      .replace('SEPARATOR', separator).replace('BUTTON', button))
    return src


def usage_dialog(src):
    # The stock listener posts to a hidden local counter reset and reloads
    # the whole app. Use the dialog's real, existing usage query instead.
    src = replace(src, 'children:e=>b(te,{get info()', 'children:e=>b(te,{refresh:c,get loading(){return a.loading},get info()')
    src = replace(src, 'b(K,{get children()', 'b(K,{refresh:c,get loading(){return a.loading},get children()')
    src = replace(src, 'b(K,{get footer()', 'b(K,{refresh:e.refresh,get loading(){return e.loading},get footer()')
    src = replace(src, section(src, 'function K(e){let r=t(),i=x()', 'return b(l,{fit:!0,containerClass:'),
                  'function K(e){let r=t();')
    hidden = section(src, 'b(_,{when:!1,get children(){return b(h,{variant:`ghost`', ']}}),null),t}})}function q(e)')
    return replace(src, hidden, """b(h,{variant:'ghost',onClick:()=>{if(!e.loading)e.refresh()},
        get disabled(){return e.loading},title:'Check the usage reported by your provider',
        get children(){return e.loading?'Checking…':'Refresh usage'}})""")


def usage_timeline(src):
    src = replace(src, 'chooseModel:()=>t.trigger(`model.choose`),openAttachment:h',
                  'chooseModel:()=>t.trigger(`model.choose`),viewUsage:()=>t.trigger(`usage.view`),openAttachment:h')
    src = replace(src, 'get chooseModel(){return e.isChild()?void 0:t.chooseModel},',
                  'get chooseModel(){return e.isChild()?void 0:t.chooseModel},get viewUsage(){return e.isChild()?void 0:t.viewUsage},')
    for container, button in [('W_', 'K_'), ('Ix', 'Rx')]:
        head = 'const box='+container+'()\n          R(box,notice,null)'
        src = replace(src, head, head + """
          box.classList.add('tc-limit')
          const clock=document.createElement('span')
          clock.className='tc-reset-time'
          R(box,clock,null)
          Y(()=>{
            const at=a().resetAt
            let timer
            function update(){
              const minutes=Math.ceil((at-Date.now())/60000)
              clock.textContent=tcResetLabel(at,Date.now())
              if(minutes>0 && clock.textContent)
                timer=setTimeout(update,Math.max(500,Math.min(60000,at-Date.now()-(minutes-1)*60000+100)))
            }
            update()
            X(()=>clearTimeout(timer))
          })
          R(box,q(H,{get when(){return e.actions?.viewUsage},children:show=>{
            const usage=BUTTON()
            usage.$$click=()=>show()()
            usage.textContent='Check usage'
            return usage
          }}),null)""".replace('BUTTON', button))
    return src + """
function tcResetLabel(at,now){
  if(!Number.isFinite(at)||!Number.isFinite(new Date(at).getTime())||at<=0)return ''
  const minutes=Math.ceil((at-now)/60000)
  if(minutes<=0)return 'Reset time passed'
  const hours=Math.floor(minutes/60)
  return 'Reset in '+(hours?hours+'h ':'')+(minutes%60)+'m'
}
"""


def usage_auto_refresh(src):
    if 'function tcNextUsageReset(' in src:
        return src
    src=replace(src,'s=0,c=()=>{let e=++s;o({loading:!0,failed:!1}),r.location.usage.invalidate',"""s=0,resetTimer,
    planReset=(info)=>{
      clearTimeout(resetTimer)
      const at=tcNextUsageReset(info,Date.now())
      if(at===undefined)return
      const wait=()=>{
        const delay=at+1500-Date.now()
        if(delay>0)resetTimer=setTimeout(wait,Math.min(delay,2147483647))
        else c()
      }
      wait()
    },c=()=>{clearTimeout(resetTimer);let e=++s;o({loading:!0,failed:!1}),r.location.usage.invalidate""")
    src=replace(src,'e===s&&o({loading:!1,failed:!1})','if(e===s){o({loading:!1,failed:!1});planReset(r.location.usage.limits(n.location))}')
    src=replace(src,'w(c),C(()=>s++);','w(c),C(()=>{s++;clearTimeout(resetTimer)});')
    return src+"""
function tcNextUsageReset(info,now){
  const rows=[...(info?.budgets??[]),...Object.values(info?.go??{})]
  let next
  for(const row of rows){
    const at=row?.resetsAt
    if(Number.isFinite(at)&&at>now&&at<=8640000000000000&&(next===undefined||at<next))next=at
  }
  return next
}
"""


def patch_ui(assets):
    chunks = json.loads((STUDIO.parent/'engine/lock.json').read_text('utf8'))['chunks']
    edits = {}
    for name, transform in [(chunks['main'], main),
                            (chunks['network'], dialog),
                            (chunks['timeline'], timeline)]:
        path = assets / name
        src = path.read_text('utf8')
        if MARK not in src[:120]:
            edits[path] = MARK + '\n' + transform(src)
    usage_mark='/* tulipcode:usage-ui-v1 */'
    for name, transform in [(chunks['usage'], usage_dialog), (chunks['timeline'], usage_timeline)]:
        path = assets / name
        src = edits[path] if path in edits else path.read_text('utf8')
        if not src.startswith(usage_mark):
            edits[path] = usage_mark + '\n' + transform(src)
    usage=assets/chunks['usage']
    edits[usage]=usage_auto_refresh(edits.get(usage) or usage.read_text('utf8'))
    # Expose non-sensitive state to the toolbar without parsing the masked IP
    # or replacing either of the native Solid click handlers.
    path = assets / chunks['main']
    src = edits.get(path) or path.read_text('utf8')
    if 'data-tc-network-action' not in src:
        edits[path] = replace(src, 'var r=m(),a=p().ready&&!o()&&n()?.state.currentIp?', """
        const snapshot=n(), cfg=snapshot?.config, status=p()
        const waiting=i()||status.tone==='rotating'
        const setup=!cfg?.enabled||cfg.mode==='direct'||status.badgeLabel==='Setup needed'||
          (cfg.mode==='auto'&&!status.ready&&(!cfg.activeMethod||['direct','auto'].includes(cfg.activeMethod)))||
          (cfg.mode==='cloudflare-warp'&&snapshot.capabilities?.warpInstalled===false)
        H(t,'data-tc-network-action',waiting?'checking':setup?'setup':'refresh')
        H(t,'data-tc-network-status',status.badgeLabel)
        var r=m(),a=p().ready&&!o()&&n()?.state.currentIp?""")
    for path, content in edits.items():
        pending = path.with_suffix('.js.tmp')
        pending.write_bytes(content.encode('utf8'))
        pending.replace(path)
