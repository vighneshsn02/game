import * as THREE from 'three';

function createBullseyeTex() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const cx = size / 2;
  const cy = size / 2;
  const rings = [
    { r: 124, color: '#f8fafc' },
    { r: 96, color: '#1e293b' },
    { r: 70, color: '#f8fafc' },
    { r: 44, color: '#ef4444' },
    { r: 18, color: '#facc15' },
  ];

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, size, size);
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.color;
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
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
    this.bullseyeTex = createBullseyeTex();
    this.elapsed = 0;

    this._buildTargets();
    this.setActive(false);
  }

  _buildTargets() {
    const standMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.4 });
    const torsoMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 });
    const plateMat = new THREE.MeshBasicMaterial({ map: this.bullseyeTex });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.2 });

    for (const spec of TRAINING_SPECS) {
      const group = new THREE.Group();
      group.position.set(spec.x, spec.y, spec.z);

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 0.85, 12), standMat);
      stand.position.y = 0.425;
      stand.castShadow = true;
      group.add(stand);

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.0, 0.22), torsoMat.clone());
      body.position.y = 1.32;
      body.castShadow = true;
      group.add(body);

      const plate = new THREE.Mesh(new THREE.CircleGeometry(0.33, 24), plateMat);
      plate.position.set(0, 1.32, 0.115);
      group.add(plate);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), headMat.clone());
      head.position.y = 2.06;
      head.castShadow = true;
      group.add(head);

      this.scene.add(group);

      const targetObj = {
        group,
        body,
        head,
        hitMeshes: [body, plate, head],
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
      plate.userData.trainingTarget = targetObj;
      plate.userData.isHead = false;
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
