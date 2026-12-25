# NEON KART INFINITY

A neon 3D infinite racing game combining classic **go-kart** mechanics (drifting, 3-tier mini-turbos, item boxes, power-ups, boost pads, ramps, rival karts, and coins) with the **infinite racing** genre (endless procedural curved & undulating highway, escalating speed tiers, near-miss combos, and high-score survival) — playable with **keyboard**, **hand gestures**, or **head tracking** running locally in your browser.

## Gameplay Demos

| Key Mode (with Camera Engagement) | Head Mode (Calibration + Yaw/Roll Steering) |
| :---: | :---: |
| ![Key Mode Demo](demos/key-demo.gif) | ![Head Mode Demo](demos/head-demo.gif) |
| **Hand Mode — Handlebar Position** | **Hand Mode — Steering Wheel Position** |
| ![Hand Mode Handlebar Demo](demos/handlebar-demo.gif) | ![Hand Mode Steering Wheel Demo](demos/steering-wheel-demo.gif) |

## Features

- **Genre Fusion (Go-Kart + Infinite Racing):**
  - Endless procedurally generated curved & undulating neon highway with escalating speed tiers, near-miss bonuses, combo multipliers, and persistent local high-score tracking.
  - **Drift & 3-Tier Mini-Turbo** charging (`Cyan → Orange → Magenta` sparks), **Slipstream Drafting** behind rival karts, glowing **Boost Pads**, **Jump Ramps** with air-trick boosts, and collectible **Neon Coins**.
  - **12-Item LIFO Power-Up Stack:** Rank-weighted item boxes grant `TURBO` (Nitro), `SHIELD` (Aegis), `PLASMA`, `MAGNET`, `PHASE` (Ghost), `OVERCLOCK` (2x Score), `TRIPLE` (Tri-Shot), `MINE` (Pulse Mine), `SHOCKWAVE`, `EMP`, `WARP`, and `REPAIR`. Items stay stacked until activated top-first.
- **Competitive NPC Pack & Ambient World:**
  - Diverse AI rival vehicle classes (`semiRig`, `cyberBus`, `motoBike`, `hoverPod`, `microBuggy`, `trikeMech`, `cyberTruck`) competing for live position alongside ambient off-road outrunners.
  - Optional **NPC Bounding Boxes** (`B`), proximity braking alerts, and a toggleable **Projected Car Path** (`H` in Key mode, Pause menu, and Garage/Settings).
- **On-Device Camera Controls & Driver Monitoring:**
  - Runs 100% locally in-browser using **MediaPipe HandLandmarker + FaceLandmarker** (WebGL/WASM) with automatic light-spectrum normalization and pixel-heuristic fallback.
  - **Key Mode:** Standard keyboard steering with optional camera engagement monitoring.
  - **Hand Mode:** Auto-detects **Steering Wheel** roll vs. **Horizontal Handlebar** yaw steering. Both hands up activates a power-up, releasing one grip toggles bounding boxes, and pushing down pauses. Warns when only 1 hand is visible and switches cleanly back to Key mode after 5 seconds with no hands visible.
  - **Head Mode:** Position-free yaw/roll steering. Chin up activates a power-up, nod down toggles bounding boxes, and lean back pauses.
  - **Straight-Pose Calibration:** Required before starting in Hand or Head mode (and optionally available from the Pause menu). Holding hands level or head straight locks the neutral baseline so the kart drives straight without road-curve drift.
  - **Live Telemetry & Debug Views:** Camera telemetry panel showing 30-frame smoothed FPS and `performance.now()` inference time (`ms`) updated at most every 100 ms, countdown warning banners, toast-only engagement setting changes, and a toggleable Debug overlay (`C` in Key mode, Title screen, or Pause menu).
  - **Runtime Safety Guards:** Detects camera permission denials (graceful fallback to Key mode), stalled player/NPC movement, and power-up trigger errors with clear pause/refresh alerts.
- **Triple Synchronized Viewports:**
  - Full-viewport **WebGL2 3D** chase view plus aspect-locked (`25vw × 25vh`) top-left **Vertical Scroll** and top-right **Horizontal Scroll** 2D views.
- **5 Switchable 3D Biomes & 4-Tab Garage (`G`):**
  - Environments: `CYBER SUNSET`, `TOXIC OVERDRIVE`, `SOLAR FLARE`, `ARCTIC PRISM`, and `ORBITAL VOID`.
  - Garage tabs (`KART & AERO`, `LIMITED EDITION`, `WORLD & LANDSCAPE`, `AI STUDIO`) with chassis models, neon liveries, exhaust trails, Limited Edition packs (`FOUNDER'S GOLD`, `HOLO-PRISM 01`, `MIDNIGHT STEALTH`, `OVERDRIVE APEX`), scenery detail density, projected car path toggle, and AI Studio placeholder hooks (`src/customizationPipeline.js`).

## Controls

| Action | Keys |
| --- | --- |
| **Steer Left / Right** | `A` / `D` or `←` / `→` |
| **Drift (Hold while steering, release for Mini-Turbo)** | `Shift` or `Space` |
| **Use Top Power-Up (LIFO Stack)** | `E`, `F`, `W`, `↑`, or `Enter` |
| **Toggle NPC Bounding Boxes** | `B` (or bottom-left `BBOX` button) |
| **Toggle Projected Car Path (Key Mode)** | `H` (also in Pause menu & Garage) |
| **Toggle Debug View (Key Mode)** | `C` (also on Title screen & Pause menu) |
| **Toggle Telemetry Panel (Key Mode, Camera On)** | `T` (also in Pause menu when camera is on) |
| **Switch Environment Live** | `V` (or click HUD `ZONE`) |
| **Open Garage / Settings** | `G` |
| **Pause / Resume** | `P` or `Escape` |
| **Toggle Audio** | `M` |
| **Restart (on Game Over)** | `R` or `Space` |

## How to Run

> [!NOTE]
> The running and packaging process is **subject to change** as this project prepares to go public and is ported into a standalone application format.

Currently, no build step or external package installation is required. Serve the repository root with any static HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in a modern desktop browser with WebGL2 (Chrome, Edge, Firefox, or Safari). Allow webcam permissions on `localhost` if you want to use Hand mode, Head mode, or camera engagement monitoring.

## Architecture

- `index.html` — Viewport shell, main 3D canvas, top-left vertical & top-right horizontal corner canvases, HUD, calibration/camera dialogs, debug overlay, and Garage modal.
- `styles.css` — Landscape-first neon synthwave UI styling, aspect-locked `25vw × 25vh` corner views, telemetry panel, and docked camera alert stack.
- `src/gameState.js` — Shared infinite track generator, go-kart physics (including straight-line lock), drifting/mini-turbo, 12-item LIFO power-up stack, rival AI, collision detection, and scoring.
- `src/renderer3d.js` — Custom WebGL2 3D neon renderer (procedural meshes, dynamic curved/undulating track, synthwave arches, horizon grid, projected path chevrons, kart animation, and particle ribbons).
- `src/renderer2dViews.js` — Synchronized 2D Canvas renderers for the top-left vertical-scrolling and top-right horizontal-scrolling views.
- `src/visionTrackers.js` — In-browser MediaPipe HandLandmarker & FaceLandmarker wrapper with light-spectrum normalization and 30-frame averaged `performance.now()` inference timing.
- `src/driverMonitor.js` — Camera presence/engagement monitor, Hand/Head gesture decoding, straight-pose calibration, hand-visibility warnings, 5s/10s escalation timers, and 100 ms telemetry formatting.
- `src/vehicleInteractions.js` — Shared vehicle state shape, proximity braking zones, effect application, and multiplayer bridge hooks.
- `src/customizationPipeline.js` — Future AI/API customization slot registry and fine-print disclaimer manager.
- `src/audio.js` — Procedural Web Audio API synthesizer for engine pitch, drift hum, boosts, items, coins, warnings, and collisions.
- `src/main.js` — Main `requestAnimationFrame` loop, input handling, calibration gate, runtime health checks, HiDPI resize management, and HUD/debug updates.
