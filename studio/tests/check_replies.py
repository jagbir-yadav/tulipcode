"""Exercise the installed styles on native-shaped chat rows without an AI request."""
from pathlib import Path
from urllib.parse import urlsplit
import os, subprocess, sys
from playwright.sync_api import sync_playwright

base=Path(__file__).resolve().parents[2]
web=base/'TULIPCODE/desktop-pkg/out/renderer'
out=base/'studio/previews'
out.mkdir(exist_ok=True)
available=list((Path(os.getenv('LOCALAPPDATA',''))/'ms-playwright').glob('chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe'))
def intercept(route):
    url=urlsplit(route.request.url)
    path=(web/url.path.lstrip('/')).resolve()
    if url.netloc!='tulip.test':
        return route.abort()
    if url.path=='/':
        return route.fulfill(path=Path(__file__).with_name('replies.html'),content_type='text/html')
    if path.is_relative_to(web) and path.is_file():
        return route.fulfill(path=path)
    return route.abort()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=available[-1] if available else None)
    page=browser.new_page(viewport=dict(width=1024,height=740))
    page.set_default_timeout(3500)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',intercept)
    page.goto('http://tulip.test/')
    def shot(name):
        page.evaluate('document.fonts.ready')
        page.screenshot(path=out/(name+'.png'),full_page=True)
    row=page.locator('main [data-component=text-part]')
    markdown=page.locator('main [data-component=markdown]')
    def band():
        return row.evaluate("el=>parseFloat(getComputedStyle(el,'::before').height)")
    def animate():
        return row.evaluate("el=>el.getAnimations({subtree:true}).map(a=>a.animationName).filter(n=>n?.startsWith('tc-'))")
    def pane():
        page.evaluate("document.querySelector('dialog').showModal()")
        page.locator('.tc-tabs [data-id=replies]').click()
    raw=markdown.text_content()
    shot('doomsday-reply')
    assert band()>=74
    assert 'tc-corona' not in animate(), 'Completed replies should be static'
    assert page.locator('.prompt').evaluate("el=>getComputedStyle(el,'::before').content")=='none'
    markdown.locator('pre').hover()
    page.locator('#copy').click()
    assert page.evaluate('copied')==markdown.locator('pre code').text_content()
    page.locator('#answer').click()
    assert page.evaluate('copied')==raw
    page.mouse.move(0,0)
    wrap=page.locator('main [data-slot=text-part-copy-wrapper]')
    wrap.evaluate("el=>el.removeAttribute('data-keep-copy-visible')")
    assert band()==40 and not animate()
    shot('doomsday-history')
    wrap.evaluate("el=>el.remove()")
    markdown.evaluate("el=>el.setAttribute('data-streaming','')")
    assert 'tc-emission' in animate()
    assert band()>=74
    page.evaluate("document.documentElement.dataset.colorScheme='light'")
    shot('doomsday-light')
    for size in [430,350,290]:
        page.set_viewport_size(dict(width=size,height=760))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    shot('doomsday-mobile')
    page.set_viewport_size(dict(width=1024,height=740))
    page.evaluate("document.documentElement.dataset.colorScheme='dark'")
    pane()
    shot('doomsday-appearance')
    if '--video' in sys.argv:
        # Capture the actual local replay at a fixed frame rate. No user chat.
        preview=browser.new_page(viewport=dict(width=1024,height=840),device_scale_factor=1.5)
        preview.route('**/*',intercept)
        preview.on('pageerror',lambda e: errors.append(str(e)))
        preview.goto('http://tulip.test/')
        preview.evaluate("document.querySelector('dialog').showModal();document.querySelector('[data-id=replies]').click()")
        preview.evaluate("document.fonts.ready")
        box=preview.locator('.tc-sample').bounding_box()
        clip=dict(x=round(box['x'])-20,y=round(box['y'])-16,width=800,height=400)
        preview.clock.install(time=1770000000)
        preview.clock.pause_at(1770000010)
        preview.evaluate("document.querySelector('.tc-replay').click();window.starts=new WeakMap()")
        with subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30',
             '-i','pipe:0','-an','-c:v','libx264','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',
             str(out/'doomsday-agent.mp4')],stdin=subprocess.PIPE) as proc:
            for frame in range(190):
                now=round(frame*1000/30)
                if frame:preview.clock.run_for(now-round((frame-1)*1000/30))
                preview.evaluate("""time=>{
                  for (const a of document.querySelector('.tc-sample').getAnimations({subtree:true})) {
                    if(!starts.has(a)){starts.set(a,time);a.pause()}
                    a.currentTime=time-starts.get(a)
                  }
                }""",now)
                shot_frame=preview.screenshot(clip=clip)
                proc.stdin.write(shot_frame)
                if frame in (42,91,164):
                    (out/f'doomsday-agent{frame}.png').write_bytes(shot_frame)
        assert proc.returncode==0
        assert not preview.locator('.tc-sample [data-streaming]').count()
        preview.close()
    page.locator('.tc-replay').click()
    page.wait_for_selector('.tc-sample [data-markdown-enter]')
    page.wait_for_selector('dialog .tc-tip')
    page.wait_for_selector('.tc-sample [data-component=text-part] [data-streaming]')
    assert page.locator('.tc-sample [data-component=reasoning-part] [data-streaming]').count()==0
    page.locator('[data-style=classic]').click()
    assert page.locator('.tc-reply-status').inner_text()=='Classic · Agent preview'
    assert not page.locator('.tc-sample [data-streaming]').count()
    assert not animate() and markdown.text_content()==raw
    page.reload()
    assert page.locator('html').get_attribute('data-tc-replies')=='classic'
    pane()
    page.locator('[data-style=doomsday]').click()
    page.evaluate("document.querySelector('dialog').close()")
    page.evaluate("""()=>{
      const md=document.querySelector('main [data-component=markdown]')
      md.closest('[data-slot=session-turn-assistant-content]').setAttribute('aria-hidden','true')
      md.setAttribute('data-streaming','')
      md.innerHTML='<p>Build</p>'
      md.firstChild.firstChild.appendData(' completed')
    }""")
    page.wait_for_selector('body > .tc-tip')
    assert markdown.text_content()=='Build completed'
    markdown.evaluate("el=>el.removeAttribute('data-streaming')")
    page.wait_for_selector('.tc-tip',state='detached')
    pane()
    page.emulate_media(reduced_motion='reduce')
    assert not animate() and page.locator('.tc-replay').is_hidden()
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate("window.dispatchEvent(new CustomEvent('arcode:effects-changed',{detail:{motion:false}}))")
    assert not animate() and page.locator('.tc-replay').is_hidden()
    assert not errors,errors
    print('PASS: response, stream, history, copy, theme, small widths, preview, Classic, persisted choice and reduced motion')
    browser.close()
