# NEXUS

An interactive 3D world floating in space — floating islands, a living city, a pulsing central Core, portals between islands, live day/night and weather, procedural sound, and seven hidden secrets.

Built with React, TypeScript, Three.js, React Three Fiber, Drei, Tailwind CSS and Framer Motion. **Every 3D model, texture and sound is generated in code** — there are no external 3D, image or audio assets.

## Run it

```bash
npm install
npm run dev        # http://localhost:5180
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
```

Requires a browser with WebGL (any current Chrome, Safari, Firefox or Edge).

## Using it

| Action | Mouse / keyboard | Touch |
| --- | --- | --- |
| Orbit | Left-drag | One-finger drag |
| Zoom | Scroll | Pinch |
| Pan | Right-drag | Two-finger drag |
| Inspect / interact | Click glowing objects | Tap |
| Day / night | `N` or the dock | Dock |
| Weather (sun, rain, fog, snow) | `1`–`4` or the dock | Dock |
| Mute | `M` | Dock |
| Screenshot (PNG download) | `P` | Dock |
| Recenter on current island | `H` | Dock |
| Close panels | `Esc` | ✕ button |

Portals on each island fly you to the others. The gem counter (top right) opens the discovery log with a hint for every undiscovered secret. Progress and settings persist in `localStorage`.

## Features

- **Four islands**: Nexus Prime (city + Core), Crystal Spire, Sky Observatory, Verdant Halo
- **Interactive objects**: Nexus Core (pulse + shockwave), Data Monolith, Resonant Spire, Deep-Field Telescope, Tree of Light, Halo Ring — each opens an info panel with a camera focus
- **Day/night**: animated sun/moon, sky, stars, nebula, lighting, city windows, bioluminescence
- **Weather**: sunshine (light motes), rain (with lightning + thunder), fog, snowfall
- **Portals**: 9 portals with cinematic arc flights between islands
- **7 secrets**, plus an aurora reward for finding them all
- **Procedural audio**: ambient pad, night shimmer, rain/wind beds, interaction SFX — mute + volume
- **Screenshot mode**: watermarked PNG of the current view, including post-processing
- **Graphics presets**: Low / Medium / High (resolution, bloom, shadows, MSAA, particle counts)
- **Responsive** desktop and mobile layouts; WebGL-missing, generation-failure, crash and GPU-context-loss screens

See [ARCHITECTURE.md](ARCHITECTURE.md), [PROJECT_STATUS.md](PROJECT_STATUS.md) and [TEST_REPORT.md](TEST_REPORT.md).

<details>
<summary>Secret solutions (spoilers)</summary>

1. **Overcharge** — click the Nexus Core 5 times within 4 seconds.
2. **The Lost Satellite** — a small satellite orbiting Nexus Prime; click it.
3. **The Sleeper** — orbit beneath Nexus Prime; click the glowing seed under the island.
4. **The Cartographer** — at night, look above the Observatory from Nexus Prime; click the constellation's centre star.
5. **Crystal Bloom** — on Crystal Spire, behind the tall spire; a tiny glowing flower.
6. **Sky Leviathan** — a huge creature circling the far edge of the world; click it.
7. **Frost Wisp** — set weather to snow and visit Verdant Halo; click the wisp.

</details>
