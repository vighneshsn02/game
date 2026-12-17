# Gesture Strike — 3D Minecraft FPS

![Gesture Strike Minecraft Gameplay](./assets/gameplay-preview.jpg)

A playable 3D Minecraft-themed First-Person Shooter web application built with **Three.js**, **MediaPipe Tasks Vision (`@mediapipe/tasks-vision`)**, and **Vite**, playable with **Webcam Hand Gestures**, any **Game Controller** (Xbox / PlayStation / USB), or **Keyboard & Mouse**.

---

## Key Features

- **Minecraft Voxel World**: Daytime sky, square sun, blocky clouds, 16×16 pixelated grass blocks, cobblestone castle walls & bunkers, oak planks, voxel oak trees, knockable plank crates, and explosive **TNT blocks**.
- **Minecraft Mobs**: Battle waves of **Zombies**, **Skeletons** (shooting Minecraft arrows), and **Creepers** (flashing and exploding at close range).
- **4 Minecraft Weapons**:
  - **`1` Diamond Sword (`MELEE / SLASH`)**: Diagonal slash swing with cyan slash wave (`9m` range, `3` dmg / `5` crit).
  - **`2` Bow (`ARROWS`)**: `20` arrows, crisp bowstring twang, accurate mid/long-range shots (`2` dmg / `4` crit).
  - **`3` Crossbow (`MULTISHOT x3`)**: `12` bolts, fires **3 arrows in a spread** per shot—great for clearing mobs.
  - **`4` Trident (`IMPALING`)**: `5` charges, high-power aqua lance (`5` dmg / `10` crit) with **Zoom Scope** (`26°` FOV) when aiming down sights.
- **Two Game Modes**:
  - **Battle Mode (Waves)**: Fight escalating waves of Zombies, Skeletons, and Creepers while managing `100 HP` + `50 Armor`.
  - **Training Ground**: Practice aim on static and moving pixelated bullseye targets at `10m–40m` with zero incoming damage and live **Accuracy %** tracking.
- **Three Input Methods**:
  - **Dual-Zone Webcam Hand Gestures** with One-Euro aim smoothing and a bottom-right PiP skeleton overlay.
  - **Any Game Controller** via the HTML5 Gamepad API (auto-detected on any stick or button input).
  - **Keyboard / Mouse Debug Mode** for instant desktop play.
- **Web Audio API Synthesizer**: Procedural SFX (sword swoosh, bow/crossbow twang, trident whoosh, TNT/Creeper explosions, and hit dings) with zero external audio files.

---

## Controls

### 1. Game Controller (Xbox / PlayStation / Generic)
| Input | Action |
| :--- | :--- |
| **Left Stick** (or **D-Pad**) | Move / Strafe |
| **Right Stick** | 360° Aim / Look |
| **`RT` / `R2`** | Attack / Fire |
| **`LT` / `L2`** | Aim Down Sights / Trident Zoom |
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
  - **Thumb Drop 👇**: Continuous attack/fire while held.
  - **Two-Finger Gun ✌️**: Aim Down Sights / Trident Zoom.
  - **Full Open Hand 🖐**: Reload.

### 3. Keyboard / Mouse Debug Mode
- **Click viewport**: Lock mouse pointer
- **`W` `A` `S` `D` / Arrow Keys**: Move / Strafe
- **Left Click**: Attack / Fire
- **Right Click**: Aim Down Sights / Trident Zoom
- **`1`–`4` or Mouse Wheel**: Switch Weapons
- **`R`**: Reload

---

## Project Structure

```text
├── assets/
│   └── gameplay-preview.jpg          # Minecraft gameplay screenshot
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
    │   ├── ArenaBuilder.js           # Minecraft voxel arena, trees, crates, TNT blocks
    │   ├── EnemyManager.js           # Minecraft Zombies, Skeletons, and Creepers
    │   ├── TrainingRange.js          # Training Ground targets & respawn logic
    │   ├── WeaponCatalog.js          # Diamond Sword, Bow, Crossbow, Trident specs
    │   ├── WeaponViewmodel.js        # 3D voxel weapon viewmodels, swing, ADS, reload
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
