"""Check both composer states using the installed template and native CSS."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
studio=Path(__file__).resolve().parents[1]
web=studio.parent/'TULIPCODE/desktop-pkg/out/renderer'
assets=web/'assets'
(studio/'previews').mkdir(exist_ok=True)
chunk=next(assets.glob('dropzone-*.js')).read_text('utf8')
template=chunk.split('var $l=x(`',1)[1].split('`)',1)[0]+'</button></div>'
html=f"""<!doctype html><html data-arcode-appearance=dark>
<link rel=stylesheet href="./assets/{next(assets.glob('main-*.css')).name}">
<link rel=stylesheet href="./tulip.css"><link rel=stylesheet href="./fracture.css">
<style>body{{margin:0;background:#151617;color:#dedede;font:14px Segoe UI,sans-serif}}
main{{display:flex;justify-content:center;align-items:center;padding:16px;gap:16px}}
section{{display:flex;align-items:center;gap:12px;background:#202124;border:1px solid #37383a;
border-radius:12px;padding:12px 16px}}
.oc-autojb-edit{{display:none}}
</style><body><main><section>Off {template}</section><section>On {template}</section></main>
<script>
document.querySelectorAll('.oc-autojb-pill-group').forEach((group,i)=>{{
 group.dataset.enabled=String(!!i)
 group.firstChild.setAttribute('aria-pressed',String(!!i))
}})
</script><script src="./studio.js"></script><script src="./guardian.js"></script></body>"""
bins=list((Path(os.getenv('LOCALAPPDATA',''))/'ms-playwright').glob('chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe'))
def serve(route):
    path=route.request.url.split('test/',1)[-1]
    if not path:return route.fulfill(body=html,content_type='text/html')
    f=(web/path).resolve()
    if f.is_relative_to(web) and f.is_file():return route.fulfill(path=f)
    route.abort()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=bins[-1] if bins else None)
    page=b.new_page(viewport=dict(width=420,height=88),device_scale_factor=3)
    page.route('**/*',serve)
    page.goto('http://button.test/')
    keys=page.locator('button.oc-autojb-main')
    assert keys.all_inner_texts()==['DOOM','DOOM']
    for i in range(2):
        key=keys.nth(i)
        assert key.bounding_box()['height']==28
        assert key.evaluate("e=>getComputedStyle(e,'::before').backgroundImage.includes('data:image/png')")
        assert key.evaluate("e=>getComputedStyle(e,'::after').content==='none'")
        assert not key.locator('.oc-autojb-switch').is_visible()
        assert key.get_attribute('aria-pressed')==str(bool(i)).lower()
    page.screenshot(path=studio/'previews'/'doom-key.png')
    print('PASS: DOOM label, portrait, size, state and removal of legacy underline')
    b.close()
