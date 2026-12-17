import * as THREE from 'three';

const SPAWN_POINTS = [
  new THREE.Vector3(-8, 0, -9),
  new THREE.Vector3(8, 0, -9),
  new THREE.Vector3(0, 0, -16),
  new THREE.Vector3(-17, 0, -13),
  new THREE.Vector3(17, 0, -13),
  new THREE.Vector3(-4, 2.0, -26),
  new THREE.Vector3(4, 2.0, -26),
  new THREE.Vector3(-15, 0, 2),
  new THREE.Vector3(15, 0, 2),
];

function createMobPixelTex(drawFn) {
  const size = 8;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createZombieFaceTex() {
  return createMobPixelTex((ctx) => {
    ctx.fillStyle = '#538a3d';
    ctx.fillRect(0, 0, 8, 8);
    ctx.fillStyle = '#3b662a';
    ctx.fillRect(0, 0, 8, 1);
    ctx.fillRect(2, 6, 4, 1);
    ctx.fillStyle = '#111827';
    ctx.fillRect(1, 3, 2, 1);
    ctx.fillRect(5, 3, 2, 1);
  });
}

function createSkeletonFaceTex() {
  return createMobPixelTex((ctx) => {
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, 8, 8);
    ctx.fillStyle = '#b8b8b8';
    ctx.fillRect(0, 0, 8, 1);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(1, 3, 2, 2);
    ctx.fillRect(5, 3, 2, 2);
    ctx.fillStyle = '#475569';
    ctx.fillRect(3, 5, 2, 1);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(2, 6, 4, 1);
  });
}

function createCreeperFaceTex() {
  return createMobPixelTex((ctx) => {
    const greens = ['#48a832', '#3c9128', '#5ec246', '#337d21'];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = greens[(x * 3 + y * 5) % greens.length];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(1, 2, 2, 2);
    ctx.fillRect(5, 2, 2, 2);
    ctx.fillRect(3, 4, 2, 1);
    ctx.fillRect(2, 5, 4, 2);
    ctx.fillRect(2, 7, 1, 1);
    ctx.fillRect(5, 7, 1, 1);
  });
}

function createCreeperBodyTex() {
  return createMobPixelTex((ctx) => {
    const greens = ['#48a832', '#3c9128', '#5ec246', '#337d21'];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = greens[(x * 7 + y * 3) % greens.length];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
}

export class EnemyManager {
  constructor(scene, colliders, soundEngine, callbacks) {
    this.scene = scene;
    this.colliders = colliders;
    this.sound = soundEngine;
    this.callbacks = callbacks;

    this.enemies = [];
    this.enemyProjectiles = [];
    this.wave = 1;
    this.waveCooldown = 0;
    this.active = true;

    this.zombieFaceTex = createZombieFaceTex();
    this.skeletonFaceTex = createSkeletonFaceTex();
    this.creeperFaceTex = createCreeperFaceTex();
    this.creeperBodyTex = createCreeperBodyTex();

    this.spawnWave(1);
  }

  setActive(enabled) {
    this.active = enabled;
    for (const e of this.enemies) this.scene.remove(e.group);
    this.enemies = [];
    for (const p of this.enemyProjectiles) this.scene.remove(p.mesh);
    this.enemyProjectiles = [];
    this.wave = 1;
    this.waveCooldown = 0;
    if (enabled) this.spawnWave(1);
  }

  reset() {
    this.setActive(true);
  }

  spawnWave(waveNum) {
    this.wave = waveNum;
    const count = Math.min(SPAWN_POINTS.length, 4 + waveNum);
    const pts = [...SPAWN_POINTS].sort(() => Math.random() - 0.5);
    const types = ['zombie', 'skeleton', 'creeper'];
    for (let i = 0; i < count; i++) {
      this._createMob(pts[i], waveNum, types[i % types.length]);
    }
  }

  _createMob(spawnPos, waveNum, mobType) {
    const group = new THREE.Group();
    group.position.copy(spawnPos);

    let head;
    let torso;
    const hitMeshes = [];
    const legs = [];
    let muzzleFlash = null;

    if (mobType === 'creeper') {
      const bodyMat = new THREE.MeshStandardMaterial({ map: this.creeperBodyTex, roughness: 0.85 });
      const faceMat = new THREE.MeshStandardMaterial({ map: this.creeperFaceTex, roughness: 0.85 });
      const headMats = [bodyMat, bodyMat, bodyMat, bodyMat, faceMat, bodyMat];

      const legGeo = new THREE.BoxGeometry(0.24, 0.42, 0.24);
      const legOffsets = [[-0.14, 0.21, 0.16], [0.14, 0.21, 0.16], [-0.14, 0.21, -0.16], [0.14, 0.21, -0.16]];
      for (const [lx, ly, lz] of legOffsets) {
        const leg = new THREE.Mesh(legGeo, bodyMat.clone());
        leg.position.set(lx, ly, lz);
        leg.castShadow = true;
        group.add(leg);
        legs.push(leg);
        hitMeshes.push(leg);
      }

      torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.82, 0.3), bodyMat.clone());
      torso.position.set(0, 0.83, 0);
      torso.castShadow = true;
      group.add(torso);
      hitMeshes.push(torso);

      head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), headMats);
      head.position.set(0, 1.49, 0);
      head.castShadow = true;
      group.add(head);
      hitMeshes.push(head);
    } else {
      const isSkeleton = mobType === 'skeleton';
      const skinColor = isSkeleton ? 0xdcdcdc : 0x538a3d;
      const shirtColor = isSkeleton ? 0xc8c8c8 : 0x0e9aa7;
      const pantsColor = isSkeleton ? 0xb4b4b4 : 0x3b3f8c;

      const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.85 });
      const faceMat = new THREE.MeshStandardMaterial({
        map: isSkeleton ? this.skeletonFaceTex : this.zombieFaceTex,
        roughness: 0.85,
      });
      const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.85 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.9 });

      const legW = isSkeleton ? 0.14 : 0.22;
      const legGeo = new THREE.BoxGeometry(legW, 0.72, legW);
      const leftLeg = new THREE.Mesh(legGeo, pantsMat.clone());
      leftLeg.position.set(-0.14, 0.36, 0);
      leftLeg.castShadow = true;
      group.add(leftLeg);
      legs.push(leftLeg);
      hitMeshes.push(leftLeg);

      const rightLeg = new THREE.Mesh(legGeo, pantsMat.clone());
      rightLeg.position.set(0.14, 0.36, 0);
      rightLeg.castShadow = true;
      group.add(rightLeg);
      legs.push(rightLeg);
      hitMeshes.push(rightLeg);

      torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, isSkeleton ? 0.2 : 0.28), shirtMat);
      torso.position.set(0, 1.08, 0);
      torso.castShadow = true;
      group.add(torso);
      hitMeshes.push(torso);

      const armW = isSkeleton ? 0.12 : 0.2;
      const armGeo = new THREE.BoxGeometry(armW, 0.2, 0.62);
      const leftArm = new THREE.Mesh(armGeo, isSkeleton ? skinMat : shirtMat);
      leftArm.position.set(-0.35, 1.28, 0.26);
      leftArm.castShadow = true;
      group.add(leftArm);

      const rightArm = new THREE.Mesh(armGeo, isSkeleton ? skinMat : shirtMat);
      rightArm.position.set(0.35, 1.28, 0.26);
      rightArm.castShadow = true;
      group.add(rightArm);

      if (isSkeleton) {
        const bowMat = new THREE.MeshStandardMaterial({ color: 0x784d28, roughness: 0.8 });
        const bow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.14), bowMat);
        bow.position.set(0.35, 1.32, 0.58);
        group.add(bow);

        muzzleFlash = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.1, 0.1),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        muzzleFlash.position.set(0.35, 1.32, 0.68);
        muzzleFlash.visible = false;
        group.add(muzzleFlash);
      }

      const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
      head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), headMats);
      head.position.set(0, 1.68, 0);
      head.castShadow = true;
      group.add(head);
      hitMeshes.push(head);
    }

    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    hpBg.position.set(0, 2.18, 0);
    group.add(hpBg);

    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.05),
      new THREE.MeshBasicMaterial({ color: mobType === 'creeper' ? 0x22c55e : 0xef4444, side: THREE.DoubleSide })
    );
    hpFill.position.set(0, 2.18, 0.005);
    group.add(hpFill);

    this.scene.add(group);

    const maxHp = mobType === 'creeper' ? 2 + Math.floor(waveNum / 3) : 3 + Math.floor((waveNum - 1) / 2);
    const enemy = {
      mobType,
      group,
      torso,
      head,
      legs,
      muzzleFlash,
      hpBg,
      hpFill,
      hitMeshes,
      maxHp,
      hp: maxHp,
      alive: true,
      flashTimer: 0,
      muzzleTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.4 + Math.random() * 1.8,
      fireCooldown: 1.1 + Math.random() * 1.4,
      meleeCooldown: 0.8,
      fuseTimer: 0,
      speed: mobType === 'creeper' ? 3.2 : mobType === 'zombie' ? 2.6 : 2.1,
    };

    for (const m of hitMeshes) {
      m.userData.enemy = enemy;
      m.userData.isHead = m === head;
    }

    this.enemies.push(enemy);
  }

  getHitMeshes() {
    if (!this.active) return [];
    const meshes = [];
    for (const e of this.enemies) {
      if (e.alive) meshes.push(...e.hitMeshes);
    }
    return meshes;
  }

  damageEnemy(enemy, dmg, hitPoint) {
    if (!enemy.alive) return;
    enemy.hp -= dmg;
    enemy.flashTimer = 0.12;

    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    enemy.hpFill.scale.x = Math.max(0.001, ratio);
    enemy.hpFill.position.x = -(1 - ratio) * 0.33;

    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.scene.remove(enemy.group);
      this.sound.playHitDing(true);
      this.callbacks.onSpawnShatter(enemy.group.position.clone().add(new THREE.Vector3(0, 1.0, 0)));
      this.callbacks.onEnemyKilled(dmg > 1);
    } else {
      this.sound.playHitDing(false);
      this.callbacks.onSpawnSparks(hitPoint, enemy.mobType === 'creeper' ? 0x48a832 : 0xef4444, 8);
    }
  }

  explodeAt(origin, radius = 6.5) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.group.position.distanceTo(origin) <= radius) {
        this.damageEnemy(e, 5, e.group.position.clone().add(new THREE.Vector3(0, 1, 0)));
      }
    }
  }

  update(dt, playerPos, playerActive) {
    if (!this.active) return;
    let aliveCount = 0;

    for (const e of this.enemies) {
      if (!e.alive) continue;
      aliveCount++;

      const toPlayer = new THREE.Vector3().subVectors(playerPos, e.group.position);
      const flatDist = Math.hypot(toPlayer.x, toPlayer.z);
      const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
      e.group.rotation.y = targetYaw;

      e.hpBg.lookAt(playerPos.x, e.group.position.y + 2.18, playerPos.z);
      e.hpFill.lookAt(playerPos.x, e.group.position.y + 2.18, playerPos.z);

      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeDir *= -1;
        e.strafeTimer = 1.4 + Math.random() * 1.8;
      }

      const forward = new THREE.Vector3(Math.sin(targetYaw), 0, Math.cos(targetYaw));
      const right = new THREE.Vector3(Math.cos(targetYaw), 0, -Math.sin(targetYaw));
      const moveVec = new THREE.Vector3();

      if (e.mobType === 'skeleton') {
        if (flatDist > 16) moveVec.addScaledVector(forward, 0.8);
        else if (flatDist < 7) moveVec.addScaledVector(forward, -0.5);
        moveVec.addScaledVector(right, e.strafeDir * 0.8);
      } else if (flatDist > 1.8) {
        moveVec.addScaledVector(forward, 0.95);
        moveVec.addScaledVector(right, e.strafeDir * 0.25);
      }

      if (moveVec.lengthSq() > 0.01 && playerActive) {
        moveVec.normalize().multiplyScalar(e.speed * dt);
        const nx = e.group.position.x + moveVec.x;
        const nz = e.group.position.z + moveVec.z;
        if (!this._collides(nx, e.group.position.z, e.group.position.y)) {
          e.group.position.x = Math.max(-24, Math.min(24, nx));
        }
        if (!this._collides(e.group.position.x, nz, e.group.position.y)) {
          e.group.position.z = Math.max(-29, Math.min(29, nz));
        } else {
          e.strafeDir *= -1;
        }

        e.walkPhase += dt * 10;
        for (let i = 0; i < e.legs.length; i++) {
          e.legs[i].rotation.x = Math.sin(e.walkPhase + (i % 2 === 0 ? 0 : Math.PI)) * 0.5;
        }
      }

      if (playerActive) {
        if (e.mobType === 'skeleton') {
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0 && flatDist < 34) {
            e.fireCooldown = Math.max(1.0, 2.3 - this.wave * 0.12) + Math.random() * 0.9;
            this._fireArrow(e, playerPos);
          }
        } else if (e.mobType === 'creeper') {
          if (flatDist < 2.8) {
            e.fuseTimer += dt;
            e.flashTimer = 0.08;
            if (e.fuseTimer >= 0.75) {
              e.alive = false;
              this.scene.remove(e.group);
              this.sound.playExplosion();
              this.callbacks.onSpawnShatter(e.group.position.clone().add(new THREE.Vector3(0, 1.0, 0)));
              this.callbacks.onPlayerDamage(22);
              this.callbacks.onEnemyKilled(false);
            }
          } else {
            e.fuseTimer = Math.max(0, e.fuseTimer - dt);
          }
        } else if (e.mobType === 'zombie') {
          if (flatDist < 2.2) {
            e.meleeCooldown -= dt;
            if (e.meleeCooldown <= 0) {
              e.meleeCooldown = 1.0;
              this.callbacks.onPlayerDamage(10);
            }
          }
        }
      }

      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        e.torso.material.emissive.setHex(0xffffff);
        if (e.flashTimer <= 0) e.torso.material.emissive.setHex(0x000000);
      }

      if (e.muzzleFlash && e.muzzleTimer > 0) {
        e.muzzleTimer -= dt;
        if (e.muzzleTimer <= 0) e.muzzleFlash.visible = false;
      }
    }

    this._updateProjectiles(dt, playerPos, playerActive);

    if (aliveCount === 0 && playerActive) {
      this.waveCooldown += dt;
      if (this.waveCooldown >= 2.2) {
        this.waveCooldown = 0;
        const nextWave = this.wave + 1;
        this.spawnWave(nextWave);
        this.callbacks.onWaveCleared(nextWave);
      }
    }
  }

  _fireArrow(enemy, playerPos) {
    if (enemy.muzzleFlash) {
      enemy.muzzleFlash.visible = true;
      enemy.muzzleTimer = 0.08;
    }

    const origin = enemy.group.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    const target = playerPos.clone().add(
      new THREE.Vector3((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.5 - 0.1, (Math.random() - 0.5) * 1.1)
    );
    const dir = target.sub(origin).normalize();

    const arrowGroup = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.04, 0.75),
      new THREE.MeshBasicMaterial({ color: 0xa16207 })
    );
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
    );
    tip.position.z = 0.38;
    arrowGroup.add(shaft, tip);
    arrowGroup.position.copy(origin);
    arrowGroup.lookAt(origin.clone().add(dir));
    this.scene.add(arrowGroup);

    this.enemyProjectiles.push({ mesh: arrowGroup, vel: dir.multiplyScalar(25), life: 2.2 });
  }

  _updateProjectiles(dt, playerPos, playerActive) {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      let remove = p.life <= 0;
      if (!remove && playerActive && p.mesh.position.distanceTo(playerPos) < 0.75) {
        this.callbacks.onPlayerDamage(10);
        remove = true;
      }
      if (!remove && this._collides(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y - 0.2)) {
        this.callbacks.onSpawnSparks(p.mesh.position.clone(), 0xd97706, 4);
        remove = true;
      }
      if (remove) {
        this.scene.remove(p.mesh);
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  _collides(x, z, baseY) {
    const r = 0.55;
    for (const box of this.colliders) {
      if (box.maxY <= baseY + 0.1 || box.minY > baseY + 1.7) continue;
      if (x + r > box.minX && x - r < box.maxX && z + r > box.minZ && z - r < box.maxZ) {
        return true;
      }
    }
    return false;
  }
}
