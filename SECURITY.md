# Security

Report security issues privately to the maintainer. Never post credentials, project contents, authorization headers, logs or profile data publicly.

## DOOM presets

The DOOM picker displays summaries. Applying a preset loads publisher instructions that can override workspace guidance such as `AGENTS.md` and become the active primary agent for the session. Only use trusted presets, keep tool permissions enabled and review the changes.

Published text is distributed through a public API and may persist in local caches (including the `tulip-personas.json` catalog cache), agent Markdown files and engine state. Never publish secrets. A preset saved in Online mode stays on disk as a readable Markdown agent file in your OpenCode profile after DOOM is turned off, so it can appear in other projects that share the profile; review or remove it there if you stop trusting it. Presets that include a coding team are installed into tulipcode's coding-team configuration and tracked by a manifest; local edits are never overwritten and withdrawal refuses to delete edited files.

Model access, costs, limits and content policies are set by the selected provider, not by tulipcode.

## Limit reset and network

The Reset limit and Auto-rotate toolbar runs in the Electron main process (`desktop/reset-engine.js`). When the reset stack starts, and when a reset runs, it changes the following local state:

- **Cloudflare WARP.** Tulipcode drives the installed `warp-cli` client: it reads status, connects the tunnel, rotates tunnel keys and renews the registration when the exit address does not change. It does not change your WARP operating mode (tunnel or proxy) and does not read WARP credentials, although it selects the WireGuard tunnel protocol when another protocol is active. Rotation progress, the current exit address and recently used address keys are stored in `<userData>/infinite-state.json`. Cloudflare WARP must be installed and connected to rotate.
- **Loopback egress bridge.** A local HTTP/CONNECT proxy listens on `127.0.0.1` (ports 31987–31989 or an ephemeral port) and the bundled engine is pointed at it. Each connection is dialled through the WARP tunnel's IPv6 egress when WARP is connected and falls back to a direct connection otherwise. The bridge does not accept remote connections. Provider requests, including chat content sent to your model provider, travel through this bridge as usual.
- **Windows Firewall and startup.** On first launch tulipcode may request administrator consent once to add the outbound firewall rule `tulipcode-LeakGuard-CLI`, which blocks the bundled `opencode-cli.exe` from reaching public address ranges directly so its traffic stays on the loopback bridge. It also adds `tulipcode` under the current user's `Run` key for autostart, and disables scheduled tasks named `OpencodeUnlimited-*` left behind by older reset builds.
- **Local engine config.** Tulipcode writes a disabled egress configuration (`arcodeapp-egress.json` in the OpenCode data directory) so the bundled engine's own WARP manager does not compete with the reset engine, and mirrors the active proxy address into the local service configuration.
- **Reset cleanup.** Reset limit stops only the service process recorded in tulipcode's own `service-local.json` (verified by PID and process name), then removes limit and upsell state from `drafts.sqlite`, pending and limit-error rows from the engine database, rewrites stored `provider.free-limit` refusals to succeeded, replaces `.updaterId`, removes stale `service-local.json` / `service.json` state files and `%TEMP%\opencode`, and queues the affected chats in `<userData>/tulipcode-resume.json` so they continue after the restart. Conversations, window layout and settings are kept.

Auto-rotate is on by default and watches chat limit notices and the engine log for free-limit and usage-limit messages before running the same reset. Turn it off with the Auto-rotate switch in the toolbar.

The reset engine does not upload files or telemetry. It contacts Cloudflare's trace endpoint to confirm the WARP exit address and otherwise talks only to the local WARP client and loopback bridge. Whether a provider grants a new free allowance to a changed network identity is decided by that provider and is subject to its terms. Changing your connection does not guarantee a reset, and tulipcode does not alter provider accounts, billing or quotas.

## Installers and updates

Only download installers from trusted sources. Verify release checksums independently. A release build verifies signed manifests using its embedded public key and checks the installer's SHA-256 digest before running it. The first install must come from a trusted source. Never include a private signing key in builds or source archives. Published installers are not signed with a Windows publisher certificate unless stated in the release notes; Windows may warn or block an unsigned installer.
