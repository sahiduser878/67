import * as THREE from 'three';
import {
  CLOCKTOWER_ISLAND,
  CREEK_X,
  EXTRA_VILLAGE_CABINS,
  ICE_PATCHES,
  ROAD_SEGMENTS,
  TOWN_CABINS,
  TOWN_PLAZA,
  CircleCollider,
  groundHeightAt,
  isPointOnRoad,
} from './townData';
import { ProceduralTextureSet } from './textures';

export interface CabinVisual {
  id: string;
  name: string;
  markerGroup: THREE.Group;
  markerBeacon: THREE.Mesh;
  chimneyTip: THREE.Vector3;
  cleared: boolean;
}

export interface TownWorld {
  group: THREE.Group;
  colliders: CircleCollider[];
  cabins: CabinVisual[];
  roadSnowMaskCanvas: HTMLCanvasElement;
  roadSnowMaskCtx: CanvasRenderingContext2D;
  roadSnowMaskTex: THREE.CanvasTexture;
  resetRoadSnowMask: () => void;
  carveSnowMaskAt: (worldX: number, worldZ: number, radiusWorld: number) => void;
  update: (time: number, dt: number) => void;
}

const MASK_SIZE = 512;
const MASK_WORLD_SPAN = 112; // covers -56..+56 in world space

function worldToMask(wx: number, wz: number): [number, number] {
  const u = (wx / MASK_WORLD_SPAN + 0.5) * MASK_SIZE;
  const v = (wz / MASK_WORLD_SPAN + 0.5) * MASK_SIZE;
  return [u, v];
}

function buildCabinGroup(
  width: number,
  depth: number,
  wallColor: string,
  roofColor: string,
  textures: ProceduralTextureSet,
  withSignpost: boolean
): { group: THREE.Group; chimneyLocal: THREE.Vector3; markerGroup?: THREE.Group; markerBeacon?: THREE.Mesh } {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    roughness: 0.88,
    metalness: 0.05,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(wallColor),
    map: textures.timberAlbedo,
    roughness: 0.78,
    metalness: 0.04,
  });

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x5c3317,
    roughness: 0.82,
    metalness: 0.05,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(roofColor),
    roughness: 0.62,
    metalness: 0.12,
  });

  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    roughness: 0.55,
    metalness: 0.02,
  });

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffa726,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });

  // 1. Stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.55, depth + 0.4), stoneMat);
  plinth.position.y = 0.275;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main cabin walls
  const wallH = 2.6;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(width, wallH, depth), wallMat);
  walls.position.y = 0.55 + wallH * 0.5;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // 3. Corner timber beams
  const beamGeo = new THREE.BoxGeometry(0.26, wallH + 0.1, 0.26);
  const corners = [
    [-width / 2, -depth / 2],
    [width / 2, -depth / 2],
    [-width / 2, depth / 2],
    [width / 2, depth / 2],
  ];
  for (const [cx, cz] of corners) {
    const beam = new THREE.Mesh(beamGeo, timberMat);
    beam.position.set(cx, 0.55 + wallH * 0.5, cz);
    group.add(beam);
  }

  // 4. Steep Gable Roof (ExtrudeGeometry) + Thick Snow Cap
  const halfW = width * 0.5 + 0.55;
  const roofH = 2.25;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-halfW, 0);
  roofShape.lineTo(0, roofH);
  roofShape.lineTo(halfW, 0);
  roofShape.lineTo(halfW - 0.3, -0.18);
  roofShape.lineTo(0, roofH - 0.32);
  roofShape.lineTo(-halfW + 0.3, -0.18);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    steps: 1,
    depth: depth + 1.1,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0.55 + wallH - 0.12, -(depth + 1.1) * 0.5);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Snow blanket layer perched on roof
  const snowCapShape = new THREE.Shape();
  snowCapShape.moveTo(-halfW - 0.06, 0.08);
  snowCapShape.lineTo(0, roofH + 0.24);
  snowCapShape.lineTo(halfW + 0.06, 0.08);
  snowCapShape.lineTo(halfW - 0.15, 0.02);
  snowCapShape.lineTo(0, roofH + 0.04);
  snowCapShape.lineTo(-halfW + 0.15, 0.02);
  snowCapShape.closePath();

  const snowCapGeo = new THREE.ExtrudeGeometry(snowCapShape, {
    steps: 1,
    depth: depth + 1.24,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  snowCapGeo.translate(0, 0.55 + wallH - 0.06, -(depth + 1.24) * 0.5);
  const snowCapMesh = new THREE.Mesh(snowCapGeo, snowRoofMat);
  snowCapMesh.castShadow = true;
  snowCapMesh.receiveShadow = true;
  group.add(snowCapMesh);

  // 5. Stone Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.2, 0.85), stoneMat);
  chimney.position.set(width * 0.26, 0.55 + wallH + 1.2, -depth * 0.18);
  chimney.castShadow = true;
  group.add(chimney);

  const chimneyLocal = new THREE.Vector3(width * 0.26, 0.55 + wallH + 2.35, -depth * 0.18);

  // 6. Front Door + Porch Canopy + Warm Glowing Windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.85, 0.18), timberMat);
  door.position.set(0, 0.55 + 0.925, depth * 0.5 + 0.04);
  group.add(door);

  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.15), snowRoofMat);
  porchRoof.position.set(0, 0.55 + 2.05, depth * 0.5 + 0.55);
  porchRoof.rotation.x = 0.2;
  porchRoof.castShadow = true;
  group.add(porchRoof);

  const winGeo = new THREE.BoxGeometry(0.95, 0.95, 0.14);
  const winPositions = [
    [-width * 0.28, 1.95, depth * 0.5 + 0.04],
    [width * 0.28, 1.95, depth * 0.5 + 0.04],
    [-width * 0.28, 1.95, -depth * 0.5 - 0.04],
    [width * 0.28, 1.95, -depth * 0.5 - 0.04],
  ];
  for (const [wx, wy, wz] of winPositions) {
    const win = new THREE.Mesh(winGeo, windowGlowMat);
    win.position.set(wx, wy, wz);
    group.add(win);
  }

  let markerGroup: THREE.Group | undefined;
  let markerBeacon: THREE.Mesh | undefined;

  if (withSignpost) {
    markerGroup = new THREE.Group();
    markerGroup.position.set(-width * 0.42, 0, depth * 0.5 + 1.15);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.0, 8), timberMat);
    post.position.y = 1.0;
    post.castShadow = true;
    markerGroup.add(post);

    markerBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        roughness: 0.25,
        metalness: 0.3,
      })
    );
    markerBeacon.position.y = 2.35;
    markerGroup.add(markerBeacon);
    group.add(markerGroup);
  }

  return { group, chimneyLocal, markerGroup, markerBeacon };
}

export function createTownWorld(textures: ProceduralTextureSet): TownWorld {
  const group = new THREE.Group();
  const colliders: CircleCollider[] = [];
  const cabins: CabinVisual[] = [];

  // 1. Extended Rolling Alpine Terrain (190 x 190, never a floating box)
  const terrainGeo = new THREE.PlaneGeometry(190, 190, 96, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xf0f7ff,
    map: textures.snowAlbedo,
    bumpMap: textures.snowBump,
    bumpScale: 0.14,
    roughness: 0.78,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Distant Stylized Snow-Capped Mountain Peaks Ring
  const peakMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true,
  });
  const peakCapMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    flatShading: true,
  });

  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + (i % 2) * 0.12;
    const dist = 76 + (i % 3) * 10;
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;
    const height = 22 + (i % 4) * 7;
    const radius = 14 + (i % 3) * 4;

    const mGroup = new THREE.Group();
    mGroup.position.set(px, groundHeightAt(px, pz) - 1.5, pz);

    const base = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), peakMat);
    base.position.y = height * 0.5;
    base.rotation.y = angle;
    mGroup.add(base);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.44, height * 0.42, 6), peakCapMat);
    cap.position.y = height * 0.79;
    cap.rotation.y = angle;
    mGroup.add(cap);

    group.add(mGroup);
  }

  // 3. Frozen Creek running North-South around x = CREEK_X (with arched wooden bridge on Main St)
  const creekGeo = new THREE.PlaneGeometry(5.6, 120);
  creekGeo.rotateX(-Math.PI / 2);
  const creekMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.1,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const creekMesh = new THREE.Mesh(creekGeo, creekMat);
  creekMesh.position.set(CREEK_X, 0.025, 0);
  creekMesh.receiveShadow = true;
  group.add(creekMesh);

  // Wooden Creek Bridge over Main Street (z = 0, x = CREEK_X)
  const bridgeMat = new THREE.MeshStandardMaterial({
    map: textures.timberAlbedo,
    color: 0x92400e,
    roughness: 0.78,
  });
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 10.2), bridgeMat);
  bridgeDeck.position.set(CREEK_X, 0.09, 0);
  bridgeDeck.receiveShadow = true;
  bridgeDeck.castShadow = true;
  group.add(bridgeDeck);

  // Bridge railings (both sides of Main St)
  for (const rz of [-4.9, 4.9]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.85, 0.28), bridgeMat);
    rail.position.set(CREEK_X, 0.55, rz);
    rail.castShadow = true;
    group.add(rail);
  }

  // 4. Cobblestone Road Network & Central Plaza (Y = 0.04)
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleAlbedo,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.08,
  });

  // Plaza pavement
  const plazaGeo = new THREE.PlaneGeometry(TOWN_PLAZA.halfW * 2, TOWN_PLAZA.halfD * 2);
  plazaGeo.rotateX(-Math.PI / 2);
  const plazaMesh = new THREE.Mesh(plazaGeo, roadMat);
  plazaMesh.position.set(TOWN_PLAZA.cx, 0.04, TOWN_PLAZA.cz);
  plazaMesh.receiveShadow = true;
  group.add(plazaMesh);

  // Road segment meshes
  for (const seg of ROAD_SEGMENTS) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz) + seg.width * 0.45;
    const angle = Math.atan2(dx, dz);

    const segGeo = new THREE.PlaneGeometry(seg.width, len);
    segGeo.rotateX(-Math.PI / 2);
    const segMesh = new THREE.Mesh(segGeo, roadMat);
    segMesh.position.set((seg.x1 + seg.x2) * 0.5, 0.042, (seg.z1 + seg.z2) * 0.5);
    segMesh.rotation.y = angle;
    segMesh.receiveShadow = true;
    group.add(segMesh);
  }

  // Cabin circular driveways pavement
  for (const c of TOWN_CABINS) {
    const dwGeo = new THREE.CircleGeometry(c.drivewayRadius, 24);
    dwGeo.rotateX(-Math.PI / 2);
    const dwMesh = new THREE.Mesh(dwGeo, roadMat);
    dwMesh.position.set(c.drivewayX, 0.044, c.drivewayZ);
    dwMesh.receiveShadow = true;
    group.add(dwMesh);
  }

  // 5. Slick Ice Patches on selected road bends (Y = 0.055)
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.78,
  });
  for (const patch of ICE_PATCHES) {
    const pGeo = new THREE.CircleGeometry(patch.radius, 24);
    pGeo.rotateX(-Math.PI / 2);
    const pMesh = new THREE.Mesh(pGeo, iceMat);
    pMesh.position.set(patch.x, 0.055, patch.z);
    pMesh.receiveShadow = true;
    group.add(pMesh);
  }

  // 6. Dynamic Road Snow-Blanket Overlay CanvasTexture (carved open as truck plows!)
  const roadSnowMaskCanvas = document.createElement('canvas');
  roadSnowMaskCanvas.width = MASK_SIZE;
  roadSnowMaskCanvas.height = MASK_SIZE;
  const roadSnowMaskCtx = roadSnowMaskCanvas.getContext('2d')!;

  const roadSnowMaskTex = new THREE.CanvasTexture(roadSnowMaskCanvas);
  roadSnowMaskTex.colorSpace = THREE.SRGBColorSpace;
  roadSnowMaskTex.minFilter = THREE.LinearFilter;
  roadSnowMaskTex.magFilter = THREE.LinearFilter;

  const resetRoadSnowMask = () => {
    roadSnowMaskCtx.clearRect(0, 0, MASK_SIZE, MASK_SIZE);
    // Paint crisp snow blanket only over road pixels
    const step = 3;
    roadSnowMaskCtx.fillStyle = 'rgba(241, 248, 255, 0.94)';
    for (let py = 0; py < MASK_SIZE; py += step) {
      const wz = (py / MASK_SIZE - 0.5) * MASK_WORLD_SPAN;
      for (let px = 0; px < MASK_SIZE; px += step) {
        const wx = (px / MASK_SIZE - 0.5) * MASK_WORLD_SPAN;
        if (isPointOnRoad(wx, wz, 0.35)) {
          roadSnowMaskCtx.fillRect(px, py, step + 0.5, step + 0.5);
        }
      }
    }
    roadSnowMaskTex.needsUpdate = true;
  };

  resetRoadSnowMask();

  const snowBlanketGeo = new THREE.PlaneGeometry(MASK_WORLD_SPAN, MASK_WORLD_SPAN);
  snowBlanketGeo.rotateX(-Math.PI / 2);
  const snowBlanketMat = new THREE.MeshStandardMaterial({
    map: roadSnowMaskTex,
    transparent: true,
    roughness: 0.75,
    metalness: 0.02,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const snowBlanketMesh = new THREE.Mesh(snowBlanketGeo, snowBlanketMat);
  snowBlanketMesh.position.y = 0.068;
  snowBlanketMesh.receiveShadow = true;
  group.add(snowBlanketMesh);

  const carveSnowMaskAt = (worldX: number, worldZ: number, radiusWorld: number) => {
    const [cx, cy] = worldToMask(worldX, worldZ);
    const rPx = (radiusWorld / MASK_WORLD_SPAN) * MASK_SIZE;
    roadSnowMaskCtx.save();
    roadSnowMaskCtx.globalCompositeOperation = 'destination-out';
    const grad = roadSnowMaskCtx.createRadialGradient(cx, cy, rPx * 0.45, cx, cy, rPx);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    roadSnowMaskCtx.fillStyle = grad;
    roadSnowMaskCtx.beginPath();
    roadSnowMaskCtx.arc(cx, cy, rPx, 0, Math.PI * 2);
    roadSnowMaskCtx.fill();
    roadSnowMaskCtx.restore();
    roadSnowMaskTex.needsUpdate = true;
  };

  // 7. Central Plaza Alpine Clocktower Monument (Composite 7-part centerpiece)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(CLOCKTOWER_ISLAND.x, 0, CLOCKTOWER_ISLAND.z);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    roughness: 0.85,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.78,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.88,
  });
  const clockFaceMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });

  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.3, 0.7, 8), stoneMat);
  cBase.position.y = 0.35;
  cBase.castShadow = true;
  cBase.receiveShadow = true;
  clockGroup.add(cBase);

  const cShaft = new THREE.Mesh(new THREE.BoxGeometry(2.1, 5.2, 2.1), stoneMat);
  cShaft.position.y = 3.2;
  cShaft.castShadow = true;
  clockGroup.add(cShaft);

  const cBelfry = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.8, 2.35), darkWoodMat);
  cBelfry.position.y = 6.5;
  cBelfry.castShadow = true;
  clockGroup.add(cBelfry);

  for (let side = 0; side < 4; side++) {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 16), clockFaceMat);
    const a = (side * Math.PI) / 2;
    face.rotation.z = Math.PI / 2;
    face.rotation.y = a;
    face.position.set(Math.cos(a) * 1.18, 6.5, Math.sin(a) * 1.18);
    clockGroup.add(face);
  }

  const cSpire = new THREE.Mesh(new THREE.ConeGeometry(2.15, 2.8, 4), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 }));
  cSpire.rotation.y = Math.PI / 4;
  cSpire.position.y = 8.8;
  cSpire.castShadow = true;
  clockGroup.add(cSpire);

  const cSpireSnow = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.7, 4), peakCapMat);
  cSpireSnow.rotation.y = Math.PI / 4;
  cSpireSnow.position.y = 9.35;
  clockGroup.add(cSpireSnow);

  const cFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), brassMat);
  cFinial.position.y = 10.5;
  clockGroup.add(cFinial);

  group.add(clockGroup);
  colliders.push({
    x: CLOCKTOWER_ISLAND.x,
    z: CLOCKTOWER_ISLAND.z,
    radius: CLOCKTOWER_ISLAND.radius - 0.15,
    kind: 'clocktower',
  });

  // 8. Interactive Town Cabins (with driveway goal markers)
  for (const c of TOWN_CABINS) {
    const built = buildCabinGroup(c.width, c.depth, c.wallColor, c.roofColor, textures, true);
    built.group.position.set(c.x, 0, c.z);
    built.group.rotation.y = c.rotY;
    group.add(built.group);

    // Transform chimney tip to world space
    const chimneyWorld = built.chimneyLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), c.rotY).add(new THREE.Vector3(c.x, 0, c.z));

    cabins.push({
      id: c.id,
      name: c.name,
      markerGroup: built.markerGroup!,
      markerBeacon: built.markerBeacon!,
      chimneyTip: chimneyWorld,
      cleared: false,
    });

    colliders.push({
      x: c.x,
      z: c.z,
      radius: Math.max(c.width, c.depth) * 0.48,
      kind: 'building',
    });
  }

  // Decorative neighborhood cabins
  for (const ec of EXTRA_VILLAGE_CABINS) {
    const built = buildCabinGroup(ec.width, ec.depth, ec.wallColor, ec.roofColor, textures, false);
    built.group.position.set(ec.x, 0, ec.z);
    built.group.rotation.y = ec.rotY;
    group.add(built.group);

    colliders.push({
      x: ec.x,
      z: ec.z,
      radius: Math.max(ec.width, ec.depth) * 0.48,
      kind: 'building',
    });
  }

  // 9. Cozy Warm Streetlamps around Plaza & Corners
  const lampPositions: Array<[number, number]> = [
    [-11, -11],
    [11, -11],
    [-11, 11],
    [11, 11],
    [-26, -22],
    [26, -22],
    [-26, 22],
    [26, 22],
    [-6, 22],
    [6, -22],
  ];
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xffa726,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  for (const [lx, lz] of lampPositions) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.8, 8), ironMat);
    pole.position.y = 1.9;
    pole.castShadow = true;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.45, 6), lanternGlowMat);
    head.position.y = 3.95;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.35, 6), ironMat);
    cap.position.y = 4.3;
    lamp.add(pole, head, cap);
    group.add(lamp);

    colliders.push({ x: lx, z: lz, radius: 0.45, kind: 'lamp' });
  }

  // 10. Cheerful Snowmen near Plaza Corners (Composite 5-part models)
  const snowmanSpots: Array<[number, number, number]> = [
    [-8.8, 9.2, 0.6],
    [9.0, -9.0, -2.4],
    [-26.5, -6.5, 1.2],
  ];
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.58, metalness: 0.02 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.75 });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });

  for (const [sx, sz, rot] of snowmanSpots) {
    const sm = new THREE.Group();
    sm.position.set(sx, 0, sz);
    sm.rotation.y = rot;

    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), snowCapMat);
    b1.position.y = 0.55;
    b1.castShadow = true;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 10), snowCapMat);
    b2.position.y = 1.38;
    b2.castShadow = true;
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), snowCapMat);
    b3.position.y = 2.02;
    b3.castShadow = true;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 14), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.72;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 8), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 2.02, 0.42);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.38, 10), coalMat);
    hat.position.y = 2.42;

    sm.add(b1, b2, b3, scarf, nose, hat);
    group.add(sm);
    colliders.push({ x: sx, z: sz, radius: 0.75, kind: 'lamp' });
  }

  // 11. InstancedMesh Frosted Pine Trees (220+ trees bounding perimeter & cozy village blocks)
  const treeSpots: Array<{ x: number; y: number; z: number; scale: number; isCollider: boolean }> = [];
  const seededRandom = (() => {
    let seed = 4219;
    return () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  })();

  const isTooCloseToStructureOrRoad = (x: number, z: number): boolean => {
    if (isPointOnRoad(x, z, 2.6)) return true;
    if (Math.abs(x - CREEK_X) < 4.2) return true;
    for (const c of colliders) {
      if (Math.hypot(x - c.x, z - c.z) < c.radius + 2.6) return true;
    }
    return false;
  };

  for (let attempt = 0; attempt < 900 && treeSpots.length < 220; attempt++) {
    const angle = seededRandom() * Math.PI * 2;
    const minR = attempt < 110 ? 15 : 46;
    const maxR = attempt < 110 ? 45 : 74;
    const r = minR + seededRandom() * (maxR - minR);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    if (isTooCloseToStructureOrRoad(x, z)) continue;
    let overlap = false;
    for (const ts of treeSpots) {
      if (Math.hypot(x - ts.x, z - ts.z) < 3.4) {
        overlap = true;
        break;
      }
    }
    if (overlap) continue;

    treeSpots.push({
      x,
      y: groundHeightAt(x, z),
      z,
      scale: 0.85 + seededRandom() * 0.45,
      isCollider: r < 54,
    });
  }

  const count = treeSpots.length;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 1.4, 7);
  trunkGeo.translate(0, 0.7, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.9 });
  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  trunksInst.castShadow = true;
  trunksInst.receiveShadow = true;

  const tier1Geo = new THREE.ConeGeometry(1.75, 2.5, 7);
  tier1Geo.translate(0, 2.2, 0);
  const tier2Geo = new THREE.ConeGeometry(1.35, 2.2, 7);
  tier2Geo.translate(0, 3.55, 0);
  const tier3Geo = new THREE.ConeGeometry(0.95, 1.85, 7);
  tier3Geo.translate(0, 4.75, 0);
  const snowTipGeo = new THREE.ConeGeometry(0.85, 1.0, 7);
  snowTipGeo.translate(0, 5.25, 0);

  const pineMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.02,
    flatShading: true,
  });

  const tier1Inst = new THREE.InstancedMesh(tier1Geo, pineMat, count);
  const tier2Inst = new THREE.InstancedMesh(tier2Geo, pineMat, count);
  const tier3Inst = new THREE.InstancedMesh(tier3Geo, pineMat, count);
  const snowTipInst = new THREE.InstancedMesh(snowTipGeo, snowCapMat, count);
  tier1Inst.castShadow = true;
  tier2Inst.castShadow = true;
  tier3Inst.castShadow = true;

  const dummy = new THREE.Object3D();
  const pinePalette = [new THREE.Color('#14532d'), new THREE.Color('#166534'), new THREE.Color('#1e4d3b')];

  for (let i = 0; i < count; i++) {
    const ts = treeSpots[i];
    dummy.position.set(ts.x, ts.y, ts.z);
    dummy.rotation.y = seededRandom() * Math.PI * 2;
    dummy.scale.setScalar(ts.scale);
    dummy.updateMatrix();

    trunksInst.setMatrixAt(i, dummy.matrix);
    tier1Inst.setMatrixAt(i, dummy.matrix);
    tier2Inst.setMatrixAt(i, dummy.matrix);
    tier3Inst.setMatrixAt(i, dummy.matrix);
    snowTipInst.setMatrixAt(i, dummy.matrix);

    const tint = pinePalette[i % pinePalette.length];
    tier1Inst.setColorAt(i, tint);
    tier2Inst.setColorAt(i, tint);
    tier3Inst.setColorAt(i, tint);

    if (ts.isCollider) {
      colliders.push({ x: ts.x, z: ts.z, radius: 0.85 * ts.scale, kind: 'tree' });
    }
  }

  [trunksInst, tier1Inst, tier2Inst, tier3Inst, snowTipInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  // 12. InstancedMesh Frosted Boulders along Creek & Perimeter
  const rockGeo = new THREE.DodecahedronGeometry(0.9, 0);
  rockGeo.translate(0, 0.45, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.88,
    flatShading: true,
  });
  const rockSpots: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; rot: number }> = [];
  for (let i = 0; i < 42; i++) {
    const side = i % 2 === 0 ? -2.85 : 2.85;
    const rz = -46 + (i / 42) * 92 + (seededRandom() - 0.5) * 2;
    if (Math.abs(rz) < 6.5) continue; // Keep bridge clear
    const rx = CREEK_X + side + (seededRandom() - 0.5) * 0.7;
    rockSpots.push({
      x: rx,
      y: 0,
      z: rz,
      sx: 0.7 + seededRandom() * 0.7,
      sy: 0.5 + seededRandom() * 0.5,
      sz: 0.7 + seededRandom() * 0.7,
      rot: seededRandom() * Math.PI,
    });
  }
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockSpots.forEach((rk, i) => {
    dummy.position.set(rk.x, rk.y, rk.z);
    dummy.rotation.set(0, rk.rot, 0);
    dummy.scale.set(rk.sx, rk.sy, rk.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    colliders.push({ x: rk.x, z: rk.z, radius: 0.75 * Math.max(rk.sx, rk.sz), kind: 'rock' });
  });
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  const update = (time: number, dt: number) => {
    for (const c of cabins) {
      if (!c.cleared) {
        c.markerBeacon.rotation.y += dt * 2.1;
        c.markerBeacon.position.y = 2.35 + Math.sin(time * 3.2) * 0.14;
      } else {
        c.markerBeacon.scale.lerp(new THREE.Vector3(0.01, 0.01, 0.01), 1 - Math.exp(-8 * dt));
        c.markerBeacon.visible = c.markerBeacon.scale.x > 0.05;
      }
    }
  };

  return {
    group,
    colliders,
    cabins,
    roadSnowMaskCanvas,
    roadSnowMaskCtx,
    roadSnowMaskTex,
    resetRoadSnowMask,
    carveSnowMaskAt,
    update,
  };
}
