import * as THREE from 'three';

/**
 * 3D First-Person Assault Rifle Viewmodel attached to the player camera.
 * Supports procedural sway, recoil kickback, muzzle flash, ADS alignment, and reload animation.
 */
export class WeaponViewmodel {
  constructor(camera) {
    this.root = new THREE.Group();
    this.gunGroup = new THREE.Group();
    this.root.add(this.gunGroup);
    camera.add(this.root);

    // Hip-fire vs ADS offsets
    this.hipPos = new THREE.Vector3(0.24, -0.22, -0.44);
    // ADS aligns the iron sights directly to camera center (x = 0, y aligned with sightline)
    this.adsPos = new THREE.Vector3(0.0, -0.105, -0.34);

    this.currentPos = this.hipPos.clone();
    this.adsFactor = 0; // 0 = hip, 1 = ADS

    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.swayTime = 0;
    this.flashTimer = 0;
    this.reloadProgress = 0; // 0 = idle, >0 = reloading (0..1)
    this.isReloading = false;

    this._buildRifle();
  }

  _buildRifle() {
    const gunMetal = new THREE.MeshStandardMaterial({
      color: 0x1e242b,
      roughness: 0.42,
      metalness: 0.75,
    });
    const darkPolymer = new THREE.MeshStandardMaterial({
      color: 0x111418,
      roughness: 0.8,
      metalness: 0.15,
    });
    const accentMetal = new THREE.MeshStandardMaterial({
      color: 0x3b4452,
      roughness: 0.35,
      metalness: 0.85,
    });
    const tritiumMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

    // Upper & lower receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.085, 0.32), gunMetal);
    receiver.position.set(0, 0.01, 0);
    this.gunGroup.add(receiver);

    // Top Picatinny rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.34), accentMetal);
    rail.position.set(0, 0.058, -0.02);
    this.gunGroup.add(rail);

    // Handguard
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.062, 0.24), darkPolymer);
    handguard.position.set(0, 0.018, -0.27);
    this.gunGroup.add(handguard);

    // Barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.32, 12), accentMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.44);
    this.gunGroup.add(barrel);

    // Muzzle brake
    const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.05, 12), gunMetal);
    muzzleBrake.rotation.x = Math.PI / 2;
    muzzleBrake.position.set(0, 0.022, -0.61);
    this.gunGroup.add(muzzleBrake);

    // Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.09, 0.22), darkPolymer);
    stock.position.set(0, -0.005, 0.25);
    this.gunGroup.add(stock);

    // Pistol grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.048), darkPolymer);
    grip.position.set(0, -0.075, 0.09);
    grip.rotation.x = 0.28;
    this.gunGroup.add(grip);

    // Magazine (separate reference for reload animation)
    this.magazine = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.062), accentMetal);
    this.magazine.position.set(0, -0.095, -0.05);
    this.magazine.rotation.x = -0.15;
    this.gunGroup.add(this.magazine);

    // Rear Iron Sight (aperture / U-notch)
    const rearBase = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.018, 0.024), gunMetal);
    rearBase.position.set(0, 0.074, 0.11);
    this.gunGroup.add(rearBase);

    const rearLeft = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.024, 0.018), gunMetal);
    rearLeft.position.set(-0.013, 0.093, 0.11);
    this.gunGroup.add(rearLeft);

    const rearRight = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.024, 0.018), gunMetal);
    rearRight.position.set(0.013, 0.093, 0.11);
    this.gunGroup.add(rearRight);

    // Front Iron Sight post with glowing green tritium dot (at y = 0.105)
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.036, 0.014), gunMetal);
    frontPost.position.set(0, 0.088, -0.37);
    this.gunGroup.add(frontPost);

    const frontDot = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), tritiumMat);
    frontDot.position.set(0, 0.105, -0.365);
    this.gunGroup.add(frontDot);

    // Muzzle flash star + point light
    const flashGeo = new THREE.OctahedronGeometry(0.085, 0);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
    });
    this.muzzleFlashMesh = new THREE.Mesh(flashGeo, flashMat);
    this.muzzleFlashMesh.position.set(0, 0.022, -0.66);
    this.muzzleFlashMesh.visible = false;
    this.gunGroup.add(this.muzzleFlashMesh);

    this.muzzleLight = new THREE.PointLight(0xffb703, 0, 7);
    this.muzzleLight.position.set(0, 0.05, -0.7);
    this.gunGroup.add(this.muzzleLight);
  }

  triggerFire() {
    this.recoilZ = 0.065;
    this.recoilPitch = 0.075;
    this.flashTimer = 0.055;
    this.muzzleFlashMesh.visible = true;
    this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
    this.muzzleFlashMesh.scale.setScalar(0.85 + Math.random() * 0.45);
    this.muzzleLight.intensity = 4.5;
  }

  startReload() {
    this.isReloading = true;
    this.reloadProgress = 0;
  }

  stopReload() {
    this.isReloading = false;
    this.reloadProgress = 0;
    this.magazine.position.set(0, -0.095, -0.05);
  }

  getMuzzleWorldPosition(target = new THREE.Vector3()) {
    this.muzzleFlashMesh.getWorldPosition(target);
    return target;
  }

  update(dt, { isADS, moveSpeedRatio, reloadElapsedRatio = 0 }) {
    // Smooth ADS transition
    const targetAds = isADS && !this.isReloading ? 1 : 0;
    this.adsFactor += (targetAds - this.adsFactor) * Math.min(1, dt * 14);

    // Base position interpolation
    this.currentPos.lerpVectors(this.hipPos, this.adsPos, this.adsFactor);

    // Procedural breathing + walk bob
    this.swayTime += dt * (1.8 + moveSpeedRatio * 7.5);
    const swayAmp = (0.002 + moveSpeedRatio * 0.011) * (1 - this.adsFactor * 0.75);
    const swayX = Math.cos(this.swayTime) * swayAmp;
    const swayY = Math.abs(Math.sin(this.swayTime)) * swayAmp * 1.1;

    // Recoil spring recovery
    this.recoilZ += (0 - this.recoilZ) * Math.min(1, dt * 18);
    this.recoilPitch += (0 - this.recoilPitch) * Math.min(1, dt * 15);

    this.root.position.set(
      this.currentPos.x + swayX,
      this.currentPos.y - swayY,
      this.currentPos.z + this.recoilZ
    );

    // Reload tilt & magazine animation
    let reloadRoll = 0;
    let reloadPitch = 0;
    let reloadDropY = 0;
    if (this.isReloading) {
      const t = reloadElapsedRatio;
      // Smooth bell curve for gun tilt
      const tilt = Math.sin(Math.min(1, t) * Math.PI);
      reloadRoll = 0.55 * tilt;
      reloadPitch = -0.35 * tilt;
      reloadDropY = -0.06 * tilt;

      // Magazine drop & re-insert
      if (t < 0.45) {
        this.magazine.position.y = -0.095 - (t / 0.45) * 0.22;
      } else if (t < 0.85) {
        const insertT = (t - 0.45) / 0.4;
        this.magazine.position.y = -0.315 + insertT * 0.22;
      } else {
        this.magazine.position.y = -0.095;
      }
    } else {
      this.magazine.position.y = -0.095;
    }

    this.gunGroup.position.y = reloadDropY;
    this.gunGroup.rotation.set(this.recoilPitch + reloadPitch, 0, reloadRoll);

    // Muzzle flash decay
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }
  }
}
