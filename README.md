<div align="center">
  <img src="desktop/gallery/agent.png" alt="tulipcode showing a file read and a streaming CSS reply in the Doomsday theme" width="100%">
  <h1>tulipcode</h1>
  <p>A Windows coding workspace built on OpenCode. Work in your repository, follow each tool call, review the diff before you commit, and switch on the DOOM persona when you want the assistant uncensored.</p>
  <p><strong><a href="https://github.com/jagbir-yadav/tulipcode/releases/latest">Download for Windows x64</a></strong> &nbsp; · &nbsp; <a href="https://tulipcode.opentulip.in/#doom">Watch DOOM</a> &nbsp; · &nbsp; <a href="https://t.me/+fEol3PFTnCpkMWNl">Telegram</a></p>
</div>

## What's new in 1.0.6

- **Reset limit and Auto-rotate** — a dedicated toolbar that rotates your Cloudflare WARP identity, clears local limit state, restarts tulipcode and continues the chats that hit the limit.
- **DOOM agent presets** — Online instructions are saved as a readable primary agent in your OpenCode profile and selected for the session, with a clean return to Build.
- **Managed coding teams** — published presets can carry a complete team of specialists and commands. Installed files are tracked by a manifest, so updates and withdrawal never overwrite your own edits.

## Start with a project

1. Download the **stable Windows x64 .exe** from [Releases](https://github.com/jagbir-yadav/tulipcode/releases). The installer includes the engine. Windows may warn about an unverified publisher.
2. Open a project folder and select a model available through your provider. Free models work alongside paid ones, and an existing OpenCode configuration can be reused.
3. Try *Find where search results are rendered. Add an empty state, run the relevant tests and show me the diff.* Review tool permissions, files and test output.

## DOOM mode

![The DOOM control in its inactive and active states](desktop/gallery/controls.png)

Click **DOOM** in Online mode to fetch the published instructions and save them as a readable primary agent — a Markdown file named after the preset — in your OpenCode profile, then select it for the current session. Click **DOOM** again to return to Build. The Markdown file stays on disk and can appear in other projects that share the profile. Existing custom agents and local edits are protected. While DOOM is on, its instructions replace the active persona and override workspace guidance such as `AGENTS.md`. Only activate publishers you trust.

Use the pencil to choose **Online** or **My persona**. Online displays the published name; the editor omits the publisher’s text. My persona keeps up to 12,000 characters of your own instructions on this device and works without the publishing service. Click Save, then turn DOOM on. Online instructions can be up to 500,000 characters. Long instructions consume model context and may exceed your provider’s input limit.

If a published preset includes a coding team, enabling it asks for confirmation once and saves the package — its specialists, commands and skills — in tulipcode’s own coding-team configuration. The files are tracked by a manifest: updates replace unmodified files only, your edits are never overwritten, and withdrawing the preset will not delete a file you changed.

Model access, costs, limits and content policies depend on the selected provider.

<details>
<summary>View the activation sequence</summary>

[![DOOM activation frame with the guardian holding an emerald orb](desktop/gallery/activation.jpg)](https://tulipcode.opentulip.in/#doom)

</details>

## Free models, limits and reset

Free model allowances renew on the provider’s schedule. When a limit is reached, the chat shows the provider’s message and, when available, the time until it resets, with a **Check usage** shortcut and the option to switch models.

Tulipcode 1.0.6 adds a separate toolbar below the chat with two controls: **Reset limit** and **Auto-rotate**.

### Reset limit

Reset limit runs three steps:

1. **Rotates the network identity.** Tulipcode drives Cloudflare WARP (`warp-cli`) to rotate the tunnel keys on the current registration, or to renew the registration when the exit address does not change, and confirms through Cloudflare’s trace endpoint that the new exit address is different and is routed through WARP. The rotation is accepted only when the address actually changes.
2. **Clears local limit state.** Provider limit notices and pending errors are removed from the local engine databases, stale service state files and temporary caches are cleared, and the blocked chat is marked successful instead of deleted. Conversations, window layout and settings are kept.
3. **Restarts and continues.** Tulipcode relaunches and resumes the chats that hit the limit.

Cloudflare WARP is required for the reset. While tulipcode runs, provider traffic from the bundled engine is dialled through a loopback bridge that sends it out through the WARP tunnel’s own egress when WARP is connected, and falls back to a direct connection otherwise. Without WARP installed, the app still runs, and Reset limit reports that the connection client is missing.

### Auto-rotate

Auto-rotate is on by default. It watches chat notices and the engine log for free-limit and usage-limit messages and runs the same reset automatically: a short confirmation delay, a cooldown between resets, and up to two retries if the connection does not refresh. Switch it off in the toolbar to disable it.

Reset limit changes the network identity a provider sees and clears local state. It does not change your provider account, billing or the provider’s own quotas, and whether a fresh identity receives a new allowance is decided by the provider.

### First launch

On first launch the reset stack may ask for administrator consent once to add an outbound Windows Firewall rule (`tulipcode-LeakGuard-CLI`) that keeps the bundled engine on its loopback bridge, and to retire scheduled tasks left by older builds. It also adds `tulipcode` to the current user’s startup items. [SECURITY.md](SECURITY.md) documents the files and settings involved.

## Updates and platforms

Windows 10 and 11 on x64 are the supported desktop target. macOS, Linux and mobile installers are unavailable. Open **Settings → About** to check for a new release. The stable client verifies the signed update manifest and the installer's SHA-256 digest before installation. Local preview builds have updates disabled.

[Build from source](desktop/BUILD.md) · [Report a security issue](SECURITY.md) · [Release history](https://github.com/jagbir-yadav/tulipcode/releases)

## Credits

The client integration is MIT licensed. The desktop uses a [pinned Arcode runtime](engine/lock.json) built on OpenCode. This repository contains the desktop integration and build tools, including the persona picker, the coding-team installer and the limit-reset toolbar and engine. The runtime is a separate binary dependency. See [upstream license](engine/LICENSE) and [third-party notices](engine/THIRD_PARTY_NOTICES.md). Artwork, audio, third-party components and trademarks retain their respective rights. Independent project by [@jagbir-yadav](https://github.com/jagbir-yadav).
