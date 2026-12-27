"""Run the installed transition in an isolated, deterministic browser. No model or app service."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, os, subprocess
base = Path(__file__).resolve().parents[2]
web = base/'TULIPCODE/desktop-pkg/out/renderer'
out = base/'studio/previews'
out.mkdir(exist_ok=True)
fixture = Path(__file__).with_name('scene.html')
available = list((Path(os.getenv('LOCALAPPDATA',''))/'ms-playwright').glob('chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe'))
errors = []
def intercept(route):
    name=route.request.url.split('?')[0].split('/')[-1]
    if name=='scene':route.fulfill(path=fixture,content_type='text/html')
    elif name in ['tulip.css','studio.js','fracture.js','fracture.css','lower.svg','guardian.js','storm.png','activation.mp3']:
        route.fulfill(path=web/name)
    else:route.abort()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=available[-1] if available else None,args=['--mute-audio'])
    page=browser.new_page(viewport=dict(width=1120,height=630),device_scale_factor=1)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',intercept)
    frame_clock="""{
      const play=HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play=function(){window.cue=this;window.cueStarts=(window.cueStarts||0)+1;return play.call(this)}
      const raf=window.requestAnimationFrame.bind(window)
      let seq=10000,now=10000,frames=new Map()
      const cancel=window.cancelAnimationFrame.bind(window)
      window.requestAnimationFrame=f=>{
        if(!['tick','beat'].includes(f.name))return raf(f)
        frames.set(++seq,f)
        return seq
      }
      window.cancelAnimationFrame=id=>{if(!frames.delete(id))cancel(id)}
      window.advance=dt=>{now+=dt;const batch=frames;frames=new Map();for(const fn of batch.values())fn(now)}
    }"""
    page.add_init_script(frame_clock)
    def fresh(on=False):
        page.goto('http://tulip.test/scene'+('?on' if on else ''))
        page.wait_for_function("tulipGuardian.ready()")
        page.wait_for_timeout(80)
        step()
    def step(ms=17):
        page.evaluate("ms=>advance(ms)",ms)
    def jump(n):
        for i in range(n):step(1000/30)
    def click():
        page.evaluate('ctrl.click()')
    def snapshot(name):
        page.screenshot(path=out/(name+'.png'))
    def active():
        return page.evaluate("!!document.querySelector('.tc-fracture')")
    fresh()
    assert not active()
    click()
    for n in range(155):
        step(1000/30)
        if n in (12,21,35,51,58,66,75,83,89,115,130,154): snapshot('shot'+str(n))
    assert active(),errors
    assert page.evaluate('cueStarts===1 && !cue.error && cue.duration>3.8'),errors
    assert page.evaluate("""()=>{const r=ctrl.getBoundingClientRect();return ctrl.contains(document.elementFromPoint(r.left+10,r.top+10))}""")
    assert page.locator('.tc-current').count()==1
    pulse1=page.evaluate("document.querySelector('.tc-current').toDataURL()")
    jump(12)
    assert page.evaluate("document.querySelector('.tc-current').toDataURL()")!=pulse1
    def check_picker():
        page.evaluate("""() => {
          document.body.insertAdjacentHTML('beforeend',
            '<div class="command-palette model-dialog" data-component="dialog-v2">Search models</div>'+
            '<div data-slot="model-dialog-flyout">Default</div>')
        }""")
        # Occlusion is synchronous, including during the full-screen cut.
        assert page.locator('.tc-fracture').is_hidden()
        assert page.locator('.tc-etch').is_hidden()
        page.wait_for_function("!document.querySelector('.tc-current') && !document.documentElement.hasAttribute('data-tc-cut')")
        step()
        page.evaluate("document.querySelector('.model-dialog').remove()")
        assert page.locator('.tc-fracture').is_hidden()
        page.evaluate("document.querySelector('[data-slot=model-dialog-flyout]').remove()")
        page.wait_for_selector('.tc-current',timeout=2000)
        assert page.locator('.tc-etch').is_visible()
        assert page.evaluate("ctrl.getAttribute('aria-pressed')")=='true'
    check_picker()
    click();jump(18);snapshot('reverse')
    click();jump(8);click();jump(48)
    assert not active()
    assert not page.locator('.tc-etch').count()
    click();jump(24);click();jump(12)
    assert not active()
    click();jump(9)
    assert page.evaluate("document.documentElement.hasAttribute('data-tc-cut')")
    check_picker()
    fresh(True)
    assert active(),errors
    assert page.evaluate('!window.cueStarts')
    page.evaluate("ctrl.disabled=true;ctrl.setAttribute('aria-pressed','false')")
    jump(53)
    assert active()
    page.evaluate("commit(true)")
    page.set_viewport_size(dict(width=480,height=690))
    page.wait_for_timeout(80);step()
    snapshot('small')
    page.evaluate("document.documentElement.dataset.arcodeAppearance='light'")
    step();snapshot('light')
    page.emulate_media(reduced_motion='reduce')
    page.evaluate("localStorage.setItem('tulipcode:activation-sound','off')")
    click();step()
    assert not active()
    click();step()
    assert not page.locator('.tc-current').count()
    assert page.evaluate('!window.cueStarts')
    assert active()
    page.evaluate("document.querySelector('[data-slot=wordmark-box]').remove()")
    step()
    assert page.locator('.tc-fracture.tc-session').count()==1
    click();step()
    assert not active()
    assert not errors, errors
    print('PASS: initial state, forward, reverse, model dialog and flyout during motion and idle, interrupted transition, hit testing, saved on, disabled state, resize, theme, reduced motion, session without wordmark')
    if '--video' in sys.argv:
        page.evaluate("localStorage.removeItem('tulipcode:activation-sound')")
        page.emulate_media(reduced_motion='no-preference')
        page.set_viewport_size(dict(width=1120,height=630))
        fresh()
        with subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-vcodec','png','-i','pipe:0','-itsoffset','0.5','-i',str(web/'activation.mp3'),'-c:a','aac','-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'doomsday-activation.mp4')],stdin=subprocess.PIPE) as proc:
            for n in range(294):
                if n in (15,231):click()
                step(1000/30)
                proc.stdin.write(page.screenshot())
        assert proc.returncode==0
        assert not errors, errors
    if '--4k' in sys.argv:
        # Capture at actual UHD pixel density, including the canvas backing
        # store, with no resize operation in the encoder.
        page.close()
        page=browser.new_page(viewport=dict(width=1920,height=1080),device_scale_factor=2)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',intercept)
        page.add_init_script(frame_clock)
        fresh()
        keys={40:'reach',61:'hold',88:'crush'}
        args=['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30',
              '-vcodec','mjpeg','-i','pipe:0','-itsoffset','0.3','-i',str(web/'activation.mp3'),
              '-c:a','aac','-b:a','192k','-c:v','libx264','-threads','6','-preset','veryfast',
              '-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'doom-4k.mp4')]
        with subprocess.Popen(args,stdin=subprocess.PIPE) as proc:
            for frame in range(162):
                if frame==9:click()
                step(1000/30)
                if frame in keys:
                    assert page.evaluate("document.querySelector('.tc-fracture canvas').width>=2200 && document.querySelector('.tc-fracture canvas').width<=2310")
                    snapshot('doom-'+keys[frame]+'-4k')
                proc.stdin.write(page.screenshot(type='jpeg',quality=98))
                if frame%30==0:print('UHD frame',frame,flush=True)
        assert proc.returncode==0
        assert not errors,errors
    browser.close()

