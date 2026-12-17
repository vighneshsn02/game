import * as THREE from 'three';

/**
 * 3D First-Person Multi-Weapon Viewmodel (M416, AKM, S12K, AWM).
 */
export class WeaponViewmodel {
  constructor(camera) {
    this.root = new THREE.Group();
    this.gunGroup = new THREE.Group();
    this.root.add(this.gunGroup);
    camera.add(this.root);

    this.hipPos = new THREE.Vector3(0.24, -0.22, -0.44);
    this.adsPos = new THREE.Vector3(0.0, -0.105, -0.34);
    this.currentPos = this.hipPos.clone();
    this.adsFactor = 0;

    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.swayTime = 0;
    this.flashTimer = 0;
    this.isReloading = false;
    this.currentWeaponId = 'm416';

    this.magazine = null;
    this.muzzleFlashMesh = null;
    this.muzzleLight = null;

    this.setWeapon('m416');
  }

  setWeapon(weaponId) {
    this.currentWeaponId = weaponId;
    while (this.gunGroup.children.length > 0) {
      this.gunGroup.remove(this.gunGroup.children[0]);
    }
    this._buildWeapon(weaponId);
  }

  _buildWeapon(id) {
    const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.4, metalness: 0.78 });
    const darkPolymer = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.8, metalness: 0.15 });
    const accentMetal = new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.35, metalness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.72, metalness: 0.1 });
    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4f36, roughness: 0.65, metalness: 0.25 });
    const tritiumMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

    const isAKM = id === 'akm';
    const isShotgun = id === 's12k';
    const isSniper = id === 'awm';

    const bodyMat = isSniper ? oliveMat : gunMetal;
    const furnitureMat = isAKM ? woodMat : isSniper ? oliveMat : darkPolymer;

    // Receiver
    const receiverLen = isSniper ? 0.38 : isShotgun ? 0.28 : 0.32;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.085, receiverLen), bodyMat);
    this.gunGroup.add(receiver);

    // Top Rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, receiverLen), accentMetal);
    rail.position.set(0, 0.052, -0.01);
    this.gunGroup.add(rail);

    // Handguard
    const hgLen = isSniper ? 0.28 : isShotgun ? 0.22 : 0.24;
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.062, hgLen), furnitureMat);
    handguard.position.set(0, 0.015, -receiverLen / 2 - hgLen / 2 + 0.03);
    this.gunGroup.add(handguard);

    // Barrel
    const barrelLen = isSniper ? 0.48 : isShotgun ? 0.26 : 0.32;
    const barrelRadius = isShotgun ? 0.017 : 0.011;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(barrelRadius, barrelRadius, barrelLen, 12), accentMetal);
    barrel.rotation.x = Math.PI / 2;
    const barrelZ = -receiverLen / 2 - hgLen + 0.03 - barrelLen / 2 + 0.12;
    barrel.position.set(0, 0.022, barrelZ);
    this.gunGroup.add(barrel);

    // Muzzle Brake / Suppressor
    const muzzleZ = barrelZ - barrelLen / 2 - 0.02;
    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(isSniper ? 0.02 : 0.016, 0.015, isSniper ? 0.12 : 0.05, 12),
      gunMetal
    );
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.022, muzzleZ);
    this.gunGroup.add(muzzle);

    // Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.09, 0.22), furnitureMat);
    stock.position.set(0, -0.005, receiverLen / 2 + 0.1);
    this.gunGroup.add(stock);

    // Grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.048), isAKM ? woodMat : darkPolymer);
    grip.position.set(0, -0.075, 0.09);
    grip.rotation.x = 0.28;
    this.gunGroup.add(grip);

    // Magazine
    const magH = isSniper ? 0.08 : isShotgun ? 0.15 : 0.14;
    const magW = isShotgun ? 0.046 : 0.036;
    this.magazine = new THREE.Mesh(new THREE.BoxGeometry(magW, magH, 0.062), isAKM ? woodMat : accentMetal);
    this.magazine.position.set(0, -0.09, -0.05);
    this.magazine.rotation.x = isAKM ? -0.32 : -0.15;
    this.gunGroup.add(this.magazine);

    // Sights or 8x Scope (AWM)
    if (isSniper) {
      const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.26, 14), gunMetal);
      scopeTube.rotation.x = Math.PI / 2;
      scopeTube.position.set(0, 0.095, -0.04);
      this.gunGroup.add(scopeTube);

      const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.07, 14), gunMetal);
      scopeBell.rotation.x = Math.PI / 2;
      scopeBell.position.set(0, 0.095, -0.19);
      this.gunGroup.add(scopeBell);
    } else {
      const rearLeft = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.024, 0.018), gunMetal);
      rearLeft.position.set(-0.013, 0.088, 0.11);
      this.gunGroup.add(rearLeft);

      const rearRight = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.024, 0.018), gunMetal);
      rearRight.position.set(0.013, 0.088, 0.11);
      this.gunGroup.add(rearRight);

      const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.036, 0.014), gunMetal);
      frontPost.position.set(0, 0.084, -0.34);
      this.gunGroup.add(frontPost);

      const frontDot = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), tritiumMat);
      frontDot.position.set(0, 0.102, -0.335);
      this.gunGroup.add(frontDot);
    }

    // Muzzle flash
    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(isShotgun ? 0.12 : 0.085, 0),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 })
    );
    this.muzzleFlashMesh.position.set(0, 0.022, muzzleZ - 0.06);
    this.muzzleFlashMesh.visible = false;
    this.gunGroup.add(this.muzzleFlashMesh);

    this.muzzleLight = new THREE.PointLight(0xffb703, 0, 8);
    this.muzzleLight.position.set(0, 0.05, muzzleZ - 0.1);
    this.gunGroup.add(this.muzzleLight);
  }

  triggerFire() {
    this.recoilZ = 0.07;
    this.recoilPitch = 0.085;
    this.flashTimer = 0.055;
    this.muzzleFlashMesh.visible = true;
    this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
    this.muzzleFlashMesh.scale.setScalar(0.85 + Math.random() * 0.45);
    this.muzzleLight.intensity = 4.5;
  }

  startReload() {
    this.isReloading = true;
  }

  stopReload() {
    this.isReloading = false;
    if (this.magazine) this.magazine.position.set(0, -0.09, -0.05);
  }

  getMuzzleWorldPosition(target = new THREE.Vector3()) {
    this.muzzleFlashMesh.getWorldPosition(target);
    return target;
  }

  update(dt, { isADS, moveSpeedRatio, reloadElapsedRatio = 0, hideForScope = false }) {
    this.root.visible = !hideForScope;

    const targetAds = isADS && !this.isReloading ? 1 : 0;
    this.adsFactor += (targetAds - this.adsFactor) * Math.min(1, dt * 14);
    this.currentPos.lerpVectors(this.hipPos, this.adsPos, this.adsFactor);

    this.swayTime += dt * (1.8 + moveSpeedRatio * 7.5);
    const swayAmp = (0.002 + moveSpeedRatio * 0.011) * (1 - this.adsFactor * 0.75);
    const swayX = Math.cos(this.swayTime) * swayAmp;
    const swayY = Math.abs(Math.sin(this.swayTime)) * swayAmp * 1.1;

    this.recoilZ += (0 - this.recoilZ) * Math.min(1, dt * 18);
    this.recoilPitch += (0 - this.recoilPitch) * Math.min(1, dt * 15);

    this.root.position.set(
      this.currentPos.x + swayX,
      this.currentPos.y - swayY,
      this.currentPos.z + this.recoilZ
    );

    let reloadRoll = 0;
    let reloadPitch = 0;
    let reloadDropY = 0;
    if (this.isReloading && this.magazine) {
      const t = reloadElapsedRatio;
      const tilt = Math.sin(Math.min(1, t) * Math.PI);
      reloadRoll = 0.55 * tilt;
      reloadPitch = -0.35 * tilt;
      reloadDropY = -0.06 * tilt;

      if (t < 0.45) {
        this.magazine.position.y = -0.09 - (t / 0.45) * 0.22;
      } else if (t < 0.85) {
        const insertT = (t - 0.45) / 0.4;
        this.magazine.position.y = -0.31 + insertT * 0.22;
      } else {
        this.magazine.position.y = -0.09;
      }
    }

    this.gunGroup.position.y = reloadDropY;
    this.gunGroup.rotation.set(this.recoilPitch + reloadPitch, 0, reloadRoll);

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }
  }
}
