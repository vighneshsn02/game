import * as THREE from 'three';

function createTerrainTexture(repeatX = 18, repeatY = 22) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Olive-earth tactical base
  ctx.fillStyle = '#3b4232';
  ctx.fillRect(0, 0, size, size);

  // Subtle dirt & grass noise
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random();
    if (r < 0.4) ctx.fillStyle = 'rgba(42, 48, 35, 0.55)';
    else if (r < 0.75) ctx.fillStyle = 'rgba(78, 86, 62, 0.45)';
    else ctx.fillStyle = 'rgba(92, 82, 60, 0.4)';
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createConcreteTexture(baseHex = '#575c63', hazardStripe = false, repeat = 2) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }

  if (hazardStripe) {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, size - 24, size, 24);
    ctx.fillStyle = '#111827';
    for (let x = -size; x < size * 2; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, size - 24);
      ctx.lineTo(x + 16, size - 24);
      ctx.lineTo(x + 4, size);
      ctx.lineTo(x - 12, size);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContainerTexture(baseColor, accentColor) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 14) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(x, 0, 5, size);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x + 5, 0, 2, size);
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 0, size, size);

  ctx.fillStyle = accentColor;
  ctx.fillRect(16, 20, 62, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodCrateTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7c5836';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#4e351e';
  ctx.lineWidth = 4;
  for (let y = 0; y < size; y += 42) {
    ctx.strokeRect(0, y, size, 42);
  }
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#634326';
  ctx.strokeRect(8, 8, size - 16, size - 16);
  ctx.beginPath();
  ctx.moveTo(12, 12);
  ctx.lineTo(size - 12, size - 12);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ArenaBuilder {
  /**
   * Builds a realistic PUBG-style Military Base / Erangel tactical compound.
   */
  static build(scene) {
    const colliders = [];
    const shootableStaticMeshes = [];
    const physicsCrates = [];
    const barrels = [];

    // Golden-hour PUBG sky & atmospheric haze
    scene.background = new THREE.Color(0x88a7c4);
    scene.fog = new THREE.FogExp2(0x98b2c9, 0.012);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b4232, 0.95);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.75);
    sunLight.position.set(28, 36, 22);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 115;
    sunLight.shadow.camera.left = -36;
    sunLight.shadow.camera.right = 36;
    sunLight.shadow.camera.top = 36;
    sunLight.shadow.camera.bottom = -36;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // Natural Earth/Grass Ground (54 x 64)
    const floorMat = new THREE.MeshStandardMaterial({
      map: createTerrainTexture(18, 22),
      roughness: 0.92,
      metalness: 0.03,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(54, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    shootableStaticMeshes.push(floor);

    // Central Asphalt Runway Road
    const roadMat = new THREE.MeshStandardMaterial({
      map: createConcreteTexture('#2c3038', false, 8),
      roughness: 0.88,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 62), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.01;
    road.receiveShadow = true;
    scene.add(road);
    shootableStaticMeshes.push(road);

    const addStaticBox = (x, y, z, w, h, d, mat) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      shootableStaticMeshes.push(mesh);
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        mesh,
      });
      return mesh;
    };

    // Military Compound Perimeter Walls
    const wallMat = new THREE.MeshStandardMaterial({
      map: createConcreteTexture('#4b5159', true, 6),
      roughness: 0.86,
    });
    addStaticBox(0, 2.5, -32, 54, 5, 1.2, wallMat);
    addStaticBox(0, 2.5, 32, 54, 5, 1.2, wallMat);
    addStaticBox(-27, 2.5, 0, 1.2, 5, 64, wallMat);
    addStaticBox(27, 2.5, 0, 1.2, 5, 64, wallMat);

    // Distant Hills / Mountains outside perimeter
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3b473a, roughness: 0.95 });
    const hillSpecs = [
      [-35, 7, -45, 28, 16, 18],
      [10, 9, -50, 34, 20, 20],
      [38, 8, -36, 22, 18, 24],
      [-42, 6, 8, 18, 14, 30],
      [42, 7, 10, 18, 16, 30],
    ];
    for (const [hx, hy, hz, hw, hh, hd] of hillSpecs) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(hw * 0.65, hh, 7), hillMat);
      hill.position.set(hx, hy * 0.7, hz);
      scene.add(hill);
    }

    // Military Shipping Containers (Blue, Olive, Rust)
    const contBlue = new THREE.MeshStandardMaterial({
      map: createContainerTexture('#1e3a5f', '#f8fafc'),
      roughness: 0.55,
      metalness: 0.35,
    });
    const contOlive = new THREE.MeshStandardMaterial({
      map: createContainerTexture('#3d4a35', '#eab308'),
      roughness: 0.6,
      metalness: 0.3,
    });
    const contRust = new THREE.MeshStandardMaterial({
      map: createContainerTexture('#7c2d12', '#f1f5f9'),
      roughness: 0.6,
      metalness: 0.3,
    });

    addStaticBox(-12.5, 1.45, -4, 2.7, 2.9, 6.8, contRust);
    addStaticBox(-12.5, 4.35, -4, 2.7, 2.9, 6.8, contOlive);
    addStaticBox(12.5, 1.45, -7, 2.7, 2.9, 6.8, contBlue);
    addStaticBox(-15, 1.45, -20, 6.8, 2.9, 2.7, contOlive);
    addStaticBox(14.5, 1.45, -20, 6.8, 2.9, 2.7, contRust);

    // Concrete Jersey Barriers & Sandbag Bunkers
    const barrierMat = new THREE.MeshStandardMaterial({
      map: createConcreteTexture('#646b75', false, 2),
      roughness: 0.85,
    });
    const sandbagMat = new THREE.MeshStandardMaterial({
      map: createConcreteTexture('#8c7a5b', false, 2),
      roughness: 0.92,
    });

    addStaticBox(-4.2, 0.65, 11, 3.6, 1.3, 0.9, barrierMat);
    addStaticBox(4.2, 0.65, 11, 3.6, 1.3, 0.9, barrierMat);
    addStaticBox(0, 0.55, 6.5, 2.6, 1.1, 0.9, sandbagMat);

    addStaticBox(-5.5, 0.75, -1, 3.4, 1.5, 1.0, barrierMat);
    addStaticBox(5.5, 0.75, -1, 3.4, 1.5, 1.0, sandbagMat);
    addStaticBox(0, 1.2, -11, 4.4, 2.4, 1.6, barrierMat);

    // North Sniper Platform / Watchtower Base
    addStaticBox(0, 1.0, -26, 14, 2.0, 5.0, barrierMat);

    // Realistic Pine Trees
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.95 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x2c4c28, roughness: 0.9 });
    const addPineTree = (tx, tz) => {
      addStaticBox(tx, 1.6, tz, 0.55, 3.2, 0.55, trunkMat);
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2.1 - i * 0.45, 2.4, 8), pineMat);
        cone.position.set(tx, 3.2 + i * 1.35, tz);
        cone.castShadow = true;
        cone.receiveShadow = true;
        scene.add(cone);
        shootableStaticMeshes.push(cone);
      }
    };

    addPineTree(-21, 7);
    addPineTree(21, 7);
    addPineTree(-22, -14);
    addPineTree(22, -14);

    // Knockable Military Supply Crates
    const crateMat = new THREE.MeshStandardMaterial({
      map: createWoodCrateTexture(),
      roughness: 0.78,
    });
    const addCrateStack = (baseX, baseZ, rows = 2) => {
      const size = 0.9;
      for (let r = 0; r < rows; r++) {
        const count = rows - r;
        for (let c = 0; c < count; c++) {
          const offsetX = (c - (count - 1) / 2) * (size + 0.05);
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), crateMat.clone());
          mesh.position.set(baseX + offsetX, size / 2 + r * size, baseZ);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          scene.add(mesh);

          physicsCrates.push({
            mesh,
            size,
            half: size / 2,
            velocity: new THREE.Vector3(),
            angVel: new THREE.Vector3(),
            grounded: r === 0,
          });
        }
      }
    };

    addCrateStack(-8.5, 4, 2);
    addCrateStack(8.5, 4, 2);
    addCrateStack(-8, -14, 2);
    addCrateStack(8, -14, 2);

    // Explosive Red Fuel Barrels
    const barrelBodyMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.42,
      metalness: 0.55,
    });
    const barrelBandMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.5,
      metalness: 0.3,
    });
    const addExplosiveBarrel = (x, z) => {
      const group = new THREE.Group();
      group.position.set(x, 0.65, z);

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 18), barrelBodyMat.clone());
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.2, 18), barrelBandMat);
      group.add(band);

      scene.add(group);
      const barrelObj = { group, hitMesh: body, alive: true, respawnTimer: 0 };
      body.userData.barrel = barrelObj;
      barrels.push(barrelObj);
    };

    addExplosiveBarrel(-3.5, 0.2);
    addExplosiveBarrel(3.5, 0.2);
    addExplosiveBarrel(-9.5, -6.5);
    addExplosiveBarrel(9.5, -6.5);
    addExplosiveBarrel(0, -16.5);

    return { colliders, shootableStaticMeshes, physicsCrates, barrels };
  }
}
