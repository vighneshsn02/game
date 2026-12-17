import * as THREE from 'three';

function createPixelTexture(drawFn, repeatX = 1, repeatY = 1) {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawNoisePixels(ctx, size, palette) {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function createGrassTopTex(repeatX = 1, repeatY = 1) {
  return createPixelTexture((ctx, s) => {
    drawNoisePixels(ctx, s, ['#5d9b37', '#67a83d', '#518b2f', '#72b546', '#4b822a']);
  }, repeatX, repeatY);
}

function createGrassSideTex(repeatX = 1, repeatY = 1) {
  return createPixelTexture((ctx, s) => {
    drawNoisePixels(ctx, s, ['#866043', '#79553a', '#6b4931', '#916a4c']);
    for (let x = 0; x < s; x++) {
      const drop = 3 + ((x * 7) % 3);
      for (let y = 0; y < drop; y++) {
        ctx.fillStyle = y === 0 ? '#67a83d' : '#559133';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, repeatX, repeatY);
}

function createCobbleTex(repeatX = 1, repeatY = 1) {
  return createPixelTexture((ctx, s) => {
    drawNoisePixels(ctx, s, ['#7d7d7d', '#6e6e6e', '#8b8b8b', '#5e5e5e', '#969696']);
    ctx.fillStyle = '#4a4a4a';
    for (let y = 0; y < s; y += 4) ctx.fillRect(0, y, s, 1);
    for (let x = 0; x < s; x += 5) ctx.fillRect(x, 0, 1, s);
  }, repeatX, repeatY);
}

function createWoodPlankTex(repeatX = 1, repeatY = 1) {
  return createPixelTexture((ctx, s) => {
    drawNoisePixels(ctx, s, ['#b8945f', '#a6824e', '#c49f68', '#997544']);
    ctx.fillStyle = '#73552d';
    for (let y = 0; y < s; y += 4) ctx.fillRect(0, y, s, 1);
    ctx.fillRect(7, 0, 1, 4);
    ctx.fillRect(12, 4, 1, 4);
    ctx.fillRect(3, 8, 1, 4);
    ctx.fillRect(10, 12, 1, 4);
  }, repeatX, repeatY);
}

function createOakLogTex() {
  return createPixelTexture((ctx, s) => {
    drawNoisePixels(ctx, s, ['#6b5133', '#5c4429', '#785c3a', '#4f3a22']);
    ctx.fillStyle = '#3d2c19';
    for (let x = 2; x < s; x += 4) ctx.fillRect(x, 0, 1, s);
  });
}

function createLeavesTex() {
  return createPixelTexture((ctx, s) => {
    drawNoisePixels(ctx, s, ['#3c7a24', '#2e6319', '#498c2e', '#245212']);
  });
}

function createTntSideTex() {
  return createPixelTexture((ctx, s) => {
    for (let x = 0; x < s; x++) {
      ctx.fillStyle = x % 2 === 0 ? '#db3223' : '#b82518';
      ctx.fillRect(x, 0, 1, s);
    }
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 5, s, 6);
    ctx.fillStyle = '#111827';
    ctx.fillRect(2, 6, 3, 1);
    ctx.fillRect(3, 6, 1, 4);
    ctx.fillRect(6, 6, 1, 4);
    ctx.fillRect(7, 7, 1, 1);
    ctx.fillRect(8, 8, 1, 1);
    ctx.fillRect(9, 6, 1, 4);
    ctx.fillRect(11, 6, 3, 1);
    ctx.fillRect(12, 6, 1, 4);
  });
}

function createTntTopTex() {
  return createPixelTexture((ctx, s) => {
    drawNoisePixels(ctx, s, ['#db3223', '#b82518']);
    ctx.fillStyle = '#475569';
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(6, 6, 4, 4);
  });
}

export class ArenaBuilder {
  static build(scene) {
    const colliders = [];
    const shootableStaticMeshes = [];
    const physicsCrates = [];
    const barrels = [];

    scene.background = new THREE.Color(0x78a7ff);
    scene.fog = new THREE.Fog(0xa8cbff, 34, 85);

    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x4b6b36, 1.05);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfffbe6, 1.45);
    sunLight.position.set(24, 38, 18);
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

    const sunMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 7),
      new THREE.MeshBasicMaterial({ color: 0xfff8b8, fog: false })
    );
    sunMesh.position.set(24, 48, -48);
    sunMesh.lookAt(0, 0, 0);
    scene.add(sunMesh);

    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, fog: false });
    const cloudCoords = [
      [-22, 26, -24, 12, 1.5, 6],
      [8, 28, -30, 14, 1.5, 7],
      [26, 25, -10, 10, 1.5, 8],
      [-14, 27, 12, 11, 1.5, 5],
      [16, 26, 20, 13, 1.5, 6],
    ];
    for (const [cx, cy, cz, cw, ch, cd] of cloudCoords) {
      const cloud = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), cloudMat);
      cloud.position.set(cx, cy, cz);
      scene.add(cloud);
    }

    const floorMat = new THREE.MeshStandardMaterial({
      map: createGrassTopTex(27, 32),
      roughness: 0.95,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(54, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    shootableStaticMeshes.push(floor);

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

    const wallCobbleMat = new THREE.MeshStandardMaterial({
      map: createCobbleTex(14, 2),
      roughness: 0.9,
    });
    addStaticBox(0, 2.5, -32, 54, 5, 1.5, wallCobbleMat);
    addStaticBox(0, 2.5, 32, 54, 5, 1.5, wallCobbleMat);
    addStaticBox(-27, 2.5, 0, 1.5, 5, 64, wallCobbleMat);
    addStaticBox(27, 2.5, 0, 1.5, 5, 64, wallCobbleMat);

    const grassBlockMats = [
      new THREE.MeshStandardMaterial({ map: createGrassSideTex(2, 1), roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: createGrassSideTex(2, 1), roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: createGrassTopTex(4, 2), roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ map: createGrassSideTex(2, 1), roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: createGrassSideTex(4, 1), roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: createGrassSideTex(4, 1), roughness: 0.9 }),
    ];

    const cobbleCoverMat = new THREE.MeshStandardMaterial({ map: createCobbleTex(2, 1), roughness: 0.88 });
    const plankMat = new THREE.MeshStandardMaterial({ map: createWoodPlankTex(2, 2), roughness: 0.8 });

    addStaticBox(-4.0, 0.65, 11, 3.6, 1.3, 1.0, cobbleCoverMat);
    addStaticBox(4.0, 0.65, 11, 3.6, 1.3, 1.0, cobbleCoverMat);
    addStaticBox(0, 0.6, 6.5, 2.6, 1.2, 1.0, plankMat);

    addStaticBox(-12, 1.5, -4, 3.0, 3.0, 6.0, cobbleCoverMat);
    addStaticBox(12.5, 1.5, -7, 3.0, 3.0, 6.0, plankMat);
    addStaticBox(-5.5, 0.75, -1, 3.2, 1.5, 1.1, cobbleCoverMat);
    addStaticBox(5.5, 0.75, -1, 3.2, 1.5, 1.1, cobbleCoverMat);
    addStaticBox(0, 1.2, -11, 4.2, 2.4, 1.6, cobbleCoverMat);

    addStaticBox(0, 1.0, -26, 14, 2.0, 5.0, grassBlockMats);
    addStaticBox(-16, 1.0, -20, 6, 2.0, 4.0, grassBlockMats);
    addStaticBox(15, 1.0, -20, 6, 2.0, 4.0, grassBlockMats);

    const logMat = new THREE.MeshStandardMaterial({ map: createOakLogTex(), roughness: 0.9 });
    const leavesMat = new THREE.MeshStandardMaterial({ map: createLeavesTex(), roughness: 0.9 });

    const addVoxelTree = (tx, tz) => {
      addStaticBox(tx, 2.0, tz, 1.0, 4.0, 1.0, logMat);
      const canopy1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.0, 3.8), leavesMat);
      canopy1.position.set(tx, 4.5, tz);
      canopy1.castShadow = true;
      canopy1.receiveShadow = true;
      scene.add(canopy1);
      shootableStaticMeshes.push(canopy1);

      const canopy2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 2.2), leavesMat);
      canopy2.position.set(tx, 6.0, tz);
      canopy2.castShadow = true;
      scene.add(canopy2);
      shootableStaticMeshes.push(canopy2);
    };

    addVoxelTree(-20, 6);
    addVoxelTree(20, 6);
    addVoxelTree(-21, -15);
    addVoxelTree(21, -15);

    const crateMat = new THREE.MeshStandardMaterial({ map: createWoodPlankTex(1, 1), roughness: 0.8 });
    const addCrateStack = (baseX, baseZ, rows = 2) => {
      const size = 0.95;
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

    const tntSideMat = new THREE.MeshStandardMaterial({ map: createTntSideTex(), roughness: 0.65 });
    const tntTopMat = new THREE.MeshStandardMaterial({ map: createTntTopTex(), roughness: 0.7 });
    const tntMaterials = [tntSideMat, tntSideMat, tntTopMat, tntTopMat, tntSideMat, tntSideMat];

    const addTntBlock = (x, z) => {
      const group = new THREE.Group();
      group.position.set(x, 0.55, z);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), tntMaterials);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
      scene.add(group);

      const barrelObj = { group, hitMesh: body, alive: true, respawnTimer: 0 };
      body.userData.barrel = barrelObj;
      barrels.push(barrelObj);
    };

    addTntBlock(-3.5, 0.2);
    addTntBlock(3.5, 0.2);
    addTntBlock(-9.5, -6.5);
    addTntBlock(9.5, -6.5);
    addTntBlock(0, -16.5);

    return { colliders, shootableStaticMeshes, physicsCrates, barrels };
  }
}
