import * as THREE from 'three';

function createBullseyePixelTex() {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(2, 2, 12, 12);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(4, 4, 8, 8);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(5, 5, 6, 6);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(7, 7, 2, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const TRAINING_SPECS = [
  { x: -3.5, y: 0, z: 3.0, moveAmp: 0, moveSpeed: 0, hp: 2 },
  { x: 3.5, y: 0, z: 3.0, moveAmp: 0, moveSpeed: 0, hp: 2 },
  { x: 0, y: 0, z: -5.5, moveAmp: 4.0, moveSpeed: 1.4, phase: 0, hp: 3 },
  { x: -7.5, y: 0, z: -12, moveAmp: 2.5, moveSpeed: 1.8, phase: 1.1, hp: 3 },
  { x: 7.5, y: 0, z: -12, moveAmp: 2.5, moveSpeed: 1.8, phase: 2.7, hp: 3 },
  { x: 0, y: 2.0, z: -25.5, moveAmp: 4.5, moveSpeed: 2.0, phase: 0.5, hp: 3 },
  { x: -16, y: 2.0, z: -20, moveAmp: 1.8, moveSpeed: 1.2, phase: 2.0, hp: 2 },
  { x: 15, y: 2.0, z: -20, moveAmp: 1.8, moveSpeed: 1.2, phase: 3.4, hp: 2 },
];

export class TrainingRange {
  constructor(scene, soundEngine, callbacks) {
    this.scene = scene;
    this.sound = soundEngine;
    this.callbacks = callbacks;

    this.targets = [];
    this.active = false;
    this.bullseyeTex = createBullseyePixelTex();
    this.elapsed = 0;

    this._buildTargets();
    this.setActive(false);
  }

  _buildTargets() {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x784d28, roughness: 0.85 });
    const bodyMat = new THREE.MeshStandardMaterial({ map: this.bullseyeTex, roughness: 0.65 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });

    for (const spec of TRAINING_SPECS) {
      const group = new THREE.Group();
      group.position.set(spec.x, spec.y, spec.z);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.22), postMat);
      post.position.y = 0.45;
      post.castShadow = true;
      group.add(post);

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.28), bodyMat.clone());
      body.position.y = 1.35;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), headMat.clone());
      head.position.y = 2.06;
      head.castShadow = true;
      group.add(head);

      this.scene.add(group);

      const targetObj = {
        group,
        body,
        head,
        hitMeshes: [body, head],
        baseX: spec.x,
        moveAmp: spec.moveAmp || 0,
        moveSpeed: spec.moveSpeed || 0,
        phase: spec.phase || 0,
        maxHp: spec.hp,
        hp: spec.hp,
        alive: true,
        respawnTimer: 0,
        flashTimer: 0,
      };

      body.userData.trainingTarget = targetObj;
      body.userData.isHead = false;
      head.userData.trainingTarget = targetObj;
      head.userData.isHead = true;

      this.targets.push(targetObj);
    }
  }

  setActive(enabled) {
    this.active = enabled;
    for (const t of this.targets) {
      t.alive = true;
      t.hp = t.maxHp;
      t.respawnTimer = 0;
      t.flashTimer = 0;
      t.group.visible = enabled;
    }
  }

  getHitMeshes() {
    if (!this.active) return [];
    const meshes = [];
    for (const t of this.targets) {
      if (t.alive) meshes.push(...t.hitMeshes);
    }
    return meshes;
  }

  damageTarget(target, dmg, hitPoint) {
    if (!this.active || !target.alive) return;
    target.hp -= dmg;
    target.flashTimer = 0.12;

    if (target.hp <= 0) {
      target.alive = false;
      target.group.visible = false;
      target.respawnTimer = 2.0;
      this.sound.playHitDing(true);
      this.callbacks.onSpawnShatter(target.group.position.clone().add(new THREE.Vector3(0, 1.4, 0)));
      this.callbacks.onTargetDestroyed(dmg > 1);
    } else {
      this.sound.playHitDing(false);
      this.callbacks.onSpawnSparks(hitPoint, 0xfacc15, 7);
    }
  }

  update(dt) {
    if (!this.active) return;
    this.elapsed += dt;

    for (const t of this.targets) {
      if (!t.alive) {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.alive = true;
          t.hp = t.maxHp;
          t.group.visible = true;
          t.body.material.emissive.setHex(0x000000);
          t.head.material.emissive.setHex(0x000000);
        }
        continue;
      }

      if (t.moveAmp > 0) {
        t.group.position.x = t.baseX + Math.sin(this.elapsed * t.moveSpeed + t.phase) * t.moveAmp;
      }

      if (t.flashTimer > 0) {
        t.flashTimer -= dt;
        t.body.material.emissive.setHex(0xffffff);
        t.head.material.emissive.setHex(0xffffff);
        if (t.flashTimer <= 0) {
          t.body.material.emissive.setHex(0x000000);
          t.head.material.emissive.setHex(0x000000);
        }
      }
    }
  }
}
