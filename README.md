# Gesture Strike — 3D Webcam Hand-Gesture FPS

A playable 3D First-Person Shooter web application built with **Three.js**, **MediaPipe Tasks Vision (`@mediapipe/tasks-vision`)**, and **Vite**, controlled entirely via real-time dual-zone webcam hand gestures (with a built-in Keyboard/Mouse Debug Mode for testing without a camera).

---

## Features

- **Dual-Zone Hand Gesture Controls**: Horizontally mirrored webcam feed split vertically at `x = 0.5` into a **Move Zone** (left) and **Aim / Combat Zone** (right).
- **Picture-in-Picture (PiP) Overlay**: Bottom-right live camera preview rendering MediaPipe 21-point hand skeletons, zone divider, virtual analog joystick ring, aim reticle, and live state badges.
- **One-Euro Aim Smoothing**: 2D One-Euro filter on the index fingertip eliminates webcam jitter while preserving fast flick responsiveness.
- **Unreal-Style Greybox Shooting Range**: Procedural grid textures, cover blocks with AABB collision, knockable stackable physics crates, and animated target dummies that flash and shatter into 3D particles before respawning.
- **3D Assault Rifle Viewmodel**: Procedural breathing/walk sway, recoil kickback, muzzle flash light/mesh, smooth Iron Sights (ADS) FOV zoom, and a 1.5s reload animation.
- **Web Audio API Synthesizer**: Procedural gunshots, dry-fire clicks, 3-stage reload click-clacks, and target hit/shatter dings with zero external audio files.
- **Keyboard / Mouse Debug Mode**: Instant fallback toggle in the start overlay and HUD.

---

## Hand Gesture Controls

### Left Zone — Movement (Virtual Analog Joystick)
| Gesture | Hand Pose | Action |
| :--- | :--- | :--- |
| **Open Palm** | Index, middle, ring, and pinky extended | Anchors a virtual joystick ring where your palm enters; move away from the deadzone to walk/strafe (`FORWARD`, `BACKWARD`, `STRAFE LEFT`, `STRAFE RIGHT`). |
| **Closed Fist** | All four non-thumb fingers curled | Immediately brakes/stops all movement (`STOP`) and resets the joystick anchor. |

### Right Zone — Combat & Aiming
| Gesture | Hand Pose | Action |
| :--- | :--- | :--- |
| **Finger Gun** | Index extended; middle, ring, and pinky curled | Smoothly aims camera pitch/yaw using your index fingertip (`AIMING`). |
| **Trigger Pull** | Drop thumb tip toward index knuckle (`MCP`/`PIP`) while in Finger Gun or Two-Finger Gun | Fires continuously while held (`FIRE` / `IRON SIGHTS + FIRE`). |
| **Two-Finger Gun (ADS)** | Index and middle extended; ring and pinky curled | Zooms FOV (`75°` → `46°`) and aligns the rifle's iron sights with the crosshair (`IRON SIGHTS`). |
| **Full Open Hand** | All 5 fingers (including thumb) extended | Triggers a `1.5s` reload animation and refills the `30`-round magazine (`RELOAD`). |

### Keyboard / Mouse Debug Mode
- **Click viewport**: Lock mouse pointer for look
- **`W` `A` `S` `D` / Arrow Keys**: Move / Strafe
- **Left Click**: Fire
- **Right Click**: Aim Down Sights (Iron Sights)
- **`R`**: Reload

---

## Project Structure

```text
├── index.html                        # Full-screen canvas, HUD, PiP overlay, Start modal
├── package.json                      # Vite, Three.js, @mediapipe/tasks-vision
├── public/
│   └── mediapipe/
│       ├── hand_landmarker.task      # Local MediaPipe HandLandmarker model
│       └── wasm/                     # Local MediaPipe WASM runtime files
└── src/
    ├── main.js                       # App wiring, HUD updates, Start/Debug toggles
    ├── style.css                     # Tactical HUD, crosshair, PiP, and modal styles
    ├── audio/
    │   └── SoundEngine.js            # Web Audio API procedural SFX
    ├── game/
    │   ├── ArenaBuilder.js           # Greybox 3D arena, cover, crates, and targets
    │   ├── GameEngine.js             # Three.js loop, collision, raycast shooting, particles
    │   └── WeaponViewmodel.js        # 3D rifle viewmodel, sway, recoil, ADS, reload
    └── vision/
        ├── HandTracker.js            # MediaPipe Hands tracking, gesture logic, PiP drawing
        └── OneEuroFilter.js          # 1D/2D One-Euro filter for aim smoothing
```

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the development server**
   ```bash
   npm run dev
   ```
   Open the local URL printed by Vite (e.g., `http://localhost:5173`) in a modern browser, then click **Start Game / Enable Webcam** (or **Keyboard / Mouse Debug Mode**).

3. **Build for production**
   ```bash
   npm run build
   npm run preview
   ```
