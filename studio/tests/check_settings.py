"""Exercise the installed toolbar and settings with native templates and no network service."""
from pathlib import Path
import os,re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
(root/'studio/previews').mkdir(exist_ok=True)
web=root/'TULIPCODE/desktop-pkg/out/renderer'
assets=web/'assets'
bundle=next(assets.glob('main-*.js')).read_text('utf8')
shield=next(assets.glob('arcode-egress*.js')).read_text('utf8')
def template(source,name):
    return source.split(name+'=')[1].split('(`',1)[1].split('`)',1)[0]

html="""<!doctype html><html data-arcode-appearance=dark><meta charset=utf-8>
<link rel=stylesheet href="/assets/main-DDjVURoH.css"><link rel=stylesheet href="/tulip.css">
<style>html{color-scheme:dark;--kit-text-base:#eee;--kit-text-muted:#bbb;--kit-bg-base:#151617;
--kit-border-base:#343539;--kit-border-strong:#414249;--kit-bg-layer-01:#222326;--kit-bg-layer-02:#2a2c2e}
body{background:#151617;color:#eee;font:14px Segoe UI,sans-serif}
header[data-slot=titlebar-v2]{display:flex;justify-content:end;align-items:center;height:44px;
  background:#1b1c1e;border-bottom:1px solid #313237;padding-right:10px}
</style>
<body><header data-slot=titlebar-v2><div class="flex items-center">__ACCOUNTS__</div></header>
<footer class=oc-toolbar>
<button class=oc-version-pill>v2 beta</button>
<div class=oc-egress-pill-group data-tc-network-action=setup data-tc-network-status="Setup needed">
<button class=oc-egress-pill-main></button><button class=oc-egress-pill-rotate></button></div>
<button class=oc-theme-trigger>Settings</button></footer>
<dialog class=oc-appearance><header class=oc-appearance-header><h2>Appearance</h2><button class=oc-close>×</button></header>
<div class=oc-appearance-tools><input type=search></div>
<div class=oc-appearance-body><section class=oc-effects-controls></section></div>
<footer class=oc-appearance-footer></footer></dialog>
<template id=network><div data-component=dialog-v2 data-size=x-large data-fit><div data-slot=dialog-container>
<div data-slot=dialog-content><div data-slot=dialog-header><div>__HEADER__</div><button data-slot=dialog-close-button>×</button></div>
<div class=oc-egress-body data-slot=dialog-body>__PANEL__</div><div data-slot=dialog-footer>Done</div>
</div></div></div></template>
<script>
const q=s=>document.querySelector(s), d=q('dialog'),group=q('.oc-egress-pill-group')
window.checks=0
window.providerClicks=[]
window.header=q('header').innerHTML
document.addEventListener('click',e=>{
 const provider=e.target.closest('.oc-account-pill')
 if(provider)providerClicks.push(provider.dataset.provider)
})
q('.oc-theme-trigger').onclick=()=>d.showModal()
q('.oc-close').onclick=()=>d.close()
q('.oc-egress-pill-main').onclick=()=>setTimeout(()=>{
 document.body.append(q('#network').content.cloneNode(true))
 q('[data-slot=dialog-close-button]').onclick=()=>q('[data-component=dialog-v2]').remove()
 for(const label of ['Automatic','Cloudflare WARP','Built-in Backup Shield','Turn Shield Off']){
  q('.oc-egress-simple-grid').insertAdjacentHTML('beforeend','<button class=oc-egress-mode-card><strong>'+label+'</strong></button>')
 }
},80)
q('.oc-egress-pill-rotate').onclick=()=>{
 window.checks++
 group.dataset.tcNetworkAction='checking'
 setTimeout(()=>Object.assign(group.dataset,{tcNetworkAction:'refresh',tone:'protected',tcNetworkStatus:'Connected'}),120)
}
</script><script src="/studio.js"></script></body></html>"""
html=html.replace('__PANEL__',template(shield,'Be')+'</button></div></div>').replace('__HEADER__',template(shield,'ve')+'</button></div></span>')
html=html.replace('__ACCOUNTS__',''.join(template(bundle,t)+'</span></button>' for t in ['dfn','ffn']))
html=html.replace('main-DDjVURoH.css',next(assets.glob('main-*.css')).name)
def serve(route):
    path=route.request.url.split('test/',1)[-1]
    if not path:return route.fulfill(body=html,content_type='text/html')
    f=(web/path).resolve()
    if f.is_relative_to(web) and f.is_file():return route.fulfill(path=f)
    route.abort()
bins=list((Path(os.environ['LOCALAPPDATA'])/'ms-playwright').glob('chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe'))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=bins[-1] if bins else None)
    page=b.new_page()
    page.set_default_timeout(3000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',serve)
    for w in [1280,720,390]:
        page.set_viewport_size(dict(width=w,height=800))
        page.goto('http://settings.test/')
        usage=page.get_by_role('button',name='Check provider usage')
        usage.click()
        assert page.get_by_text('Open a session to check usage').is_visible()
        page.evaluate("()=>{window.usageChecks=0;window.addEventListener('tulip:usage',e=>{e.preventDefault();usageChecks++})}")
        usage.click()
        assert page.evaluate("usageChecks===1&&checks===0")
        key=page.locator('button.tc-reactor')
        assert key.text_content()=='SHIELD' and 'Set up' in key.get_attribute('aria-label')
        assert page.evaluate("q('.oc-toolbar').getBoundingClientRect().height===0")
        assert page.locator('header .tc-tools .tc-gear').is_visible()
        accounts=page.locator('.tc-provider-list .oc-account-pill')
        assert accounts.count()==2 and not accounts.first.is_visible()
        page.click('.tc-providers')
        assert accounts.all_inner_texts()==['Qoder','Freebuff']
        panel=page.locator('.tc-provider-list').bounding_box()
        assert panel['x']>=0 and panel['x']+panel['width']<=w and panel['y']>=43,panel
        accounts.first.click()
        assert not accounts.first.is_visible()
        page.focus('.tc-providers')
        page.keyboard.press('ArrowDown')
        page.keyboard.press('ArrowDown')
        page.keyboard.press('Enter')
        assert page.evaluate("providerClicks.join(',')==='qoder,freebuff'")
        page.click('.tc-providers')
        page.keyboard.press('Escape')
        assert not accounts.first.is_visible()
        page.evaluate("q('header').innerHTML=window.header")
        page.wait_for_selector('header .tc-reactor')
        assert page.locator('.tc-providers').count()==1
        def check_key():
            box=key.bounding_box()
            assert (box['width'],box['height'])==(32 if w<490 else 91,28),box
            assert w<490 or key.evaluate("""e=>e.querySelector('img').getBoundingClientRect().right
                                  < e.querySelector('span').getBoundingClientRect().left""")
        check_key()
        assert not key.locator('i').is_visible()
        page.click('.tc-reactor')
        page.wait_for_selector('.tc-shield')
        assert page.evaluate('checks===0')
        assert page.locator('.tc-folded').count()==2
        page.locator('.tc-disclosure').first.click()
        assert page.locator('textarea').is_visible()
        for selector in ['.tc-settings-nav:visible','.oc-egress-body','.tc-shield']:
            dims=page.locator(selector).evaluate('el=>[el.scrollWidth,el.clientWidth]')
            assert dims[0]<=dims[1]+1,(selector,w,dims)
        page.evaluate("""()=>{
            window.gaps=0
            window.observeSwitch=true
            function frame(){
              if(!observeSwitch)return
              if(!document.querySelector('dialog[open],.tc-shield'))gaps++
              requestAnimationFrame(frame)
            }
            frame()
        }""")
        page.click('.tc-shield [data-page=about]')
        page.wait_for_selector('.tc-about')
        assert page.inner_text('.tc-build span')=='v2 beta'
        assert page.locator('.tc-contact').evaluate_all('links=>links.map(a=>a.href)')==[
            'https://t.me/+fEol3PFTnCpkMWNl','https://t.me/ZEROTRACEE']
        page.click('[data-page=theme]')
        page.click('[data-page=shield]')
        page.wait_for_selector('.tc-shield')
        page.click('.tc-shield [data-page=theme]')
        page.wait_for_selector('dialog[open]')
        assert page.evaluate('()=>{window.observeSwitch=false;return gaps===0}')
        page.click('.oc-close')
        page.evaluate("group.dataset.tcNetworkAction='refresh'")
        page.click('.tc-reactor[data-action=refresh]')
        page.wait_for_selector('.tc-network-pulse',state='attached')
        check_key()
        assert key.locator('i').is_visible()
        key.evaluate('e=>e.click()')
        assert page.evaluate("document.querySelector('.tc-reactor img').naturalWidth===128")
        page.wait_for_selector('.tc-reactor[data-result=ok]')
        check_key()
        assert not key.locator('i').is_visible()
        assert 'Connected' in key.get_attribute('aria-label')
        assert page.evaluate('checks===1&&!d.open')
        page.click('.oc-theme-trigger')
        page.click('[data-page=shield]')
        page.wait_for_selector('.tc-shield')
        assert not errors,errors
    preview=b.new_page(viewport=dict(width=460,height=88),device_scale_factor=3)
    preview.route('**/*',serve)
    preview.goto('http://settings.test/')
    preview.wait_for_selector('.tc-reactor')
    preview.add_style_tag(content="""
        body{background:#151617;color:#dedede;font:14px Segoe UI,sans-serif}
        main{display:flex;align-items:center;justify-content:center;gap:16px;background:#151617;position:fixed;inset:0;z-index:99}
        main section.tc-tools{margin:0;gap:12px;background:#202124;
          border:1px solid #37383a;border-radius:12px;padding:12px 16px}
    """)
    preview.evaluate("""()=>{
        const button=q('.tc-reactor')
        const main=document.createElement('main')
        document.body.append(main)
        main.append(...['Setup','Connected'].map((text,i)=>{
            const section=document.createElement('section'), copy=button.cloneNode(true)
            section.className='tc-tools'
            Object.assign(copy.dataset,{action:i?'refresh':'setup',tone:i?'protected':'armed'})
            section.append(text,copy)
            return section
        }))
    }""")
    preview.screenshot(path=root/'studio/previews/shield-key.png')
    b.close()
print('PASS: Shield setup, disclosure, About, Appearance, configured refresh and gear navigation at 1280, 720 and 390 px')
