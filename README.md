# NEON KART INFINITY

A neon 3D infinite racing game combining classic **go-kart** mechanics (drifting, 3-tier mini-turbos, item boxes, power-ups, boost pads, ramps, rival karts, and coins) with the **infinite racing** genre (endless procedural curved & undulating highway, escalating speed tiers, near-miss combos, and high-score survival).

## Basics

This project implements a browser-based, zero-dependency 3D neon infinite go-kart racer designed with a **landscape-first** desktop testing experience:

- **Genre Fusion (Go-Kart + Infinite Racing):**
  - **Infinite Racing:** Endless procedurally generated neon track with smooth horizontal curves, vertical elevation waves, progressively escalating speed tiers, obstacle waves, near-miss bonuses, combo multipliers, and persistent local high-score tracking.
  - **Go-Kart Mechanics & Competitive NPC Pack:** Tight arcade kart steering, **Drift & 3-Tier Mini-Turbo** charging (Cyan → Orange → Magenta sparks), **Slipstream Drafting** behind rival karts, floating **Item Boxes** granting random power-ups (**Nitro Surge**, **Neon Shield**, **Plasma Shell**, **Coin Magnet**), glowing **Boost Pads**, **Jump Ramps** with trick airtime boosts, collectible **Neon Coins**, and a **7-NPC competitive pack** (`VEX-01`, `NOVA`, `KAIRO`, `LYRA`, `ZED-9`, `PULSE`, `ORION`) racing for live `1/8`–`8/8` position with barrier-dodging AI, boost-pad hunting, and rank badges.
- **Visual Variety, Ambient NPCs & Garage Customization:**
  - **NPCs Everywhere:** Alongside the 7 on-track competitive kart racers, ambient NPCs populate the entire world—**off-road hover-bikers** racing outside the curbs, **hovering pacemaker/camera drones** above the track, and **overhead sky-cruisers** streaking across the skyline.
  - **5 Switchable 3D Environments:** `CYBER SUNSET`, `TOXIC OVERDRIVE`, `SOLAR FLARE`, `ARCTIC PRISM`, and `ORBITAL VOID`—each with distinct 3D architecture (neon arches, industrial reactor gantries, twin solar obelisks, crystalline ice spires, and rotating orbital ring gates). Cycle live anytime with `B`, click the HUD `ZONE` badge, or lock/auto-cycle in the Garage.
  - **Large Tabbed Garage Menu (`G`) & AI Studio Placeholders:** A spacious 4-tab Garage (`KART & AERO`, `LIMITED EDITION`, `WORLD & LANDSCAPE`, `AI STUDIO`) with live loadout summary pills. Includes **Limited Edition** collector packs (`FOUNDER'S GOLD`, `HOLO-PRISM 01`, `MIDNIGHT STEALTH`, `OVERDRIVE APEX`) with distinct 3D aero attachments/trims, a **Landscape Scenery Detail** selector (`MINIMAL`, `STANDARD`, `ULTRA DETAIL` adding guardrails, cantilevered street lamps, overhead trusses, outer megastructure silhouettes, synth-palms, hazard tanks, canyon mesas, and twin crystal spires), and **8 holographic placeholder boxes** reserved for future Banana API-generated versions (chassis, liveries, environments, and trail FX). Includes `src/customizationPipeline.js` (`window.neonKartPipeline`) with copyright/meme ambiguity fine print in the bottom-right corner.
- **Triple Synchronized Viewports:**
  - **Main 3D View:** Full-viewport WebGL2 neon 3D chase-camera view filling the entire screen.
  - **Top-Left Corner (Vertically Scrolling View):** Real-time synchronized top-down vertical-scrolling 2D view (the kart races upward while the track, obstacles, items, and rivals scroll downward).
  - **Top-Right Corner (Horizontally Scrolling View):** Real-time synchronized horizontal-scrolling 2D view (the kart races rightward while the track, obstacles, items, and rivals scroll right-to-left).
- **Aspect Ratio & Responsive Sizing:**
  - Both corner views always preserve the **exact same aspect ratio** as the 3D viewport / host screen ($W / H$).
  - **Landscape Mode (Primary Focus):** Each corner view is sized to `25vw × 25vh`, horizontally covering the **left fourth** (`0%–25%`) and **right fourth** (`75%–100%`) of the screen while leaving the center 50% top band open for the HUD.
  - **Portrait Mode:** The same `25vw × 25vh` sizing preserves the portrait screen's aspect ratio while vertically covering the **top fourth** (`0%–25%`) of the screen in the top-left and top-right corners.

## Controls

| Action | Keys |
| --- | --- |
| **Steer Left / Right** | `A` / `D` or `←` / `→` |
| **Drift (Hold while steering, release for Mini-Turbo)** | `Shift` or `Space` |
| **Use Held Item** | `E`, `F`, `Enter`, or `↑` / `W` |
| **Toggle NPC Bounding Boxes** | `B` (or bottom-left `BBOX` button) |
| **Switch Environment Live** | `V` (or click HUD `ZONE`) |
| **Open Garage / Customize** | `G` |
| **Pause / Resume** | `P` or `Escape` |
| **Toggle Audio** | `M` |
| **Restart (on Game Over)** | `R` or `Space` |

## Running Locally

No build step or external packages are required. Serve the repository root with any static HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in a modern desktop browser (Chrome, Edge, Firefox, or Safari with WebGL2).

## Architecture

- `index.html` — Viewport shell, main 3D canvas, top-left vertical & top-right horizontal corner canvases, HUD, and overlays.
- `styles.css` — Landscape-first neon synthwave UI styling and exact `25vw × 25vh` aspect-locked corner view positioning.
- `src/gameState.js` — Shared infinite track generator, go-kart physics, drifting/mini-turbo, item power-ups, rival AI, collision detection, and scoring.
- `src/renderer3d.js` — Custom WebGL2 3D neon renderer (procedural meshes, dynamic curved/undulating track, synthwave arches, horizon grid, kart animation, and particle ribbons).
- `src/renderer2dViews.js` — Synchronized 2D Canvas renderers for the top-left vertical-scrolling view and top-right horizontal-scrolling view.
- `src/audio.js` — Procedural Web Audio API synthesizer for engine pitch, drift hum, boosts, items, coins, and collisions.
- `src/main.js` — Main `requestAnimationFrame` loop, input handling, HiDPI resize management, and HUD updates.
