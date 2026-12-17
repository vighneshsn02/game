import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { OneEuroFilter2D } from './OneEuroFilter.js';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export class HandTracker {
  constructor(videoEl, canvasEl, onGestureUpdate) {
    this.video = videoEl;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.onGestureUpdate = onGestureUpdate;

    this.handLandmarker = null;
    this.stream = null;
    this.running = false;
    this.lastVideoTime = -1;
    this.lastDetectMs = 0;

    // Smoothing filter for right-zone index fingertip
    this.aimFilter = new OneEuroFilter2D(30, 1.3, 0.14, 1.0);

    // Virtual joystick anchor in normalized mirrored coords
    this.leftAnchor = null;
    this.triggerPulled = false;

    this.state = {
      leftState: 'NO HAND',
      rightState: 'NO HAND',
      moveX: 0,
      moveZ: 0,
      hasAim: false,
      aimNormX: 0,
      aimNormY: 0,
      isFiring: false,
      isADS: false,
      wantsReload: false,
    };
  }

  async init() {
    const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
    const options = {
      baseOptions: {
        modelAssetPath: '/mediapipe/hand_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
    };

    try {
      this.handLandmarker = await HandLandmarker.createFromOptions(vision, options);
    } catch {
      // Fallback to CPU if WebGL/GPU delegate is unavailable
      options.baseOptions.delegate = 'CPU';
      this.handLandmarker = await HandLandmarker.createFromOptions(vision, options);
    }
  }

  async startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Browser camera API unavailable (requires HTTPS or localhost).');
    }
    if (!this.handLandmarker) {
      await this.init();
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
    } catch (err) {
      // Fallback for desktop/USB webcams that don't expose facingMode: 'user'
      if (err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError') {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      } else {
        throw err;
      }
    }

    this.video.srcObject = this.stream;
    await this.video.play();

    this.canvas.width = this.video.videoWidth || 640;
    this.canvas.height = this.video.videoHeight || 480;
    this.running = true;
    this._loop();
  }

  stopCamera() {
    this.running = false;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.leftAnchor = null;
    this.triggerPulled = false;
  }

  _loop() {
    if (!this.running) return;
    requestAnimationFrame(() => this._loop());

    if (this.video.readyState < 2 || this.video.videoWidth === 0 || this.video.videoHeight === 0) {
      return;
    }

    if (this.canvas.width !== this.video.videoWidth || this.canvas.height !== this.video.videoHeight) {
      this.canvas.width = this.video.videoWidth;
      this.canvas.height = this.video.videoHeight;
    }

    const nowMs = Math.max(performance.now(), this.lastDetectMs + 1);
    let results = null;
    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      this.lastDetectMs = nowMs;
      try {
        results = this.handLandmarker.detectForVideo(this.video, nowMs);
      } catch (err) {
        console.warn('HandLandmarker frame error:', err);
      }
    }

    this._processResults(results, nowMs);
  }

  _mirrorLandmarks(landmarks) {
    return landmarks.map((lm) => ({
      x: 1 - lm.x,
      y: lm.y,
      z: lm.z,
    }));
  }

  _analyzeHandPose(lm) {
    const wrist = lm[0];
    const palmScale = Math.max(0.05, dist2D(wrist, lm[9]));

    const isExtended = (tipIdx, pipIdx) =>
      dist2D(wrist, lm[tipIdx]) > dist2D(wrist, lm[pipIdx]) * 1.1;

    const indexExt = isExtended(8, 6);
    const middleExt = isExtended(12, 10);
    const ringExt = isExtended(16, 14);
    const pinkyExt = isExtended(20, 18);

    const thumbExt =
      dist2D(lm[4], lm[17]) > dist2D(lm[3], lm[17]) * 1.08 &&
      dist2D(lm[4], lm[5]) > palmScale * 0.48;

    // Trigger pull: thumb tip drops toward index MCP(5) / PIP(6)
    const triggerDist = Math.min(dist2D(lm[4], lm[5]), dist2D(lm[4], lm[6])) / palmScale;
    const isTriggerDown = this.triggerPulled ? triggerDist < 0.48 : triggerDist < 0.40;

    // Palm center
    const palmX = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5;
    const palmY = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5;

    return {
      indexExt,
      middleExt,
      ringExt,
      pinkyExt,
      thumbExt,
      isTriggerDown,
      palmX,
      palmY,
    };
  }

  _processResults(results, nowMs) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;

    // 1. Draw horizontally mirrored webcam feed
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(this.video, 0, 0, w, h);
    ctx.restore();

    // Darken slightly for crisp overlay contrast
    ctx.fillStyle = 'rgba(10, 14, 22, 0.22)';
    ctx.fillRect(0, 0, w, h);

    // 2. Vertical center divider (x = 0.5)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.fillText('MOVE ZONE', 10, 18);
    ctx.fillText('AIM / COMBAT', w / 2 + 10, 18);

    // Reset frame outputs
    let moveX = 0;
    let moveZ = 0;
    let leftState = 'NO HAND';
    let rightState = 'NO HAND';
    let hasAim = false;
    let aimNormX = this.state.aimNormX;
    let aimNormY = this.state.aimNormY;
    let isFiring = false;
    let isADS = false;
    let wantsReload = false;

    let leftHand = null;
    let rightHand = null;

    if (results && results.landmarks) {
      for (const rawLm of results.landmarks) {
        const lm = this._mirrorLandmarks(rawLm);
        const pose = this._analyzeHandPose(lm);
        if (pose.palmX < 0.5) {
          leftHand = { lm, pose };
        } else {
          rightHand = { lm, pose };
        }
      }
    }

    // 3. Process Left Zone (Movement Virtual Joystick)
    if (leftHand) {
      const { lm, pose } = leftHand;
      const isClosedFist = !pose.indexExt && !pose.middleExt && !pose.ringExt && !pose.pinkyExt;
      const isOpenPalm = pose.indexExt && pose.middleExt && pose.ringExt && pose.pinkyExt;

      if (isClosedFist) {
        this.leftAnchor = null;
        moveX = 0;
        moveZ = 0;
        leftState = 'STOP';
      } else if (isOpenPalm) {
        if (!this.leftAnchor) {
          this.leftAnchor = { x: pose.palmX, y: pose.palmY };
        }
        const dx = pose.palmX - this.leftAnchor.x;
        const dy = pose.palmY - this.leftAnchor.y;
        const dist = Math.hypot(dx, dy);
        const deadzone = 0.025;
        const maxRadius = 0.13;

        if (dist > deadzone) {
          const mag = Math.min(1, (dist - deadzone) / (maxRadius - deadzone));
          const nx = dx / dist;
          const ny = dy / dist;
          moveX = nx * mag;
          moveZ = ny * mag;

          if (Math.abs(ny) >= Math.abs(nx)) {
            leftState = ny < 0 ? 'MOVE (FWD)' : 'MOVE (BACK)';
          } else {
            leftState = nx < 0 ? 'MOVE (LEFT)' : 'MOVE (RIGHT)';
          }
        } else {
          leftState = 'MOVE (HOLD)';
        }

        // Draw virtual joystick ring
        this._drawJoystick(ctx, w, h, this.leftAnchor, { x: pose.palmX, y: pose.palmY }, maxRadius, deadzone);
      } else {
        leftState = 'PALM / FIST';
      }

      this._drawSkeleton(ctx, w, h, lm, leftState === 'STOP' ? '#ef4444' : '#38bdf8');
    } else {
      this.leftAnchor = null;
    }

    // 4. Process Right Zone (Aiming, Fire, Iron Sights, Reload)
    if (rightHand) {
      const { lm, pose } = rightHand;
      const allFiveOpen = pose.indexExt && pose.middleExt && pose.ringExt && pose.pinkyExt && pose.thumbExt;
      const twoFingerGun = pose.indexExt && pose.middleExt && !pose.ringExt && !pose.pinkyExt;
      const oneFingerGun = pose.indexExt && !pose.middleExt && !pose.ringExt && !pose.pinkyExt;

      if (allFiveOpen) {
        rightState = 'RELOAD';
        wantsReload = true;
        this.triggerPulled = false;
      } else if (twoFingerGun || oneFingerGun) {
        isADS = twoFingerGun;
        this.triggerPulled = pose.isTriggerDown;
        isFiring = this.triggerPulled;

        if (isFiring) {
          rightState = isADS ? 'IRON SIGHTS + FIRE' : 'FIRE';
        } else {
          rightState = isADS ? 'IRON SIGHTS' : 'AIMING';
        }

        // Smooth index fingertip (landmark 8) with One-Euro filter
        const tip = lm[8];
        const smoothed = this.aimFilter.filter(tip.x, tip.y, nowMs);
        hasAim = true;

        // Map right zone [0.56..0.94, 0.18..0.82] -> [-1..1, -1..1]
        const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
        aimNormX = clamp(((smoothed.x - 0.56) / (0.94 - 0.56)) * 2 - 1, -1, 1);
        aimNormY = clamp(((smoothed.y - 0.18) / (0.82 - 0.18)) * 2 - 1, -1, 1);

        // Draw aim reticle on PiP
        ctx.beginPath();
        ctx.arc(smoothed.x * w, smoothed.y * h, 7, 0, Math.PI * 2);
        ctx.strokeStyle = isFiring ? '#ef4444' : '#facc15';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else {
        this.triggerPulled = false;
        rightState = 'IDLE';
      }

      const skelColor =
        rightState.includes('FIRE') ? '#ef4444' :
        rightState === 'RELOAD' ? '#a855f7' :
        rightState === 'IRON SIGHTS' ? '#22c55e' : '#facc15';
      this._drawSkeleton(ctx, w, h, lm, skelColor);
    } else {
      this.triggerPulled = false;
      this.aimFilter.reset();
    }

    // 5. Draw PiP state badges
    this._drawBadge(ctx, 10, h - 12, leftState, leftState === 'STOP' ? '#ef4444' : '#0ea5e9');
    this._drawBadge(
      ctx,
      w / 2 + 10,
      h - 12,
      rightState,
      rightState.includes('FIRE') ? '#ef4444' : rightState === 'RELOAD' ? '#a855f7' : rightState === 'IRON SIGHTS' ? '#22c55e' : '#eab308'
    );

    this.state = {
      leftState,
      rightState,
      moveX,
      moveZ,
      hasAim,
      aimNormX,
      aimNormY,
      isFiring,
      isADS,
      wantsReload,
    };
    this.onGestureUpdate?.(this.state);
  }

  _drawJoystick(ctx, w, h, anchor, current, maxRadius, deadzone) {
    const ax = anchor.x * w;
    const ay = anchor.y * h;
    const cx = current.x * w;
    const cy = current.y * h;

    // Outer ring
    ctx.beginPath();
    ctx.arc(ax, ay, maxRadius * w, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Deadzone ring
    ctx.beginPath();
    ctx.arc(ax, ay, deadzone * w, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Vector line
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(cx, cy);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Knob
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
  }

  _drawSkeleton(ctx, w, h, lm, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(lm[a].x * w, lm[a].y * h);
      ctx.lineTo(lm[b].x * w, lm[b].y * h);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < lm.length; i++) {
      ctx.beginPath();
      ctx.arc(lm[i].x * w, lm[i].y * h, i === 8 || i === 4 ? 3.8 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawBadge(ctx, x, y, text, color) {
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    const padX = 8;
    const textW = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(x, y - 16, textW + padX * 2, 20);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y - 16, textW + padX * 2, 20);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(text, x + padX, y - 2);
  }
}
