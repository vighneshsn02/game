import { SoundEngine } from './audio/SoundEngine.js';
import { GameEngine } from './game/GameEngine.js';
import { HandTracker } from './vision/HandTracker.js';

const gameCanvas = document.getElementById('game-canvas');
const webcamVideo = document.getElementById('webcam-video');
const pipCanvas = document.getElementById('pip-canvas');
const pipPlaceholder = document.getElementById('pip-placeholder');

const startOverlay = document.getElementById('start-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const btnStartWebcam = document.getElementById('btn-start-webcam');
const btnStartDebug = document.getElementById('btn-start-debug');
const btnRestart = document.getElementById('btn-restart');
const btnToggleDebug = document.getElementById('btn-toggle-debug');
const btnToggleMute = document.getElementById('btn-toggle-mute');
const statusMsg = document.getElementById('status-msg');

const hudWave = document.getElementById('hud-wave');
const hudScore = document.getElementById('hud-score');
const hudTargets = document.getElementById('hud-targets');
const hudAmmo = document.getElementById('hud-ammo');
const hudMaxAmmo = document.getElementById('hud-max-ammo');
const hudHp = document.getElementById('hud-hp');
const hudArmor = document.getElementById('hud-armor');
const hpFill = document.getElementById('hp-fill');
const armorFill = document.getElementById('armor-fill');
const damageVignette = document.getElementById('damage-vignette');

const goWave = document.getElementById('go-wave');
const goKills = document.getElementById('go-kills');
const goScore = document.getElementById('go-score');

const hudLeftGesture = document.getElementById('hud-left-gesture');
const hudRightGesture = document.getElementById('hud-right-gesture');
const modePill = document.getElementById('mode-pill');
const crosshair = document.getElementById('crosshair');
const hitmarker = document.getElementById('hitmarker');
const reloadBarWrap = document.getElementById('reload-bar-wrap');
const reloadFill = document.getElementById('reload-fill');

const sound = new SoundEngine();

const game = new GameEngine(gameCanvas, sound, (hud) => {
  hudWave.textContent = hud.wave;
  hudScore.textContent = hud.score;
  hudTargets.textContent = hud.kills;
  hudAmmo.textContent = hud.ammo;
  hudMaxAmmo.textContent = hud.maxAmmo;
  hudAmmo.classList.toggle('low', hud.ammo <= 7);

  hudHp.textContent = hud.hp;
  hudArmor.textContent = hud.armor;
  hpFill.style.width = `${(hud.hp / hud.maxHp) * 100}%`;
  armorFill.style.width = `${(hud.armor / hud.maxArmor) * 100}%`;

  damageVignette.classList.toggle('active', hud.damageFlash);
  crosshair.classList.toggle('ads', hud.isADS);
  hitmarker.classList.toggle('active', hud.hitmarker);

  if (hud.isReloading) {
    reloadBarWrap.classList.remove('hidden');
    reloadFill.style.width = `${Math.min(100, hud.reloadRatio * 100)}%`;
  } else {
    reloadBarWrap.classList.add('hidden');
    reloadFill.style.width = '0%';
  }

  if (hud.isDead) {
    goWave.textContent = hud.wave;
    goKills.textContent = hud.kills;
    goScore.textContent = hud.score;
    gameoverOverlay.classList.remove('hidden');
  }
});

const handTracker = new HandTracker(webcamVideo, pipCanvas, (gestureState) => {
  game.setGestureInput(gestureState);
  hudLeftGesture.textContent = gestureState.leftState;
  hudRightGesture.textContent = gestureState.rightState;
});

function setDebugModeUI(enabled) {
  game.setDebugMode(enabled);
  btnToggleDebug.textContent = `Keyboard/Mouse Debug: ${enabled ? 'ON' : 'OFF'}`;
  modePill.textContent = enabled ? 'KBM DEBUG' : 'WEBCAM GESTURES';
  modePill.classList.toggle('debug', enabled);
  if (enabled) {
    hudLeftGesture.textContent = 'WASD';
    hudRightGesture.textContent = 'MOUSE / CLICK';
  }
}

async function enableWebcamMode() {
  statusMsg.classList.add('hidden');
  btnStartWebcam.disabled = true;
  btnStartWebcam.textContent = 'Loading MediaPipe & Camera...';
  sound.init();

  try {
    await handTracker.startCamera();
    pipPlaceholder.classList.add('hidden');
    setDebugModeUI(false);
    startOverlay.classList.add('hidden');
  } catch (err) {
    console.error('Webcam / MediaPipe init failed:', err);
    statusMsg.textContent = `Could not start webcam (${err?.message || err}). You can still test using Keyboard / Mouse Debug Mode.`;
    statusMsg.classList.remove('hidden');
    btnStartWebcam.disabled = false;
    btnStartWebcam.textContent = 'Start Game / Enable Webcam';
  }
}

btnStartWebcam.addEventListener('click', enableWebcamMode);

btnStartDebug.addEventListener('click', () => {
  sound.init();
  setDebugModeUI(true);
  startOverlay.classList.add('hidden');
});

btnRestart.addEventListener('click', () => {
  gameoverOverlay.classList.add('hidden');
  game.restartGame();
});

btnToggleDebug.addEventListener('click', async () => {
  sound.init();
  const nextDebug = !game.debugMode;
  if (!nextDebug && !handTracker.running) {
    try {
      await handTracker.startCamera();
      pipPlaceholder.classList.add('hidden');
      setDebugModeUI(false);
    } catch (err) {
      console.warn('Camera unavailable, staying in debug mode:', err);
      setDebugModeUI(true);
    }
  } else {
    setDebugModeUI(nextDebug);
  }
});

btnToggleMute.addEventListener('click', () => {
  sound.muted = !sound.muted;
  btnToggleMute.textContent = sound.muted ? 'SFX: OFF' : 'SFX: ON';
});

game.start();
