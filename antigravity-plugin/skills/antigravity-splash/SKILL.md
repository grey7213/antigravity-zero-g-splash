---
name: antigravity-splash
description: Configure, switch themes/characters, preview, and launch Zero-G Studio for the Antigravity Zero-G Splash startup animation plugin directly inside Antigravity.
---

# Antigravity Zero-G Splash v2.2

When the user asks to inspect, customize, switch characters/themes, preview, or open the Visual Studio for their Antigravity startup animation, prefer the bundled **`antigravity-splash` MCP tools** directly:

- `splash_get_status`: Check current `config.json` and list all installed character preset packs (`01-eclipse-sovereign` .. `05-mecha-seraph`, plus any custom user packs).
- `splash_set_style`: Immediately change `activePreset`, `playMode` (`"fixed"` / `"random"` / `"sequential"`), `theme` (`"eclipse-gold"`, `"astral-cyan"`, `"crimson-zero"`, `"sakura-void"`, `"emerald-matrix"`), `astrolabeStyle` (`"armillary"`, `"orbit-blades"`, `"cyber-hex"`, `"minimal"`), `fxStyle` (`"sakuga-slash"`, `"constellation-burst"`, `"glitch-overdrive"`, `"eclipse-corona"`), `revealStyle`, `userName`, `tagline`, `subtitleCn`, `durationSec`, or `enableSound`.
- `splash_open_studio`: Open the Zero-G Studio visual configurator GUI.
- `splash_preview`: Run a fullscreen preview of the current splash animation immediately.

## Native Shortcut Hook (Zero Binary Tampering)

- `install.bat` binds the real Desktop & Start Menu **`Antigravity`** shortcuts to launch the splash overlay in parallel with `Antigravity.exe` (backing up the originals so `uninstall.bat` restores them in 1 click).
- Never modifies `Antigravity.exe` or `.asar` files.
