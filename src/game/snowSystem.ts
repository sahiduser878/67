import * as THREE from 'three';
import { TOWN_CABINS, isPointOnRoad } from './townData';

export interface SnowCell {
  index: number;
  x: number;
  z: number;
  baseScale: number;
  isDeep: boolean;
  cleared: boolean;
  shrinkT: number; // 1 -> 0 animate out when plowed
  cabinId: string | null;
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

export class SnowSystem {
  public readonly group = new THREE.Group();
  public cells: SnowCell[] = [];
  public totalCount = 0;
  public clearedCount = 0;

  private moundMesh: THREE.InstancedMesh;
  private spatialBuckets = new Map<string, number[]>();
  private readonly bucketSize = 3.0;

  // Pooled burst snow particles (flying chunks + drift spray + golden sparkles)
  private readonly maxParticles = 420;
  private particles: BurstParticle[] = [];
  private particleInst: THREE.InstancedMesh;
  private particleCursor = 0;

  // Ambient falling snowflakes
  private snowPoints: THREE.Points;
  private snowPositions: Float32Array;
  private readonly snowFlakeCount = 700;

  // Cabin driveway tracking
  private cabinTotals = new Map<string, number>();
  private cabinCleared = new Map<string, number>();
  private cabinCompletedSet = new Set<string>();

  constructor(snowflakeTex: THREE.Texture) {
    // Sculpted low-poly snow mound geometry (bottom-center pivot)
    const moundGeo = new THREE.SphereGeometry(0.95, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.56);
    moundGeo.scale(1.15, 0.52, 1.05);
    const moundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.02,
      flatShading: true,
    });

    // Pre-generate cell grid positions along all roads
    const tempCells: Array<{ x: number; z: number; rot: number; scale: number; cabinId: string | null }> = [];
    const spacing = 2.05;
    for (let wz = -46; wz <= 46; wz += spacing) {
      for (let wx = -46; wx <= 46; wx += spacing) {
        const jx = wx + (Math.random() - 0.5) * 0.75;
        const jz = wz + (Math.random() - 0.5) * 0.75;
        if (!isPointOnRoad(jx, jz, -0.35)) continue;

        let cabinId: string | null = null;
        for (const c of TOWN_CABINS) {
          if (Math.hypot(jx - c.drivewayX, jz - c.drivewayZ) <= c.drivewayRadius + 0.3) {
            cabinId = c.id;
            break;
          }
        }

        tempCells.push({
          x: jx,
          z: jz,
          rot: Math.random() * Math.PI * 2,
          scale: 0.78 + Math.random() * 0.35,
          cabinId,
        });
      }
    }

    this.totalCount = tempCells.length;
    this.moundMesh = new THREE.InstancedMesh(moundGeo, moundMat, this.totalCount);
    this.moundMesh.castShadow = false;
    this.moundMesh.receiveShadow = true;
    this.moundMesh.frustumCulled = false;

    const normalSnow = new THREE.Color('#f4f9ff');
    for (let i = 0; i < this.totalCount; i++) {
      const tc = tempCells[i];
      const cell: SnowCell = {
        index: i,
        x: tc.x,
        z: tc.z,
        baseScale: tc.scale,
        isDeep: false,
        cleared: false,
        shrinkT: 1,
        cabinId: tc.cabinId,
      };
      this.cells.push(cell);

      const key = this.bucketKey(tc.x, tc.z);
      const list = this.spatialBuckets.get(key);
      if (list) list.push(i);
      else this.spatialBuckets.set(key, [i]);

      _euler.set(0, tc.rot, 0);
      _quat.setFromEuler(_euler);
      _pos.set(tc.x, 0.04, tc.z);
      _scale.setScalar(tc.scale);
      _mat4.compose(_pos, _quat, _scale);
      this.moundMesh.setMatrixAt(i, _mat4);
      this.moundMesh.setColorAt(i, normalSnow);
    }
    this.moundMesh.instanceMatrix.needsUpdate = true;
    if (this.moundMesh.instanceColor) this.moundMesh.instanceColor.needsUpdate = true;
    this.moundMesh.computeBoundingSphere();
    this.group.add(this.moundMesh);

    // Pooled 3D snow chunk particles
    const pGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
      flatShading: true,
    });
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleInst.frustumCulled = false;
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color(0xffffff),
      });
      _pos.set(0, -50, 0);
      _quat.identity();
      _scale.setScalar(0.001);
      _mat4.compose(_pos, _quat, _scale);
      this.particleInst.setMatrixAt(i, _mat4);
      this.particleInst.setColorAt(i, white);
    }
    this.particleInst.instanceMatrix.needsUpdate = true;
    if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
    this.group.add(this.particleInst);

    // Ambient falling snow particles
    const sGeo = new THREE.BufferGeometry();
    this.snowPositions = new Float32Array(this.snowFlakeCount * 3);
    for (let i = 0; i < this.snowFlakeCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 115;
      this.snowPositions[i * 3 + 1] = Math.random() * 28;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 115;
    }
    sGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const sMat = new THREE.PointsMaterial({
      size: 0.72,
      map: snowflakeTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      color: 0xffffff,
    });
    this.snowPoints = new THREE.Points(sGeo, sMat);
    this.group.add(this.snowPoints);

    this.resetForWave(1);
  }

  private bucketKey(x: number, z: number): string {
    return `${Math.floor(x / this.bucketSize)},${Math.floor(z / this.bucketSize)}`;
  }

  public resetForWave(wave: number): void {
    this.clearedCount = 0;
    this.cabinTotals.clear();
    this.cabinCleared.clear();
    this.cabinCompletedSet.clear();

    const deepChance = Math.min(0.42, 0.14 + (wave - 1) * 0.06);
    const normalCol = new THREE.Color('#f4f9ff');
    const deepCol = new THREE.Color('#bae6fd');
    const cabinCol = new THREE.Color('#fef9c3');

    for (const cell of this.cells) {
      cell.cleared = false;
      cell.shrinkT = 1;
      cell.isDeep = !cell.cabinId && Math.random() < deepChance;

      if (cell.cabinId) {
        this.cabinTotals.set(cell.cabinId, (this.cabinTotals.get(cell.cabinId) ?? 0) + 1);
      }

      const heightMult = cell.isDeep ? 1.55 : 1.0;
      const xzMult = cell.isDeep ? 1.18 : 1.0;

      _euler.set(0, (cell.index * 1.37) % (Math.PI * 2), 0);
      _quat.setFromEuler(_euler);
      _pos.set(cell.x, 0.04, cell.z);
      _scale.set(cell.baseScale * xzMult, cell.baseScale * heightMult, cell.baseScale * xzMult);
      _mat4.compose(_pos, _quat, _scale);
      this.moundMesh.setMatrixAt(cell.index, _mat4);
      this.moundMesh.setColorAt(
        cell.index,
        cell.cabinId ? cabinCol : cell.isDeep ? deepCol : normalCol
      );
    }

    this.moundMesh.instanceMatrix.needsUpdate = true;
    if (this.moundMesh.instanceColor) this.moundMesh.instanceColor.needsUpdate = true;
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size = 1,
    hexColor = 0xffffff,
    maxLife = 0.55
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;

    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.size = size;
    p.color.setHex(hexColor);
    this.particleInst.setColorAt(this.particleCursor === 0 ? this.maxParticles - 1 : this.particleCursor - 1, p.color);
    if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
  }

  public plowArea(
    px: number,
    pz: number,
    radius: number,
    truckFwdX: number,
    truckFwdZ: number,
    truckRightX: number,
    truckRightZ: number,
    truckSpeed: number
  ): { clearedNormal: number; clearedDeep: number; newlyClearedCabins: string[] } {
    let clearedNormal = 0;
    let clearedDeep = 0;
    const newlyClearedCabins: string[] = [];

    const minBx = Math.floor((px - radius - 1) / this.bucketSize);
    const maxBx = Math.floor((px + radius + 1) / this.bucketSize);
    const minBz = Math.floor((pz - radius - 1) / this.bucketSize);
    const maxBz = Math.floor((pz + radius + 1) / this.bucketSize);
    const rSq = radius * radius;

    for (let bz = minBz; bz <= maxBz; bz++) {
      for (let bx = minBx; bx <= maxBx; bx++) {
        const list = this.spatialBuckets.get(`${bx},${bz}`);
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const cell = this.cells[list[k]];
          if (cell.cleared) continue;

          const dx = cell.x - px;
          const dz = cell.z - pz;
          if (dx * dx + dz * dz <= rSq) {
            cell.cleared = true;
            this.clearedCount++;
            if (cell.isDeep) clearedDeep++;
            else clearedNormal++;

            // Spray snow chunks to the side of the blade
            const sideSign = dx * truckRightX + dz * truckRightZ >= 0 ? 1 : -1;
            const sprayCount = cell.isDeep ? 4 : 2;
            const colorHex = cell.cabinId ? 0xfef08a : cell.isDeep ? 0xbae6fd : 0xffffff;
            for (let s = 0; s < sprayCount; s++) {
              const outSpeed = 4.5 + Math.random() * 5.5 + Math.abs(truckSpeed) * 0.22;
              this.spawnBurst(
                cell.x,
                0.35,
                cell.z,
                truckRightX * sideSign * outSpeed + truckFwdX * (Math.random() * 2.5) + (Math.random() - 0.5) * 2.0,
                3.2 + Math.random() * 3.8,
                truckRightZ * sideSign * outSpeed + truckFwdZ * (Math.random() * 2.5) + (Math.random() - 0.5) * 2.0,
                cell.isDeep ? 1.35 : 1.0,
                colorHex,
                0.45 + Math.random() * 0.25
              );
            }

            if (cell.cabinId && !this.cabinCompletedSet.has(cell.cabinId)) {
              const prev = this.cabinCleared.get(cell.cabinId) ?? 0;
              const next = prev + 1;
              this.cabinCleared.set(cell.cabinId, next);
              const total = this.cabinTotals.get(cell.cabinId) ?? 1;
              if (next >= Math.ceil(total * 0.85)) {
                this.cabinCompletedSet.add(cell.cabinId);
                newlyClearedCabins.push(cell.cabinId);
              }
            }
          }
        }
      }
    }

    return { clearedNormal, clearedDeep, newlyClearedCabins };
  }

  public update(dt: number, elapsed: number, stormIntensity = 1): void {
    // 1. Animate shrinking plowed snow mounds smoothly
    let moundsDirty = false;
    for (let i = 0; i < this.cells.length; i++) {
      const cell = this.cells[i];
      if (cell.cleared && cell.shrinkT > 0) {
        cell.shrinkT = Math.max(0, cell.shrinkT - dt * 8.5);
        moundsDirty = true;
        if (cell.shrinkT === 0) {
          _pos.set(cell.x, -5, cell.z);
          _quat.identity();
          _scale.setScalar(0.001);
          _mat4.compose(_pos, _quat, _scale);
        } else {
          const s = cell.baseScale * cell.shrinkT;
          _pos.set(cell.x, 0.04, cell.z);
          _quat.identity();
          _scale.set(s * 1.15, s * 1.3, s * 1.15);
          _mat4.compose(_pos, _quat, _scale);
        }
        this.moundMesh.setMatrixAt(i, _mat4);
      }
    }
    if (moundsDirty) {
      this.moundMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update pooled flying snow particles
    let particlesDirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      particlesDirty = true;

      p.life -= dt;
      if (p.life <= 0 || p.y < -0.5) {
        p.active = false;
        _pos.set(0, -50, 0);
        _quat.identity();
        _scale.setScalar(0.001);
        _mat4.compose(_pos, _quat, _scale);
        this.particleInst.setMatrixAt(i, _mat4);
        continue;
      }

      p.vy -= 16.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = p.life / p.maxLife;
      _pos.set(p.x, p.y, p.z);
      _euler.set(p.life * 6, p.life * 4, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(p.size * t);
      _mat4.compose(_pos, _quat, _scale);
      this.particleInst.setMatrixAt(i, _mat4);
    }
    if (particlesDirty) {
      this.particleInst.instanceMatrix.needsUpdate = true;
    }

    // 3. Ambient falling snowflakes
    const fallSpeed = 4.2 + stormIntensity * 1.2;
    const windX = Math.sin(elapsed * 0.45) * 1.8;
    for (let i = 0; i < this.snowFlakeCount; i++) {
      const idx = i * 3;
      this.snowPositions[idx] += (windX + Math.sin(elapsed + i) * 0.5) * dt;
      this.snowPositions[idx + 1] -= fallSpeed * dt;
      this.snowPositions[idx + 2] += Math.cos(elapsed * 0.6 + i) * 0.4 * dt;

      if (this.snowPositions[idx + 1] < 0) {
        this.snowPositions[idx] = (Math.random() - 0.5) * 115;
        this.snowPositions[idx + 1] = 24 + Math.random() * 6;
        this.snowPositions[idx + 2] = (Math.random() - 0.5) * 115;
      }
    }
    this.snowPoints.geometry.attributes.position.needsUpdate = true;
  }

  public getClearedPercent(): number {
    if (this.totalCount === 0) return 0;
    return Math.min(100, Math.round((this.clearedCount / this.totalCount) * 100));
  }

  public getCabinsClearedCount(): number {
    return this.cabinCompletedSet.size;
  }
}
