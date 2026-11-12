# Architecture

## Stack

Vite 8 · React 19 · TypeScript 7 · three r187 · @react-three/fiber 9 · @react-three/drei 10 · @react-three/postprocessing 3 · Tailwind CSS 4 · Framer Motion · Zustand · lucide-react icons.

## Layout

```
src/
├── main.tsx / App.tsx      entry; world generation, Canvas, overlays, audio wiring, fatal screens
├── index.css               Tailwind theme, glass UI, portal labels
├── state/store.ts          Zustand store: phase, day/night, weather, quality, sound, area,
│                           camera flights, discoveries, panels, toasts, screenshot requests
├── world/
│   ├── config.ts           areas, portals, secrets, info-panel content (all data)
│   ├── noise.ts            seeded RNG, value noise, fbm, ridged noise
│   ├── worldgen.ts         async staged generation: island meshes, city layout, trees,
│   │                       shards, platforms, canvas textures (drives the loading bar)
│   ├── env.ts              per-frame interpolated environment (day, rain, snow, fog, flash…)
│   ├── Experience.tsx      scene root + shader warm-up before the welcome screen
│   ├── Sky.tsx             sky-dome shader (gradient, sun, moon, nebula, aurora), stars, constellation
│   ├── Lighting.tsx        sun/moon directional lights, hemisphere, ambient, shadows
│   ├── Islands.tsx         terrain + glowing rim + hanging crystals
│   ├── Core.tsx            the Nexus Core (+ Overcharge secret)
│   ├── City.tsx            instanced buildings with shader-driven windows, traffic, monolith
│   ├── Areas.tsx           Crystal Spire, Observatory, Verdant Halo (+ bloom, wisp secrets)
│   ├── Portals.tsx         portal rings with swirl shader → teleport
│   ├── Secrets.tsx         satellite, sleeper, leviathan
│   ├── Scenery.tsx         instanced billboard clouds, floating platforms, orbital arcs, ships
│   ├── Weather.tsx         GPU rain/snow/motes (positions computed in vertex shaders)
│   ├── CameraRig.tsx       OrbitControls + cinematic tweened flights, roam clamping, portrait FOV
│   ├── Effects.tsx         bloom/vignette/tone-mapping composer, or plain render on Low; capture
│   ├── interactive.ts      shared hover/click behaviour (drag-vs-click, cursor, tooltip, sfx)
│   └── materials.ts        crystal, portal-swirl and glowing-instanced materials
├── audio/engine.ts         Web Audio synthesis (pad, shimmer, rain, wind, SFX)
├── ui/                     LoadingScreen, WelcomeScreen, HUD (top bar, dock, info/settings/
│                           discovery panels, help hint), tooltip, toasts, banners, error boundary
└── lib/                    storage (safe localStorage), screenshot compositing, WebGL check
```

## Key decisions

- **No React re-renders per frame.** Day/night and weather targets live in the store; `env.ts` eases toward them every frame into a plain mutable object that shaders and lights read. A day→night transition costs zero React renders.
- **Procedural everything.** Islands are polar-grid heightfields (top) joined to a noise-displaced inverted cone (underside), vertex-coloured by height/slope. City windows are computed in the building shader from world position, so 57 instanced buildings share one draw call per shape. Clouds, glows and the watermark are canvas-generated.
- **Real loading progress.** World generation runs in yielding stages that report progress, then `gl.compileAsync` pre-compiles every shader before the welcome screen, so entering the world doesn't hitch.
- **Screenshots without `preserveDrawingBuffer`.** A `useFrame` at priority 2 (after the composer at priority 1) reads the canvas in the same frame it was drawn, so captures include bloom at no ongoing cost.
- **Quality presets** change DPR, post-processing, shadows, MSAA, and particle/cloud/star counts live, without reloading.
- **Clicks vs drags.** Interactions ignore pointer-ups that moved more than 8px, so orbiting never triggers objects.
- **Camera safety.** The orbit target is clamped to the current island's roam radius; flights disable controls and restore them on arrival.

## Error handling

WebGL unavailable → explanatory screen. World generation failure → error screen. Render crash → React error boundary with reload. Genuine GPU context loss → reload prompt (context release on unmount is ignored). Audio unavailable → silently continues. Screenshot failure → error toast. Storage blocked → settings just don't persist.
