import * as THREE from 'three';

function createAsphaltTexture(repeatX = 16, repeatY = 20) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#25282e';
  ctx.fillRect(0, 0, size, size);

  // Subtle asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 28 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Faint concrete slab seams
  ctx.strokeStyle = 'rgba(15, 18, 24, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createConcreteTexture(baseHex = '#525862', hazardStripe = false, repeat = 2) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  if (hazardStripe) {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, size - 28, size, 28);
    ctx.fillStyle = '#111827';
    for (let x = -size; x < size * 2; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, size - 28);
      ctx.lineTo(x + 16, size - 28);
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

function createContainerTexture(baseColor, stripeColor) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Corrugated vertical ribs
  for (let x = 0; x < size; x += 16) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(x, 0, 6, size);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x + 6, 0, 3, size);
  }

  // Frame border
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 0, size, size);

  // Cargo stencil stripe
  ctx.fillStyle = stripeColor;
  ctx.fillRect(18, 22, 64, 14);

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

  ctx.fillStyle = '#926239';
  ctx.fillRect(0, 0, size, size);

  // Planks
  ctx.strokeStyle = '#5c3a1e';
  ctx.lineWidth = 4;
  for (let y = 0; y < size; y += 42) {
    ctx.strokeRect(0, y, size, 42);
  }

  // Outer frame & diagonal brace
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#784d28';
  ctx.strokeRect(9, 9, size - 18, size - 18);

  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(size - 14, size - 14);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ArenaBuilder {
  /**
   * Builds a realistic urban/industrial tactical battle compound.
   */
  static build(scene) {
    const colliders = [];
    const shootableStaticMeshes = [];
    const physicsCrates = [];
    const barrels = [];

    // Atmospheric twilight sky & fog
    scene.background = new THREE.Color(0x1b2432);
    scene.fog = new THREE.FogExp2(0x1b2432, 0.015);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.85);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xffe8c2, 1.5);
    sunLight.position.set(22, 34, 18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 110;
    sunLight.shadow.camera.left = -36;
    sunLight.shadow.camera.right = 36;
    sunLight.shadow.camera.top = 36;
    sunLight.shadow.camera.bottom = -36;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // Asphalt Ground (54 x 64)
    const floorMat = new THREE.MeshStandardMaterial({
      map: createAsphaltTexture(18, 22),
      roughness: 0.9,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(54, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    shootableStaticMeshes.push(floor);

    // Road lane markings
    const laneMat = new THREE.MeshBasicMaterial({ color: 0xeab308, transparent: true, opacity: 0.55 });
    for (let z = -24; z <= 24; z += 6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2.8), laneMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.012, z);
      scene.add(dash);
    }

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

    // Perimeter Concrete Compound Walls
    const perimeterMat = new THREE.MeshStandardMaterial({
      map: createConcreteTexture('#474d57', true, 6),
      roughness: 0.85,
    });
    addStaticBox(0, 3.0, -32, 54, 6, 1.2, perimeterMat);
    addStaticBox(0, 3.0, 32, 54, 6, 1.2, perimeterMat);
    addStaticBox(-27, 3.0, 0, 1.2, 6, 64, perimeterMat);
    addStaticBox(27, 3.0, 0, 1.2, 6, 64, perimeterMat);

    // Distant City / Industrial Skyline Silhouettes (outside compound)
    const skylineMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.95 });
    const skylinePositions = [
      [-38, 12, -38, 12, 24, 12],
      [-18, 16, -44, 14, 32, 10],
      [6, 14, -46, 16, 28, 12],
      [30, 18, -42, 14, 36, 14],
      [-42, 10, -8, 10, 20, 18],
      [42, 13, 6, 12, 26, 16],
    ];
    for (const [x, y, z, w, h, d] of skylinePositions) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), skylineMat);
      b.position.set(x, y, z);
      scene.add(b);
    }

    // Shipping Containers (Red, Olive, Navy)
    const containerRedMat = new THREE.MeshStandardMaterial({
      map: createContainerTexture('#8c2d2d', '#fbbf24'),
      roughness: 0.55,
      metalness: 0.35,
    });
    const containerOliveMat = new THREE.MeshStandardMaterial({
      map: createContainerTexture('#3f4f3c', '#e2e8f0'),
      roughness: 0.6,
      metalness: 0.3,
    });
    const containerBlueMat = new THREE.MeshStandardMaterial({
      map: createContainerTexture('#26425a', '#f8fafc'),
      roughness: 0.55,
      metalness: 0.35,
    });

    addStaticBox(-12, 1.45, -4, 2.7, 2.9, 6.8, containerRedMat);
    addStaticBox(12.5, 1.45, -7, 2.7, 2.9, 6.8, containerOliveMat);
    addStaticBox(-15, 1.45, -20, 6.8, 2.9, 2.7, containerBlueMat);
    addStaticBox(14, 1.45, -21, 6.8, 2.9, 2.7, containerRedMat);
    // Double-stacked container
    addStaticBox(-12, 4.35, -4, 2.7, 2.9, 6.8, containerOliveMat);

    // Concrete Jersey Barriers & Tactical Cover Blocks
    const barrierMat = new THREE.MeshStandardMaterial({
      map: createConcreteTexture('#646b75', false, 2),
      roughness: 0.85,
    });
    const hazardBlockMat = new THREE.MeshStandardMaterial({
      map: createConcreteTexture('#4b5563', true, 1),
      roughness: 0.8,
    });

    // Player spawn cover
    addStaticBox(-3.8, 0.65, 11, 3.6, 1.3, 0.9, barrierMat);
    addStaticBox(3.8, 0.65, 11, 3.6, 1.3, 0.9, barrierMat);
    addStaticBox(0, 0.6, 6.5, 2.6, 1.2, 0.85, hazardBlockMat);

    // Mid-yard cover & pillars
    addStaticBox(-5.5, 0.75, -1, 3.4, 1.5, 1.0, barrierMat);
    addStaticBox(5.5, 0.75, -1, 3.4, 1.5, 1.0, barrierMat);
    addStaticBox(0, 1.2, -11, 4.4, 2.4, 1.6, hazardBlockMat);
    addStaticBox(-19, 1.6, 4, 2.8, 3.2, 2.8, barrierMat);
    addStaticBox(19, 1.6, 4, 2.8, 3.2, 2.8, barrierMat);

    // Elevated Concrete Platform at North end
    addStaticBox(0, 1.0, -26, 14, 2.0, 5.0, barrierMat);

    // Floodlight Poles with warm pools of light
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    for (const [px, pz] of [[-21, 14], [21, 14], [-21, -16], [21, -16]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.5, 10), poleMat);
      pole.position.set(px, 3.75, pz);
      scene.add(pole);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, 0.4), bulbMat);
      head.position.set(px * 0.96, 7.5, pz);
      scene.add(head);

      const pt = new THREE.PointLight(0xffedd5, 22, 24, 1.6);
      pt.position.set(px * 0.92, 7.1, pz);
      scene.add(pt);
    }

    // Wooden Supply Crates (Physics-enabled, knockable)
    const crateMat = new THREE.MeshStandardMaterial({
      map: createWoodCrateTexture(),
      roughness: 0.75,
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
      color: 0xdc2626,
      roughness: 0.4,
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

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 16), barrelBodyMat.clone());
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.22, 16), barrelBandMat);
      group.add(band);

      scene.add(group);

      const barrelObj = {
        group,
        hitMesh: body,
        alive: true,
        respawnTimer: 0,
      };
      body.userData.barrel = barrelObj;
      barrels.push(barrelObj);
    };

    addExplosiveBarrel(-3.5, 0.2);
    addExplosiveBarrel(3.5, 0.2);
    addExplosiveBarrel(-9.5, -6.5);
    addExplosiveBarrel(9.5, -6.5);
    addExplosiveBarrel(0, -16.5);

    return {
      colliders,
      shootableStaticMeshes,
      physicsCrates,
      barrels,
    };
  }
}
