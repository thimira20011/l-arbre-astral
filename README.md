<div align="center">

# *L'Arbre Astral*

**MAISON ASTRALE · NOËL 2026**

An interactive 3D haute-couture Christmas tree web experience sculpted in CAD with a hidden **Fabergé Clockwork Bloom** twist, selective HDR glow, four curated jewel palettes, celestial wish comets, and a pure Web Audio celesta music box.

**[Launch Live Experience → https://l-arbre-astral.vercel.app](https://l-arbre-astral.vercel.app)**

![L'Arbre Astral — Royal Jewel Gala Hero](docs/preview-gala.jpg)

</div>

---

## Visual Showcase

| Royal Jewel Gala | Clockwork Bloom Unfolded |
| :---: | :---: |
| ![Royal Jewel Gala](docs/preview-gala.jpg) | ![Clockwork Bloom Unfolded](docs/preview-bloom.jpg) |

| Horological Core Close-Up | Aurora Prism & Celestial Wishes |
| :---: | :---: |
| ![Horological Core Close-Up](docs/preview-clockwork.jpg) | ![Aurora Prism & Wishes](docs/preview-aurora.jpg) |

---

## Interactive Features

- **The Clockwork Bloom Twist** — Turn the brass wind-up key (in the floating horology dock, directly on the 3D marble plinth, or via `Space`) to levitate all 7 sculpted pine tiers and unveil an interlocking Swiss-inspired horology core: exact meshing **28:14** lower and **24:16** mid brass spur gears, a free-spinning upper crown gear, dual-axis studded astrolabe rings, and a radiant diamond crystal heart.
- **Four Haute-Joaillerie Palettes** — Smoothly morph foliage, velvet sheen, 77 glass & metallic baubles, 264 helical fairy lights, couture ribbons, night sky shaders, fog, and HUD accents across **Royal Jewel Gala**, **Champagne & Rose Velvet**, **Aurora Prism**, and **Candy Couture**.
- **Playable Musical Canopy & Celesta Waltz** — Zero external audio files. Click any ornament on the tree to ring a harmonic D-major pentatonic glass-celesta note with a golden stardust burst, or toggle the looping 16-bar holiday celesta music-box waltz (`96 BPM`, stereo shimmer reverb & ping-pong crystal echo).
- **Celestial Wish Comets** — Cast a personal wish (`Make a Wish`) to launch a curving golden shooting star that spirals up the canopy and settles permanently as a twinkling star charm (`localStorage` persisted).
- **Cinematic Salon Controls** — Four damped camera presets (`01 Salon`, `02 Clockwork`, `03 Crown`, `04 Gifts`), GPU depth-of-field bokeh snowfall (`Gentle`, `Blizzard`, `Clear`), ascending Shimmer Wave, orbital auto-rotation, and distraction-free **Zen View**.

---

## Keyboard Shortcuts

| Key | Action |
| :---: | :--- |
| `Space` | Unfold / Close **Clockwork Bloom** |
| `1` – `4` | Glide between **Salon**, **Clockwork**, **Crown**, and **Gifts** camera views |
| `M` | Play / Pause the **Celesta Music Box** waltz |
| `S` | Cycle **Snowfall** (`Gentle` → `Blizzard` → `Clear`) |
| `H` | Toggle **Zen View** (hide/restore HUD for clean viewing) |
| `Esc` | Close the Wish drawer or exit Zen View |

---

## Architecture

- **CAD Modeling Pipeline (`sculta/` → `public/models/*.glb`)** — Six watertight, zero-defect `.glb` modules (`plinth`, `tree_tiers`, `clockwork_core`, `ornaments`, `ribbons_topper`, `gifts`) authored parametrically with **Sculta v0.4.7** (`--strict --critique --scene`). Pre-compiled `.glb` binaries are tracked in `public/models/` for portable static deployment.
- **3D WebGL Engine (`src/scene/`)** — Built on **Three.js r188** and **GSAP** with a custom dark-salon PMREM reflection studio, ACES Filmic tone mapping, MSAA `EffectComposer` + selective HDR `UnrealBloomPass` + `OutputPass`, custom GLSL velvet night-sky/aurora dome, engraved astrolabe salon floor, instanced helical fairy lights, bokeh snowfall, and pooled stardust bursts.
- **Synthesized Audio (`src/audio/celesta.ts`)** — Pure **Web Audio API** glassy celesta synthesizer combining fundamental/harmonic/inharmonic bell overtones (`2.756×`, `5.404×`), horology escapement ticks, algorithmic stereo hall impulse reverb, ping-pong delay, and master dynamics compression.
- **Editorial Frosted-Glass HUD (`src/ui/`, `src/styles/`)** — Zero-framework TypeScript DOM UI with `Cormorant Garamond`, `Plus Jakarta Sans`, and `JetBrains Mono`, dynamically harmonized to each palette's accent color and responsive from desktop to mobile.

---

## Local Development

Requires **Node.js 22+**.

```bash
# Install dependencies
npm install

# Start local Vite dev server (http://localhost:5173)
npm run dev

# Typecheck & build production bundle into dist/
npm run typecheck
npm run build

# Preview production build locally
npm run preview
```

To rebuild the parametric `.glb` 3D models from `.sculta` sources on Windows (requires `sculta` CLI):

```bash
npm run build:models
```
