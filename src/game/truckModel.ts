import * as THREE from 'three';
import { PAINT_STYLES, PaintStyleId } from './types';

export interface SnowplowTruckRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  plowGroup: THREE.Group;
  plowBladeMesh: THREE.Mesh;
  plowWingLeft: THREE.Mesh;
  plowWingRight: THREE.Mesh;
  beaconGroup: THREE.Group;
  spreaderDisc: THREE.Mesh;
  wheels: Array<{
    pivot: THREE.Group;
    spinMesh: THREE.Group;
    isFront: boolean;
  }>;
  headlightGlowLeft: THREE.Mesh;
  headlightGlowRight: THREE.Mesh;
  exhaustTipWorld: THREE.Vector3;
  exhaustTipLocal: THREE.Object3D;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  bladeMaterial: THREE.MeshStandardMaterial;
  setPaint: (id: PaintStyleId) => void;
  setBladeLevel: (level: number) => void;
  setSpreaderLevel: (level: number) => void;
}

export function createSnowplowTruck(contactShadowTex: THREE.Texture): SnowplowTruckRig {
  const root = new THREE.Group();

  // Contact shadow grounded at Y = 0.06
  const shadowGeo = new THREE.PlaneGeometry(3.8, 5.6);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(0, 0.06, 0.25);
  root.add(shadowMesh);

  // Suspension body group (pitches & rolls dynamically on acceleration/drift)
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const initialStyle = PAINT_STYLES[0];

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialStyle.bodyColor),
    roughness: 0.34,
    metalness: 0.25,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialStyle.accentColor),
    roughness: 0.38,
    metalness: 0.45,
  });

  const bladeMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialStyle.bladeColor),
    roughness: 0.32,
    metalness: 0.68,
  });

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    roughness: 0.82,
    metalness: 0.05,
  });

  // 1. Heavy Steel Chassis Frame (bottom-center aligned above axle height)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 3.65), chassisMat);
  chassis.position.set(0, 0.48, -0.05);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Rear Bumper
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.24, 0.22), chromeMat);
  rearBumper.position.set(0, 0.46, -1.92);
  rearBumper.castShadow = true;
  bodyGroup.add(rearBumper);

  // 2. Sculpted Rounded Truck Cab (ExtrudeGeometry silhouette along X)
  const cabShape = new THREE.Shape();
  cabShape.moveTo(-0.3, 0);
  cabShape.lineTo(1.55, 0);
  cabShape.lineTo(1.55, 0.62);
  cabShape.lineTo(1.12, 0.68);
  cabShape.lineTo(0.85, 1.32);
  cabShape.lineTo(-0.26, 1.32);
  cabShape.lineTo(-0.3, 0.65);
  cabShape.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    steps: 1,
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  // Extrude is in XY with depth along Z; rotate so profile lies in Z-Y and width is X
  cabGeo.rotateY(-Math.PI / 2);
  cabGeo.translate(0.86, 0.6, 0.15);

  const cabMesh = new THREE.Mesh(cabGeo, bodyMaterial);
  cabMesh.castShadow = true;
  cabMesh.receiveShadow = true;
  bodyGroup.add(cabMesh);

  // 3. Front Grille & Twin Headlights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.42, 0.1), chromeMat);
  grille.position.set(0, 0.88, 1.78);
  bodyGroup.add(grille);

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef08a,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const hlLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12), headlightMat);
  hlLeft.rotation.x = Math.PI / 2;
  hlLeft.position.set(-0.62, 0.94, 1.77);
  bodyGroup.add(hlLeft);

  const hlRight = hlLeft.clone();
  hlRight.position.x = 0.62;
  bodyGroup.add(hlRight);

  // Soft headlight ground glow cones
  const beamGeo = new THREE.ConeGeometry(1.1, 3.8, 14, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headlightGlowLeft = new THREE.Mesh(beamGeo, beamMat);
  headlightGlowLeft.position.set(-0.62, 0.6, 3.6);
  bodyGroup.add(headlightGlowLeft);

  const headlightGlowRight = new THREE.Mesh(beamGeo, beamMat);
  headlightGlowRight.position.set(0.62, 0.6, 3.6);
  bodyGroup.add(headlightGlowRight);

  // 4. Windshield & Side Windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.52, 0.1), glassMat);
  windshield.position.set(0, 1.56, 1.12);
  windshield.rotation.x = -0.36;
  bodyGroup.add(windshield);

  const sideWinGeo = new THREE.BoxGeometry(1.88, 0.44, 0.72);
  const sideWindows = new THREE.Mesh(sideWinGeo, glassMat);
  sideWindows.position.set(0, 1.54, 0.46);
  bodyGroup.add(sideWindows);

  // 5. Rear Cargo Flatbed + Cozy Wooden Side Slats
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.34, 1.68), bodyMaterial);
  bedBase.position.set(0, 0.78, -0.96);
  bedBase.castShadow = true;
  bedBase.receiveShadow = true;
  bodyGroup.add(bedBase);

  const slatGeo = new THREE.BoxGeometry(0.1, 0.42, 1.6);
  const leftSlat = new THREE.Mesh(slatGeo, woodMat);
  leftSlat.position.set(-0.88, 1.14, -0.96);
  leftSlat.castShadow = true;
  bodyGroup.add(leftSlat);

  const rightSlat = leftSlat.clone();
  rightSlat.position.x = 0.88;
  bodyGroup.add(rightSlat);

  const backSlat = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.36, 0.1), woodMat);
  backSlat.position.set(0, 1.1, -1.75);
  backSlat.castShadow = true;
  bodyGroup.add(backSlat);

  // Salt Hopper Cone in Bed + Spinning Spreader Disc at Rear
  const hopper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.3, 0.65, 8),
    accentMaterial
  );
  hopper.position.set(0, 1.18, -1.1);
  hopper.castShadow = true;
  bodyGroup.add(hopper);

  const spreaderDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.08, 10),
    chromeMat
  );
  spreaderDisc.position.set(0, 0.56, -1.94);
  bodyGroup.add(spreaderDisc);

  // 6. Roof Rack + Rotating Amber Safety Beacon
  const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.55), chassisMat);
  roofRack.position.set(0, 2.02, 0.44);
  bodyGroup.add(roofRack);

  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 2.16, 0.44);
  bodyGroup.add(beaconGroup);

  const beaconDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.2, 0.24, 12),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  beaconGroup.add(beaconDome);

  const beaconBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.08, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef08a,
      emissiveIntensity: 2.0,
    })
  );
  beaconBar.position.y = 0.02;
  beaconGroup.add(beaconBar);

  // 7. Chrome Exhaust Stack behind cab
  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 1.35, 10), chromeMat);
  exhaustPipe.position.set(-0.84, 1.5, -0.14);
  exhaustPipe.castShadow = true;
  bodyGroup.add(exhaustPipe);

  const exhaustTipLocal = new THREE.Object3D();
  exhaustTipLocal.position.set(-0.84, 2.22, -0.14);
  bodyGroup.add(exhaustTipLocal);

  // 8. 4 Chunky Treaded Wheels (front 2 steer, all 4 spin)
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.88,
    metalness: 0.08,
  });
  const wheelPositions: Array<{ x: number; z: number; isFront: boolean }> = [
    { x: -0.96, z: 1.15, isFront: true },
    { x: 0.96, z: 1.15, isFront: true },
    { x: -0.96, z: -1.12, isFront: false },
    { x: 0.96, z: -1.12, isFront: false },
  ];

  const wheels: SnowplowTruckRig['wheels'] = [];
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.36, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const chainGeo = new THREE.TorusGeometry(0.42, 0.035, 6, 14);
  chainGeo.rotateY(Math.PI / 2);

  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, 0.42, wp.z);

    const spinMesh = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, accentMaterial);
    const chain = new THREE.Mesh(chainGeo, chromeMat);
    spinMesh.add(tire, hub, chain);

    pivot.add(spinMesh);
    root.add(pivot);
    wheels.push({ pivot, spinMesh, isFront: wp.isFront });
  }

  // 9. Front Hydraulic Curved Steel Snowplow Blade
  const plowGroup = new THREE.Group();
  plowGroup.position.set(0, 0.14, 1.98);
  bodyGroup.add(plowGroup);

  // Hydraulic A-frame arms
  const armGeo = new THREE.BoxGeometry(0.14, 0.14, 0.72);
  const armL = new THREE.Mesh(armGeo, chassisMat);
  armL.position.set(-0.46, 0.32, 0.1);
  armL.rotation.y = 0.2;
  const armR = new THREE.Mesh(armGeo, chassisMat);
  armR.position.set(0.46, 0.32, 0.1);
  armR.rotation.y = -0.2;
  plowGroup.add(armL, armR);

  // Main curved steel blade (ExtrudeGeometry C-profile)
  const bladeCurve = new THREE.Shape();
  bladeCurve.moveTo(0, 0);
  bladeCurve.lineTo(0.24, 0);
  bladeCurve.quadraticCurveTo(0.08, 0.46, 0.26, 0.88);
  bladeCurve.lineTo(0.06, 0.92);
  bladeCurve.quadraticCurveTo(-0.12, 0.46, 0, 0);
  bladeCurve.closePath();

  const mainBladeGeo = new THREE.ExtrudeGeometry(bladeCurve, {
    steps: 1,
    depth: 2.5,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  mainBladeGeo.rotateY(-Math.PI / 2);
  mainBladeGeo.translate(1.25, 0, 0.36);

  const plowBladeMesh = new THREE.Mesh(mainBladeGeo, bladeMaterial);
  plowBladeMesh.castShadow = true;
  plowBladeMesh.receiveShadow = true;
  plowGroup.add(plowBladeMesh);

  // Angled side wings that expand visually with Blade Width upgrades
  const wingGeo = new THREE.BoxGeometry(0.65, 0.84, 0.14);
  const plowWingLeft = new THREE.Mesh(wingGeo, accentMaterial);
  plowWingLeft.position.set(-1.35, 0.44, 0.34);
  plowWingLeft.rotation.y = 0.38;
  plowWingLeft.castShadow = true;

  const plowWingRight = new THREE.Mesh(wingGeo, accentMaterial);
  plowWingRight.position.set(1.35, 0.44, 0.34);
  plowWingRight.rotation.y = -0.38;
  plowWingRight.castShadow = true;

  plowGroup.add(plowWingLeft, plowWingRight);

  // Scraper edge strip along bottom of blade
  const scraperStrip = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.1, 0.12), chassisMat);
  scraperStrip.position.set(0, 0.04, 0.44);
  plowGroup.add(scraperStrip);

  const setPaint = (id: PaintStyleId) => {
    const style = PAINT_STYLES.find((s) => s.id === id) ?? PAINT_STYLES[0];
    bodyMaterial.color.set(style.bodyColor);
    accentMaterial.color.set(style.accentColor);
    bladeMaterial.color.set(style.bladeColor);
  };

  const setBladeLevel = (level: number) => {
    // Level 1..5 visibly widens the blade and wings
    const widthScale = 1 + (level - 1) * 0.2;
    plowBladeMesh.scale.set(widthScale, 1 + (level - 1) * 0.04, 1);
    scraperStrip.scale.set(widthScale, 1, 1);
    const wingOffset = 1.35 * widthScale;
    plowWingLeft.position.x = -wingOffset;
    plowWingRight.position.x = wingOffset;
    plowWingLeft.scale.set(1 + (level - 1) * 0.12, 1 + (level - 1) * 0.05, 1);
    plowWingRight.scale.set(1 + (level - 1) * 0.12, 1 + (level - 1) * 0.05, 1);
  };

  const setSpreaderLevel = (level: number) => {
    const s = 1 + (level - 1) * 0.14;
    spreaderDisc.scale.set(s, 1, s);
  };

  return {
    root,
    bodyGroup,
    plowGroup,
    plowBladeMesh,
    plowWingLeft,
    plowWingRight,
    beaconGroup,
    spreaderDisc,
    wheels,
    headlightGlowLeft,
    headlightGlowRight,
    exhaustTipWorld: new THREE.Vector3(),
    exhaustTipLocal,
    bodyMaterial,
    accentMaterial,
    bladeMaterial,
    setPaint,
    setBladeLevel,
    setSpreaderLevel,
  };
}
