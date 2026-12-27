<div align="center">
  <img src="desktop/gallery/agent.png" alt="tulipcode showing a file read and a streaming CSS reply in the Doomsday theme" width="100%">
  <h1>tulipcode</h1>
  <p>A Windows coding agent built on OpenCode. Work in your repository, follow each tool call and review the diff before you commit.</p>
  <p><strong><a href="https://github.com/jagbir-yadav/tulipcode/releases/latest">Download for Windows x64</a></strong> &nbsp; · &nbsp; <a href="https://tulipcode.opentulip.in/#doom">Watch DOOM</a> &nbsp; · &nbsp; <a href="https://t.me/+fEol3PFTnCpkMWNl">Telegram</a></p>
</div>

## Start with a project

1. Download the **stable Windows x64 .exe** from [Releases](https://github.com/jagbir-yadav/tulipcode/releases). The installer includes the engine. Windows may warn about an unverified publisher.
2. Open a project folder and select a model available through your provider. You can use an existing OpenCode configuration.
3. Try *Find where search results are rendered. Add an empty state, run the relevant tests and show me the diff.* Review tool permissions, files and test output.

## DOOM mode

![The DOOM control in its inactive and active states](desktop/gallery/controls.png)

Click **DOOM** to fetch and activate the live default. This replaces the current instructions and overrides workspace guidance. Only enable it if you trust the publisher. Changed defaults require confirmation. Click DOOM again to switch off.

Use the pencil to choose **Online** or **My persona**. Online displays the published name. My persona keeps your own editable text on your device. Click Save, then turn DOOM on. Online instructions reach your device even though the editor omits their text. Version 1.0.4 supports online instructions up to 500,000 characters. Long instructions consume model context and may exceed your provider’s input limit.

My persona works without the publishing service. Model access, costs, limits and content policies depend on the selected provider.

<details>
<summary>View the activation sequence</summary>

[![DOOM activation frame with the guardian holding an emerald orb](desktop/gallery/activation.jpg)](https://tulipcode.opentulip.in/#doom)

</details>

## Updates and platforms

Windows 10 and 11 on x64 are the supported desktop target. macOS, Linux and mobile installers are unavailable. Open **Settings → About** to check for a new release. The stable client verifies the signed update manifest and the installer's SHA-256 digest before installation. Local preview builds have updates disabled.

[Build from source](desktop/BUILD.md) · [Report a security issue](SECURITY.md) · [Release history](https://github.com/jagbir-yadav/tulipcode/releases)

## Credits

The client integration is MIT licensed. The desktop uses a [pinned Arcode runtime](engine/lock.json) built on OpenCode. This repository contains the desktop integration and build tools. The runtime is a separate binary dependency. See [upstream license](engine/LICENSE) and [third-party notices](engine/THIRD_PARTY_NOTICES.md). Artwork, audio, third-party components and trademarks retain their respective rights. Independent project by [@jagbir-yadav](https://github.com/jagbir-yadav).
