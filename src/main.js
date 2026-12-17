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
const btnStartGamepad = document.getElementById('btn-start-gamepad');
const btnStartDebug = document.getElementById('btn-start-debug');
const btnModeBattle = document.getElementById('btn-mode-battle');
const btnModeTraining = document.getElementById('btn-mode-training');
const btnRestart = document.getElementById('btn-restart');
const btnToggleRange = document.getElementById('btn-toggle-range');
const btnToggleDebug = document.getElementById('btn-toggle-debug');
const btnToggleMute = document.getElementById('btn-toggle-mute');
const statusMsg = document.getElementById('status-msg');

const hudWaveLabel = document.getElementById('hud-wave-label');
const hudWave = document.getElementById('hud-wave');
const hudScore = document.getElementById('hud-score');
const hudTargets = document.getElementById('hud-targets');
const hudAmmo = document.getElementById('hud-ammo');
const hudMaxAmmo = document.getElementById('hud-max-ammo');
const hudWeaponName = document.getElementById('hud-weapon-name');
const sniperScope = document.getElementById('sniper-scope');
const weaponSlots = document.querySelectorAll('.w-slot');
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
  if (hud.gameMode === 'training') {
    hudWaveLabel.textContent = 'ACCURACY';
    hudWave.textContent = `${hud.accuracy}%`;
  } else {
    hudWaveLabel.textContent = 'WAVE';
    hudWave.textContent = hud.wave;
  }
  hudScore.textContent = hud.score;
  hudTargets.textContent = hud.kills;
  hudAmmo.textContent = hud.ammo;
  hudMaxAmmo.textContent = hud.maxAmmo;
  hudWeaponName.textContent = hud.weaponName;
  hudAmmo.classList.toggle('low', hud.ammo <= Math.max(2, Math.floor(hud.maxAmmo * 0.25)));

  weaponSlots.forEach((btn, idx) => {
    btn.classList.toggle('active', idx === hud.weaponIndex);
  });
  sniperScope.classList.toggle('hidden', !hud.isScopedSniper);
  crosshair.classList.toggle('hidden', hud.isScopedSniper);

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
  } else {
    gameoverOverlay.classList.add('hidden');
  }
});

game.onGamepadChange = ({ connected, active }) => {
  if (active) {
    setGamepadModeUI(true);
    startOverlay.classList.add('hidden');
  } else if (connected) {
    btnStartGamepad.textContent = 'Play with Game Controller (Connected ✓)';
  } else {
    btnStartGamepad.textContent = 'Play with Game Controller';
  }
};

const handTracker = new HandTracker(webcamVideo, pipCanvas, (gestureState) => {
  game.setGestureInput(gestureState);
  hudLeftGesture.textContent = gestureState.leftState;
  hudRightGesture.textContent = gestureState.rightState;
});

function setGamepadModeUI(enabled) {
  game.setGamepadMode(enabled);
  if (enabled) {
    btnToggleDebug.textContent = 'Keyboard/Mouse Debug: OFF';
    modePill.textContent = 'GAME CONTROLLER';
    modePill.classList.add('debug');
    hudLeftGesture.textContent = 'L-STICK / D-PAD';
    hudRightGesture.textContent = 'R-STICK / RT / LT';
    if (handTracker.running) {
      handTracker.stopCamera();
      pipPlaceholder.classList.remove('hidden');
    }
  }
}

function setDebugModeUI(enabled) {
  game.setGamepadMode(false);
  game.setDebugMode(enabled);
  btnToggleDebug.textContent = `Keyboard/Mouse Debug: ${enabled ? 'ON' : 'OFF'}`;
  modePill.textContent = enabled ? 'KBM DEBUG' : 'WEBCAM GESTURES';
  modePill.classList.toggle('debug', enabled);
  if (enabled) {
    hudLeftGesture.textContent = 'WASD';
    hudRightGesture.textContent = 'MOUSE / CLICK';
    if (handTracker.running) {
      handTracker.stopCamera();
      pipPlaceholder.classList.remove('hidden');
    }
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

btnStartGamepad.addEventListener('click', () => {
  sound.init();
  setGamepadModeUI(true);
  startOverlay.classList.add('hidden');
});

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

function applyGameModeUI(mode) {
  game.setGameMode(mode);
  const isTraining = mode === 'training';
  btnToggleRange.textContent = isTraining ? 'Mode: TRAINING' : 'Mode: BATTLE';
  btnModeBattle.className = isTraining ? 'btn-secondary' : 'btn-primary';
  btnModeTraining.className = isTraining ? 'btn-primary' : 'btn-secondary';
}

btnModeBattle.addEventListener('click', () => applyGameModeUI('battle'));
btnModeTraining.addEventListener('click', () => applyGameModeUI('training'));

btnToggleRange.addEventListener('click', () => {
  const next = game.gameMode === 'training' ? 'battle' : 'training';
  applyGameModeUI(next);
});

weaponSlots.forEach((btn) => {
  btn.addEventListener('click', () => {
    game.switchWeapon(Number(btn.dataset.weapon));
  });
});

btnToggleMute.addEventListener('click', () => {
  sound.muted = !sound.muted;
  btnToggleMute.textContent = sound.muted ? 'SFX: OFF' : 'SFX: ON';
});

game.start();
