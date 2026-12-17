export interface RoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
}

export interface PlazaZone {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
}

export interface IcePatch {
  x: number;
  z: number;
  radius: number;
}

export interface CabinDef {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  roofColor: string;
  wallColor: string;
  drivewayX: number;
  drivewayZ: number;
  drivewayRadius: number;
  width: number;
  depth: number;
}

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
  kind: 'building' | 'tree' | 'rock' | 'lamp' | 'clocktower' | 'rail';
}

export const WORLD_PLAY_RADIUS = 52;

// Interconnected cozy mountain town road network
export const ROAD_SEGMENTS: RoadSegment[] = [
  // Outer Town Loop
  { x1: -32, z1: -28, x2: 32, z2: -28, width: 9.2 }, // North Alpine Way
  { x1: 32, z1: -28, x2: 32, z2: 28, width: 9.2 },  // East Timber Road
  { x1: 32, z1: 28, x2: -32, z2: 28, width: 9.2 },  // South Hearth Ave
  { x1: -32, z1: 28, x2: -32, z2: -28, width: 9.2 }, // West Pine Pass

  // Cross-town Main Streets intersecting Central Plaza
  { x1: -32, z1: 0, x2: 32, z2: 0, width: 9.6 },   // Main Cross Street (crosses creek bridge)
  { x1: 0, z1: -28, x2: 0, z2: 28, width: 9.6 },   // Clocktower Boulevard

  // Cozy Side Cul-de-sacs & Scenic Overlook Spurs
  { x1: -32, z1: -14, x2: -43, z2: -14, width: 7.4 }, // Maple Bakery Spur
  { x1: 32, z1: -14, x2: 43, z2: -14, width: 7.4 },   // Summit Lodge Spur
  { x1: -16, z1: 28, x2: -16, z2: 39, width: 7.4 },   // Frosty Mug Alley
  { x1: 16, z1: 28, x2: 16, z2: 39, width: 7.4 },     // Pinecone Post Spur
];

// Central Town Plaza (with center clocktower planter island)
export const TOWN_PLAZA: PlazaZone = {
  cx: 0,
  cz: 0,
  halfW: 11.5,
  halfD: 11.5,
};

// Clocktower center island (non-drivable inner plinth)
export const CLOCKTOWER_ISLAND = {
  x: 0,
  z: 0,
  radius: 3.3,
};

// Frozen creek running diagonally / vertically through the east-west corridor around x = -17
export const CREEK_X = -17;

// Slick ice patches for fun high-speed drifts!
export const ICE_PATCHES: IcePatch[] = [
  { x: 32, z: -20, radius: 4.5 },
  { x: -32, z: 18, radius: 4.5 },
  { x: 14, z: -28, radius: 4.2 },
  { x: -8, z: 28, radius: 4.2 },
  { x: 7.5, z: 7.5, radius: 3.8 },
];

// 6 Cozy Town Cabins & Shops whose driveways give bonus rewards when cleared
export const TOWN_CABINS: CabinDef[] = [
  {
    id: 'bakery',
    name: 'Maple Crust Bakery',
    x: -44,
    z: -21,
    rotY: 0,
    roofColor: '#991b1b',
    wallColor: '#fef3c7',
    drivewayX: -41,
    drivewayZ: -14,
    drivewayRadius: 4.2,
    width: 6.4,
    depth: 5.4,
  },
  {
    id: 'lodge',
    name: 'Summit Hearth Inn',
    x: 44,
    z: -21,
    rotY: 0,
    roofColor: '#1e3a5f',
    wallColor: '#fde68a',
    drivewayX: 41,
    drivewayZ: -14,
    drivewayRadius: 4.2,
    width: 7.0,
    depth: 5.6,
  },
  {
    id: 'cafe',
    name: 'Frosty Mug Cafe',
    x: -23,
    z: 41,
    rotY: Math.PI / 2,
    roofColor: '#065f46',
    wallColor: '#fed7aa',
    drivewayX: -16,
    drivewayZ: 37,
    drivewayRadius: 4.2,
    width: 6.0,
    depth: 5.2,
  },
  {
    id: 'post',
    name: 'Pinecone Post Office',
    x: 23,
    z: 41,
    rotY: -Math.PI / 2,
    roofColor: '#7c2d12',
    wallColor: '#e0f2fe',
    drivewayX: 16,
    drivewayZ: 37,
    drivewayRadius: 4.2,
    width: 6.2,
    depth: 5.2,
  },
  {
    id: 'outfitters',
    name: 'Alpine Gear Outfitters',
    x: -10,
    z: -38,
    rotY: 0,
    roofColor: '#3f6212',
    wallColor: '#fef9c3',
    drivewayX: -10,
    drivewayZ: -31,
    drivewayRadius: 4.4,
    width: 6.6,
    depth: 5.2,
  },
  {
    id: 'chalet',
    name: 'Starlight Chalet',
    x: 15,
    z: -38,
    rotY: 0,
    roofColor: '#7f1d1d',
    wallColor: '#ffedd5',
    drivewayX: 15,
    drivewayZ: -31,
    drivewayRadius: 4.4,
    width: 6.4,
    depth: 5.2,
  },
];

// Decorative background cabins inside town blocks (safe off-road spots)
export const EXTRA_VILLAGE_CABINS: Array<{
  x: number;
  z: number;
  rotY: number;
  roofColor: string;
  wallColor: string;
  width: number;
  depth: number;
}> = [
  { x: 16, z: 16, rotY: -Math.PI * 0.75, roofColor: '#1e40af', wallColor: '#fef3c7', width: 5.6, depth: 4.8 },
  { x: -10, z: -15, rotY: Math.PI * 0.25, roofColor: '#991b1b', wallColor: '#fed7aa', width: 5.4, depth: 4.8 },
  { x: 17, z: -14, rotY: -Math.PI * 0.25, roofColor: '#065f46', wallColor: '#fef9c3', width: 5.6, depth: 4.8 },
  { x: -42, z: 14, rotY: Math.PI / 2, roofColor: '#7c2d12', wallColor: '#ffedd5', width: 5.8, depth: 4.8 },
  { x: 42, z: 14, rotY: -Math.PI / 2, roofColor: '#3730a3', wallColor: '#fef3c7', width: 5.8, depth: 4.8 },
];

function distPointToSegmentSq(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return (px - x1) * (px - x1) + (pz - z1) * (pz - z1);
  let t = ((px - x1) * dx + (pz - z1) * dz) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = x1 + t * dx;
  const projZ = z1 + t * dz;
  return (px - projX) * (px - projX) + (pz - projZ) * (pz - projZ);
}

export function isPointOnRoad(x: number, z: number, margin = 0): boolean {
  // Exclude central clocktower island
  const dClock = Math.hypot(x - CLOCKTOWER_ISLAND.x, z - CLOCKTOWER_ISLAND.z);
  if (dClock < CLOCKTOWER_ISLAND.radius + 0.5) {
    return false;
  }

  // Plaza check
  if (
    Math.abs(x - TOWN_PLAZA.cx) <= TOWN_PLAZA.halfW + margin &&
    Math.abs(z - TOWN_PLAZA.cz) <= TOWN_PLAZA.halfD + margin
  ) {
    return true;
  }

  // Segments check
  for (const seg of ROAD_SEGMENTS) {
    const halfW = seg.width * 0.5 + margin;
    if (distPointToSegmentSq(x, z, seg.x1, seg.z1, seg.x2, seg.z2) <= halfW * halfW) {
      return true;
    }
  }

  // Cabin driveways check
  for (const c of TOWN_CABINS) {
    const r = c.drivewayRadius + margin;
    const dx = x - c.drivewayX;
    const dz = z - c.drivewayZ;
    if (dx * dx + dz * dz <= r * r) {
      return true;
    }
  }

  return false;
}

export function isPointOnIce(x: number, z: number): boolean {
  for (const patch of ICE_PATCHES) {
    const dx = x - patch.x;
    const dz = z - patch.z;
    if (dx * dx + dz * dz <= patch.radius * patch.radius) {
      return true;
    }
  }
  return false;
}

export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist < 46) return 0;
  // Smoothly rising rolling alpine snow hills outside the town perimeter
  const t = Math.min(1, (dist - 46) / 36);
  const hill =
    t * t * 14 +
    Math.sin(x * 0.08) * Math.cos(z * 0.08) * t * 3.5 +
    Math.sin(x * 0.16 + 1.2) * t * 1.4;
  return Math.max(0, hill);
}
