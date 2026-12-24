<div align="center">

# *L'Arbre Astral*

**MAISON ASTRALE · NOËL 2026**

An interactive 3D haute-couture Christmas tree web experience sculpted in CAD with a hidden **Fabergé Clockwork Bloom** twist, real-time dark-obsidian floor reflections, tactile wind-up & ornament physics, unlockable gift surprises, URL-encoded shareable holiday cards, editorial keepsake export, and a pure Web Audio celesta music box.

**[Launch Live Experience → https://l-arbre-astral.vercel.app](https://l-arbre-astral.vercel.app)**

![L'Arbre Astral — Royal Jewel Gala Hero](docs/preview-gala.jpg)

</div>

---

## Visual Showcase

| Royal Jewel Gala | Matte Velvet Gifts & Obsidian Reflections |
| :---: | :---: |
| ![Royal Jewel Gala](docs/preview-gala.jpg) | ![Matte Velvet Gifts & Wind-Up Key](docs/preview-gifts.jpg) |

| Clockwork Bloom & Horology Core | Shareable Holiday Card (*Noir & Champagne Gold*) |
| :---: | :---: |
| ![Horology Core Close-Up](docs/preview-clockwork.jpg) | ![Shareable Holiday Card & Secret Edition](docs/preview-noir-card.jpg) |

| Editorial Keepsake Card Export (`1600×1000` PNG) | Aurora Prism Palette |
| :---: | :---: |
| ![Editorial Keepsake Card](docs/preview-keepsake.jpg) | ![Aurora Prism Palette](docs/preview-aurora.jpg) |

---

## Interactive Features

- **The Clockwork Bloom Twist** — Unfold all 7 sculpted pine tiers (via the brass dock button or `Space`) to reveal an interlocking Swiss-inspired horology core: exact meshing **28:14** lower and **24:16** mid brass spur gears, a free-spinning upper crown gear, dual-axis studded astrolabe rings, and a glowing diamond crystal heart.
- **Functional Click & Drag-Turn Brass Wind-Up Key** — Grab or click the ornate butterfly-bow key on the 3D marble plinth to physically wind the automaton: triggers tactile Swiss ratchet clicks (`2.4–3.8 kHz`) and golden keyhole sparks, illuminates `WOUND · CLOCKWORK`, accelerates gear/astrolabe RPM and auto-orbit, and smoothly speeds up the live celesta music-box waltz as the mainspring winds down.
- **Weighted Ornament Pendulum Physics & Playable Musical Canopy** — All 77 blown-glass baubles hang from top-loop 2D damped spring pivots: brush past ornaments to sway them naturally, or click any ornament for a weighted swing, traveling specular glint, stardust burst, and harmonic D-major celesta chime.
- **Interactive Gift Unwrapping & Secret Couture Unlocks** — Click any of the 5 matte-velvet, gold-ribboned gifts beneath the tree to unwrap bespoke Atelier surprises:
  - **Édition Secrète Unlock (`gift_3` Hatbox):** Unlocks and persists the hidden 5th couture palette — **Noir & Champagne Gold** (obsidian velvet pine, 24k spun gold, smoked topaz & diamond light).
  - **Spun-Crystal Atelier (`gift_4`):** Toggles all 77 ornaments between classic jewel lacquer and prismatic iridescent **Spun-Crystal Glass**.
  - **Celesta Encore (`gift_5`), Horology Note (`gift_1`) & Keepsake Greeting (`gift_2`):** Trigger a full-canopy music-box encore, inspect the gear train, or read your seasonal / shared card note.
- **URL-Encoded Shareable Holiday Cards (`?w=...&f=...&p=...&b=1`)** — Compose a wish with an optional `From` signature inside **Make a Wish** and click **Copy Shareable Card Link**. Opening a shared link automatically stages your chosen palette & bloom state, launches a golden Wish Orb straight into the Starburst Crown, and presents a frosted-glass Greeting Reveal Card.
- **Editorial Keepsake Card Snapshot (`Save Card`)** — Capture any view (from the top-right salon pill or distraction-free Zen View) as a framed `1600×1000` high-resolution PNG (`L-Arbre-Astral-Noel-2026.png`) complete with double champagne-gold hairline borders, corner star ticks, masthead, wish quote, and palette colophon.
- **Snow Globe Cursor Wake & Four+One Haute-Joaillerie Palettes** — Sweep across the viewport to swirl creamy optical bokeh snowflakes in an inertial 3D snow-globe wake, and morph seamlessly across **Royal Jewel Gala**, **Champagne & Rose Velvet**, **Aurora Prism**, **Candy Couture**, and secret **Noir & Champagne Gold**.

---

## Keyboard Shortcuts

| Key | Action |
| :---: | :--- |
| `Space` | Unfold / Close **Clockwork Bloom** |
| `1` – `4` | Glide between **Salon**, **Clockwork**, **Crown**, and **Gifts** camera views |
| `M` | Play / Pause the **Celesta Music Box** waltz |
| `S` | Cycle **Snowfall** (`Gentle` → `Blizzard` → `Clear`) |
| `H` | Toggle **Zen View** (hide/restore HUD for unobstructed viewing & keepsake photography) |
| `Esc` | Close active Gift / Greeting / Wish modal or exit Zen View |

---

## Architecture

- **CAD Modeling Pipeline (`sculta/` → `public/models/*.glb`)** — Six watertight, zero-defect `.glb` modules (`plinth`, `tree_tiers`, `clockwork_core`, `ornaments`, `ribbons_topper`, `gifts` with split matte-box + metallic-ribbon meshes) authored parametrically with **Sculta v0.4.7** (`--strict --critique --scene`). Pre-compiled `.glb` binaries are tracked in `public/models/` for portable static deployment.
- **3D WebGL Engine (`src/scene/`)** — Built on **Three.js r188** and **GSAP** with a custom dark-salon PMREM reflection studio, seamless 3D-direction spherical aurora night sky, real-time `Reflector` dark-obsidian floor reflections, procedural velvet pine micro-normal grain, oriented AO contact shadows, ACES Filmic tone mapping, MSAA `EffectComposer` + selective HDR `UnrealBloomPass` + `OutputPass`, 264 instanced helical fairy lights, optical bokeh snowfall with cursor wake, and pooled stardust bursts.
- **Synthesized Audio (`src/audio/celesta.ts`)** — Zero-asset **Web Audio API** glassy celesta synthesizer with fundamental/harmonic/inharmonic bell overtones (`2.756×`, `5.404×`), Swiss ratchet pawl & escapement acoustics, live tempo-slewed 16-bar holiday waltz, Leica-inspired mechanical leaf-shutter click, gift unwrap fanfares, algorithmic stereo hall impulse reverb, ping-pong echo, and master dynamics limiting.
- **Editorial Frosted-Glass HUD (`src/ui/`, `src/styles/`)** — Zero-framework TypeScript DOM UI with `Cormorant Garamond`, `Plus Jakarta Sans`, and `JetBrains Mono`, offscreen Canvas 2D keepsake card compositor (`src/ui/keepsake.ts`), champagne-gold palette harmonization, and responsive desktop-to-mobile ergonomics.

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
