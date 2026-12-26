# Build tulipcode on Windows

Windows x64 coding workspace built on a pinned OpenCode / Arcode runtime. Includes the desktop UI, visual effects, persona picker, local presets, offline starter library, release verifier and installer build tools. This repository contains client code only.

## Build

Use Windows x64 with Python 3.11+, FFmpeg, Node.js 22+, the .NET Framework 4 compiler, and Inno Setup 6. Download the Windows portable archive specified in [engine/lock.json](../engine/lock.json) from [upstream releases](https://github.com/e2sy/arcode-opensource/releases). The build checks both the archive and the engine digest.

```powershell
python scripts/build.py --archive C:\Downloads\arcode-opensource-2027.2.21.21-v2-beta-win-x64.zip --stage
```

Run TULIPCODE/tulipcode.exe or use the installer in dist. Use --stage only when the TULIPCODE directory does not exist. The engine ships with the app. No separate OpenCode installation is needed. The upstream binary dependency is distributed separately from this client source.

## DOOM

Click DOOM to review and enable a persona. Use the pencil to change it or open the local editor. Enabling a persona replaces the active DOOM instructions. Review before applying and keep tool permissions enabled. A local build checks the public catalog endpoint at http://127.0.0.1:47321/api/v1/personas and falls back to a cached catalog or bundled presets. No external account is needed to open the library. Model availability depends on the provider.

## Release builds

Use --origin https://your-host.example --public-key release.pub --version 1.0.1 --channel beta or stable with the build command. The public key is an Ed25519 PEM. A local preview has no automatic update feed. A release build checks signed metadata and verifies the downloaded installer digest. Keep all private signing credentials outside the repository. Windows publisher signing is separate and optional for direct downloads. Windows may warn or block an unsigned installer.

The manual Windows workflow uses repository variables TULIP_RUNTIME_URL, TULIP_ORIGIN and TULIP_RELEASE_PUBLIC_KEY. It creates a build for review. It does not publish releases.

## Tests

```powershell
python -m pip install playwright
python -m playwright install chromium
node scripts/check_bridge.mjs
node scripts/check_updater.mjs
node studio/tests/check_network_ui.mjs
Get-ChildItem studio/tests/check*.py | ForEach-Object { python $_.FullName }
```

## Attribution

Retain LICENSE, engine/LICENSE and engine/THIRD_PARTY_NOTICES.md. Project code is MIT licensed. Third-party trademarks, artwork, audio and dependencies remain subject to their respective rights. This project is independent of upstream vendors. See SECURITY.md for reporting guidance.
