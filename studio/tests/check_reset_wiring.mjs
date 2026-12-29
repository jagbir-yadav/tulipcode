// Verifies the staged desktop build wires the reset engine and toolbar together.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')

const main = read('TULIPCODE/desktop-pkg/out/main/index.js')
assert.match(main, /^process\.env\.ARCODEAPP_DISABLE_WARP="1";process\.env\.ARCODEAPP_AUTO_ROTATE="0";import \{ arcBoot as _arcBoot \} from "\.\/reset-engine\.js";/)
assert.equal(main.split('_arcBoot()').length - 1, 1)
assert.ok(main.includes('sn(),Fn(),Ue(),_arcBoot(),process.env.ELECTRON_RENDERER_URL'))

const engine = read('TULIPCODE/desktop-pkg/out/main/reset-engine.js')
assert.equal(engine, read('desktop/reset-engine.js'))
assert.ok(engine.includes('export function arcBoot()'))
for (const channel of [
  'opencode:reset-limit',
  'opencode:reload-window',
  'opencode:get-info',
  'opencode:infinite-rotate',
  'opencode:infinite-status',
  'opencode:infinite-clean',
  'opencode:infinite-set-auto',
  'opencode:restart-app',
]) assert.ok(engine.includes(`ee.handle("${channel}"`), `missing IPC handler ${channel}`)
assert.ok(engine.includes('tulipcode-resume.json'))
assert.ok(engine.includes('tulipcode-LeakGuard-CLI'))
assert.ok(engine.includes('Proxy-Agent: tulipcode'))
assert.ok(engine.includes('User-Agent: tulipcode-Engine'))
assert.ok(engine.includes('arcodeapp-egress.json'), 'CLI compatibility config path must stay stable')
assert.ok(engine.includes('T.join(_arcStateHome(), "opencode", "service-local.json")'), 'recorded service state under XDG_STATE_HOME must be scanned')
assert.ok(engine.includes('T.join(g.getPath("userData"), "tulip-team-service", "opencode", "service-local.json")'), 'isolated team service state must be scanned')
assert.ok(engine.includes('taskkill /PID ${pid} /T /F'), 'Windows stop must target the recorded PID only')
assert.ok(!engine.includes('taskkill /F /IM'), 'Windows reset must never kill every CLI by image name')
assert.ok(!engine.includes('arcode:backend'), 'community backend handler must not be ported')
assert.ok(!/Arcode/.test(engine), 'user-visible Arcode branding must be removed')

const preload = read('TULIPCODE/desktop-pkg/out/preload/index.cjs')
assert.ok(preload.includes('exposeInMainWorld(`electron`'))
for (const [method, channel] of [
  ['resetLimit', 'opencode:reset-limit'],
  ['reloadWindow', 'opencode:reload-window'],
  ['getInfo', 'opencode:get-info'],
  ['rotateWarp', 'opencode:infinite-rotate'],
  ['infiniteStatus', 'opencode:infinite-status'],
  ['cleanLimits', 'opencode:infinite-clean'],
  ['setAuto', 'opencode:infinite-set-auto'],
  ['restartApp', 'opencode:restart-app'],
]) assert.ok(preload.includes(method) && preload.includes(channel), `missing preload bridge ${method}`)

const toolbar = read('TULIPCODE/desktop-pkg/out/renderer/reset-toolbar.js')
assert.equal(toolbar, read('studio/reset-toolbar.js'))
assert.ok(toolbar.includes('window.__TULIPCODE_TOOLBAR_LOADED__'))
assert.doesNotMatch(toolbar, /oc-autojb-|oc-egress-pill-/, 'toolbar must stay independent of DOOM and Shield')
assert.match(toolbar, /class="tc-network-main" id="ui-chk-auto"/)
assert.match(toolbar, /class="tc-reset-main" id="ui-btn-reset"/)
assert.ok(toolbar.includes('id="ui-btn-reset"'))
assert.ok(toolbar.includes('id="ui-chk-auto"'))
assert.ok(toolbar.includes('[toolbar] ready'))
assert.ok(toolbar.includes('const bridge = (window.electron && window.electron.arcode) || window.electron || {}'))
assert.ok(toolbar.includes('bridge.rotateWarp()'))
assert.ok(toolbar.includes('bridge.cleanLimits'))
assert.ok(toolbar.includes('bridge.restartApp'))
assert.ok(toolbar.includes('bridge.setAuto'))
assert.ok(!toolbar.includes('window.electron.rotateWarp'), 'toolbar must use the real preload shape (window.electron.arcode)')
assert.ok(preload.indexOf('arcode:{') < preload.indexOf('rotateWarp'), 'preload bridge methods live under electron.arcode')
assert.ok(toolbar.includes('freeusagelimiterror'))
assert.ok(toolbar.includes('provider.free-limit'))
assert.ok(toolbar.includes('go-upsell'))
assert.ok(!/Arcode/.test(toolbar), 'toolbar must not keep Arcode branding')

const html = read('TULIPCODE/desktop-pkg/out/renderer/index.html')
assert.match(html, /<script defer src="\.\/reset-toolbar\.js\?v=\d+"><\/script>/)
console.log('PASS: reset engine boot, IPC handlers, preload bridge and toolbar are wired')
