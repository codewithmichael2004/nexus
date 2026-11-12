# Test report — 2026-11-12

Tested in the Claude desktop app's built-in Chromium browser pane against the dev server (`npm run dev`) and the production build (`npm run preview`). The pane was hidden for much of the session, which throttles `requestAnimationFrame`; timing and FPS figures were therefore **not** measured.

## Build

| Check | Result |
| --- | --- |
| `tsc --noEmit` | Pass, 0 errors |
| `vite build` | Pass — JS ≈ 1.57 MB raw / ≈ 446 KB gzip, CSS 27 KB |
| Production bundle boots, loads, enters world | Pass, 0 console errors |

## Functional checks (real clicks in the browser unless noted)

| Feature | Result | Notes |
| --- | --- | --- |
| Loading screen with staged progress | Pass | Progress labels advance through generation → shader compile |
| Welcome screen, ENTER WORLD, intro flight | Pass | Arrives at Nexus Prime, banner shown, HUD fades in |
| Orbit / zoom / pan | Pass (desktop mouse) | Touch gestures use OrbitControls' built-in touch handling; not tested on a physical phone |
| Day ↔ night transition | Pass | Sky, stars, nebula, windows, lighting all transition |
| Weather: sunshine, rain, fog, snow | Pass | Rain shows overcast sky + streaks; fog and snow verified visually |
| Nexus Core click → pulse, info panel, camera focus | Pass | |
| Portal teleport (Nexus Prime → Verdant Halo) | Pass | Flash, arc flight, arrival banner, location label updates |
| Secret: Overcharge (5 rapid Core clicks) | Pass | Core turns gold, counter 0 → 1 |
| Secret: The Sleeper | Pass | Clicked in-world beneath the island |
| Secret: The Cartographer (night constellation) | Pass | Clicked in-world; constellation brightness was increased after first test |
| Secrets: Satellite, Leviathan, Crystal Bloom, Frost Wisp | Pass (raycast) | Verified by raycasting from a camera position that each hit area is reached first and wired to a click handler. Moving targets could not be hand-clicked reliably in the throttled pane |
| Discovery toast + counter | Pass | |
| Screenshot | Pass | Produced a 3596×1960 PNG (2.8 MB) with real scene content (pixel luminance checked) and watermark |
| Settings: quality Low / High | Pass | Low removes bloom/shadows; no errors on switching |
| Dock collapse / expand | Pass | |
| Mobile 375×812 layout | Pass (emulated) | Dock wraps to two rows; portrait FOV widened so the island fits |

## Bugs found and fixed during testing

1. Context-loss screen appeared on hot reload — R3F's intentional context release on unmount was treated as a GPU crash. Now only a loss on a live canvas counts.
2. Hot reload could reset the app to the welcome screen — warm-up now only advances from `loading`.
3. City hid the Core — building heights/density reduced near the centre.
4. Day sky and fog too pale for the brief — deepened to navy/violet.
5. Portals were edge-on to the arrival camera — now oriented toward each island's arrival view.
6. Core focus camera landed beside a tower — moved to the clear diagonal boulevard.
7. Night windows over-bright; snowflakes oversized near the camera; constellation too faint; Frost Wisp could hide in tree canopies — all tuned.
8. Mobile dock overflowed at 375px and the portrait view cropped the island — fixed.

## Not verified

- **Audio output.** The Web Audio graph starts without errors on ENTER WORLD, but sound could not be listened to in this environment.
- **Frame rate** on real hardware (desktop or mobile).
- **Physical touch devices** and Safari/Firefox (only Chromium was used).
- Medium quality preset was not visually inspected (Low and High were).
