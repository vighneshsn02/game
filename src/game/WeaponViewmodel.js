import * as THREE from 'three';

/**
 * 3D First-Person Minecraft Voxel Weapon Viewmodel
 * (Diamond Sword, Bow, Crossbow, Trident).
 */
export class WeaponViewmodel {
  constructor(camera) {
    this.root = new THREE.Group();
    this.gunGroup = new THREE.Group();
    this.root.add(this.gunGroup);
    camera.add(this.root);

    this.hipPos = new THREE.Vector3(0.26, -0.22, -0.44);
    this.adsPos = new THREE.Vector3(0.0, -0.11, -0.34);
    this.currentPos = this.hipPos.clone();
    this.adsFactor = 0;

    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.swingTimer = 0;
    this.swayTime = 0;
    this.flashTimer = 0;
    this.isReloading = false;
    this.currentWeaponId = 'sword';

    this.muzzleFlashMesh = null;
    this.muzzleLight = null;

    this.setWeapon('sword');
  }

  setWeapon(weaponId) {
    this.currentWeaponId = weaponId;
    while (this.gunGroup.children.length > 0) {
      this.gunGroup.remove(this.gunGroup.children[0]);
    }
    this._buildWeapon(weaponId);
  }

  _buildWeapon(id) {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.85 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.9 });
    const diamondMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.4,
    });
    const prismarineMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.3,
      roughness: 0.3,
      metalness: 0.5,
    });
    const stringMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.7 });

    let muzzlePos = new THREE.Vector3(0, 0.05, -0.55);

    if (id === 'sword') {
      // Hilt & Pommel
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.045), darkWoodMat);
      handle.position.set(0, -0.06, 0.05);
      this.gunGroup.add(handle);

      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.055), diamondMat);
      guard.position.set(0, 0.02, 0.02);
      this.gunGroup.add(guard);

      // Blocky Diamond Blade
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.46, 0.028), diamondMat);
      blade.position.set(0, 0.26, -0.08);
      blade.rotation.x = -0.35;
      this.gunGroup.add(blade);

      muzzlePos.set(0, 0.25, -0.25);
    } else if (id === 'bow') {
      // Curved blocky Minecraft Bow
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.045), woodMat);
      grip.position.set(0, 0, -0.05);
      this.gunGroup.add(grip);

      const topLimb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), darkWoodMat);
      topLimb.position.set(0, 0.16, 0.02);
      topLimb.rotation.x = 0.45;
      this.gunGroup.add(topLimb);

      const botLimb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), darkWoodMat);
      botLimb.position.set(0, -0.16, 0.02);
      botLimb.rotation.x = -0.45;
      this.gunGroup.add(botLimb);

      const bowstring = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.46, 0.01), stringMat);
      bowstring.position.set(0, 0, 0.09);
      this.gunGroup.add(bowstring);

      // Nocked Arrow
      const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.42), woodMat);
      arrow.position.set(0, 0.02, -0.12);
      this.gunGroup.add(arrow);

      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.07), ironMat);
      tip.position.set(0, 0.02, -0.34);
      this.gunGroup.add(tip);

      muzzlePos.set(0, 0.02, -0.38);
    } else if (id === 'crossbow') {
      // Horizontal Crossbow Stock + Prod
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 0.44), darkWoodMat);
      stock.position.set(0, 0, -0.05);
      this.gunGroup.add(stock);

      const prodLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.04), ironMat);
      prodLeft.position.set(-0.12, 0.02, -0.22);
      prodLeft.rotation.y = 0.28;
      this.gunGroup.add(prodLeft);

      const prodRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.04), ironMat);
      prodRight.position.set(0.12, 0.02, -0.22);
      prodRight.rotation.y = -0.28;
      this.gunGroup.add(prodRight);

      const string = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.01, 0.01), stringMat);
      string.position.set(0, 0.02, -0.14);
      this.gunGroup.add(string);

      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.32), diamondMat);
      bolt.position.set(0, 0.04, -0.16);
      this.gunGroup.add(bolt);

      muzzlePos.set(0, 0.04, -0.36);
    } else {
      // Minecraft Trident
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.72), prismarineMat);
      shaft.position.set(0, 0.02, -0.15);
      this.gunGroup.add(shaft);

      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.045), ironMat);
      crossbar.position.set(0, 0.02, -0.48);
      this.gunGroup.add(crossbar);

      for (const px of [-0.075, 0, 0.075]) {
        const prong = new THREE.Mesh(
          new THREE.BoxGeometry(0.025, 0.025, px === 0 ? 0.22 : 0.17),
          diamondMat
        );
        prong.position.set(px, 0.02, px === 0 ? -0.59 : -0.56);
        this.gunGroup.add(prong);
      }

      muzzlePos.set(0, 0.02, -0.68);
    }

    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.09, 0.09),
      new THREE.MeshBasicMaterial({
        color: id === 'sword' || id === 'trident' ? 0x2dd4bf : 0xfde047,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.muzzleFlashMesh.position.copy(muzzlePos);
    this.muzzleFlashMesh.visible = false;
    this.gunGroup.add(this.muzzleFlashMesh);

    this.muzzleLight = new THREE.PointLight(id === 'sword' ? 0x2dd4bf : 0xffb703, 0, 7);
    this.muzzleLight.position.copy(muzzlePos);
    this.gunGroup.add(this.muzzleLight);
  }

  triggerFire() {
    if (this.currentWeaponId === 'sword') {
      this.swingTimer = 0.26;
    } else {
      this.recoilZ = 0.07;
      this.recoilPitch = 0.08;
    }
    this.flashTimer = 0.06;
    this.muzzleFlashMesh.visible = true;
    this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
    this.muzzleLight.intensity = 3.5;
  }

  startReload() {
    this.isReloading = true;
  }

  stopReload() {
    this.isReloading = false;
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

    let swingPitch = 0;
    let swingRoll = 0;
    let swingZ = 0;
    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const s = Math.sin((this.swingTimer / 0.26) * Math.PI);
      swingPitch = -0.95 * s;
      swingRoll = 0.65 * s;
      swingZ = -0.14 * s;
    }

    this.root.position.set(
      this.currentPos.x + swayX,
      this.currentPos.y - swayY,
      this.currentPos.z + this.recoilZ + swingZ
    );

    let reloadRoll = 0;
    let reloadPitch = 0;
    let reloadDropY = 0;
    if (this.isReloading) {
      const tilt = Math.sin(Math.min(1, reloadElapsedRatio) * Math.PI);
      reloadRoll = 0.55 * tilt;
      reloadPitch = -0.35 * tilt;
      reloadDropY = -0.06 * tilt;
    }

    this.gunGroup.position.y = reloadDropY;
    this.gunGroup.rotation.set(this.recoilPitch + reloadPitch + swingPitch, 0, reloadRoll + swingRoll);

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }
  }
}
