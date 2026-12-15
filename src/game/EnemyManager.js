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

export class EnemyManager {
  constructor(scene, colliders, soundEngine, callbacks) {
    this.scene = scene;
    this.colliders = colliders;
    this.sound = soundEngine;
    this.callbacks = callbacks; // { onPlayerDamage, onEnemyKilled, onWaveCleared, onSpawnSparks, onSpawnShatter }

    this.enemies = [];
    this.enemyProjectiles = [];
    this.wave = 1;
    this.waveCooldown = 0;

    this.spawnWave(1);
  }

  reset() {
    for (const e of this.enemies) {
      this.scene.remove(e.group);
    }
    this.enemies = [];
    for (const p of this.enemyProjectiles) {
      this.scene.remove(p.mesh);
    }
    this.enemyProjectiles = [];
    this.wave = 1;
    this.waveCooldown = 0;
    this.spawnWave(1);
  }

  spawnWave(waveNum) {
    this.wave = waveNum;
    const count = Math.min(SPAWN_POINTS.length, 4 + waveNum);
    // Shuffle spawn points
    const pts = [...SPAWN_POINTS].sort(() => Math.random() - 0.5);
    for (let i = 0; i < count; i++) {
      this._createEnemy(pts[i], waveNum);
    }
  }

  _createEnemy(spawnPos, waveNum) {
    const group = new THREE.Group();
    group.position.copy(spawnPos);

    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.45,
    });
    const vestMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.7,
      metalness: 0.25,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const gunMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.8,
    });

    // Legs
    const legGeo = new THREE.BoxGeometry(0.22, 0.78, 0.24);
    const leftLeg = new THREE.Mesh(legGeo, armorMat.clone());
    leftLeg.position.set(-0.15, 0.39, 0);
    leftLeg.castShadow = true;
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, armorMat.clone());
    rightLeg.position.set(0.15, 0.39, 0);
    rightLeg.castShadow = true;
    group.add(rightLeg);

    // Torso / Tactical Vest
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.74, 0.34), vestMat.clone());
    torso.position.set(0, 1.15, 0);
    torso.castShadow = true;
    group.add(torso);

    // Shoulder pads
    const padGeo = new THREE.BoxGeometry(0.18, 0.2, 0.3);
    const leftPad = new THREE.Mesh(padGeo, armorMat);
    leftPad.position.set(-0.36, 1.4, 0);
    group.add(leftPad);
    const rightPad = new THREE.Mesh(padGeo, armorMat);
    rightPad.position.set(0.36, 1.4, 0);
    group.add(rightPad);

    // Head + Helmet + Glowing Red Visor
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.34), armorMat.clone());
    head.position.set(0, 1.72, 0);
    head.castShadow = true;
    group.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.06), visorMat);
    visor.position.set(0, 1.74, 0.16);
    group.add(visor);

    // Enemy Rifle
    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.65), gunMat);
    rifle.position.set(0.28, 1.22, 0.32);
    rifle.castShadow = true;
    group.add(rifle);

    const muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff4500 })
    );
    muzzleFlash.position.set(0.28, 1.24, 0.68);
    muzzleFlash.visible = false;
    group.add(muzzleFlash);

    // Floating HP bar
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    hpBg.position.set(0, 2.15, 0);
    group.add(hpBg);

    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    hpFill.position.set(0, 2.15, 0.005);
    group.add(hpFill);

    this.scene.add(group);

    const maxHp = 3 + Math.floor((waveNum - 1) / 2);
    const enemy = {
      group,
      torso,
      head,
      leftLeg,
      rightLeg,
      muzzleFlash,
      hpBg,
      hpFill,
      hitMeshes: [torso, head, leftLeg, rightLeg],
      maxHp,
      hp: maxHp,
      alive: true,
      flashTimer: 0,
      muzzleTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.5 + Math.random() * 2,
      fireCooldown: 1.0 + Math.random() * 1.5,
      speed: 2.3 + Math.min(1.5, waveNum * 0.15),
    };

    torso.userData.enemy = enemy;
    torso.userData.isHead = false;
    leftLeg.userData.enemy = enemy;
    leftLeg.userData.isHead = false;
    rightLeg.userData.enemy = enemy;
    rightLeg.userData.isHead = false;
    head.userData.enemy = enemy;
    head.userData.isHead = true;

    this.enemies.push(enemy);
  }

  getHitMeshes() {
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
      this.callbacks.onSpawnShatter(enemy.group.position.clone().add(new THREE.Vector3(0, 1.1, 0)));
      this.callbacks.onEnemyKilled(dmg > 1);
    } else {
      this.sound.playHitDing(false);
      this.callbacks.onSpawnSparks(hitPoint, 0xef4444, 8);
    }
  }

  explodeAt(origin, radius = 6.5) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dist = e.group.position.distanceTo(origin);
      if (dist <= radius) {
        this.damageEnemy(e, 4, e.group.position.clone().add(new THREE.Vector3(0, 1, 0)));
      }
    }
  }

  update(dt, playerPos, playerActive) {
    let aliveCount = 0;

    for (const e of this.enemies) {
      if (!e.alive) continue;
      aliveCount++;

      // Face player smoothly
      const toPlayer = new THREE.Vector3().subVectors(playerPos, e.group.position);
      const flatDist = Math.hypot(toPlayer.x, toPlayer.z);
      const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
      e.group.rotation.y = targetYaw;

      // Keep HP bar facing camera
      e.hpBg.lookAt(playerPos.x, e.group.position.y + 2.15, playerPos.z);
      e.hpFill.lookAt(playerPos.x, e.group.position.y + 2.15, playerPos.z);

      // Movement: advance if far (>14m), strafe tactically when in combat range
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeDir *= -1;
        e.strafeTimer = 1.4 + Math.random() * 2.0;
      }

      const forward = new THREE.Vector3(Math.sin(targetYaw), 0, Math.cos(targetYaw));
      const right = new THREE.Vector3(Math.cos(targetYaw), 0, -Math.sin(targetYaw));
      const moveVec = new THREE.Vector3();

      if (flatDist > 15) {
        moveVec.addScaledVector(forward, 0.85);
      } else if (flatDist < 6.5) {
        moveVec.addScaledVector(forward, -0.5);
      }
      moveVec.addScaledVector(right, e.strafeDir * 0.75);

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

        // Leg walk cycle
        e.walkPhase += dt * 9;
        e.leftLeg.rotation.x = Math.sin(e.walkPhase) * 0.45;
        e.rightLeg.rotation.x = -Math.sin(e.walkPhase) * 0.45;
      }

      // Firing at player (with line-of-sight check & spread)
      if (playerActive) {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && flatDist < 34) {
          e.fireCooldown = Math.max(0.85, 2.2 - this.wave * 0.12) + Math.random() * 0.9;
          this._fireAtPlayer(e, playerPos);
        }
      }

      // Flash decay
      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        e.torso.material.emissive.setHex(0xffffff);
        e.head.material.emissive.setHex(0xffffff);
        if (e.flashTimer <= 0) {
          e.torso.material.emissive.setHex(0x000000);
          e.head.material.emissive.setHex(0x000000);
        }
      }

      if (e.muzzleTimer > 0) {
        e.muzzleTimer -= dt;
        if (e.muzzleTimer <= 0) {
          e.muzzleFlash.visible = false;
        }
      }
    }

    // Update enemy projectiles
    this._updateProjectiles(dt, playerPos, playerActive);

    // Wave progression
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

  _fireAtPlayer(enemy, playerPos) {
    enemy.muzzleFlash.visible = true;
    enemy.muzzleTimer = 0.08;

    const origin = enemy.group.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    const target = playerPos.clone().add(
      new THREE.Vector3(
        (Math.random() - 0.5) * 1.1,
        (Math.random() - 0.5) * 0.6 - 0.15,
        (Math.random() - 0.5) * 1.1
      )
    );
    const dir = target.sub(origin).normalize();

    const geo = new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.scene.add(mesh);

    this.enemyProjectiles.push({
      mesh,
      vel: dir.multiplyScalar(28),
      life: 2.0,
    });
  }

  _updateProjectiles(dt, playerPos, playerActive) {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      let remove = p.life <= 0;

      // Hit player?
      if (!remove && playerActive && p.mesh.position.distanceTo(playerPos) < 0.75) {
        this.callbacks.onPlayerDamage(10);
        remove = true;
      }

      // Hit static cover?
      if (!remove && this._collides(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y - 0.2)) {
        this.callbacks.onSpawnSparks(p.mesh.position.clone(), 0xff4500, 4);
        remove = true;
      }

      if (remove) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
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
