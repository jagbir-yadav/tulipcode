# Build tulipcode on Windows

Windows x64 coding workspace built on a pinned OpenCode / Arcode runtime. This repository contains the client integration: the desktop UI, visual effects, DOOM persona picker, coding-team installer, limit-reset engine and toolbar, release verifier and installer build tools. The engine ships as a separate binary dependency.

## Requirements

- Windows 10 or 11 on x64
- Python 3.11+
- Node.js 22+
- FFmpeg on `PATH` (icon and audio resizing during the build)
- .NET Framework 4 C# compiler (builds `Launcher.cs`)
- Inno Setup 6 (`ISCC.exe`)

Download the Windows portable archive named in [engine/lock.json](../engine/lock.json) from [upstream releases](https://github.com/e2sy/arcode-opensource/releases). The build verifies both the archive checksum and the engine digest before patching anything.

## Build

```powershell
python scripts/build.py --archive C:\Downloads\arcode-opensource-2027.2.21.21-v2-beta-win-x64.zip --stage
```

`--stage` keeps a portable copy in a fresh `TULIPCODE` directory; omit it to build the installer only. Run `TULIPCODE\tulipcode.exe` or use the installer written to `dist`. No separate OpenCode installation is needed.

During the build, `desktop/engine.py` copies the client modules (`catalog.mjs`, `runtime.mjs`, `agents.mjs`, `team-install.mjs`, `reset-engine.js`) into the packaged main process, copies `release.mjs`, `personas.json` and `team.mjs` from `shared/`, and patches the renderer for DOOM, the usage dialog and the network status UI. `install_studio.py` applies the app icons and `studio/network_ui.py` applies the local UI fixes.

## DOOM

Click **DOOM** to activate the selected persona. The pencil switches between Online and My persona. Online activation saves the published instructions as a readable primary agent named after the preset in the local OpenCode profile (a Markdown file under `agents/`, written by `desktop/agents.mjs`) and selects it for the session. Turning DOOM off selects Build; the Markdown copy stays on disk and can appear in other projects that share the profile. Existing custom agents and local edits are protected.

If a preset carries a coding team (`desktop/team-install.mjs` with `shared/team.mjs`), the package is written into tulipcode's own coding-team configuration directory and tracked by a `.tulip-managed` manifest. Updates replace unmodified files only, files changed by the user are never overwritten, and withdrawal refuses to delete edited files.

The custom editor starts blank, stores up to 12,000 characters on the device and works offline. Published instructions are public data even though the picker omits their text; online presets support up to 500,000 characters. Only use trusted publishers and keep tool permissions enabled.

## Limit reset

`desktop/reset-engine.js` is the main-process reset engine. `desktop/engine.py` boots it from the packaged entry point and adds these preload methods under `electron.arcode`: `resetLimit`, `reloadWindow`, `getInfo`, `rotateWarp`, `infiniteStatus`, `cleanLimits`, `setAuto` and `restartApp`. The renderer toolbar `studio/reset-toolbar.js` is loaded as a revisioned script tag and is independent of the DOOM control and the Shield status pill.

The engine requires Cloudflare WARP (`warp-cli.exe`) for rotations. It:

- writes a disabled egress config (`arcodeapp-egress.json`) so the bundled CLI's own WARP manager never competes with the engine;
- runs a loopback HTTP/CONNECT bridge and points the engine at it, dialling provider traffic through the WARP tunnel's IPv6 egress when WARP is connected and falling back to a direct connection otherwise;
- adds the outbound Windows Firewall rule `tulipcode-LeakGuard-CLI` (one administrator prompt is possible) and the `tulipcode` entry under the current user's `Run` key, and disables scheduled tasks left by older reset builds;
- rotates WARP tunnel keys (falling back to a new registration), verifies the new exit through Cloudflare's trace endpoint, clears local limit state from `drafts.sqlite` and the engine database, and relaunches the app, resuming the chats that hit the limit.

Setting `OPENCODE_DESKTOP_TEST_ROOT` isolates tests: the engine then skips WARP, firewall, autostart and live user data. `scripts/build.py --team-preview` builds a separate private preview installer with the reset stack replaced by the older usage footer.

## Release builds

Use `--production` to build against the production catalog origin with the embedded release public key:

```powershell
python scripts/build.py --archive C:\Downloads\arcode-opensource-2027.2.21.21-v2-beta-win-x64.zip --production --version 1.0.6
```

Or supply your own origin and Ed25519 public key (PEM):

```powershell
python scripts/build.py --archive C:\Downloads\arcode-opensource-2027.2.21.21-v2-beta-win-x64.zip --origin https://your-host.example --public-key release.pub --version 1.0.6 --channel beta
```

A local preview has no automatic update feed. A release build verifies the signed update manifest and the installer's SHA-256 digest before installing. The update manifest (`.exe.json`) is an Ed25519-signed envelope created outside this repository with the private signing key; never put a private key in the repository, source archive or build. Windows publisher signing is separate and optional for direct downloads; Windows may warn or block an unsigned installer.

The manual Windows workflow in [.github/workflows/windows.yml](../.github/workflows/windows.yml) uses the repository variables `TULIP_RUNTIME_URL`, `TULIP_ORIGIN` and `TULIP_RELEASE_PUBLIC_KEY`. It builds and tests an installer for review and uploads it as an artifact. It does not publish releases.

## Tests

Source-only checks need nothing beyond Node.js. The remaining checks read a staged `TULIPCODE` build, so run the build with `--stage` first. The Python UI tests use Playwright and Chromium.

```powershell
python -m pip install playwright
python -m playwright install chromium
node scripts/check_picker.mjs
node scripts/check_team.mjs
node studio/tests/check_toolbar_persona.mjs
node scripts/check_bridge.mjs
node scripts/check_updater.mjs
node studio/tests/check_network_ui.mjs
node studio/tests/check_reset_wiring.mjs
Get-ChildItem studio/tests/check*.py | ForEach-Object { python $_.FullName }
```

## Attribution

Retain `LICENSE`, `engine/LICENSE` and `engine/THIRD_PARTY_NOTICES.md`. Project code is MIT licensed. Third-party trademarks, artwork, audio and dependencies remain subject to their respective rights. This project is independent of upstream vendors. See [SECURITY.md](../SECURITY.md) for reporting guidance.
