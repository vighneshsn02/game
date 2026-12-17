# Gesture Strike — 3D Tactical FPS

![Gesture Strike Gameplay](./assets/gameplay-preview.jpg)

A playable 3D First-Person Shooter web application built with **Three.js**, **MediaPipe Tasks Vision (`@mediapipe/tasks-vision`)**, and **Vite**, playable with **Webcam Hand Gestures**, any **Game Controller** (Xbox / PlayStation / USB), or **Keyboard & Mouse**.

---

## Key Features

- **PUBG-Style 3D Military Compound**: Earth/grass terrain with a central asphalt runway, shipping containers, concrete jersey barriers, sandbag bunkers, pine trees, distant hills, knockable wooden supply crates, and explosive red fuel barrels.
- **4 Playable Weapons + 8x Scope**:
  - **`1` M416 (`5.56mm AR`)**: `30` mag, balanced full-auto, crisp recoil.
  - **`2` AKM (`7.62mm AR`)**: `30` mag, wood furniture, higher damage & kick.
  - **`3` S12K (`12G Shotgun`)**: `8` mag, fires **7 pellets** per shot with spread.
  - **`4` AWM (`.300 Sniper`)**: `5` mag, 1-shot kill power, and an **8x Scope** (`22°` FOV zoom) when aiming down sights.
- **Two Game Modes**:
  - **Battle Mode (Waves)**: Fight escalating waves of 3D tactical soldiers firing tracer rounds while managing `100 HP` + `50 Armor`.
  - **Training Ground**: Practice aim on static and moving range targets at `10m–40m` with zero incoming damage and live **Accuracy %** tracking.
- **Three Input Methods**:
  - **Dual-Zone Webcam Hand Gestures** with One-Euro aim smoothing and a bottom-right PiP skeleton overlay.
  - **Any Game Controller** via the HTML5 Gamepad API (auto-detected on any stick or button input).
  - **Keyboard / Mouse Debug Mode** for instant desktop play.
- **Web Audio API Synthesizer**: Procedural weapon audio (distinct M416, AKM, S12K, and AWM shots), dry-fire clicks, 3-stage reload click-clacks, explosions, and hit dings with zero external audio files.

---

## Controls

### 1. Game Controller (Xbox / PlayStation / Generic)
| Input | Action |
| :--- | :--- |
| **Left Stick** (or **D-Pad**) | Move / Strafe |
| **Right Stick** | 360° Aim / Look |
| **`RT` / `R2`** | Fire |
| **`LT` / `L2`** | Aim Down Sights / 8x Sniper Scope |
| **`R1` / `RB`** or **`X` / `Square`** | Reload |
| **`L1` / `LB`** | Previous Weapon |
| **`Y` / `Triangle`** | Next Weapon |
| **`A` / `Cross`** or **`Start`** | Respawn after Game Over |

### 2. Dual-Zone Webcam Hand Gestures
The mirrored webcam feed is split vertically down the center (`x = 0.5`):
- **Left Zone (Movement)**:
  - **Open Palm 🖐**: Anchors a virtual analog joystick (`FORWARD`, `BACKWARD`, `STRAFE LEFT`, `STRAFE RIGHT`).
  - **Closed Fist ✊**: Instant brake (`STOP`).
- **Right Zone (Combat)**:
  - **Finger Gun 👉**: Smooth One-Euro aiming (hold near far-left/right edges to turn 360°).
  - **Thumb Drop 👇**: Continuous fire while held.
  - **Two-Finger Gun ✌️**: Aim Down Sights / 8x Sniper Scope.
  - **Full Open Hand 🖐**: Reload.

### 3. Keyboard / Mouse Debug Mode
- **Click viewport**: Lock mouse pointer
- **`W` `A` `S` `D` / Arrow Keys**: Move / Strafe
- **Left Click**: Fire
- **Right Click**: Aim Down Sights / 8x Sniper Scope
- **`1`–`4` or Mouse Wheel**: Switch Weapons
- **`R`**: Reload

---

## Project Structure

```text
├── assets/
│   └── gameplay-preview.jpg          # Gameplay screenshot
├── index.html                        # Full-screen canvas, HUD, weapon bar, PiP overlay
├── package.json                      # Vite, Three.js, @mediapipe/tasks-vision
├── vercel.json                       # Vercel Vite build & MediaPipe WASM headers
├── public/
│   └── mediapipe/
│       ├── hand_landmarker.task      # Local MediaPipe HandLandmarker model
│       └── wasm/                     # Local MediaPipe WASM runtime files
└── src/
    ├── main.js                       # App wiring, HUD updates, mode & input toggles
    ├── style.css                     # Tactical HUD, scope overlay, PiP, and modal styles
    ├── audio/
    │   └── SoundEngine.js            # Web Audio API procedural SFX
    ├── game/
    │   ├── ArenaBuilder.js           # PUBG-style military compound, crates, fuel barrels
    │   ├── EnemyManager.js           # 3D tactical soldiers & wave AI
    │   ├── TrainingRange.js          # Training Ground targets & respawn logic
    │   ├── WeaponCatalog.js          # M416, AKM, S12K, AWM weapon specs
    │   ├── WeaponViewmodel.js        # 3D multi-weapon viewmodels, sway, recoil, ADS
    │   └── GameEngine.js             # Three.js loop, Gamepad API, ballistics, physics
    └── vision/
        ├── HandTracker.js            # MediaPipe Hands tracking, gestures, PiP overlay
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
   Open **`http://localhost:5173`** in Chrome or Edge.

3. **Build & Deploy to Vercel**
   ```bash
   npm run build
   npx vercel --prod
   ```
