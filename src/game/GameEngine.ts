import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { SnowSystem } from './snowSystem';
import { createProceduralTextures, disposeProceduralTextures, ProceduralTextureSet } from './textures';
import { TOWN_CABINS, WORLD_PLAY_RADIUS, isPointOnIce, isPointOnRoad } from './townData';
import { createSnowplowTruck, SnowplowTruckRig } from './truckModel';
import {
  DEFAULT_SAVE,
  GamePhase,
  HudSnapshot,
  PAINT_STYLES,
  PaintStyleId,
  SaveData,
  UPGRADE_DEFS,
  UpgradeLevels,
  getUpgradeCost,
  loadSaveData,
  persistSaveData,
} from './types';
import { createTownWorld, TownWorld } from './world';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private keyLight: THREE.DirectionalLight;
  private isSoftwareGl: boolean;

  private textures: ProceduralTextureSet;
  private world: TownWorld;
  private snow: SnowSystem;
  private truck: SnowplowTruckRig;
  public readonly audio: SoundEngine;

  private save: SaveData;
  private phase: GamePhase = 'title';
  private waveCompletedThisRound = false;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  // Loop & timing
  private frameId = 0;
  private lastTimeMs = 0;
  private elapsed = 0;
  private hitstopTimer = 0;
  private hudSyncTimer = 0;
  private disposed = false;

  // Input state
  private heldKeys = new Set<string>();
  private prevSpaceHeld = false;

  // Truck physics state
  private pos = new THREE.Vector3(0, 0, 12);
  private vel = new THREE.Vector3(0, 0, 0);
  private yaw = Math.PI; // facing north toward town plaza
  private steerVisual = 0;
  private wheelSpin = 0;
  private bodyPitch = 0;
  private bodyRoll = 0;
  private plowBounce = 0;

  // Drift & boost state
  private isDrifting = false;
  private driftMultiplier = 1;
  private driftCharge = 0; // 0..1 continuous charge towards next tier
  private driftBankCoins = 0;
  private driftDecayTimer = 0;
  private boostTimer = 0;
  private exhaustTimer = 0;
  private chimneyTimer = 0;

  // Camera state (isometric follow + smooth shake)
  private camFocus = new THREE.Vector3(0, 0, 12);
  private camZoom = 1.0;
  private shakeIntensity = 0;
  private orthoHalfHeight = 17.5;

  // UI Banner
  private bannerCounter = 0;
  private activeBanner: { text: string; subtext?: string; id: number } | null = null;
  private bannerTimer = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.save = loadSaveData();
    this.audio = new SoundEngine(this.save.muted);

    // 1. Detect software WebGL per Three.js skill
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    // 3. Scene, Atmospheric Horizon Fog & Studio RoomEnvironment
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#cfe3f5');
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2('#cfe3f5', 0.0085);
    this.scene = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 4. Isometric Orthographic Camera
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    const camera = new THREE.OrthographicCamera(
      -this.orthoHalfHeight * aspect,
      this.orthoHalfHeight * aspect,
      this.orthoHalfHeight,
      -this.orthoHalfHeight,
      0.5,
      220
    );
    camera.position.set(36, 33, 36);
    camera.lookAt(0, 0, 0);
    this.camera = camera;

    // 5. Warm Alpine Sunset Key Light + Cool Hemisphere Fill
    const hemi = new THREE.HemisphereLight(0xa5d8ff, 0x475569, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe0b2, 1.85);
    keyLight.position.set(28, 42, 22);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 110;
    const d = 34;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);
    scene.add(keyLight.target);
    this.keyLight = keyLight;

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rimLight.position.set(-28, 18, -26);
    scene.add(rimLight);

    // 6. Build Textures, World, Snow, and Composite Truck
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.world = createTownWorld(this.textures);
    scene.add(this.world.group);

    this.snow = new SnowSystem(this.textures.snowflakeSprite);
    scene.add(this.snow.group);
    this.snow.resetForWave(this.save.wave);

    this.truck = createSnowplowTruck(this.textures.contactShadow);
    this.truck.setPaint(this.save.selectedPaint);
    this.truck.setBladeLevel(this.save.upgrades.bladeWidth);
    this.truck.setSpreaderLevel(this.save.upgrades.spreader);
    this.truck.root.position.copy(this.pos);
    this.truck.root.rotation.y = this.yaw;
    scene.add(this.truck.root);

    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Bind events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    this.emitHud();
    this.lastTimeMs = performance.now();
    this.startLoop();
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;
    const zoom = this.camZoom;
    this.camera.left = (-this.orthoHalfHeight * aspect) / zoom;
    this.camera.right = (this.orthoHalfHeight * aspect) / zoom;
    this.camera.top = this.orthoHalfHeight / zoom;
    this.camera.bottom = -this.orthoHalfHeight / zoom;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    this.heldKeys.add(code);

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    this.audio.unlock();

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'Escape') {
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused' || this.phase === 'shop') this.setPhase('playing');
      return;
    }

    if (code === 'KeyE' || code === 'Tab') {
      e.preventDefault();
      if (this.phase === 'playing') this.setPhase('shop');
      else if (this.phase === 'shop') this.setPhase('playing');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  public startGame(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.setPhase('playing');
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    this.heldKeys.clear();
    if (next !== 'playing') {
      this.audio.updateContinuous(0.016, false, 0, false, false);
    }
    this.emitHud();
  }

  public toggleMute(): void {
    const nextMuted = !this.save.muted;
    this.save.muted = nextMuted;
    this.audio.setMuted(nextMuted);
    persistSaveData(this.save);
    this.emitHud();
  }

  public startNextWave(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.save.wave += 1;
    this.waveCompletedThisRound = false;
    persistSaveData(this.save);

    this.world.resetRoadSnowMask();
    this.world.cabins.forEach((c) => {
      c.cleared = false;
      c.markerBeacon.visible = true;
      c.markerBeacon.scale.setScalar(1);
    });
    this.snow.resetForWave(this.save.wave);

    this.showBanner(`Storm Wave ${this.save.wave}!`, 'Fresh alpine drifts have blanketed Pinehollow');
    this.setPhase('playing');
  }

  public buyUpgrade(key: keyof UpgradeLevels): boolean {
    this.audio.unlock();
    const def = UPGRADE_DEFS.find((d) => d.key === key);
    if (!def) return false;
    const lvl = this.save.upgrades[key];
    if (lvl >= def.maxLevel) return false;
    const cost = getUpgradeCost(def, lvl);
    if (this.save.coins < cost) return false;

    this.save.coins -= cost;
    this.save.upgrades[key] = lvl + 1;
    persistSaveData(this.save);

    this.truck.setBladeLevel(this.save.upgrades.bladeWidth);
    this.truck.setSpreaderLevel(this.save.upgrades.spreader);
    this.audio.playUpgrade();
    this.emitHud();
    return true;
  }

  public selectOrBuyPaint(id: PaintStyleId): boolean {
    this.audio.unlock();
    const style = PAINT_STYLES.find((s) => s.id === id);
    if (!style) return false;

    if (!this.save.unlockedPaints.includes(id)) {
      if (this.save.coins < style.cost) return false;
      this.save.coins -= style.cost;
      this.save.unlockedPaints.push(id);
      this.audio.playUpgrade();
    } else {
      this.audio.playUiClick();
    }

    this.save.selectedPaint = id;
    this.truck.setPaint(id);
    persistSaveData(this.save);
    this.emitHud();
    return true;
  }

  public resetProgress(): void {
    this.save = structuredClone(DEFAULT_SAVE);
    this.audio.setMuted(this.save.muted);
    persistSaveData(this.save);
    this.truck.setPaint(this.save.selectedPaint);
    this.truck.setBladeLevel(1);
    this.truck.setSpreaderLevel(1);
    this.pos.set(0, 0, 12);
    this.vel.set(0, 0, 0);
    this.yaw = Math.PI;
    this.waveCompletedThisRound = false;
    this.world.resetRoadSnowMask();
    this.world.cabins.forEach((c) => {
      c.cleared = false;
      c.markerBeacon.visible = true;
      c.markerBeacon.scale.setScalar(1);
    });
    this.snow.resetForWave(1);
    this.setPhase('playing');
  }

  public getSaveSnapshot(): SaveData {
    return {
      ...this.save,
      upgrades: { ...this.save.upgrades },
      unlockedPaints: [...this.save.unlockedPaints],
    };
  }

  private showBanner(text: string, subtext?: string): void {
    this.bannerCounter++;
    this.activeBanner = { text, subtext, id: this.bannerCounter };
    this.bannerTimer = 3.2;
    this.emitHud();
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const nowMs = performance.now();
      const rawDt = (nowMs - this.lastTimeMs) / 1000;
      this.lastTimeMs = nowMs;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.activeBanner = null;
        this.emitHud();
      }
    }

    // Chimney cozy smoke puffs
    this.chimneyTimer += dt;
    if (this.chimneyTimer > 0.22) {
      this.chimneyTimer = 0;
      const c = this.world.cabins[Math.floor(Math.random() * this.world.cabins.length)];
      if (c) {
        this.snow.spawnBurst(
          c.chimneyTip.x + (Math.random() - 0.5) * 0.2,
          c.chimneyTip.y,
          c.chimneyTip.z + (Math.random() - 0.5) * 0.2,
          0.4 + Math.random() * 0.4,
          2.2 + Math.random() * 0.8,
          0.2,
          0.85,
          0xe2e8f0,
          1.25
        );
      }
    }

    this.world.update(this.elapsed, dt);
    this.snow.update(dt, this.elapsed, 1 + (this.save.wave - 1) * 0.25);

    if (this.phase === 'title') {
      // Gentle atmospheric isometric town flyover on Title Screen
      const orbitAngle = this.elapsed * 0.14;
      const centerX = Math.sin(orbitAngle) * 14;
      const centerZ = Math.cos(orbitAngle) * 14;
      this.camFocus.lerp(_vec3A.set(centerX, 0, centerZ), 1 - Math.exp(-3 * dt));
      this.camera.position.set(this.camFocus.x + 36, 33, this.camFocus.z + 36);
      this.camera.lookAt(this.camFocus);
      this.keyLight.position.set(this.camFocus.x + 28, 42, this.camFocus.z + 22);
      this.keyLight.target.position.copy(this.camFocus);
      this.truck.beaconGroup.rotation.y += dt * 7.5;
      return;
    }

    if (this.phase !== 'playing') {
      this.truck.beaconGroup.rotation.y += dt * 4;
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.stepDrivingAndPlowing(dt);
    this.stepCamera(dt);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private stepDrivingAndPlowing(dt: number): void {
    const up = this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp');
    const down = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown');
    const left = this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft');
    const right = this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight');
    const spaceHeld = this.heldKeys.has('Space');

    const engineLvl = this.save.upgrades.engine;
    const tiresLvl = this.save.upgrades.tires;
    const bladeLvl = this.save.upgrades.bladeWidth;
    const spreaderLvl = this.save.upgrades.spreader;

    const maxSpeed = 16.5 + (engineLvl - 1) * 2.4 + (this.boostTimer > 0 ? 7.5 : 0);
    const accelForce = 26 + (engineLvl - 1) * 4.5 + (this.boostTimer > 0 ? 18 : 0);
    const reverseForce = 18;
    const turnRateBase = 2.65 + (tiresLvl - 1) * 0.22;

    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
    }

    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let forwardSpeed = this.vel.x * fwdX + this.vel.z * fwdZ;
    let lateralSpeed = this.vel.x * rightX + this.vel.z * rightZ;

    // Acceleration / Braking
    if (up) {
      forwardSpeed += accelForce * dt;
    } else if (down) {
      if (forwardSpeed > 1.0) {
        forwardSpeed -= 34 * dt; // crisp braking
      } else {
        forwardSpeed -= reverseForce * dt;
      }
    }

    // Off-road deep snow slight drag unless boosted
    const onRoad = isPointOnRoad(this.pos.x, this.pos.z, 0.8);
    const onIce = isPointOnIce(this.pos.x, this.pos.z);

    if (!onRoad && this.boostTimer <= 0) {
      forwardSpeed *= Math.exp(-1.5 * dt);
    }

    // Steering input
    const steerInput = (left ? 1 : 0) - (right ? 1 : 0);
    this.steerVisual = THREE.MathUtils.damp(this.steerVisual, steerInput * 0.45, 14, dt);

    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 6.5);
    const reverseSign = forwardSpeed >= -0.4 ? 1 : -1;

    // Drift detection (handbrake Space or sliding on ice at speed)
    const wantsDrift = (spaceHeld && Math.abs(forwardSpeed) > 5.5 && Math.abs(steerInput) > 0) || (onIce && Math.abs(lateralSpeed) > 2.2);
    const driftTurnBoost = wantsDrift ? 1.38 : 1.0;

    if (Math.abs(steerInput) > 0 && speedFactor > 0.05) {
      this.yaw += steerInput * turnRateBase * driftTurnBoost * speedFactor * reverseSign * dt;
    }

    // Recompute basis after yaw update
    const nFwdX = Math.sin(this.yaw);
    const nFwdZ = Math.cos(this.yaw);
    const nRightX = Math.cos(this.yaw);
    const nRightZ = -Math.sin(this.yaw);

    // Grip vs Drift lateral friction
    const lateralGrip = wantsDrift ? (1.9 + (tiresLvl - 1) * 0.15) : onIce ? 2.4 : (7.8 + (tiresLvl - 1) * 0.7);
    lateralSpeed *= Math.exp(-lateralGrip * dt);

    // Forward rolling drag
    const forwardDrag = up || down ? 0.55 : 2.1;
    forwardSpeed *= Math.exp(-forwardDrag * dt);
    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -10, maxSpeed);

    // Reconstruct world velocity
    this.vel.x = nFwdX * forwardSpeed + nRightX * lateralSpeed;
    this.vel.z = nFwdZ * forwardSpeed + nRightZ * lateralSpeed;

    // Integrate position & handle collisions
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // Keep within alpine town perimeter
    const distFromCenter = Math.hypot(this.pos.x, this.pos.z);
    if (distFromCenter > WORLD_PLAY_RADIUS) {
      const nx = this.pos.x / distFromCenter;
      const nz = this.pos.z / distFromCenter;
      this.pos.x = nx * WORLD_PLAY_RADIUS;
      this.pos.z = nz * WORLD_PLAY_RADIUS;
      const dot = this.vel.x * nx + this.vel.z * nz;
      if (dot > 0) {
        this.vel.x -= dot * nx * 1.4;
        this.vel.z -= dot * nz * 1.4;
      }
    }

    // Colliders (cabins, trees, clocktower, rocks, lamps)
    const truckRadius = 1.65;
    for (const col of this.world.colliders) {
      const dx = this.pos.x - col.x;
      const dz = this.pos.z - col.z;
      const minDist = truckRadius + col.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        this.pos.x = col.x + nx * minDist;
        this.pos.z = col.z + nz * minDist;

        const impactSpeed = -(this.vel.x * nx + this.vel.z * nz);
        if (impactSpeed > 0) {
          this.vel.x += nx * impactSpeed * 1.32;
          this.vel.z += nz * impactSpeed * 1.32;
          if (impactSpeed > 5.5) {
            this.shakeIntensity = Math.min(0.65, impactSpeed * 0.032);
            this.audio.playBump(Math.min(1, impactSpeed / 16));
            if (impactSpeed > 11.5) {
              this.hitstopTimer = 0.035;
            }
          }
        }
      }
    }

    // Drift Combo Logic
    const slipSpeed = Math.abs(lateralSpeed);
    const totalSpeed = this.vel.length();
    const activelyDrifting = (wantsDrift || slipSpeed > 3.2) && totalSpeed > 5.0;

    if (activelyDrifting) {
      this.isDrifting = true;
      this.driftDecayTimer = 1.15;
      const chargeRate = (0.52 + (tiresLvl - 1) * 0.1) * (onIce ? 1.35 : 1.0);
      this.driftCharge += chargeRate * dt;
      if (this.driftCharge >= 1.0 && this.driftMultiplier < 5) {
        this.driftCharge -= 1.0;
        this.driftMultiplier += 1;
        this.audio.playDriftTierUp(this.driftMultiplier);
        if (this.driftMultiplier > this.save.bestCombo) {
          this.save.bestCombo = this.driftMultiplier;
          persistSaveData(this.save);
        }
      } else if (this.driftMultiplier >= 5) {
        this.driftCharge = 1.0;
      }

      // Rear tire snow roostertail spray while drifting
      if (Math.random() < 0.75) {
        this.snow.spawnBurst(
          this.pos.x - nFwdX * 1.2 + (Math.random() - 0.5) * 1.5,
          0.25,
          this.pos.z - nFwdZ * 1.2 + (Math.random() - 0.5) * 1.5,
          -this.vel.x * 0.25 + (Math.random() - 0.5) * 3.0,
          2.0 + Math.random() * 2.2,
          -this.vel.z * 0.25 + (Math.random() - 0.5) * 3.0,
          0.9,
          onIce ? 0xbae6fd : 0xffffff,
          0.35
        );
      }
    } else {
      // Check Drift Release Turbo Boost!
      if (this.prevSpaceHeld && !spaceHeld && this.isDrifting && this.driftMultiplier >= 2) {
        this.boostTimer = 0.85 + this.driftMultiplier * 0.18;
        this.vel.x += nFwdX * (6.5 + this.driftMultiplier * 1.2);
        this.vel.z += nFwdZ * (6.5 + this.driftMultiplier * 1.2);
        this.audio.playBoostPop();
      }

      if (this.driftDecayTimer > 0) {
        this.driftDecayTimer -= dt;
      } else if (this.isDrifting) {
        // Bank drift combo bonus
        if (this.driftBankCoins > 0) {
          this.save.coins += this.driftBankCoins;
          persistSaveData(this.save);
        }
        this.isDrifting = false;
        this.driftMultiplier = 1;
        this.driftCharge = 0;
        this.driftBankCoins = 0;
      }
    }
    this.prevSpaceHeld = spaceHeld;

    // Snow Plowing Sweep (Blade at front of truck + Salt Spreader trail behind)
    const bladeRadius = 1.9 + (bladeLvl - 1) * 0.44;
    const bladeX = this.pos.x + nFwdX * 2.35;
    const bladeZ = this.pos.z + nFwdZ * 2.35;

    this.world.carveSnowMaskAt(bladeX, bladeZ, bladeRadius * 1.05);
    const plowResult = this.snow.plowArea(
      bladeX,
      bladeZ,
      bladeRadius,
      nFwdX,
      nFwdZ,
      nRightX,
      nRightZ,
      forwardSpeed
    );

    let spreaderNormal = 0;
    let spreaderDeep = 0;
    let spreaderCabins: string[] = [];
    if (spreaderLvl >= 2 || totalSpeed > 3) {
      const spreaderRadius = 1.25 + (spreaderLvl - 1) * 0.36;
      const rearX = this.pos.x - nFwdX * 1.75;
      const rearZ = this.pos.z - nFwdZ * 1.75;
      this.world.carveSnowMaskAt(rearX, rearZ, spreaderRadius * 0.9);
      const spRes = this.snow.plowArea(
        rearX,
        rearZ,
        spreaderRadius,
        nFwdX,
        nFwdZ,
        nRightX,
        nRightZ,
        forwardSpeed
      );
      spreaderNormal = spRes.clearedNormal;
      spreaderDeep = spRes.clearedDeep;
      spreaderCabins = spRes.newlyClearedCabins;
    }

    const totalNormal = plowResult.clearedNormal + spreaderNormal;
    const totalDeep = plowResult.clearedDeep + spreaderDeep;
    const totalClearedNow = totalNormal + totalDeep;

    if (totalClearedNow > 0) {
      // Slight snow resistance on deep drifts
      if (totalDeep > 0 && this.boostTimer <= 0) {
        const resistance = Math.max(0.84, 1 - totalDeep * (0.045 / (1 + (engineLvl - 1) * 0.25)));
        this.vel.multiplyScalar(resistance);
      }

      const spreaderBonusMult = 1 + (spreaderLvl - 1) * 0.18;
      const baseEarned = (totalNormal * 10 + totalDeep * 26) * spreaderBonusMult;
      const earned = Math.round(baseEarned * this.driftMultiplier);

      this.save.coins += earned;
      this.save.totalSnowCleared += totalClearedNow;
      if (this.isDrifting) {
        this.driftBankCoins += Math.round(baseEarned * (this.driftMultiplier - 1));
      }

      this.plowBounce = Math.min(0.18, this.plowBounce + totalClearedNow * 0.035);
      this.audio.addSnowCrunch(Math.min(1, totalClearedNow * 0.3));
      this.audio.playCoinPlink(this.driftMultiplier);
      persistSaveData(this.save);
    }

    // Check newly cleared Cabin Driveways
    const allNewCabins = [...plowResult.newlyClearedCabins, ...spreaderCabins];
    for (const cid of allNewCabins) {
      const def = TOWN_CABINS.find((c) => c.id === cid);
      const vis = this.world.cabins.find((c) => c.id === cid);
      if (vis) vis.cleared = true;
      const bonus = 120 + (this.save.wave - 1) * 40;
      this.save.coins += bonus;
      persistSaveData(this.save);
      this.audio.playCabinClear();
      this.showBanner(`${def?.name ?? 'Cabin'} Cleared!`, `+${bonus} Snow Bucks Driveway Bonus`);
    }

    // Check Wave Complete (>= 88% of town snow cleared)
    const pct = this.snow.getClearedPercent();
    if (!this.waveCompletedThisRound && pct >= 88) {
      this.waveCompletedThisRound = true;
      const waveBonus = 250 + (this.save.wave - 1) * 100;
      this.save.coins += waveBonus;
      persistSaveData(this.save);
      this.audio.playWaveClear();
      this.setPhase('waveComplete');
      return;
    }

    // Update Truck Rig Transforms & Suspension Visuals
    this.truck.root.position.copy(this.pos);
    this.truck.root.rotation.y = this.yaw;

    const targetPitch = up ? -0.055 : down ? 0.06 : 0;
    const targetRoll = THREE.MathUtils.clamp(lateralSpeed * 0.035, -0.22, 0.22);
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch, 10, dt);
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 10, dt);
    this.plowBounce = THREE.MathUtils.damp(this.plowBounce, 0, 14, dt);

    this.truck.bodyGroup.rotation.x = this.bodyPitch;
    this.truck.bodyGroup.rotation.z = this.bodyRoll;
    this.truck.plowGroup.position.y = 0.14 + this.plowBounce;

    // Spin wheels & steer front wheels
    this.wheelSpin += (forwardSpeed / 0.42) * dt;
    for (const w of this.truck.wheels) {
      if (w.isFront) {
        w.pivot.rotation.y = this.steerVisual;
      }
      w.spinMesh.rotation.x = this.wheelSpin;
    }

    // Spin safety beacon & salt spreader disc
    this.truck.beaconGroup.rotation.y += dt * 9.0;
    this.truck.spreaderDisc.rotation.y += dt * (4 + totalSpeed * 0.6);

    // Exhaust smoke puffs
    this.exhaustTimer += dt * (1 + totalSpeed * 0.12);
    if (this.exhaustTimer > 0.11) {
      this.exhaustTimer = 0;
      this.truck.exhaustTipLocal.getWorldPosition(this.truck.exhaustTipWorld);
      this.snow.spawnBurst(
        this.truck.exhaustTipWorld.x,
        this.truck.exhaustTipWorld.y,
        this.truck.exhaustTipWorld.z,
        (Math.random() - 0.5) * 0.7 - nFwdX * 1.1,
        2.1 + Math.random() * 1.0,
        (Math.random() - 0.5) * 0.7 - nFwdZ * 1.1,
        this.boostTimer > 0 ? 1.1 : 0.65,
        this.boostTimer > 0 ? 0xfbbf24 : 0xe2e8f0,
        0.55
      );
    }

    // Update continuous Web Audio engine & snow scrape
    this.audio.updateContinuous(
      dt,
      true,
      Math.min(1, totalSpeed / maxSpeed),
      this.isDrifting,
      this.boostTimer > 0
    );
  }

  private stepCamera(dt: number): void {
    // Lead camera slightly in front of truck velocity
    _vec3A.set(this.pos.x + this.vel.x * 0.24, 0, this.pos.z + this.vel.z * 0.24);
    this.camFocus.lerp(_vec3A, 1 - Math.exp(-6.5 * dt));

    // Smooth camera zoom punch on boost
    const targetZoom = this.boostTimer > 0 ? 0.94 : 1.0;
    const nextZoom = THREE.MathUtils.damp(this.camZoom, targetZoom, 6, dt);
    if (Math.abs(nextZoom - this.camZoom) > 0.0005) {
      this.camZoom = nextZoom;
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      const aspect = w / h;
      this.camera.left = (-this.orthoHalfHeight * aspect) / this.camZoom;
      this.camera.right = (this.orthoHalfHeight * aspect) / this.camZoom;
      this.camera.top = this.orthoHalfHeight / this.camZoom;
      this.camera.bottom = -this.orthoHalfHeight / this.camZoom;
      this.camera.updateProjectionMatrix();
    }

    // Decaying camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.005) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-11 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(
      this.camFocus.x + 36 + shakeX,
      33 + shakeY,
      this.camFocus.z + 36
    );
    _vec3B.set(this.camFocus.x + shakeX, shakeY, this.camFocus.z);
    this.camera.lookAt(_vec3B);

    // Move keyLight shadow frustum with player so shadows stay razor sharp everywhere
    this.keyLight.position.set(this.camFocus.x + 28, 42, this.camFocus.z + 22);
    this.keyLight.target.position.copy(this.camFocus);
  }

  private canAffordAnyUpgrade(): boolean {
    for (const def of UPGRADE_DEFS) {
      const lvl = this.save.upgrades[def.key];
      if (lvl < def.maxLevel && this.save.coins >= getUpgradeCost(def, lvl)) {
        return true;
      }
    }
    return false;
  }

  private emitHud(): void {
    this.onHudUpdate({
      phase: this.phase,
      coins: this.save.coins,
      wave: this.save.wave,
      clearedPercent: this.snow.getClearedPercent(),
      snowRemaining: this.snow.totalCount - this.snow.clearedCount,
      snowTotal: this.snow.totalCount,
      speedKmh: Math.round(this.vel.length() * 3.4),
      isDrifting: this.isDrifting,
      driftMultiplier: this.driftMultiplier,
      driftBankCoins: this.driftBankCoins,
      driftCharge: this.driftCharge,
      boostActive: this.boostTimer > 0,
      cabinsCleared: this.snow.getCabinsClearedCount(),
      cabinsTotal: TOWN_CABINS.length,
      recentBanner: this.activeBanner,
      bestCombo: this.save.bestCombo,
      canAffordAnyUpgrade: this.canAffordAnyUpgrade(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);

    this.audio.dispose();
    disposeProceduralTextures(this.textures);
    this.world.roadSnowMaskTex.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
