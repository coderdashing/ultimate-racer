# NEON KART INFINITY

A neon 3D infinite racing game combining classic **go-kart** mechanics (drifting, 3-tier mini-turbos, item boxes, power-ups, boost pads, ramps, rival karts, and coins) with the **infinite racing** genre (endless procedural curved & undulating highway, wide speed & difficulty spectrums, near-miss combos, and high-score survival) — playable with **keyboard**, **hand gestures**, **head tracking**, or **on-screen buttons** running locally in your browser.

## Gameplay Demos

| Key Mode (with Camera Engagement) | Head Mode (Calibration + Yaw/Roll Steering) |
| :---: | :---: |
| ![Key Mode Demo](demos/key-demo.gif) | ![Head Mode Demo](demos/head-demo.gif) |
| **Hand Mode — Handlebar Position** | **Hand Mode — Steering Wheel Position** |
| ![Hand Mode Handlebar Demo](demos/handlebar-demo.gif) | ![Hand Mode Steering Wheel Demo](demos/steering-wheel-demo.gif) |

## Features

- **Genre Fusion (Go-Kart + Infinite Racing):**
  - Endless procedurally generated curved & undulating neon highway with near-miss bonuses, combo multipliers, and persistent local high-score tracking.
  - **Wide User Speed Spectrum:** 5 selectable driving gears (`G1 ECO` `75–145 KM/H`, `G2 CRUISE`, `G3 RACE`, `G4 SPORT`, `G5 HYPER` up to `600 KM/H`) plus live **Brake** and **Gas** throttle — configurable before playing (Title screen), while paused, in the Garage, or live during play.
  - **6-Tier Difficulty Spectrum:** `CHILL`, `CRUISE`, `PRO`, `RIVAL`, `HYPER`, and `INSANE` independently scale barrier density, starting shield cells (5 down to 2), AI item frequency, brake-checking frequency, and score multiplier (`0.65x`–`2.1x`).
  - **Drift & 3-Tier Mini-Turbo** charging (`Cyan → Orange → Magenta` sparks), **Slipstream Drafting** behind rival karts, glowing **Boost Pads**, **Jump Ramps** with air-trick boosts, and collectible **Neon Coins**.
  - **12-Item LIFO Power-Up Stack:** Rank-weighted item boxes grant `TURBO` (Nitro), `SHIELD` (Aegis), `PLASMA`, `MAGNET`, `PHASE` (Ghost), `OVERCLOCK` (2x Score), `TRIPLE` (Tri-Shot), `MINE` (Pulse Mine), `SHOCKWAVE`, `EMP`, `WARP`, and `REPAIR`. Items stay stacked until activated top-first.
- **Competitive NPC Pack & Ambient World:**
  - Diverse AI rival vehicle classes (`semiRig`, `cyberBus`, `motoBike`, `hoverPod`, `microBuggy`, `trikeMech`, `cyberTruck`) with a wide per-vehicle speed spread (`0.42x`–`1.75x`) and an independent 6-tier **NPC Speed Scale** (`SLOW 0.45x` → `INSANE 1.85x`), competing alongside ambient off-road outrunners.
  - Optional **NPC Bounding Boxes** (`B`), proximity braking alerts, and a toggleable **Projected Car Path** (`H`, bottom HUD `PATH` button, Pause menu, and Garage).
- **Universal On-Screen Buttons & Per-Mode Directions:**
  - Every in-play action works as an on-screen button in **all modes** (Key, Hand, and Head): bottom driving pad (`◀`, `DRIFT`, `▶`, `BRAKE`, `GAS`, `−/+` gear stepper), `USE ITEM`, `BBOX`, `PATH`, top-left **`DEBUG`** and **`? GUIDE`** buttons, and top-right **`TELEMETRY`** and **`PAUSE`** buttons.
  - Built-in tabbed **Mode Directions Guide** (`?` / `F1` / `? GUIDE` button, Title screen, and Pause menu) detailing controls for **Key**, **Hand**, and **Head** modes.
- **On-Device Camera Controls & Driver Monitoring:**
  - Runs 100% locally in-browser using **MediaPipe HandLandmarker + FaceLandmarker** (WebGL/WASM) with automatic light-spectrum normalization and pixel-heuristic fallback.
  - **Key Mode:** Standard keyboard steering with optional camera engagement monitoring.
  - **Hand Mode:** Auto-detects **Steering Wheel** roll vs. **Horizontal Handlebar** yaw steering. Both hands up activates a power-up, releasing one grip toggles bounding boxes, and pushing down pauses. Warns when only 1 hand is visible and switches cleanly back to Key mode after 5 seconds with no hands visible.
  - **Head Mode:** Position-free yaw/roll steering. Chin up activates a power-up, nod down toggles bounding boxes, and lean back pauses.
  - **Straight-Pose Calibration:** Required before starting in Hand or Head mode (and optionally available from the Pause menu). Holding hands level or head straight locks the neutral baseline so the kart drives straight without road-curve drift.
  - **Live Telemetry & Debug Views:** Toggleable top-right **Telemetry** window (`T` or right-side `TELEMETRY` button — shows camera tracking FPS & `performance.now()` inference time when camera is on, or live driving speed/gear/lane/FPS telemetry when camera is off) and top-left **Debug** overlay (`C`, left-side `DEBUG` button, Title screen, or Pause menu).
  - **Runtime Safety Guards:** Detects camera permission denials (graceful fallback to Key mode), stalled player/NPC movement, and power-up trigger errors with clear pause/refresh alerts.
- **Triple Synchronized Viewports:**
  - Full-viewport **WebGL2 3D** chase view plus aspect-locked (`25vw × 25vh`) top-left **Vertical Scroll** and top-right **Horizontal Scroll** 2D views.
- **5 Switchable 3D Biomes & 4-Tab Garage (`G`):**
  - Environments: `CYBER SUNSET`, `TOXIC OVERDRIVE`, `SOLAR FLARE`, `ARCTIC PRISM`, and `ORBITAL VOID`.
  - Garage tabs (`KART & AERO`, `LIMITED EDITION`, `WORLD & LANDSCAPE`, `AI STUDIO`) with chassis models, neon liveries, exhaust trails, Limited Edition packs (`FOUNDER'S GOLD`, `HOLO-PRISM 01`, `MIDNIGHT STEALTH`, `OVERDRIVE APEX`), scenery detail density, projected car path toggle, and AI Studio placeholder hooks (`src/customizationPipeline.js`).

## Controls

All in-play actions work via **on-screen HUD buttons** in every mode (Key, Hand, and Head) in addition to keyboard shortcuts and camera gestures:

| Action | Keys / On-Screen Button |
| --- | --- |
| **Steer Left / Right** | `A` / `D`, `←` / `→`, or hold `◀` / `▶` buttons |
| **Drift (Hold while steering, release for Mini-Turbo)** | `Shift`, `Space`, or hold `DRIFT` button |
| **Brake / Slow Down** | `S`, `↓`, or hold `BRAKE` button |
| **Gas / Accelerate** | `Q` or hold `GAS` button |
| **Shift Speed Gear (`G1 ECO`–`G5 HYPER`)** | `1`–`5`, `-` / `=`, `[` / `]`, or `−` / `+` gear buttons |
| **Use Top Power-Up (LIFO Stack)** | `E`, `F`, `W`, `↑`, `Enter`, or `⚡ USE ITEM` / stack slot |
| **Toggle NPC Bounding Boxes** | `B` or bottom-left `BBOX` button |
| **Toggle Projected Car Path** | `H`, bottom-left `PATH` button, Pause menu, or Garage |
| **Toggle Debug View** | `C`, top-left `DEBUG` button, Title screen, or Pause menu |
| **Toggle Telemetry Window** | `T`, top-right `TELEMETRY` button (next to Pause), or Pause menu |
| **Mode Directions Guide** | `?`, `F1`, top-left `? GUIDE` button, Title screen, or Pause menu |
| **Switch Environment Live** | `V` or click HUD `ZONE` |
| **Open Garage / Settings** | `G` or HUD `GARAGE` button |
| **Pause / Resume** | `P`, `Escape`, or top-right `⏸ PAUSE` button |
| **Toggle Audio** | `M` or HUD `SFX` button |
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

- `index.html` — Viewport shell, main 3D canvas, top-left vertical & top-right horizontal corner canvases, HUD with universal driving action pad, left/right Debug & Telemetry corner controls, pre-race setup bar, calibration/camera dialogs, mode directions guide, and Garage modal.
- `styles.css` — Responsive neon synthwave UI styling, aspect-locked `25vw × 25vh` corner views, universal action pad, telemetry panel, and docked camera alert stack.
- `src/gameState.js` — Shared infinite track generator, go-kart physics (including 5-gear user speed spectrum, live brake/gas, and straight-line lock), drifting/mini-turbo, 12-item LIFO power-up stack, 6-tier difficulty & independent 6-tier NPC speed scales, rival AI, collision detection, and scoring.
- `src/renderer3d.js` — Custom WebGL2 3D neon renderer (procedural meshes, dynamic curved/undulating track, synthwave arches, horizon grid, projected path chevrons, kart animation, and particle ribbons).
- `src/renderer2dViews.js` — Synchronized 2D Canvas renderers for the top-left vertical-scrolling and top-right horizontal-scrolling views.
- `src/visionTrackers.js` — In-browser MediaPipe HandLandmarker & FaceLandmarker wrapper with light-spectrum normalization and 30-frame averaged `performance.now()` inference timing.
- `src/driverMonitor.js` — Camera presence/engagement monitor, Hand/Head gesture decoding, straight-pose calibration, hand-visibility warnings, 5s/10s escalation timers, and 100 ms telemetry formatting.
- `src/vehicleInteractions.js` — Shared vehicle state shape, proximity braking zones, effect application, and multiplayer bridge hooks.
- `src/customizationPipeline.js` — Future AI/API customization slot registry and fine-print disclaimer manager.
- `src/audio.js` — Procedural Web Audio API synthesizer for engine pitch, drift hum, boosts, items, coins, warnings, and collisions.
- `src/main.js` — Main `requestAnimationFrame` loop, input handling, calibration gate, runtime health checks, HiDPI resize management, and HUD/debug updates.

## Engineering Challenges & Design Decisions

### Responsive Computer Vision Visualization
Camera-derived hand and facial landmarks are mapped to the dimensions of their corresponding visualization canvases. The interface adapts to changes in window and screen dimensions to maintain alignment between detected landmarks and their visual representations.
The implementation considers coordinate scaling, canvas resizing, and display layout to support different screen configurations.

### Adaptive User Interface
The interface adjusts its layout and organization based on available screen space. On smaller screens, space-intensive debugging functionality is accessed through the Pause menu rather than occupying valuable gameplay space.

Gameplay actions are also available through on-screen buttons, allowing users to interact with the application without relying exclusively on keyboard input or camera-based gestures.

### Multi-Modal Input Architecture

The application supports keyboard, hand-tracking, head-tracking, and on-screen button controls. Different input methods are translated into shared gameplay actions, allowing users to switch between interaction methods without requiring separate gameplay systems.

### Real-Time Performance Considerations

Running computer vision recognition alongside continuous 3D rendering introduces computational trade-offs. Additional recognition functionality can affect frame-rate consistency and inference performance.

Telemetry is used to monitor rendering FPS and computer vision inference time. Development highlighted the importance of balancing feature quality, processing demands, and overall responsiveness rather than evaluating each feature independently.

### Runtime Reliability and User Feedback

The application distinguishes between different runtime problems and provides contextual notifications.

Camera permission failures, tracking loss, stalled vehicle movement, and NPC or power-up behavior problems have different responses depending on their severity.

The system incorporates tracking-loss timers, keyboard fallback, pause and refresh recommendations, and collision-related notifications to help users understand and recover from problems.
### Real-Time Computer Vision and Rendering

Integrating multiple camera-based recognition modes alongside a continuously rendered 3D environment introduced performance constraints. Computer vision inference and graphics rendering compete for available computing resources, making consistent frame rates difficult to maintain as additional recognition functionality is enabled.

To address this, the application monitors rendering performance and inference timing through its telemetry system. This makes it possible to observe how additional recognition functionality affects the overall experience.

### Gesture Recognition and Calibration

Hand and head movements do not provide a naturally consistent steering reference. The application therefore requires a neutral-pose calibration before gameplay in camera-controlled modes.

Hand tracking also distinguishes between steering-wheel and handlebar-like hand positions, allowing different physical gestures to produce appropriate steering inputs.

### Runtime Reliability and Recovery

Camera-based controls introduce failure conditions that conventional keyboard controls do not have. These include camera permission denial, loss of tracking, and inconsistent recognition.

The application incorporates tracking-loss timers, user notifications, keyboard fallback, and pause or refresh recommendations to handle these situations.

It also performs runtime movement checks to identify problems affecting the player vehicle, NPCs, and power-ups.

### Performance and Resource Trade-offs

An important lesson from development was that additional features should not be evaluated independently of the systems already running.

Adding recognition functionality can reduce the resources available for rendering and other processing tasks. Consequently, feature quality, inference frequency, and overall responsiveness must be considered together.

When additional functionality compromises the experience beyond an acceptable level, reducing its processing demands or disabling it can be preferable to degrading the entire application.
## Takeaways
- **Performance is a shared resource.** Adding functionality does not guarantee that existing functionality will maintain its previous performance. Features must be designed to coexist within available computational resources.

- **Input reliability matters.** Camera-based controls require calibration, tracking-loss detection, and alternative input methods to provide a consistent user experience.

- **Error handling should be contextual.** Not every runtime issue requires stopping the application. Distinguishing between critical and noncritical failures allows the user to make informed decisions without unnecessary interruptions.

- **Modular architecture supports development.** Separating rendering, game state, vehicle interactions, camera tracking, and driver monitoring makes complex functionality easier to maintain and extend.

- **Visual functionality requires performance evaluation.** A feature should not be considered successful simply because it works. Its effect on responsiveness, rendering, and other running systems must also be evaluated.
