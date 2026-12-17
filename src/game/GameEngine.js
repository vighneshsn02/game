import * as THREE from 'three';
import { ArenaBuilder } from './ArenaBuilder.js';
import { EnemyManager } from './EnemyManager.js';
import { TrainingRange } from './TrainingRange.js';
import { WEAPONS } from './WeaponCatalog.js';
import { WeaponViewmodel } from './WeaponViewmodel.js';

export class GameEngine {
  constructor(canvas, soundEngine, onHudUpdate) {
    this.canvas = canvas;
    this.sound = soundEngine;
    this.onHudUpdate = onHudUpdate;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.baseFov = 75;
    this.adsFov = 46;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, window.innerWidth / window.innerHeight, 0.05, 140);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Arena & Weapon
    const arena = ArenaBuilder.build(this.scene);
    this.colliders = arena.colliders;
    this.shootableStaticMeshes = arena.shootableStaticMeshes;
    this.physicsCrates = arena.physicsCrates;
    this.barrels = arena.barrels;
    this.weapon = new WeaponViewmodel(this.camera);

    // Player state
    this.playerPos = new THREE.Vector3(0, 1.7, 17);
    this.playerRadius = 0.55;
    this.yaw = 0;
    this.pitch = 0;
    this.yawOffset = 0; // Accumulated from 360° edge-turn
    this.moveSpeed = 7.8;

    this.maxHp = 100;
    this.hp = 100;
    this.maxArmor = 50;
    this.armor = 50;
    this.isDead = false;
    this.damageFlashTimer = 0;

    // Combat state
    this.gameMode = 'battle'; // 'battle' | 'training'
    this.weaponIndex = 0;
    this.weaponAmmo = WEAPONS.map((w) => w.maxAmmo);
    this.maxAmmo = WEAPONS[0].maxAmmo;
    this.ammo = this.maxAmmo;
    this.score = 0;
    this.kills = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.fireCooldown = 0;
    this.dryFireCooldown = 0;
    this.fireInterval = WEAPONS[0].fireInterval;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.reloadDuration = WEAPONS[0].reloadDuration;
    this.hitmarkerTimer = 0;
    this.shakeIntensity = 0;

    // Enemy Manager
    this.enemyManager = new EnemyManager(this.scene, this.colliders, this.sound, {
      onPlayerDamage: (dmg) => this._applyPlayerDamage(dmg),
      onEnemyKilled: (isHeadshot) => {
        this.kills += 1;
        this.score += isHeadshot ? 150 : 100;
      },
      onWaveCleared: () => {
        this.hp = Math.min(this.maxHp, this.hp + 25);
        this.armor = Math.min(this.maxArmor, this.armor + 15);
      },
      onSpawnSparks: (pos, color, count) => this._spawnSparks(pos, color, count),
      onSpawnShatter: (pos) => this._spawnShatter(pos),
    });

    // Training Ground Manager
    this.trainingRange = new TrainingRange(this.scene, this.sound, {
      onTargetDestroyed: (isHeadshot) => {
        this.kills += 1;
        this.score += isHeadshot ? 150 : 100;
      },
      onSpawnSparks: (pos, color, count) => this._spawnSparks(pos, color, count),
      onSpawnShatter: (pos) => this._spawnShatter(pos),
    });

    // Control inputs
    this.debugMode = false;
    this.gamepadMode = false;
    this.gamepadConnected = false;
    this.gamepadName = '';
    this.onGamepadChange = null;
    this._prevPadReload = false;
    this._prevPadStart = false;
    this._prevPadNextWeapon = false;
    this._prevPadPrevWeapon = false;
    this.active = false;
    this.gestureInput = {
      moveX: 0,
      moveZ: 0,
      hasAim: false,
      aimNormX: 0,
      aimNormY: 0,
      isFiring: false,
      isADS: false,
      wantsReload: false,
    };

    // Keyboard/Mouse debug state
    this.keys = new Set();
    this.mouseButtons = { left: false, right: false };
    this.pointerLocked = false;

    // VFX pools
    this.tracers = [];
    this.particles = [];
    this.explosionLights = [];
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();

    this._bindEvents();
    this._hudSyncTimer = 0;
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Digit1') this.switchWeapon(0);
      if (e.code === 'Digit2') this.switchWeapon(1);
      if (e.code === 'Digit3') this.switchWeapon(2);
      if (e.code === 'Digit4') this.switchWeapon(3);
      if (!this.debugMode) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR') {
        this.triggerReload();
      }
    });

    window.addEventListener('wheel', (e) => {
      if (!this.active || this.isDead) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      const next = (this.weaponIndex + dir + WEAPONS.length) % WEAPONS.length;
      this.switchWeapon(next);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.debugMode || !this.active || this.isDead) return;
      if (!this.pointerLocked && this.canvas.requestPointerLock) {
        this.canvas.requestPointerLock();
      }
      if (e.button === 0) this.mouseButtons.left = true;
      if (e.button === 2) this.mouseButtons.right = true;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseButtons.left = false;
      if (e.button === 2) this.mouseButtons.right = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.debugMode || !this.pointerLocked || this.isDead) return;
      const sens = this.mouseButtons.right ? 0.0014 : 0.0022;
      this.yaw -= e.movementX * sens;
      this.pitch -= e.movementY * sens;
      this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch));
    });

    window.addEventListener('gamepadconnected', (e) => {
      this.gamepadConnected = true;
      this.gamepadName = e.gamepad.id || 'Game Controller';
      this.onGamepadChange?.({ connected: true, name: this.gamepadName });
    });

    window.addEventListener('gamepaddisconnected', () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const anyConnected = Array.from(pads).some((p) => p && p.connected);
      this.gamepadConnected = anyConnected;
      if (!anyConnected) {
        this.gamepadName = '';
        this.gamepadMode = false;
      }
      this.onGamepadChange?.({ connected: anyConnected, name: this.gamepadName });
    });
  }

  setGamepadMode(enabled) {
    this.gamepadMode = enabled;
    if (enabled) {
      this.setDebugMode(false);
    }
  }

  _applyDeadzone(val, dz = 0.16) {
    if (Math.abs(val) < dz) return 0;
    const sign = Math.sign(val);
    return sign * ((Math.abs(val) - dz) / (1 - dz));
  }

  _pollGamepad(dt) {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    const pad = Array.from(pads).find((p) => p && p.connected);
    if (!pad) return null;

    if (!this.gamepadConnected) {
      this.gamepadConnected = true;
      this.gamepadName = pad.id || 'Game Controller';
      this.onGamepadChange?.({ connected: true, name: this.gamepadName });
    }

    const lx = this._applyDeadzone(pad.axes[0] || 0);
    const ly = this._applyDeadzone(pad.axes[1] || 0);
    const rx = this._applyDeadzone(pad.axes[2] || 0);
    const ry = this._applyDeadzone(pad.axes[3] || 0);

    // D-pad fallback
    const dpadUp = pad.buttons[12]?.pressed ? -1 : 0;
    const dpadDown = pad.buttons[13]?.pressed ? 1 : 0;
    const dpadLeft = pad.buttons[14]?.pressed ? -1 : 0;
    const dpadRight = pad.buttons[15]?.pressed ? 1 : 0;

    const moveX = lx !== 0 ? lx : dpadLeft + dpadRight;
    const moveZ = ly !== 0 ? ly : dpadUp + dpadDown;

    const rt = (pad.buttons[7]?.value ?? (pad.buttons[7]?.pressed ? 1 : 0)) > 0.25;
    const lt = (pad.buttons[6]?.value ?? (pad.buttons[6]?.pressed ? 1 : 0)) > 0.25;
    const reloadBtn = Boolean(pad.buttons[2]?.pressed || pad.buttons[5]?.pressed); // X/Square or R1/RB
    const prevWeaponBtn = Boolean(pad.buttons[4]?.pressed); // LB / L1
    const nextWeaponBtn = Boolean(pad.buttons[3]?.pressed); // Y / Triangle
    const actionBtn = Boolean(pad.buttons[0]?.pressed || pad.buttons[9]?.pressed); // A/Cross or Start

    // Auto-switch to gamepad mode on any active input
    const hasActivity =
      Math.abs(moveX) > 0 || Math.abs(moveZ) > 0 ||
      Math.abs(rx) > 0 || Math.abs(ry) > 0 ||
      rt || lt || reloadBtn || prevWeaponBtn || nextWeaponBtn || actionBtn;

    if (hasActivity && !this.gamepadMode) {
      this.gamepadMode = true;
      this.debugMode = false;
      this.onGamepadChange?.({ connected: true, name: this.gamepadName, active: true });
    }

    if (this.isDead && actionBtn && !this._prevPadStart) {
      this.restartGame();
    }
    this._prevPadStart = actionBtn;

    if (!this.gamepadMode) return null;

    if (reloadBtn && !this._prevPadReload) {
      this.triggerReload();
    }
    this._prevPadReload = reloadBtn;

    if (nextWeaponBtn && !this._prevPadNextWeapon) {
      this.switchWeapon((this.weaponIndex + 1) % WEAPONS.length);
    }
    this._prevPadNextWeapon = nextWeaponBtn;

    if (prevWeaponBtn && !this._prevPadPrevWeapon) {
      this.switchWeapon((this.weaponIndex - 1 + WEAPONS.length) % WEAPONS.length);
    }
    this._prevPadPrevWeapon = prevWeaponBtn;

    // Right stick camera look (slower when ADS)
    const lookSens = lt ? 1.45 : 2.55;
    this.yaw -= rx * lookSens * dt;
    this.pitch -= ry * (lookSens * 0.72) * dt;
    this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch));

    return {
      moveX,
      moveZ,
      wantsFire: rt,
      isADS: lt,
    };
  }

  setDebugMode(enabled) {
    this.debugMode = enabled;
    if (!enabled && document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
    if (!enabled) {
      this.mouseButtons.left = false;
      this.mouseButtons.right = false;
      this.keys.clear();
    }
  }

  setGestureInput(input) {
    Object.assign(this.gestureInput, input);
  }

  triggerReload() {
    if (this.isReloading || this.ammo >= this.maxAmmo || this.isDead) return;
    this.isReloading = true;
    this.reloadTimer = 0;
    this.weapon.startReload();
    this.sound.playReload();
  }

  switchWeapon(index) {
    if (index < 0 || index >= WEAPONS.length || index === this.weaponIndex || this.isDead) return;
    this.weaponAmmo[this.weaponIndex] = this.ammo;
    this.weaponIndex = index;
    const spec = WEAPONS[index];
    this.maxAmmo = spec.maxAmmo;
    this.ammo = this.weaponAmmo[index];
    this.fireInterval = spec.fireInterval;
    this.reloadDuration = spec.reloadDuration;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.weapon.stopReload();
    this.weapon.setWeapon(spec.id);
  }

  setGameMode(mode) {
    this.gameMode = mode === 'training' ? 'training' : 'battle';
    this.hp = this.maxHp;
    this.armor = this.maxArmor;
    this.isDead = false;
    this.weaponAmmo = WEAPONS.map((w) => w.maxAmmo);
    this.ammo = WEAPONS[this.weaponIndex].maxAmmo;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.weapon.stopReload();
    this.score = 0;
    this.kills = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.playerPos.set(0, 1.7, 17);
    this.yaw = 0;
    this.pitch = 0;
    this.yawOffset = 0;

    if (this.gameMode === 'training') {
      this.enemyManager.setActive(false);
      this.trainingRange.setActive(true);
    } else {
      this.trainingRange.setActive(false);
      this.enemyManager.setActive(true);
    }
  }

  restartGame() {
    this.setGameMode(this.gameMode);
  }

  start() {
    this.active = true;
    this.clock.start();
    const loop = () => {
      requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  _applyPlayerDamage(amount) {
    if (this.isDead) return;
    this.damageFlashTimer = 0.28;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.02);
    this.sound.playPlayerHit();

    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, amount * 0.65);
      this.armor = Math.max(0, this.armor - absorbed);
      this.hp = Math.max(0, this.hp - (amount - absorbed));
    } else {
      this.hp = Math.max(0, this.hp - amount);
    }

    if (this.hp <= 0) {
      this.isDead = true;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
    }
  }

  update(dt) {
    let moveX = 0;
    let moveZ = 0;
    let wantsFire = false;
    let isADS = false;

    if (this.active && !this.isDead) {
      const padState = this._pollGamepad(dt);
      if (this.gamepadMode && padState) {
        moveX = padState.moveX;
        moveZ = padState.moveZ;
        wantsFire = padState.wantsFire;
        isADS = padState.isADS;
      } else if (this.debugMode) {
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
        const len = Math.hypot(moveX, moveZ);
        if (len > 1) {
          moveX /= len;
          moveZ /= len;
        }
        wantsFire = this.mouseButtons.left;
        isADS = this.mouseButtons.right;
      } else {
        moveX = this.gestureInput.moveX;
        moveZ = this.gestureInput.moveZ;
        wantsFire = this.gestureInput.isFiring;
        isADS = this.gestureInput.isADS;
        if (this.gestureInput.wantsReload) {
          this.triggerReload();
        }
        if (this.gestureInput.hasAim) {
          // Edge-of-zone continuous 360° yaw rotation
          const ax = this.gestureInput.aimNormX;
          if (Math.abs(ax) > 0.78) {
            const edgeFactor = (Math.abs(ax) - 0.78) / 0.22;
            this.yawOffset -= Math.sign(ax) * edgeFactor * 1.85 * dt;
          }
          const targetYaw = this.yawOffset - ax * 1.05;
          const targetPitch = -this.gestureInput.aimNormY * 0.65;
          const aimLerp = Math.min(1, dt * 16);
          this.yaw += (targetYaw - this.yaw) * aimLerp;
          this.pitch += (targetPitch - this.pitch) * aimLerp;
        }
      }
    }

    // Player movement with AABB collision
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const velocity = new THREE.Vector3()
      .addScaledVector(right, moveX)
      .addScaledVector(forward, -moveZ)
      .multiplyScalar(this.moveSpeed * (isADS ? 0.65 : 1.0));

    if (velocity.lengthSq() > 0.0001) {
      this._moveWithCollision(velocity.x * dt, velocity.z * dt);
    }

    // Reload logic (1.5s)
    if (this.isReloading) {
      this.reloadTimer += dt;
      if (this.reloadTimer >= this.reloadDuration) {
        this.isReloading = false;
        this.reloadTimer = 0;
        this.ammo = this.maxAmmo;
        this.weapon.stopReload();
      }
    }

    // Firing logic
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.dryFireCooldown > 0) this.dryFireCooldown -= dt;

    if (wantsFire && !this.isReloading && !this.isDead) {
      if (this.ammo > 0 && this.fireCooldown <= 0) {
        this._fireShot(isADS);
        this.fireCooldown = this.fireInterval;
      } else if (this.ammo === 0 && this.dryFireCooldown <= 0) {
        this.sound.playDryFire();
        this.dryFireCooldown = 0.35;
      }
    }

    // Camera FOV (ADS zoom) & Screen Shake
    const curWeapon = WEAPONS[this.weaponIndex];
    const targetFov = isADS && !this.isReloading ? curWeapon.adsFov : this.baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 12);
      this.camera.updateProjectionMatrix();
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.0001) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.02, dt);
    }

    this.camera.position.copy(this.playerPos);
    this.camera.rotation.set(this.pitch + shakeY, this.yaw + shakeX, 0, 'YXZ');

    // Update Weapon Viewmodel
    const isScopedSniper = curWeapon.isSniper && isADS && !this.isReloading;
    const moveSpeedRatio = Math.min(1, Math.hypot(moveX, moveZ));
    this.weapon.update(dt, {
      isADS,
      moveSpeedRatio,
      reloadElapsedRatio: this.isReloading ? this.reloadTimer / this.reloadDuration : 0,
      hideForScope: isScopedSniper,
    });

    // Update Enemies / Training Range, Barrels, Crates, VFX
    if (this.gameMode === 'training') {
      this.trainingRange.update(dt);
    } else {
      this.enemyManager.update(dt, this.playerPos, this.active && !this.isDead);
    }
    this._updateBarrels(dt);
    this._updateCrates(dt);
    this._updateTracers(dt);
    this._updateParticles(dt);
    this._updateExplosionLights(dt);

    if (this.hitmarkerTimer > 0) this.hitmarkerTimer -= dt;
    if (this.damageFlashTimer > 0) this.damageFlashTimer -= dt;

    // Push HUD updates
    this._hudSyncTimer += dt;
    if (this._hudSyncTimer >= 0.033) {
      this._hudSyncTimer = 0;
      const accuracy = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 100;
      this.onHudUpdate?.({
        gameMode: this.gameMode,
        weaponIndex: this.weaponIndex,
        weaponName: curWeapon.name,
        weaponCaliber: curWeapon.caliber,
        isScopedSniper,
        accuracy,
        ammo: this.ammo,
        maxAmmo: this.maxAmmo,
        score: this.score,
        kills: this.kills,
        wave: this.enemyManager.wave,
        hp: Math.ceil(this.hp),
        maxHp: this.maxHp,
        armor: Math.ceil(this.armor),
        maxArmor: this.maxArmor,
        isDead: this.isDead,
        damageFlash: this.damageFlashTimer > 0,
        isReloading: this.isReloading,
        reloadRatio: this.isReloading ? this.reloadTimer / this.reloadDuration : 0,
        isADS: isADS && !this.isReloading,
        hitmarker: this.hitmarkerTimer > 0,
      });
    }
  }

  _moveWithCollision(dx, dz) {
    const r = this.playerRadius;
    const nextX = Math.max(-25.8, Math.min(25.8, this.playerPos.x + dx));
    if (!this._collidesAt(nextX, this.playerPos.z, r)) {
      this.playerPos.x = nextX;
    }
    const nextZ = Math.max(-30.8, Math.min(30.8, this.playerPos.z + dz));
    if (!this._collidesAt(this.playerPos.x, nextZ, r)) {
      this.playerPos.z = nextZ;
    }
  }

  _collidesAt(x, z, r) {
    for (const box of this.colliders) {
      if (box.maxY < 0.2) continue;
      if (x + r > box.minX && x - r < box.maxX && z + r > box.minZ && z - r < box.maxZ) {
        return true;
      }
    }
    return false;
  }

  _fireShot(isADS) {
    const spec = WEAPONS[this.weaponIndex];
    this.ammo--;
    this.shotsFired++;
    this.weapon.triggerFire();
    this.sound.playGunshot(spec.id);
    this.shakeIntensity = isADS ? spec.recoil * 0.6 : spec.recoil;

    const rayTargets = [
      ...this.enemyManager.getHitMeshes(),
      ...this.trainingRange.getHitMeshes(),
      ...this.barrels.filter((b) => b.alive).map((b) => b.hitMesh),
      ...this.physicsCrates.map((c) => c.mesh),
      ...this.shootableStaticMeshes,
    ];

    const muzzlePos = this.weapon.getMuzzleWorldPosition();
    let anyHit = false;

    for (let p = 0; p < spec.pellets; p++) {
      const spreadScale = isADS ? spec.spread * 0.45 : spec.spread;
      const sx = (Math.random() - 0.5) * spreadScale * 2;
      const sy = (Math.random() - 0.5) * spreadScale * 2;
      this.raycaster.setFromCamera(new THREE.Vector2(sx, sy), this.camera);

      this.raycaster.far = spec.range || 80;
      const hits = this.raycaster.intersectObjects(rayTargets, false);
      const endPoint = new THREE.Vector3();

      if (hits.length > 0) {
        const hit = hits[0];
        endPoint.copy(hit.point);
        const obj = hit.object;

        if (obj.userData.enemy) {
          anyHit = true;
          const dmg = obj.userData.isHead ? spec.headDamage : spec.damage;
          this.hitmarkerTimer = 0.14;
          if (obj.userData.isHead) this.score += 25;
          this.enemyManager.damageEnemy(obj.userData.enemy, dmg, hit.point);
        } else if (obj.userData.trainingTarget) {
          anyHit = true;
          const dmg = obj.userData.isHead ? spec.headDamage : spec.damage;
          this.hitmarkerTimer = 0.14;
          if (obj.userData.isHead) this.score += 25;
          this.trainingRange.damageTarget(obj.userData.trainingTarget, dmg, hit.point);
        } else if (obj.userData.barrel) {
          anyHit = true;
          this.hitmarkerTimer = 0.14;
          this._detonateBarrel(obj.userData.barrel);
        } else {
          const crate = this.physicsCrates.find((c) => c.mesh === obj);
          if (crate) {
            const dir = this.raycaster.ray.direction.clone();
            crate.velocity.addScaledVector(dir, 9.5);
            crate.velocity.y += 3.2;
            crate.angVel.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
            crate.grounded = false;
            this._spawnSparks(hit.point, 0xfbbf24, 5);
          } else {
            this._spawnSparks(hit.point, 0xfde047, 4);
          }
        }
      } else {
        endPoint.copy(this.raycaster.ray.origin).addScaledVector(this.raycaster.ray.direction, spec.range || 75);
      }

      this._spawnTracer(muzzlePos, endPoint, spec.isMelee || spec.isSniper ? 0x2dd4bf : 0xfef08a);
    }

    if (anyHit) this.shotsHit++;
  }

  _detonateBarrel(barrel) {
    if (!barrel.alive) return;
    barrel.alive = false;
    barrel.group.visible = false;
    barrel.respawnTimer = 12.0;

    const origin = barrel.group.position.clone();
    this.sound.playExplosion();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.045);

    // Explosion light flash
    const light = new THREE.PointLight(0xff6b00, 45, 18, 1.5);
    light.position.copy(origin).add(new THREE.Vector3(0, 1.0, 0));
    this.scene.add(light);
    this.explosionLights.push({ light, life: 0.35, maxLife: 0.35 });

    // Fire & debris particles
    this._spawnSparks(origin.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xff6b00, 26);
    this._spawnSparks(origin.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xfacc15, 18);

    // Damage enemies in blast radius
    this.enemyManager.explodeAt(origin, 7.0);

    // Knock back nearby crates
    for (const c of this.physicsCrates) {
      const diff = new THREE.Vector3().subVectors(c.mesh.position, origin);
      const dist = diff.length();
      if (dist < 7.0 && dist > 0.01) {
        const force = (1 - dist / 7.0) * 16;
        c.velocity.addScaledVector(diff.normalize(), force);
        c.velocity.y += force * 0.65;
        c.grounded = false;
      }
    }
  }

  _updateBarrels(dt) {
    for (const b of this.barrels) {
      if (!b.alive) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.alive = true;
          b.group.visible = true;
        }
      }
    }
  }

  _spawnTracer(start, end, color = 0xfef08a) {
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;
    const geo = new THREE.CylinderGeometry(0.012, 0.012, dist, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.lerpVectors(start, end, 0.5);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.075, maxLife: 0.075 });
  }

  _spawnSparks(pos, color, count) {
    const geo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 9, Math.random() * 6 + 1.5, (Math.random() - 0.5) * 9),
        life: 0.38 + Math.random() * 0.25,
        maxLife: 0.63,
      });
    }
  }

  _spawnShatter(pos) {
    const colors = [0x334155, 0x1e293b, 0xef4444, 0x94a3b8];
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.45,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos).add(
        new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.4)
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 7 + 2, (Math.random() - 0.5) * 10),
        life: 0.75 + Math.random() * 0.45,
        maxLife: 1.2,
      });
    }
  }

  _updateExplosionLights(dt) {
    for (let i = this.explosionLights.length - 1; i >= 0; i--) {
      const el = this.explosionLights[i];
      el.life -= dt;
      if (el.life <= 0) {
        this.scene.remove(el.light);
        this.explosionLights.splice(i, 1);
      } else {
        el.light.intensity = 45 * (el.life / el.maxLife);
      }
    }
  }

  _updateCrates(dt) {
    const gravity = -18;
    for (const c of this.physicsCrates) {
      if (!c.grounded || c.velocity.lengthSq() > 0.001) {
        c.velocity.y += gravity * dt;
        c.mesh.position.addScaledVector(c.velocity, dt);
        c.mesh.rotation.x += c.angVel.x * dt;
        c.mesh.rotation.y += c.angVel.y * dt;
        c.mesh.rotation.z += c.angVel.z * dt;

        if (c.mesh.position.y <= c.half) {
          c.mesh.position.y = c.half;
          if (Math.abs(c.velocity.y) > 1.2) {
            c.velocity.y = -c.velocity.y * 0.35;
          } else {
            c.velocity.y = 0;
            c.grounded = true;
          }
          c.velocity.x *= 0.82;
          c.velocity.z *= 0.82;
          c.angVel.multiplyScalar(0.75);
        }

        c.mesh.position.x = Math.max(-25.5, Math.min(25.5, c.mesh.position.x));
        c.mesh.position.z = Math.max(-30.5, Math.min(30.5, c.mesh.position.z));
      }
    }
  }

  _updateTracers(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        tr.mesh.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.mesh.material.opacity = tr.life / tr.maxLife;
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
      } else {
        p.vel.y -= 15 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.mesh.position.y < 0.05) {
          p.mesh.position.y = 0.05;
          p.vel.y *= -0.4;
          p.vel.x *= 0.7;
          p.vel.z *= 0.7;
        }
        p.mesh.rotation.x += 6 * dt;
        p.mesh.rotation.y += 5 * dt;
        p.mesh.material.opacity = Math.min(1, p.life / (p.maxLife * 0.4));
      }
    }
  }
}
