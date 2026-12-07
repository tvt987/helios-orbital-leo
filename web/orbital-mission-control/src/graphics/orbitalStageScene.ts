import * as THREE from 'three';
import {
  ConstellationState,
  EARTH_OMEGA_RAD_S,
  R_EARTH,
  RiskLevel,
  RoutingComparison,
  STATION_LIST,
  Vec3,
  latLonToEci,
} from '../engines/orbitalEngine';
import {
  HoverCalloutManager,
  ObsidianLabPMREM,
  StudioStageRuntime,
  createBrushedMetalPbr,
  createCopperPcbPbr,
  createEarthTerminatorMaterial,
  createForgedCarbonPbr,
  createGoldKaptonMliPbr,
  createKryptonIonPlumeMaterial,
  createOrbitalEarthHorizonMaterial,
  createSolarPhotovoltaicPbr,
  createVolumetricFieldMaterial,
  dampFactor,
  dampValue,
  dampVector3,
  updateEarthTerminatorUniforms,
  updateKryptonIonPlumeUniforms,
  updateOrbitalEarthHorizonUniforms,
  updateVolumetricFieldUniforms,
  type CalloutAnchor,
  type ProjectedCalloutPin,
  type RenderTier,
} from './index';
import {
  createPhotonicIslFilamentMaterial,
  updatePhotonicIslFilamentUniforms,
} from './orbitalShaders';
import {
  createInitialChoreographyPose,
  createInitialDirectorState,
  evaluateChoreographyPoseInto,
  selectActivityPhase,
  stepActivityDirector,
  type OrbitalActivityPhase,
  type OrbitalChoreographyPose,
  type OrbitalDirectorState,
} from '../engines/orbitalActivityDirector';
import {
  createInitialTourPose,
  createInitialTourState,
  evaluateTourPoseInto,
  selectTourStop,
  startGuidedTour,
  stepGuidedTour,
  stopGuidedTour,
  type GuidedTourPose,
  type GuidedTourState,
  type TourStopId,
} from '../engines/orbitalGuidedTour';
import { LivingOrbitalActorsRig } from './livingOrbitalActors';

export type { OrbitalActivityPhase, TourStopId };
export type CameraMode = 'RENDEZVOUS' | 'SHELL' | 'BPLANE' | 'AURORA';

export interface OrbitalSceneState {
  constellation: ConstellationState;
  routing: RoutingComparison;
  originId: string;
  destinationId: string;
  targetSatId: string;
  severedSatIds: readonly string[];
  conjunctionRisk: RiskLevel;
  burnExecuted: boolean;
  preBurnPc: number;
  postBurnPc: number;
  deltaVMS: number;
  kpIndex: number;
  cameraMode: CameraMode;
  showIslMesh: boolean;
  showDebrisShell: boolean;
  paused: boolean;
  timeWarp: number;
  cameraResetTick: number;
  sunLightingMode: 'TERMINATOR' | 'DAYSIDE' | 'ECLIPSE';
  activityPhase: OrbitalActivityPhase;
  activityAutoCycle: boolean;
  tourActive: boolean;
  tourStopId: TourStopId;
}

export interface OrbitalStageCallbacks {
  onClickEllipsoidBurn: () => void;
  onClickShellSatellite: (satId: string) => void;
  onActivityPhaseChange?: (phase: OrbitalActivityPhase) => void;
  onTourStopChange?: (stopId: TourStopId) => void;
  onTourInterrupt?: () => void;
  onHudTick?: (fps: number, cpuMs: number, tier: RenderTier, simEpochSec: number) => void;
  onCalloutsFrame?: (pins: ProjectedCalloutPin[]) => void;
  onHoverChange?: (hoveredLabel: string | null) => void;
}

const R_SCENE_EARTH = 10.0;
const MAX_SHELL_SATS = 240;
const MAX_ISL_SEGMENTS = 640;
const MAX_DEBRIS_CATALOG = 24;
const PHOTON_PULSE_COUNT = 12;

export function visualRadiusForAltitude(altitudeKm: number): number {
  const clamped = Math.max(200, Math.min(2000, altitudeKm));
  return R_SCENE_EARTH + 1.48 + ((clamped - 200) / 1800) * 1.6;
}

export function eciToSceneInto(
  eci: Vec3,
  altitudeKm: number,
  extraVisualLift: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const mag = Math.hypot(eci[0], eci[1], eci[2]) || R_EARTH;
  const targetR =
    altitudeKm <= 0.01
      ? R_SCENE_EARTH + 0.07
      : visualRadiusForAltitude(altitudeKm) + extraVisualLift;
  const scale = targetR / mag;
  return out.set(eci[0] * scale, eci[2] * scale, -eci[1] * scale);
}

/**
 * Normalizes UVs on ExtrudeGeometry / custom shapes using consistent world-space box projection
 * so vertical bevel faces and top/bottom caps maintain identical texel density (Rule 2).
 */
function normalizeBoxUvs(geo: THREE.BufferGeometry, texelScale = 1.6): void {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  if (!pos || !norm) return;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));
    if (ay >= ax && ay >= az) {
      uvs[i * 2] = x * texelScale;
      uvs[i * 2 + 1] = z * texelScale;
    } else if (ax >= ay && ax >= az) {
      uvs[i * 2] = z * texelScale;
      uvs[i * 2 + 1] = y * texelScale;
    } else {
      uvs[i * 2] = x * texelScale;
      uvs[i * 2 + 1] = y * texelScale;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function createOctagonBusGeometry(radius: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.026,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  normalizeBoxUvs(geo, 1.45);
  return geo;
}

function createParabolicDishGeometry(radius: number, depth: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = t * radius;
    const y = depth * t * t;
    pts.push(new THREE.Vector2(Math.max(0.004, r), y));
  }
  // Smooth outer shell lip back to hub so dish has real aerospace wall thickness
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const r = t * radius;
    const y = depth * t * t - 0.014;
    pts.push(new THREE.Vector2(Math.max(0.004, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

function createOpticalBaffleGeometry(baseR: number, tipR: number, len: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(baseR * 0.85, 0),
    new THREE.Vector2(baseR, 0.012),
    new THREE.Vector2(baseR * 0.92, len * 0.45),
    new THREE.Vector2(tipR, len * 0.95),
    new THREE.Vector2(tipR * 0.84, len),
    new THREE.Vector2(baseR * 0.65, len * 0.2),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

function buildOrbitRingPoints(
  radius: number,
  incDeg: number,
  raanDeg: number,
  segments: number,
  outArray: Float32Array,
  offset: number,
): number {
  const inc = (incDeg * Math.PI) / 180;
  const raan = (raanDeg * Math.PI) / 180;
  const cosO = Math.cos(raan);
  const sinO = Math.sin(raan);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  let ptr = offset;
  for (let i = 0; i < segments; i++) {
    const u0 = (i / segments) * Math.PI * 2;
    const u1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(u0);
    const s0 = Math.sin(u0);
    const c1 = Math.cos(u1);
    const s1 = Math.sin(u1);
    outArray[ptr++] = radius * (cosO * c0 - sinO * s0 * cosI);
    outArray[ptr++] = radius * (s0 * sinI);
    outArray[ptr++] = -radius * (sinO * c0 + cosO * s0 * cosI);
    outArray[ptr++] = radius * (cosO * c1 - sinO * s1 * cosI);
    outArray[ptr++] = radius * (s1 * sinI);
    outArray[ptr++] = -radius * (sinO * c1 + cosO * s1 * cosI);
  }
  return ptr;
}

export class OrbitalStageController {
  public readonly runtime: StudioStageRuntime;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private readonly pmremRig: ObsidianLabPMREM;
  private readonly callbacks: OrbitalStageCallbacks;
  private readonly calloutManager = new HoverCalloutManager();

  private state: OrbitalSceneState;
  private directorState: OrbitalDirectorState;
  private readonly choreographyPose: OrbitalChoreographyPose;
  private tourState: GuidedTourState;
  private readonly tourPose: GuidedTourPose;
  private readonly livingActors: LivingOrbitalActorsRig;
  private simEpochSeconds = 0;
  private burnAnim = 0;
  private heroVisualScale = 1.0;
  private hoveredTarget: 'ELLIPSOID' | 'SPACECRAFT' | string | null = null;
  private lastHoverString: string | null = null;

  // Lighting rig
  private readonly sunLight: THREE.DirectionalLight;
  private readonly earthshineLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunDirCurrent = new THREE.Vector3(-0.45, -0.25, -0.86).normalize();
  private readonly sunDirTarget = new THREE.Vector3(-0.45, -0.25, -0.86).normalize();
  private readonly keyLightDir = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();
  private sunSnapPending = true;

  // Custom shader materials
  private readonly earthSurfaceMat: THREE.ShaderMaterial;
  private readonly earthHorizonMat: THREE.ShaderMaterial;
  private readonly fosterEllipsoidMat: THREE.ShaderMaterial;
  private readonly laserBeamMat: THREE.ShaderMaterial;
  private readonly activeRouteMat: THREE.ShaderMaterial;
  private readonly ionPlumeMat: THREE.ShaderMaterial;
  private readonly corridorConeMat: THREE.ShaderMaterial;

  // Major scene anchors & objects
  private readonly earthGroup = new THREE.Group();
  private readonly heroSatelliteGroup = new THREE.Group();
  private readonly heroSolarPortWing = new THREE.Group();
  private readonly heroSolarStbdWing = new THREE.Group();
  private readonly heroPlumeMesh: THREE.Mesh;
  private readonly heroHitboxMesh: THREE.Mesh;
  private readonly conjunctionGroup = new THREE.Group();
  private readonly fosterEllipsoidMesh: THREE.Mesh;
  private readonly fosterCoreMesh: THREE.Mesh;
  private readonly debrisHeroMesh: THREE.Mesh;
  private readonly hohmannArcLine: THREE.Line;
  private readonly shellGroup = new THREE.Group();
  private readonly satBusInstanced: THREE.InstancedMesh;
  private readonly satWingInstanced: THREE.InstancedMesh;
  private readonly catalogDebrisInstanced: THREE.InstancedMesh;
  private readonly islLineSegments: THREE.LineSegments;
  private readonly islPosAttr: THREE.BufferAttribute;
  private readonly orbitRingsSegments: THREE.LineSegments;
  private readonly activeRouteGroup = new THREE.Group();
  private readonly fiberArcLine: THREE.Line;
  private readonly photonInstanced: THREE.InstancedMesh;
  private readonly stationMeshes = new Map<
    string,
    { group: THREE.Group; beacon: THREE.Mesh }
  >();
  private readonly stationMatOrigin: THREE.MeshStandardMaterial;
  private readonly stationMatDest: THREE.MeshStandardMaterial;
  private readonly stationMatBase: THREE.MeshStandardMaterial;

  // Reusable camera orbit & tracking state (zero allocations in rAF!)
  private readonly camState = {
    yawOffset: 0,
    pitchOffset: 0,
    zoomMul: 1.0,
    targetYawOffset: 0,
    targetPitchOffset: 0,
    targetZoomMul: 1.0,
    currentPos: new THREE.Vector3(),
    targetPos: new THREE.Vector3(),
    currentLook: new THREE.Vector3(),
    targetLook: new THREE.Vector3(),
    initialized: false,
    lastMode: 'RENDEZVOUS' as CameraMode,
    lastResetTick: 0,
    isDragging: false,
    downX: 0,
    downY: 0,
    lastX: 0,
    lastY: 0,
  };

  // Pre-allocated scratch buffers (ZERO per-frame heap allocations!)
  private readonly dummyObj = new THREE.Object3D();
  private readonly satPosCache: THREE.Vector3[] = [];
  private readonly satIdByIndex: string[] = [];
  private readonly routeSatSet = new Set<string>();
  private readonly severedSatSet = new Set<string>();
  private readonly satIndexMap = new Map<string, number>();
  private readonly routeWaypoints: THREE.Vector3[] = [];
  private readonly heroAnchorPos = new THREE.Vector3();
  private readonly heroQuat = new THREE.Quaternion();
  private readonly basisX = new THREE.Vector3();
  private readonly basisY = new THREE.Vector3();
  private readonly basisZ = new THREE.Vector3();
  private readonly basisMat = new THREE.Matrix4();
  private readonly scratchPosA = new THREE.Vector3();
  private readonly scratchVecC = new THREE.Vector3();
  private readonly groundPassOriginPos = new THREE.Vector3();
  private readonly groundPassNormal = new THREE.Vector3();
  private readonly groundPassEast = new THREE.Vector3();
  private readonly groundPassNorth = new THREE.Vector3();
  private readonly worldUpVec = new THREE.Vector3(0, 1, 0);
  private readonly pointerNdc = new THREE.Vector2();
  private readonly calloutAnchors: CalloutAnchor[] = [];
  private readonly debrisWorldPos = new THREE.Vector3();
  private readonly ellipsoidWorldPos = new THREE.Vector3();
  private readonly heroInvQuat = new THREE.Quaternion();
  private readonly debrisInHeroLocal = new THREE.Vector3();

  private lastShellKey = '';
  private lastRouteKey = '';
  private lastCalloutFrameMs = 0;
  private lastHoverRaycastMs = 0;
  private cachedCanvasRect: DOMRect | null = null;
  private reducedMotion = false;
  private readonly reducedMotionMql: MediaQueryList | null;
  private readonly onReducedMotionChange: (e: MediaQueryListEvent) => void;

  // Bound event listeners for clean teardown
  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onWheelBound: (e: WheelEvent) => void;
  private readonly onScrollInvalidateBound: () => void;

  public constructor(
    container: HTMLElement,
    initialState: OrbitalSceneState,
    callbacks: OrbitalStageCallbacks,
  ) {
    this.state = initialState;
    this.directorState = createInitialDirectorState(
      initialState.activityPhase,
      initialState.activityAutoCycle,
    );
    this.choreographyPose = createInitialChoreographyPose(initialState.activityPhase);
    this.tourState = createInitialTourState(initialState.tourActive, initialState.tourStopId);
    this.tourPose = createInitialTourPose(initialState.tourStopId);
    this.callbacks = callbacks;
    this.simEpochSeconds = initialState.constellation.epochSeconds;
    this.burnAnim = initialState.burnExecuted ? 1.0 : 0.0;
    this.camState.lastMode = initialState.cameraMode;
    this.camState.lastResetTick = initialState.cameraResetTick;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#03060d');

    const w = container.clientWidth || 960;
    const h = container.clientHeight || 620;
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.04, 240);

    // Initialize hardened Wave 11 runtime (preserveDrawingBuffer: false, fenceSync on SW, DPR 1.0)
    this.runtime = new StudioStageRuntime({
      container,
      scene: this.scene,
      camera: this.camera,
      hasRaycast: true,
      enablePostBloomOnHighGpu: false,
      swiftshaderMinFrameIntervalMs: 145,
      swiftshaderMaxDpr: 1.0,
      preserveDrawingBuffer: false,
      onResize: () => {
        this.cachedCanvasRect = null;
      },
      onHudTick: (fps, cpuMs, tier) => {
        this.callbacks.onHudTick?.(fps, cpuMs, tier, this.simEpochSeconds);
      },
    });

    // 1. PMREM Studio IBL baked ONCE at init (dirty-checked, never reassigned per-frame!)
    this.pmremRig = new ObsidianLabPMREM(this.runtime.renderer);
    this.pmremRig.applyToScene(this.scene, 1.15);
    this.runtime.registry.track(this.pmremRig);

    // 2. High-contrast Orbital Lighting Rig (Zero PointLights per Rule 10!)
    const shadowSize = this.runtime.tierProfile.shadowMapSize;
    this.sunLight = new THREE.DirectionalLight(0xfff6e5, 3.25);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 28;
    this.sunLight.shadow.camera.left = -2.4;
    this.sunLight.shadow.camera.right = 2.4;
    this.sunLight.shadow.camera.top = 2.4;
    this.sunLight.shadow.camera.bottom = -2.4;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.015;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Earthshine albedo bounce illuminating the nadir belly of the Gold-Kapton satellite
    this.earthshineLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    this.earthshineLight.castShadow = false;
    this.scene.add(this.earthshineLight);

    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.58);
    this.scene.add(this.hemiLight);

    // 3. Jittered Deep-Space Pinpoint Starfield (zero large blurry quads)
    this.buildPinpointStarfield();

    // 4. Multi-Layer Earth Terminator Globe + OrbitalEarthHorizonGLSL (Rayleigh + Kp Aurora)
    this.earthSurfaceMat = createEarthTerminatorMaterial(initialState.kpIndex);
    this.earthHorizonMat = createOrbitalEarthHorizonMaterial(initialState.kpIndex);
    this.runtime.registry.trackMany([this.earthSurfaceMat, this.earthHorizonMat]);

    const isSwTier = this.runtime.tierProfile.tier === 'balanced-swiftshader';
    const earthGeo = new THREE.SphereGeometry(
      R_SCENE_EARTH,
      isSwTier ? 48 : 72,
      isSwTier ? 36 : 54,
    );
    const earthMesh = new THREE.Mesh(earthGeo, this.earthSurfaceMat);
    earthMesh.receiveShadow = false;
    this.earthGroup.add(earthMesh);

    const horizonGeo = new THREE.SphereGeometry(
      R_SCENE_EARTH * 1.046,
      isSwTier ? 44 : 64,
      isSwTier ? 32 : 48,
    );
    const horizonMesh = new THREE.Mesh(horizonGeo, this.earthHorizonMat);
    this.earthGroup.add(horizonMesh);
    this.scene.add(this.earthGroup);

    // 5. Procedural Aerospace PBR Stacks (>= 25 unique textures, all normalStrength <= 0.65 per Rule 2!)
    const kaptonPbr = createGoldKaptonMliPbr({
      size: 256,
      seed: 1408,
      repeatX: 2,
      repeatY: 2,
      normalStrength: 0.62,
      registry: this.runtime.registry,
    });
    const solarPbr = createSolarPhotovoltaicPbr({
      size: 256,
      seed: 2550,
      repeatX: 3,
      repeatY: 2,
      normalStrength: 0.45,
      registry: this.runtime.registry,
    });
    const titaniumPbr = createBrushedMetalPbr({
      size: 256,
      seed: 309,
      preset: 'brushed-titanium',
      flutedRibs: 0,
      repeatX: 2,
      repeatY: 2,
      normalStrength: 0.55,
      registry: this.runtime.registry,
    });
    const obsidianPbr = createBrushedMetalPbr({
      size: 256,
      seed: 412,
      preset: 'anodized-obsidian',
      flutedRibs: 0,
      repeatX: 2,
      repeatY: 2,
      normalStrength: 0.52,
      registry: this.runtime.registry,
    });
    const carbonPbr = createForgedCarbonPbr({
      size: 256,
      seed: 519,
      pattern: 'twill',
      repeatX: 2,
      repeatY: 2,
      normalStrength: 0.54,
      registry: this.runtime.registry,
    });
    const avionicsPcbPbr = createCopperPcbPbr({
      size: 256,
      seed: 808,
      solderMask: 'obsidian',
      repeatX: 2,
      repeatY: 2,
      normalStrength: 0.55,
      registry: this.runtime.registry,
    });

    const kaptonMat = new THREE.MeshStandardMaterial({
      map: kaptonPbr.map,
      normalMap: kaptonPbr.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughnessMap: kaptonPbr.roughnessMap,
      metalnessMap: kaptonPbr.metalnessMap,
      roughness: 0.34,
      metalness: 0.92,
      envMapIntensity: 1.35,
    });
    const solarMat = new THREE.MeshStandardMaterial({
      map: solarPbr.map,
      normalMap: solarPbr.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: solarPbr.roughnessMap,
      metalnessMap: solarPbr.metalnessMap,
      roughness: 0.22,
      metalness: 0.65,
      envMapIntensity: 1.25,
    });
    const titaniumMat = new THREE.MeshStandardMaterial({
      map: titaniumPbr.map,
      normalMap: titaniumPbr.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: titaniumPbr.roughnessMap,
      metalnessMap: titaniumPbr.metalnessMap,
      roughness: 0.28,
      metalness: 0.92,
      envMapIntensity: 1.2,
    });
    const obsidianMat = new THREE.MeshStandardMaterial({
      map: obsidianPbr.map,
      normalMap: obsidianPbr.normalMap,
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughnessMap: obsidianPbr.roughnessMap,
      metalnessMap: obsidianPbr.metalnessMap,
      roughness: 0.34,
      metalness: 0.84,
      envMapIntensity: 1.15,
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      map: carbonPbr.map,
      normalMap: carbonPbr.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: carbonPbr.roughnessMap,
      metalnessMap: carbonPbr.metalnessMap,
      roughness: 0.36,
      metalness: 0.45,
      envMapIntensity: 1.05,
    });
    const avionicsMat = new THREE.MeshStandardMaterial({
      map: avionicsPcbPbr.map,
      normalMap: avionicsPcbPbr.normalMap,
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughnessMap: avionicsPcbPbr.roughnessMap,
      metalnessMap: avionicsPcbPbr.metalnessMap,
      emissiveMap: avionicsPcbPbr.emissiveMap,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 1.4,
      roughness: 0.35,
      metalness: 0.65,
    });
    const ceramicRadiatorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dbe4f0'),
      roughness: 0.26,
      metalness: 0.32,
      envMapIntensity: 1.0,
    });
    const lensSapphireMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#38bdf8'),
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 1.6,
      roughness: 0.08,
      metalness: 0.85,
    });

    // Custom Volumetric, Photonic ISL Filament & Ion Shaders
    this.laserBeamMat = createPhotonicIslFilamentMaterial('#8be9fd', '#0284c7', 0.92);
    this.activeRouteMat = createVolumetricFieldMaterial({
      mode: 'streamline-ribbon',
      primaryColorHex: '#2dd4bf',
      accentColorHex: '#fef08a',
      opacity: 0.94,
      additive: true,
    });
    this.fosterEllipsoidMat = createVolumetricFieldMaterial({
      mode: 'fresnel-barrier',
      primaryColorHex: '#fb5a6e',
      accentColorHex: '#fbbf24',
      opacity: 0.72,
      additive: false,
    });
    this.corridorConeMat = createVolumetricFieldMaterial({
      mode: 'fresnel-barrier',
      primaryColorHex: '#f43f5e',
      accentColorHex: '#fb923c',
      opacity: 0.42,
      additive: true,
    });
    this.ionPlumeMat = createKryptonIonPlumeMaterial(initialState.burnExecuted ? 1.0 : 0.28);

    this.runtime.registry.trackMany([
      this.laserBeamMat,
      this.activeRouteMat,
      this.fosterEllipsoidMat,
      this.corridorConeMat,
      this.ionPlumeMat,
    ]);

    // 6. Sculpted Hero LEO Optical-ISL Satellite Assembly (all parts bolted cleanly onto parent)
    const { plumeMesh, hitboxMesh } = this.buildHeroSatellite(
      kaptonMat,
      solarMat,
      titaniumMat,
      obsidianMat,
      carbonMat,
      avionicsMat,
      ceramicRadiatorMat,
      lensSapphireMat,
    );
    this.heroPlumeMesh = plumeMesh;
    this.heroHitboxMesh = hitboxMesh;
    this.scene.add(this.heroSatelliteGroup);

    // 6b. Wave 21A Orbital Robotics Rig (MEV-3 Servicing Tug + Canadarm-3 + Kessler Debris-Interceptor + ISL Relay)
    this.livingActors = new LivingOrbitalActorsRig({
      kaptonMat,
      solarMat,
      titaniumMat,
      obsidianMat,
      carbonMat,
    });
    this.scene.add(this.livingActors.root);

    // 7. 3D Foster-1992 B-Plane 3-Sigma Covariance Ellipsoid + Kessler Debris Fragment + Hohmann Burn Arc
    const { ellipsoidMesh, coreMesh, debrisMesh, hohmannLine } =
      this.buildConjunctionEncounterGroup(carbonMat, titaniumMat);
    this.fosterEllipsoidMesh = ellipsoidMesh;
    this.fosterCoreMesh = coreMesh;
    this.debrisHeroMesh = debrisMesh;
    this.hohmannArcLine = hohmannLine;
    this.scene.add(this.conjunctionGroup);

    // 8. Walker-Delta 72/6/1 Global Shell (3 InstancedMeshes + 2 pre-allocated LineSegments = 5 draws!)
    const microBusGeo = createOctagonBusGeometry(0.11, 0.14);
    const microBusMat = new THREE.MeshStandardMaterial({
      map: kaptonPbr.map,
      roughness: 0.34,
      metalness: 0.88,
      envMapIntensity: 1.15,
    });
    this.satBusInstanced = new THREE.InstancedMesh(microBusGeo, microBusMat, MAX_SHELL_SATS);
    this.satBusInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.satBusInstanced.count = 0;

    const microWingGeo = new THREE.BoxGeometry(0.56, 0.014, 0.14);
    const microWingMat = new THREE.MeshStandardMaterial({
      map: solarPbr.map,
      roughness: 0.24,
      metalness: 0.65,
    });
    this.satWingInstanced = new THREE.InstancedMesh(microWingGeo, microWingMat, MAX_SHELL_SATS);
    this.satWingInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.satWingInstanced.count = 0;

    const catalogDebrisGeo = new THREE.IcosahedronGeometry(0.085, 2);
    const catalogDebrisMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fb5a6e'),
      emissive: new THREE.Color('#e11d48'),
      emissiveIntensity: 0.9,
      roughness: 0.45,
      metalness: 0.72,
    });
    this.catalogDebrisInstanced = new THREE.InstancedMesh(
      catalogDebrisGeo,
      catalogDebrisMat,
      MAX_DEBRIS_CATALOG,
    );
    this.catalogDebrisInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.catalogDebrisInstanced.count = 0;

    // Single pre-allocated LineSegments for ALL Optical ISL mesh links
    const islPositions = new Float32Array(MAX_ISL_SEGMENTS * 2 * 3);
    this.islPosAttr = new THREE.BufferAttribute(islPositions, 3);
    this.islPosAttr.setUsage(THREE.DynamicDrawUsage);
    const islGeo = new THREE.BufferGeometry();
    islGeo.setAttribute('position', this.islPosAttr);
    islGeo.setDrawRange(0, 0);
    const islMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.islLineSegments = new THREE.LineSegments(islGeo, islMat);

    // Single pre-allocated LineSegments for orbital planes + polar debris belts + 50km limb clearance
    const orbitRingMaxVerts = 32 * 96 * 2;
    const orbitRingGeo = new THREE.BufferGeometry();
    orbitRingGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(orbitRingMaxVerts * 3), 3),
    );
    const orbitRingMat = new THREE.LineBasicMaterial({
      color: 0xd9a441,
      transparent: true,
      opacity: 0.22,
    });
    this.orbitRingsSegments = new THREE.LineSegments(orbitRingGeo, orbitRingMat);

    // Subsea SMF-28 Optical Fiber geodesic baseline arc (warm amber dashed)
    const fiberGeo = new THREE.BufferGeometry();
    const fiberMat = new THREE.LineDashedMaterial({
      color: 0xf59e0b,
      dashSize: 0.28,
      gapSize: 0.16,
      transparent: true,
      opacity: 0.85,
    });
    this.fiberArcLine = new THREE.Line(fiberGeo, fiberMat);

    // Instanced photon pulses racing along the active Dijkstra vacuum laser path
    const photonGeo = new THREE.OctahedronGeometry(0.085, 1);
    const photonMat = new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.photonInstanced = new THREE.InstancedMesh(photonGeo, photonMat, PHOTON_PULSE_COUNT);
    this.photonInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // Sculpted metallic/Fresnel Optical Ground/Limb Relay Terminals (7 global gateways — zero plain untextured spheres!)
    const relayBusGeo = createOctagonBusGeometry(0.062, 0.044);
    const relayDishGeo = createParabolicDishGeometry(0.056, 0.024);
    const relayWingGeo = new THREE.BoxGeometry(0.21, 0.008, 0.052);
    const relayRingGeo = new THREE.TorusGeometry(0.074, 0.011, 8, 20);
    this.stationMatOrigin = new THREE.MeshStandardMaterial({
      map: titaniumPbr.map,
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.55,
      roughness: 0.22,
      metalness: 0.88,
    });
    this.stationMatDest = new THREE.MeshStandardMaterial({
      map: kaptonPbr.map,
      color: 0xf0c66e,
      emissive: 0xd9a441,
      emissiveIntensity: 1.55,
      roughness: 0.22,
      metalness: 0.88,
    });
    this.stationMatBase = new THREE.MeshStandardMaterial({
      map: titaniumPbr.map,
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.86,
    });

    STATION_LIST.forEach((st) => {
      const relayGroup = new THREE.Group();
      const bus = new THREE.Mesh(relayBusGeo, titaniumMat);
      const dish = new THREE.Mesh(relayDishGeo, kaptonMat);
      dish.rotation.x = -Math.PI / 2;
      dish.position.z = 0.028;
      const wings = new THREE.Mesh(relayWingGeo, solarMat);
      const beacon = new THREE.Mesh(relayRingGeo, this.stationMatBase);
      beacon.position.z = 0.024;
      relayGroup.add(bus, dish, wings, beacon);
      this.shellGroup.add(relayGroup);
      this.stationMeshes.set(st.id, { group: relayGroup, beacon });
    });

    this.shellGroup.add(
      this.satBusInstanced,
      this.satWingInstanced,
      this.catalogDebrisInstanced,
      this.islLineSegments,
      this.orbitRingsSegments,
      this.activeRouteGroup,
      this.fiberArcLine,
      this.photonInstanced,
    );
    this.scene.add(this.shellGroup);

    // Reduced motion listener
    this.reducedMotionMql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    this.reducedMotion = this.reducedMotionMql?.matches ?? false;
    this.onReducedMotionChange = (e: MediaQueryListEvent) => {
      this.reducedMotion = e.matches;
    };
    this.reducedMotionMql?.addEventListener?.('change', this.onReducedMotionChange);

    // Pointer & Wheel orbit/raycast handlers
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);
    this.onScrollInvalidateBound = () => {
      this.cachedCanvasRect = null;
    };
    const dom = this.runtime.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
    window.addEventListener('pointerup', this.onPointerUpBound, { passive: true });
    window.addEventListener('scroll', this.onScrollInvalidateBound, { passive: true });
    dom.addEventListener('wheel', this.onWheelBound, { passive: false });

    // Initial state sync + start render loop
    this.syncStateToScene(initialState);
    this.runtime.start((dt, elapsedSec) => this.onFrame(dt, elapsedSec));
  }

  public getInspectorHandles(): {
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    sunLight: THREE.DirectionalLight;
  } {
    return {
      scene: this.scene,
      renderer: this.runtime.renderer,
      sunLight: this.sunLight,
    };
  }

  private buildPinpointStarfield(): void {
    const count = 950;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = ((i * 2654435761) >>> 0) / 4294967295;
      const v = ((i * 2246822519) >>> 0) / 4294967295;
      const w = ((i * 3266489917) >>> 0) / 4294967295;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 72 + (i % 13) * 3.5;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      // Realistic stellar Kelvin tint (blue-white O/B, white A/F, subtle gold G/K)
      const lum = 0.45 + 0.55 * w;
      const warm = (i % 5 === 0) ? 1.0 : 0.0;
      colors[i * 3] = lum * (warm ? 1.0 : 0.84);
      colors[i * 3 + 1] = lum * (warm ? 0.91 : 0.92);
      colors[i * 3 + 2] = lum * (warm ? 0.76 : 1.0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      sizeAttenuation: true,
    });
    this.scene.add(new THREE.Points(geo, mat));
  }

  private buildHeroSatellite(
    kaptonMat: THREE.MeshStandardMaterial,
    solarMat: THREE.MeshStandardMaterial,
    titaniumMat: THREE.MeshStandardMaterial,
    obsidianMat: THREE.MeshStandardMaterial,
    carbonMat: THREE.MeshStandardMaterial,
    avionicsMat: THREE.MeshStandardMaterial,
    radiatorMat: THREE.MeshStandardMaterial,
    lensMat: THREE.MeshStandardMaterial,
  ): { plumeMesh: THREE.Mesh; hitboxMesh: THREE.Mesh } {
    const g = this.heroSatelliteGroup;

    // 1. Chamfered Octagonal Main Satellite Bus wrapped in Crinkled Gold-Kapton MLI Foil
    const busGeo = createOctagonBusGeometry(0.28, 0.54);
    const busMesh = new THREE.Mesh(busGeo, kaptonMat);
    busMesh.castShadow = true;
    busMesh.receiveShadow = true;
    g.add(busMesh);

    // Fore & Aft Machined Structural Deck Flanges (bolted flush to bus)
    const deckGeo = new THREE.CylinderGeometry(0.276, 0.286, 0.038, 8);
    deckGeo.rotateX(Math.PI / 2);
    const foreDeck = new THREE.Mesh(deckGeo, obsidianMat);
    foreDeck.position.set(0, 0, 0.292);
    foreDeck.castShadow = true;
    foreDeck.receiveShadow = true;
    const aftDeck = new THREE.Mesh(deckGeo, titaniumMat);
    aftDeck.position.set(0, 0, -0.292);
    aftDeck.castShadow = true;
    g.add(foreDeck, aftDeck);

    // Sculpted Fore-Deck Aerospace Assembly: Gold-Kapton Thermal Bezel + Ka-Band AESA Array + Titanium LIDAR Ring
    const foreInsertGeo = new THREE.CylinderGeometry(0.238, 0.244, 0.018, 8);
    foreInsertGeo.rotateX(Math.PI / 2);
    const foreThermalInsert = new THREE.Mesh(foreInsertGeo, kaptonMat);
    foreThermalInsert.position.set(0, 0, 0.308);
    foreThermalInsert.castShadow = true;
    foreThermalInsert.receiveShadow = true;

    const aesaCollarGeo = new THREE.BoxGeometry(0.21, 0.21, 0.028);
    const aesaCollar = new THREE.Mesh(aesaCollarGeo, titaniumMat);
    aesaCollar.position.set(0, 0.008, 0.318);
    aesaCollar.rotation.z = Math.PI / 4;
    aesaCollar.castShadow = true;

    const aesaFaceGeo = new THREE.BoxGeometry(0.168, 0.168, 0.014);
    const aesaFace = new THREE.Mesh(aesaFaceGeo, avionicsMat);
    aesaFace.position.set(0, 0.008, 0.329);
    aesaFace.rotation.z = Math.PI / 4;

    const dockingRingGeo = new THREE.TorusGeometry(0.148, 0.012, 10, 24);
    const dockingRing = new THREE.Mesh(dockingRingGeo, titaniumMat);
    dockingRing.position.set(0, 0.008, 0.326);
    dockingRing.castShadow = true;

    // Dual Sapphire Rendezvous LIDAR Optics (1 instanced draw call)
    const lidarGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.032, 12);
    lidarGeo.rotateX(Math.PI / 2);
    const lidarInst = new THREE.InstancedMesh(lidarGeo, lensMat, 2);
    const tmpM = new THREE.Object3D();
    for (let i = 0; i < 2; i++) {
      tmpM.position.set(i === 0 ? -0.155 : 0.155, -0.095, 0.318);
      tmpM.rotation.set(0, 0, 0);
      tmpM.scale.setScalar(1);
      tmpM.updateMatrix();
      lidarInst.setMatrixAt(i, tmpM.matrix);
    }
    lidarInst.instanceMatrix.needsUpdate = true;

    // 8 Machined Titanium Perimeter Flange Bolts (1 instanced draw call)
    const boltGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.022, 8);
    boltGeo.rotateX(Math.PI / 2);
    const boltsInst = new THREE.InstancedMesh(boltGeo, titaniumMat, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      tmpM.position.set(Math.cos(a) * 0.228, Math.sin(a) * 0.228, 0.314);
      tmpM.rotation.set(0, 0, 0);
      tmpM.scale.setScalar(1);
      tmpM.updateMatrix();
      boltsInst.setMatrixAt(i, tmpM.matrix);
    }
    boltsInst.instanceMatrix.needsUpdate = true;
    g.add(foreThermalInsert, aesaCollar, aesaFace, dockingRing, lidarInst, boltsInst);

    // Dorsal Optical Router Avionics Bay Plate (Copper PCB PBR with emissive traces!)
    const avionicsBayGeo = new THREE.BoxGeometry(0.24, 0.036, 0.34);
    const avionicsBay = new THREE.Mesh(avionicsBayGeo, avionicsMat);
    avionicsBay.position.set(0, 0.268, 0.02);
    avionicsBay.castShadow = true;
    g.add(avionicsBay);

    // Structural Titanium Corner Longerons (4 reinforced rails)
    const railGeo = new THREE.BoxGeometry(0.026, 0.026, 0.58);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, titaniumMat);
        rail.position.set(sx * 0.205, sy * 0.205, 0);
        rail.rotation.z = Math.PI / 4;
        g.add(rail);
      }
    }

    // 2. Twin Articulating Photovoltaic Solar Wings (Port -X & Starboard +X)
    const buildWing = (side: -1 | 1, targetGroup: THREE.Group) => {
      // Machined Rotary SADA Drive Flange bolted cleanly into bus wall
      const collarGeo = new THREE.CylinderGeometry(0.046, 0.054, 0.07, 14);
      collarGeo.rotateZ(Math.PI / 2);
      const collar = new THREE.Mesh(collarGeo, titaniumMat);
      collar.position.set(side * 0.285, 0, 0);
      targetGroup.add(collar);

      // Forged Carbon A-Frame Yoke Boom
      const boomGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.22, 10);
      boomGeo.rotateZ(Math.PI / 2);
      const boomA = new THREE.Mesh(boomGeo, carbonMat);
      boomA.position.set(side * 0.39, 0, 0.045);
      boomA.rotation.y = side * -0.18;
      const boomB = new THREE.Mesh(boomGeo, carbonMat);
      boomB.position.set(side * 0.39, 0, -0.045);
      boomB.rotation.y = side * 0.18;
      targetGroup.add(boomA, boomB);

      // 3 Articulated Solar Array Panels w/ Titanium Perimeter Frames & Hinges
      const panelW = 0.34;
      const panelH = 0.36;
      const panelGeo = new THREE.BoxGeometry(panelW, 0.016, panelH);
      const frameEdgeGeo = new THREE.BoxGeometry(panelW + 0.016, 0.022, 0.016);
      const hingeGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8);
      hingeGeo.rotateX(Math.PI / 2);

      for (let idx = 0; idx < 3; idx++) {
        const cx = side * (0.64 + idx * (panelW + 0.026));
        const panel = new THREE.Mesh(panelGeo, solarMat);
        panel.position.set(cx, 0, 0);
        panel.castShadow = true;
        panel.receiveShadow = true;
        targetGroup.add(panel);

        const topRail = new THREE.Mesh(frameEdgeGeo, titaniumMat);
        topRail.position.set(cx, 0, panelH * 0.5);
        const botRail = new THREE.Mesh(frameEdgeGeo, titaniumMat);
        botRail.position.set(cx, 0, -panelH * 0.5);
        targetGroup.add(topRail, botRail);

        if (idx > 0) {
          const hx = side * (0.64 + idx * (panelW + 0.026) - (panelW + 0.026) * 0.5);
          for (const hz of [-0.12, 0.12]) {
            const hinge = new THREE.Mesh(hingeGeo, titaniumMat);
            hinge.position.set(hx, 0, hz);
            targetGroup.add(hinge);
          }
        }
      }
      targetGroup.rotation.x = 0.42; // Sun-tracking cant catching dramatic solar reflections
      g.add(targetGroup);
    };
    buildWing(-1, this.heroSolarPortWing);
    buildWing(1, this.heroSolarStbdWing);

    // 3. 4 Gimbaled Optical Lasercom Telescopes (LCTs) + Luminous Sapphire Cross-Link Beams
    const lctSpecs: Array<{
      pos: [number, number, number];
      beamDir: [number, number, number];
      beamLen: number;
    }> = [
      { pos: [0.15, 0.25, 0.22], beamDir: [0.22, 0.14, 0.96], beamLen: 4.8 }, // Fore Intra-plane LCT
      { pos: [-0.15, 0.25, -0.22], beamDir: [-0.18, 0.12, -0.97], beamLen: 4.4 }, // Aft Intra-plane LCT
      { pos: [0.21, 0.21, -0.04], beamDir: [0.92, 0.22, 0.31], beamLen: 4.6 }, // Starboard Cross-plane LCT
      { pos: [-0.21, 0.21, 0.06], beamDir: [-0.91, 0.24, 0.34], beamLen: 4.6 }, // Port Cross-plane LCT
    ];

    const lctBaseGeo = new THREE.CylinderGeometry(0.042, 0.048, 0.04, 12);
    const lctBaffleGeo = createOpticalBaffleGeometry(0.036, 0.048, 0.12);
    const lctLensGeo = new THREE.CircleGeometry(0.034, 16);
    const upVec = new THREE.Vector3(0, 1, 0);

    for (const spec of lctSpecs) {
      const turret = new THREE.Group();
      turret.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);

      const base = new THREE.Mesh(lctBaseGeo, titaniumMat);
      turret.add(base);

      const dir = new THREE.Vector3(spec.beamDir[0], spec.beamDir[1], spec.beamDir[2]).normalize();
      const head = new THREE.Group();
      head.position.set(0, 0.03, 0);
      head.quaternion.setFromUnitVectors(upVec, dir);

      const baffle = new THREE.Mesh(lctBaffleGeo, obsidianMat);
      baffle.castShadow = true;
      const lens = new THREE.Mesh(lctLensGeo, lensMat);
      lens.rotation.x = -Math.PI / 2;
      lens.position.y = 0.095;
      head.add(baffle, lens);

      // Additive Core+Halo Photonic Lasercom Filament (PhotonicIslFilamentGLSL w/ range attenuation!)
      const beamGeo = new THREE.CylinderGeometry(0.0085, 0.022, spec.beamLen, 12, 1, true);
      beamGeo.translate(0, spec.beamLen * 0.5 + 0.11, 0);
      // Remap UVs so vUv.x = axial [0 at LCT aperture -> 1 at far range], vUv.y = radial
      const uvAttr = beamGeo.getAttribute('uv');
      for (let k = 0; k < uvAttr.count; k++) {
        const u = uvAttr.getX(k);
        const v = uvAttr.getY(k);
        uvAttr.setXY(k, 1.0 - v, u);
      }
      const beamMesh = new THREE.Mesh(beamGeo, this.laserBeamMat);
      head.add(beamMesh);

      turret.add(head);
      g.add(turret);
    }

    // 4. Sculpted Ka-Band High-Gain Parabolic Dish + Tripod Feedhorn (Nadir-Fore Deck)
    const dishGroup = new THREE.Group();
    dishGroup.position.set(0.0, -0.26, 0.16);
    dishGroup.rotation.x = Math.PI + 0.35; // Aimed toward Earth gateway corridor
    const dishMastGeo = new THREE.CylinderGeometry(0.024, 0.032, 0.09, 10);
    const dishMast = new THREE.Mesh(dishMastGeo, titaniumMat);
    dishMast.position.y = -0.045;
    const dishGeo = createParabolicDishGeometry(0.18, 0.072);
    const dishMesh = new THREE.Mesh(dishGeo, titaniumMat);
    dishMesh.castShadow = true;
    const feedGeo = new THREE.CylinderGeometry(0.012, 0.024, 0.055, 10);
    const feedMesh = new THREE.Mesh(feedGeo, kaptonMat);
    feedMesh.position.y = 0.135;
    dishGroup.add(dishMast, dishMesh, feedMesh);

    // 3 Tripod Feed Struts bolted to dish rim
    const strutGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.16, 6);
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2;
      const strut = new THREE.Mesh(strutGeo, carbonMat);
      strut.position.set(Math.cos(ang) * 0.075, 0.09, Math.sin(ang) * 0.075);
      strut.lookAt(0, 0.14, 0);
      strut.rotateX(Math.PI / 2);
      dishGroup.add(strut);
    }
    g.add(dishGroup);

    // 5. Dual Baffled Optical Star Trackers (Dorsal-Fore)
    const stBaffleGeo = createOpticalBaffleGeometry(0.024, 0.04, 0.09);
    for (const sx of [-0.11, 0.11]) {
      const tracker = new THREE.Mesh(stBaffleGeo, obsidianMat);
      tracker.position.set(sx, 0.255, -0.04);
      tracker.rotation.z = sx * -3.2;
      tracker.rotation.x = -0.28;
      g.add(tracker);
    }

    // 6. Optical Solar Reflector (OSR) Thermal Radiator Louver Panels
    const radGeo = new THREE.BoxGeometry(0.016, 0.22, 0.30);
    for (const sx of [-1, 1]) {
      const rad = new THREE.Mesh(radGeo, radiatorMat);
      rad.position.set(sx * 0.24, -0.17, -0.08);
      rad.rotation.z = sx * 0.48;
      rad.castShadow = true;
      g.add(rad);
    }

    // 7. Krypton Hall-Effect Ion Thruster Assembly (Aft Deck) + Live KryptonIonPlumeGLSL
    const thrusterGroup = new THREE.Group();
    thrusterGroup.position.set(0, 0, -0.325);
    thrusterGroup.rotation.x = -Math.PI / 2;
    const nozzleGeo = createOpticalBaffleGeometry(0.072, 0.056, 0.085);
    const nozzleMesh = new THREE.Mesh(nozzleGeo, obsidianMat);
    const dischargeRingGeo = new THREE.TorusGeometry(0.046, 0.011, 10, 22);
    dischargeRingGeo.rotateX(Math.PI / 2);
    const dischargeRing = new THREE.Mesh(dischargeRingGeo, lensMat);
    dischargeRing.position.y = 0.075;
    thrusterGroup.add(nozzleMesh, dischargeRing);

    const plumeGeo = new THREE.ConeGeometry(0.145, 0.92, 24, 1, true);
    plumeGeo.rotateX(Math.PI); // Apex near nozzle, expanding aft
    plumeGeo.translate(0, 0.51, 0);
    const plumeMesh = new THREE.Mesh(plumeGeo, this.ionPlumeMat);
    thrusterGroup.add(plumeMesh);
    g.add(thrusterGroup);

    // Invisible clean raycast hitbox covering spacecraft bus
    const hitboxGeo = new THREE.SphereGeometry(0.45, 10, 8);
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitboxMesh = new THREE.Mesh(hitboxGeo, hitboxMat);
    hitboxMesh.userData = { kind: 'SPACECRAFT' };
    g.add(hitboxMesh);

    return { plumeMesh, hitboxMesh };
  }

  private buildConjunctionEncounterGroup(
    carbonMat: THREE.MeshStandardMaterial,
    titaniumMat: THREE.MeshStandardMaterial,
  ): {
    ellipsoidMesh: THREE.Mesh;
    coreMesh: THREE.Mesh;
    debrisMesh: THREE.Mesh;
    hohmannLine: THREE.Line;
  } {
    // Translucent 3D Foster-1992 B-Plane 3-Sigma Covariance Ellipsoid (clickable!)
    const ellipsoidGeo = new THREE.SphereGeometry(1.0, 32, 24);
    const ellipsoidMesh = new THREE.Mesh(ellipsoidGeo, this.fosterEllipsoidMat);
    ellipsoidMesh.scale.set(0.32, 0.24, 0.56); // Triaxial (sigma_R, sigma_C, sigma_T)
    ellipsoidMesh.userData = { kind: 'ELLIPSOID' };
    this.conjunctionGroup.add(ellipsoidMesh);

    // Inner 1-Sigma Hard-Body Exclusion Core
    const coreGeo = new THREE.SphereGeometry(0.11, 20, 16);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfb5a6e,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.userData = { kind: 'ELLIPSOID' };
    this.conjunctionGroup.add(coreMesh);

    // Kessler Conjunction Approach Corridor Cone
    const coneGeo = new THREE.ConeGeometry(0.28, 1.85, 22, 1, true);
    coneGeo.rotateZ(Math.PI / 2);
    coneGeo.translate(0.95, 0.08, 0.28);
    const coneMesh = new THREE.Mesh(coneGeo, this.corridorConeMat);
    coneMesh.rotation.y = -0.28;
    this.conjunctionGroup.add(coneMesh);

    // Sculpted COSMOS-1408 Tumbling Metallic Debris Fragment (Rule 4 smooth detail >= 2!)
    const debrisGeo = new THREE.IcosahedronGeometry(0.088, 2);
    const dPos = debrisGeo.getAttribute('position');
    for (let i = 0; i < dPos.count; i++) {
      const vx = dPos.getX(i);
      const vy = dPos.getY(i);
      const vz = dPos.getZ(i);
      const warp = 0.82 + 0.34 * Math.sin(vx * 24.0 + vy * 19.0) * Math.cos(vz * 21.0);
      dPos.setXYZ(i, vx * warp * 1.25, vy * warp * 0.78, vz * warp);
    }
    debrisGeo.computeVertexNormals();
    const debrisMat = new THREE.MeshStandardMaterial({
      map: carbonMat.map,
      normalMap: carbonMat.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      color: new THREE.Color('#fca5a5'),
      emissive: new THREE.Color('#e11d48'),
      emissiveIntensity: 0.75,
      roughness: 0.38,
      metalness: 0.78,
    });
    const debrisMesh = new THREE.Mesh(debrisGeo, debrisMat);
    debrisMesh.castShadow = true;
    debrisMesh.userData = { kind: 'ELLIPSOID' };

    // Twisted structural flange ring bolted to debris fragment
    const debrisFlange = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.012, 8, 18), titaniumMat);
    debrisFlange.rotation.set(0.6, 0.4, 0.2);
    debrisMesh.add(debrisFlange);
    this.conjunctionGroup.add(debrisMesh);

    // Hohmann Phasing Avoidance Vector Arc (luminous telemetry-mint curve)
    const arcPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      arcPts.push(new THREE.Vector3(0, t * 0.36, -0.2 + t * 1.65));
    }
    const hohmannGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
    const hohmannMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.82,
    });
    const hohmannLine = new THREE.Line(hohmannGeo, hohmannMat);
    this.conjunctionGroup.add(hohmannLine);

    return { ellipsoidMesh, coreMesh, debrisMesh, hohmannLine };
  }

  public syncStateToScene(next: OrbitalSceneState): void {
    const prev = this.state;
    this.state = next;

    if (next.activityPhase !== this.directorState.activePhase) {
      this.directorState = selectActivityPhase(
        this.directorState,
        next.activityPhase,
        next.activityAutoCycle,
      );
    } else if (next.activityAutoCycle !== this.directorState.autoCycle) {
      this.directorState = {
        ...this.directorState,
        autoCycle: next.activityAutoCycle,
      };
    }

    // Sync Wave 19 4-Stop Guided Cinematic Camera Tour state cleanly
    if (next.tourActive !== this.tourState.active) {
      this.tourState = next.tourActive
        ? startGuidedTour(this.tourState, next.tourStopId)
        : stopGuidedTour(this.tourState);
      this.sunSnapPending = true;
    } else if (next.tourActive && next.tourStopId !== this.tourState.stopId) {
      this.tourState = selectTourStop(this.tourState, next.tourStopId, true);
      this.sunSnapPending = true;
    }

    // Pre-populate zero-allocation lookup sets/maps outside requestAnimationFrame
    this.routeSatSet.clear();
    for (let i = 0; i < next.routing.satellitePath.length; i++) {
      this.routeSatSet.add(next.routing.satellitePath[i]);
    }
    this.severedSatSet.clear();
    for (let i = 0; i < next.severedSatIds.length; i++) {
      this.severedSatSet.add(next.severedSatIds[i]);
    }
    this.satIndexMap.clear();
    const satCount = Math.min(next.constellation.satellites.length, MAX_SHELL_SATS);
    for (let i = 0; i < satCount; i++) {
      this.satIndexMap.set(next.constellation.satellites[i].satId, i);
    }

    // Update solar illumination intensities & snap sun immediately on lighting/camera transitions
    if (next.sunLightingMode === 'DAYSIDE') {
      this.sunLight.intensity = 4.05;
      this.sunLight.color.set('#ffffff');
      this.earthshineLight.intensity = 1.45;
      this.hemiLight.intensity = 0.88;
    } else if (next.sunLightingMode === 'ECLIPSE') {
      this.sunLight.intensity = 0.58;
      this.sunLight.color.set('#60a5fa');
      this.earthshineLight.intensity = 0.36;
      this.hemiLight.intensity = 0.28;
    } else {
      // TERMINATOR hero lighting: 3/4 raking Gold-Kapton solar key above sweeping twilight terminator + night cities
      this.sunLight.intensity = 3.55;
      this.sunLight.color.set('#fff3d6');
      this.earthshineLight.intensity = 0.92;
      this.hemiLight.intensity = 0.52;
    }

    if (prev.sunLightingMode !== next.sunLightingMode || prev.cameraMode !== next.cameraMode) {
      this.sunSnapPending = true;
    }

    if (next.cameraMode !== this.camState.lastMode) {
      this.camState.lastMode = next.cameraMode;
      this.camState.targetYawOffset = 0;
      this.camState.targetPitchOffset = 0;
      this.camState.targetZoomMul = 1.0;
    }

    if (next.cameraResetTick !== this.camState.lastResetTick) {
      this.camState.lastResetTick = next.cameraResetTick;
      this.camState.targetYawOffset = 0;
      this.camState.targetPitchOffset = 0;
      this.camState.targetZoomMul = 1.0;
    }

    // Update Foster-1992 Ellipsoid & Core colors immediately when burn state or risk changes
    const isSafe = next.burnExecuted || next.conjunctionRisk === 'NOMINAL';
    const isAmber = !next.burnExecuted && next.conjunctionRisk === 'AMBER';
    const primaryHex = isSafe ? '#2dd4bf' : isAmber ? '#f59e0b' : '#fb5a6e';
    const accentHex = isSafe ? '#6ee7b7' : isAmber ? '#fde68a' : '#fbbf24';
    (this.fosterEllipsoidMat.uniforms.uPrimaryColor.value as THREE.Color).set(primaryHex);
    (this.fosterEllipsoidMat.uniforms.uAccentColor.value as THREE.Color).set(accentHex);
    this.fosterEllipsoidMat.uniforms.uOpacity.value = isSafe ? 0.36 : 0.76;

    const coreMat = this.fosterCoreMesh.material as THREE.MeshBasicMaterial;
    coreMat.color.set(primaryHex);
    coreMat.opacity = isSafe ? 0.14 : 0.42;

    (this.corridorConeMat.uniforms.uPrimaryColor.value as THREE.Color).set(
      isSafe ? '#2dd4bf' : '#f43f5e',
    );
    this.corridorConeMat.uniforms.uOpacity.value = isSafe ? 0.16 : 0.44;
    (this.hohmannArcLine.material as THREE.LineBasicMaterial).opacity = next.burnExecuted
      ? 0.96
      : 0.48;

    // Refresh orbital rings & active Dijkstra route geometry if shell/corridor changed
    const shellKey = `${next.constellation.numPlanes}:${next.constellation.inclinationDeg}:${next.constellation.altitudeKm}`;
    const shellChanged = shellKey !== this.lastShellKey;
    if (shellChanged) {
      this.lastShellKey = shellKey;
      this.rebuildOrbitRings(next.constellation);
    }

    const routeKey = `${next.originId}:${next.destinationId}:${next.routing.satellitePath.join(',')}:${next.constellation.altitudeKm}`;
    if (routeKey !== this.lastRouteKey || prev.burnExecuted !== next.burnExecuted) {
      this.lastRouteKey = routeKey;
      this.rebuildActiveRouteAndFiber(next);
    }

    // Dynamically refresh 3D callout metadata on every state mutation (Rule 7!)
    this.refreshCalloutMetadata();

    // Mark cached shadows dirty only when lighting, camera, burn, or orbital shell geometry actually changes
    if (
      shellChanged ||
      prev.sunLightingMode !== next.sunLightingMode ||
      prev.cameraMode !== next.cameraMode ||
      prev.burnExecuted !== next.burnExecuted ||
      prev.tourActive !== next.tourActive ||
      prev.tourStopId !== next.tourStopId
    ) {
      this.runtime.invalidateShadows();
    }
  }

  private refreshCalloutMetadata(): void {
    const st = this.state;
    const activePc = st.burnExecuted ? st.postBurnPc : st.preBurnPc;
    const pcStr = activePc < 1e-12 ? '< 1.0e-12' : activePc.toExponential(2);
    const camStatus = st.burnExecuted ? 'CAM CLEARED' : `${st.conjunctionRisk} ALERT`;
    this.calloutAnchors.length = 0;
    this.calloutAnchors.push(
      {
        id: 'SPACECRAFT',
        worldPos: [this.heroAnchorPos.x, this.heroAnchorPos.y + 0.34, this.heroAnchorPos.z],
        title: `${st.targetSatId} // OPTICAL-ISL`,
        subtitle: `${st.constellation.altitudeKm} km · Δv ${st.deltaVMS.toFixed(2)} m/s`,
        badge: st.burnExecuted ? 'HALL BURN' : '4× LCT LOCK',
        widthPx: 188,
        heightPx: 50,
      },
      {
        id: 'ELLIPSOID',
        worldPos: [
          this.ellipsoidWorldPos.x,
          this.ellipsoidWorldPos.y + 0.28,
          this.ellipsoidWorldPos.z,
        ],
        title: 'FOSTER-1992 3σ B-PLANE',
        subtitle: `Pc ${pcStr} · ${st.burnExecuted ? 'CLICK RESET' : 'CLICK CAM BURN'}`,
        badge: camStatus,
        widthPx: 196,
        heightPx: 50,
      },
    );
  }

  private rebuildOrbitRings(c: ConstellationState): void {
    const posAttr = this.orbitRingsSegments.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const shellR = visualRadiusForAltitude(c.altitudeKm);
    let ptr = 0;
    const segs = 96;
    for (let p = 0; p < c.numPlanes; p++) {
      ptr = buildOrbitRingPoints(shellR, c.inclinationDeg, (360 * p) / c.numPlanes, segs, arr, ptr);
    }
    // Two crossing polar Kessler debris belts + R_E + 50 km atmospheric limb reference ring
    ptr = buildOrbitRingPoints(shellR + 0.06, 82.5, 18.0, segs, arr, ptr);
    ptr = buildOrbitRingPoints(shellR + 0.1, 98.8, 112.0, segs, arr, ptr);
    ptr = buildOrbitRingPoints(R_SCENE_EARTH + 0.35, 0.0, 0.0, segs, arr, ptr);

    posAttr.needsUpdate = true;
    this.orbitRingsSegments.geometry.setDrawRange(0, ptr / 3);
  }

  private rebuildActiveRouteAndFiber(st: OrbitalSceneState): void {
    // Dispose old route tube geometries cleanly
    while (this.activeRouteGroup.children.length > 0) {
      const child = this.activeRouteGroup.children[0] as THREE.Mesh;
      this.activeRouteGroup.remove(child);
      child.geometry.dispose();
    }

    const c = st.constellation;
    const satMap = new Map<string, Vec3>();
    for (const s of c.satellites) satMap.set(s.satId, s.eciKm);

    const originStation = STATION_LIST.find((s) => s.id === st.originId) ?? STATION_LIST[0];
    const destStation = STATION_LIST.find((s) => s.id === st.destinationId) ?? STATION_LIST[5];

    const origEci = latLonToEci(originStation.latDeg, originStation.lonDeg, 0, this.simEpochSeconds);
    const destEci = latLonToEci(destStation.latDeg, destStation.lonDeg, 0, this.simEpochSeconds);
    const origPos = eciToSceneInto(origEci, 0, 0, new THREE.Vector3());
    const destPos = eciToSceneInto(destEci, 0, 0, new THREE.Vector3());

    // Build geodesic subsea SMF-28 fiber arc hugging Earth
    const a = origPos.clone().normalize();
    const b = destPos.clone().normalize();
    const omega = Math.acos(Math.max(-1, Math.min(1, a.dot(b))));
    const sinO = Math.sin(omega);
    const arcPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 56; i++) {
      const t = i / 56;
      const p =
        sinO < 1e-4
          ? a.clone().lerp(b, t).normalize()
          : a
              .clone()
              .multiplyScalar(Math.sin((1 - t) * omega) / sinO)
              .add(b.clone().multiplyScalar(Math.sin(t * omega) / sinO))
              .normalize();
      arcPts.push(p.multiplyScalar(R_SCENE_EARTH + 0.12));
    }
    this.fiberArcLine.geometry.dispose();
    const nextFiberGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
    this.fiberArcLine.geometry = nextFiberGeo;
    this.fiberArcLine.computeLineDistances();

    // Build luminous Dijkstra optical ISL tubes
    this.routeWaypoints.length = 0;
    this.routeWaypoints.push(origPos);
    for (const satId of st.routing.satellitePath) {
      const eci = satMap.get(satId);
      if (eci) {
        const extraLift = satId === st.targetSatId && st.burnExecuted ? 0.34 : 0.0;
        this.routeWaypoints.push(eciToSceneInto(eci, c.altitudeKm, extraLift, new THREE.Vector3()));
      }
    }
    this.routeWaypoints.push(destPos);

    if (this.routeWaypoints.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(this.routeWaypoints, false, 'centripetal', 0.05);
      const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.065, 8, false);
      const tubeMesh = new THREE.Mesh(tubeGeo, this.activeRouteMat);
      this.activeRouteGroup.add(tubeMesh);
    }
  }

  private onFrame(dt: number, elapsedSec: number): void {
    const st = this.state;
    const simDt = st.paused || this.reducedMotion ? 0 : dt;

    // Advance orbital epoch, Living World choreography & Guided Tour smoothly inside Three.js runtime (ZERO React setState per Rule 9!)
    if (simDt > 0) {
      this.simEpochSeconds = (this.simEpochSeconds + simDt * Math.max(1, st.timeWarp) * 0.35) % 86400;
      const stepped = stepActivityDirector(this.directorState, simDt);
      this.directorState = stepped.state;
      if (stepped.phaseChanged) {
        this.callbacks.onActivityPhaseChange?.(this.directorState.activePhase);
      }
      if (this.tourState.active) {
        const steppedTour = stepGuidedTour(this.tourState, simDt);
        this.tourState = steppedTour.state;
        if (steppedTour.stopChanged) {
          this.sunSnapPending = true;
          this.callbacks.onTourStopChange?.(this.tourState.stopId);
        }
      }
    }
    evaluateChoreographyPoseInto(this.directorState, elapsedSec, dt, this.choreographyPose);
    if (this.tourState.active) {
      evaluateTourPoseInto(this.tourState, this.tourPose);
    }

    // Smooth CAM burn animation
    const targetBurn = st.burnExecuted ? 1.0 : 0.0;
    this.burnAnim = dampValue(this.burnAnim, targetBurn, 3.6, dt);
    if (Math.abs(targetBurn - this.burnAnim) < 0.002) this.burnAnim = targetBurn;

    // Update photonic ISL filament, volumetric & Krypton Hall-effect ion plume shaders
    updatePhotonicIslFilamentUniforms(this.laserBeamMat, elapsedSec);
    updateVolumetricFieldUniforms(this.activeRouteMat, elapsedSec * 1.4);
    const pulseRad = st.burnExecuted ? 0.0 : (elapsedSec * 0.45) % 1.2;
    updateVolumetricFieldUniforms(this.fosterEllipsoidMat, elapsedSec, {
      pulseRadius: pulseRad,
    });
    updateVolumetricFieldUniforms(this.corridorConeMat, elapsedSec * 0.8);
    const combinedBurn = Math.max(this.burnAnim, this.choreographyPose.debrisBurnStrength);
    const plumeThrottle =
      st.burnExecuted || this.choreographyPose.debrisBurnStrength > 0.35
        ? 0.92 + 0.08 * Math.sin(elapsedSec * 14.0)
        : 0.22 + 0.05 * Math.sin(elapsedSec * 4.0);
    updateKryptonIonPlumeUniforms(this.ionPlumeMat, elapsedSec, plumeThrottle);
    this.heroPlumeMesh.scale.set(
      1.0 + combinedBurn * 0.28,
      0.48 + combinedBurn * 0.98,
      1.0 + combinedBurn * 0.28,
    );

    // Subtle spacecraft solar array sun-tracking articulation
    const panelPitch = 0.42 + Math.sin(elapsedSec * 0.45) * 0.06;
    this.heroSolarPortWing.rotation.x = panelPitch;
    this.heroSolarStbdWing.rotation.x = panelPitch;

    // Update Walker-Delta 72/6/1 Instanced Satellite Shell (ZERO per-frame Set/Map allocations!)
    const c = st.constellation;
    const isCloseCam = this.tourState.active
      ? this.tourPose.isCloseCam
      : st.cameraMode === 'RENDEZVOUS' || st.cameraMode === 'BPLANE';
    const count = Math.min(c.satellites.length, MAX_SHELL_SATS);
    this.satBusInstanced.count = count;
    this.satWingInstanced.count = count;
    this.satIdByIndex.length = count;

    while (this.satPosCache.length < count) {
      this.satPosCache.push(new THREE.Vector3());
    }

    const colGold = this.runtime.scratch.colorA;
    let heroIdx = 0;

    for (let i = 0; i < count; i++) {
      const sat = c.satellites[i];
      this.satIdByIndex[i] = sat.satId;
      const isTarget = sat.satId === st.targetSatId;
      const isSevered = this.severedSatSet.has(sat.satId);
      const isOnRoute = this.routeSatSet.has(sat.satId);
      if (isTarget) heroIdx = i;

      // Subtle continuous orbital advancement along plane without allocating arrays
      const pos = eciToSceneInto(
        sat.eciKm,
        c.altitudeKm,
        isTarget ? this.burnAnim * 0.34 + this.choreographyPose.orbitalLiftDelta : 0,
        this.satPosCache[i],
      );

      this.dummyObj.position.copy(pos);
      this.dummyObj.lookAt(0, 0, 0);
      // Hide tiny micro-satellite proxy at targetSatId when in close-up Rendezvous/BPlane/Tour close-up
      const hideProxy = isTarget && isCloseCam;
      const s = hideProxy ? 0.0001 : isOnRoute ? 1.38 : isSevered ? 1.25 : 1.0;
      this.dummyObj.scale.setScalar(s);
      this.dummyObj.updateMatrix();
      this.satBusInstanced.setMatrixAt(i, this.dummyObj.matrix);
      this.satWingInstanced.setMatrixAt(i, this.dummyObj.matrix);

      if (isSevered) colGold.set('#fb5a6e');
      else if (isOnRoute) colGold.set('#34d399');
      else if (isTarget) colGold.set('#f0c66e');
      else colGold.set('#d9a441');
      this.satBusInstanced.setColorAt(i, colGold);
    }
    this.satBusInstanced.instanceMatrix.needsUpdate = true;
    this.satWingInstanced.instanceMatrix.needsUpdate = true;
    if (this.satBusInstanced.instanceColor) this.satBusInstanced.instanceColor.needsUpdate = true;

    // Position Hero Sculpted Spacecraft in exact RTN orbital frame of targetSatId
    const targetSat = c.satellites[heroIdx] ?? c.satellites[0];
    this.heroAnchorPos.copy(this.satPosCache[heroIdx] ?? this.scratchPosA.set(6, 8, -6));
    // Radial Up (away from Earth center)
    this.basisY.copy(this.heroAnchorPos).normalize();
    // Forward orbital velocity tangent in Three.js coordinates (vx, vz, -vy)
    this.basisZ
      .set(targetSat.velocityKmS[0], targetSat.velocityKmS[2], -targetSat.velocityKmS[1])
      .normalize();
    // Cross-track Right
    this.basisX.crossVectors(this.basisY, this.basisZ).normalize();
    // Re-orthogonalize Z
    this.basisZ.crossVectors(this.basisX, this.basisY).normalize();
    this.basisMat.makeBasis(this.basisX, this.basisY, this.basisZ);
    this.heroQuat.setFromRotationMatrix(this.basisMat);

    // Smoothly size hero spacecraft between close-up Rendezvous/B-Plane and wide Shell/Aurora views
    const targetHeroScale = isCloseCam ? 1.0 : 0.42;
    this.heroVisualScale = dampValue(this.heroVisualScale, targetHeroScale, 6.0, dt);

    // Compute exact orbital solar terminator & spacecraft key light vectors
    if (isCloseCam) {
      if (st.sunLightingMode === 'DAYSIDE') {
        this.sunDirTarget
          .set(0, 0, 0)
          .addScaledVector(this.basisX, -0.18)
          .addScaledVector(this.basisY, 0.94)
          .addScaledVector(this.basisZ, 0.28)
          .normalize();
        this.keyLightDir
          .set(0, 0, 0)
          .addScaledVector(this.basisX, -0.32)
          .addScaledVector(this.basisY, 0.88)
          .addScaledVector(this.basisZ, 0.35)
          .normalize();
      } else if (st.sunLightingMode === 'ECLIPSE') {
        this.sunDirTarget
          .set(0, 0, 0)
          .addScaledVector(this.basisX, 0.28)
          .addScaledVector(this.basisY, -0.94)
          .addScaledVector(this.basisZ, 0.20)
          .normalize();
        this.keyLightDir
          .set(0, 0, 0)
          .addScaledVector(this.basisX, 0.55)
          .addScaledVector(this.basisY, 0.25)
          .addScaledVector(this.basisZ, -0.79)
          .normalize();
      } else {
        // TERMINATOR: Sunlit cobalt ocean left -> warm sunset arc center -> nocturnal pinpoint golden cities right!
        this.sunDirTarget
          .set(0, 0, 0)
          .addScaledVector(this.basisX, -0.74)
          .addScaledVector(this.basisY, -0.20)
          .addScaledVector(this.basisZ, -0.64)
          .normalize();
        this.keyLightDir
          .set(0, 0, 0)
          .addScaledVector(this.basisX, -0.74)
          .addScaledVector(this.basisY, 0.46)
          .addScaledVector(this.basisZ, 0.49)
          .normalize();
      }
    } else if (st.cameraMode === 'AURORA') {
      if (st.sunLightingMode === 'DAYSIDE') {
        this.sunDirTarget.set(0.55, 0.65, 0.52).normalize();
      } else if (st.sunLightingMode === 'ECLIPSE') {
        this.sunDirTarget.set(-0.62, -0.58, -0.52).normalize();
      } else {
        this.sunDirTarget.set(-0.74, -0.22, -0.63).normalize();
      }
      this.keyLightDir.copy(this.sunDirTarget);
    } else {
      // SHELL Walker-Delta global framing
      if (st.sunLightingMode === 'DAYSIDE') {
        this.sunDirTarget.set(0.62, 0.56, 0.55).normalize();
      } else if (st.sunLightingMode === 'ECLIPSE') {
        this.sunDirTarget.set(-0.64, -0.44, -0.63).normalize();
      } else {
        this.sunDirTarget.set(0.72, 0.24, -0.65).normalize();
      }
      this.keyLightDir.copy(this.sunDirTarget);
    }

    if (this.sunSnapPending) {
      this.sunSnapPending = false;
      this.sunDirCurrent.copy(this.sunDirTarget);
    } else {
      dampVector3(this.sunDirCurrent, this.sunDirTarget, 8.0, dt).normalize();
    }

    // Update Earth shaders & rotation with exact synced sun direction
    this.earthGroup.rotation.y = EARTH_OMEGA_RAD_S * this.simEpochSeconds;
    updateEarthTerminatorUniforms(this.earthSurfaceMat, elapsedSec, st.kpIndex, this.sunDirCurrent);
    updateOrbitalEarthHorizonUniforms(this.earthHorizonMat, elapsedSec, st.kpIndex, this.sunDirCurrent);

    this.heroSatelliteGroup.position.copy(this.heroAnchorPos);
    this.heroSatelliteGroup.quaternion.copy(this.heroQuat);
    this.heroSatelliteGroup.scale.setScalar(this.heroVisualScale);

    // Position 3D Foster-1992 Ellipsoid & approaching COSMOS-1408 debris relative to hero RTN frame
    // When burn executes, spacecraft rises radially (+basisY) and phases along-track away from ellipsoid!
    const nomPos = eciToSceneInto(targetSat.eciKm, c.altitudeKm, 0, this.scratchPosA);
    this.conjunctionGroup.position.copy(nomPos);
    this.conjunctionGroup.quaternion.copy(this.heroQuat);
    // Offset ellipsoid slightly starboard-fore so Cam #1 frames BOTH hero spacecraft & ellipsoid cleanly!
    const offsetX = 0.72 * this.heroVisualScale;
    const offsetY = (-0.08 - this.burnAnim * 0.22) * this.heroVisualScale;
    const offsetZ = (0.48 - this.burnAnim * 0.28) * this.heroVisualScale;
    this.conjunctionGroup.position
      .addScaledVector(this.basisX, offsetX)
      .addScaledVector(this.basisY, offsetY)
      .addScaledVector(this.basisZ, offsetZ);
    this.conjunctionGroup.scale.setScalar(this.heroVisualScale);
    this.ellipsoidWorldPos.copy(this.conjunctionGroup.position);

    // Animate approaching COSMOS-1408 debris tumbling cleanly inside/through the corridor
    const debOsc = Math.sin(elapsedSec * 0.85) * 0.22;
    this.debrisHeroMesh.position.set(0.32 + debOsc, 0.04, 0.18 + debOsc * 0.6);
    this.debrisHeroMesh.rotation.x = elapsedSec * 1.1;
    this.debrisHeroMesh.rotation.y = elapsedSec * 0.85;
    this.conjunctionGroup.updateMatrixWorld(true);
    this.debrisHeroMesh.getWorldPosition(this.debrisWorldPos);

    // Transform live COSMOS-1408 debris position into Hero RTN local frame for exact laser ablation tracking
    this.heroInvQuat.copy(this.heroQuat).invert();
    this.debrisInHeroLocal
      .subVectors(this.debrisWorldPos, this.heroAnchorPos)
      .applyQuaternion(this.heroInvQuat)
      .divideScalar(Math.max(0.01, this.heroVisualScale));

    // Update Wave 21A Orbital Robotics Rig (MEV-3 Tug + Canadarm-3 + Cryo Lines + Debris-Interceptor + ISL Relay)
    this.livingActors.update(
      this.choreographyPose,
      elapsedSec,
      this.heroAnchorPos,
      this.heroQuat,
      this.heroVisualScale,
      isCloseCam,
      st.burnExecuted,
      this.debrisInHeroLocal,
    );

    // Subtle pulsing on Foster 3-sigma ellipsoid when RED alert is active
    const alertPulse =
      !st.burnExecuted && st.conjunctionRisk !== 'NOMINAL'
        ? 1.0 + 0.07 * Math.sin(elapsedSec * 4.2)
        : 0.92;
    this.fosterEllipsoidMesh.scale.set(0.34 * alertPulse, 0.25 * alertPulse, 0.58 * alertPulse);

    // Keep directional solar key & shadow frustum locked onto the hero spacecraft
    this.sunLight.position
      .copy(this.heroAnchorPos)
      .addScaledVector(this.keyLightDir, 9.0);
    this.sunLight.target.position.copy(this.heroAnchorPos);
    this.sunLight.target.updateMatrixWorld();

    // Earthshine rim bounces up from Earth center through spacecraft belly
    this.earthshineLight.position
      .copy(this.heroAnchorPos)
      .addScaledVector(this.basisY, -6.0);

    // Update Optical ISL 4-terminal LineSegments (1 draw call, zero per-frame Map allocation!)
    this.islLineSegments.visible = st.showIslMesh && !isCloseCam;
    if (this.islLineSegments.visible) {
      const arr = this.islPosAttr.array as Float32Array;
      let ptr = 0;
      const maxLinks = Math.min(c.islLinks.length, MAX_ISL_SEGMENTS);
      for (let k = 0; k < maxLinks; k++) {
        const link = c.islLinks[k];
        if (this.severedSatSet.has(link.fromSat) || this.severedSatSet.has(link.toSat)) continue;
        const ia = this.satIndexMap.get(link.fromSat);
        const ib = this.satIndexMap.get(link.toSat);
        if (ia === undefined || ib === undefined) continue;
        const pa = this.satPosCache[ia];
        const pb = this.satPosCache[ib];
        arr[ptr++] = pa.x;
        arr[ptr++] = pa.y;
        arr[ptr++] = pa.z;
        arr[ptr++] = pb.x;
        arr[ptr++] = pb.y;
        arr[ptr++] = pb.z;
      }
      this.islPosAttr.needsUpdate = true;
      this.islLineSegments.geometry.setDrawRange(0, ptr / 3);
    }

    // Update Catalog Debris InstancedMesh
    this.catalogDebrisInstanced.visible = st.showDebrisShell;
    const debCount = Math.min(c.debris.length, MAX_DEBRIS_CATALOG);
    this.catalogDebrisInstanced.count = debCount;
    for (let i = 0; i < debCount; i++) {
      const d = c.debris[i];
      eciToSceneInto(d.eciKm, d.altitudeKm, 0.05, this.dummyObj.position);
      this.dummyObj.rotation.set(elapsedSec * 0.9 + i, elapsedSec * 0.7, 0);
      this.dummyObj.scale.setScalar(1.0);
      this.dummyObj.updateMatrix();
      this.catalogDebrisInstanced.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.catalogDebrisInstanced.instanceMatrix.needsUpdate = true;

    // Update Sculpted Relay Gateway Terminals (culled in close-up spacecraft orbital inspection!)
    for (const station of STATION_LIST) {
      const entry = this.stationMeshes.get(station.id);
      if (!entry) continue;
      entry.group.visible = !isCloseCam;
      if (!entry.group.visible) continue;
      const eci = latLonToEci(station.latDeg, station.lonDeg, 0, this.simEpochSeconds);
      eciToSceneInto(eci, 0, 0.04, entry.group.position);
      entry.group.lookAt(0, 0, 0);
      entry.group.rotateY(Math.PI);
      if (station.id === st.originId) {
        entry.beacon.material = this.stationMatOrigin;
        entry.group.scale.setScalar(1.32);
      } else if (station.id === st.destinationId) {
        entry.beacon.material = this.stationMatDest;
        entry.group.scale.setScalar(1.32);
      } else {
        entry.beacon.material = this.stationMatBase;
        entry.group.scale.setScalar(0.88);
      }
    }

    // Animate photon data pulses along Dijkstra Optical ISL route
    this.activeRouteGroup.visible = !isCloseCam;
    this.fiberArcLine.visible = !isCloseCam;
    this.photonInstanced.visible = !isCloseCam && this.routeWaypoints.length >= 2;
    if (this.photonInstanced.visible) {
      const segCount = this.routeWaypoints.length - 1;
      for (let i = 0; i < PHOTON_PULSE_COUNT; i++) {
        const tGlobal = ((elapsedSec * 0.32 + i / PHOTON_PULSE_COUNT) % 1.0) * segCount;
        const idx = Math.min(segCount - 1, Math.floor(tGlobal));
        const frac = tGlobal - idx;
        this.dummyObj.position.lerpVectors(
          this.routeWaypoints[idx],
          this.routeWaypoints[idx + 1],
          frac,
        );
        this.dummyObj.scale.setScalar(1.0);
        this.dummyObj.updateMatrix();
        this.photonInstanced.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.photonInstanced.instanceMatrix.needsUpdate = true;
    }

    // Update Camera Smoothly Across All 4 Cinematic Modes
    this.updateCamera(dt, elapsedSec);

    // Project active hover/selected 3D callout pins (direct DOM callback, zero setState!)
    const nowMs = performance.now();
    if (this.callbacks.onCalloutsFrame && nowMs - this.lastCalloutFrameMs >= 90) {
      this.lastCalloutFrameMs = nowMs;
      this.refreshCalloutMetadata();
      const rect = this.getCanvasRect();
      const pins = this.calloutManager.projectVisiblePins(
        this.calloutAnchors,
        {
          hoveredId: this.hoveredTarget,
          selectedId: null,
        },
        this.camera,
        rect.width || 960,
        rect.height || 620,
      );
      this.callbacks.onCalloutsFrame(pins);
    }
  }

  private updateCamera(dt: number, elapsedSec: number): void {
    const mode = this.state.cameraMode;
    const damp = dampFactor(5.8, dt);
    this.camState.yawOffset += (this.camState.targetYawOffset - this.camState.yawOffset) * damp;
    this.camState.pitchOffset += (this.camState.targetPitchOffset - this.camState.pitchOffset) * damp;
    this.camState.zoomMul += (this.camState.targetZoomMul - this.camState.zoomMul) * damp;

    const zMul = this.camState.zoomMul;
    const yaw = this.camState.yawOffset;
    const pitch = this.camState.pitchOffset;
    let alignHeroUp = mode === 'RENDEZVOUS' || mode === 'BPLANE';

    if (this.tourState.active) {
      const tp = this.tourPose;
      alignHeroUp = tp.isCloseCam;
      if (tp.stopId === 'MEV_SERVICING' || tp.stopId === 'OPTICAL_ISL') {
        // Close-up RTN hero glide across MEV-3 Robotic Servicing Arm or Optical ISL Lasercom Turrets
        this.camState.targetPos
          .copy(this.heroAnchorPos)
          .addScaledVector(this.basisX, tp.camX * zMul)
          .addScaledVector(this.basisY, tp.camY * zMul)
          .addScaledVector(this.basisZ, tp.camZ * zMul);
        this.camState.targetLook
          .copy(this.heroAnchorPos)
          .addScaledVector(this.basisX, tp.lookX)
          .addScaledVector(this.basisY, tp.lookY)
          .addScaledVector(this.basisZ, tp.lookZ);
      } else if (tp.stopId === 'WALKER_SHELL') {
        // Global Walker-Delta 72/6/1 orbital shell spherical glide
        const r = tp.camX * zMul;
        const theta = tp.camY;
        const phi = tp.camZ;
        this.camState.targetPos.set(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta),
        );
        this.camState.targetLook.set(tp.lookX, tp.lookY, tp.lookZ);
      } else {
        // GROUND_PASS: Low-orbit horizon pass directly above the active Origin Ground Gateway
        const originStation =
          STATION_LIST.find((s) => s.id === this.state.originId) ?? STATION_LIST[0];
        const eci = latLonToEci(
          originStation.latDeg,
          originStation.lonDeg,
          0,
          this.simEpochSeconds,
        );
        eciToSceneInto(eci, 0, 0.04, this.groundPassOriginPos);
        this.groundPassNormal.copy(this.groundPassOriginPos).normalize();
        this.groundPassEast.crossVectors(this.worldUpVec, this.groundPassNormal);
        if (this.groundPassEast.lengthSq() < 1e-4) {
          this.groundPassEast.set(1, 0, 0);
        } else {
          this.groundPassEast.normalize();
        }
        this.groundPassNorth
          .crossVectors(this.groundPassNormal, this.groundPassEast)
          .normalize();

        this.camState.targetPos
          .copy(this.groundPassNormal)
          .multiplyScalar(tp.camX * zMul)
          .addScaledVector(this.groundPassEast, tp.camY * zMul)
          .addScaledVector(this.groundPassNorth, tp.camZ * zMul);
        this.camState.targetLook.copy(this.groundPassOriginPos).multiplyScalar(0.72);
      }
    } else if (mode === 'RENDEZVOUS') {
      // Hero Cam #1: Dramatic 3/4 orbital close-to-mid framing of Gold-Kapton satellite + sculpted AESA
      // fore-deck + MEV-3 Servicing Tug w/ Canadarm-3 + Debris-Interceptor Laser + Foster 3-sigma ellipsoid!
      const dist = 2.68 * zMul;
      const baseYaw = -0.78 + yaw + Math.sin(elapsedSec * 0.14) * 0.03;
      const basePitch = 0.25 + pitch;
      const cx = Math.sin(baseYaw) * Math.cos(basePitch) * dist;
      const cy = Math.sin(basePitch) * dist;
      const cz = Math.cos(baseYaw) * Math.cos(basePitch) * dist;

      this.camState.targetPos
        .copy(this.heroAnchorPos)
        .addScaledVector(this.basisX, cx + 0.34)
        .addScaledVector(this.basisY, cy + 0.22)
        .addScaledVector(this.basisZ, cz);

      // Look slightly down & starboard toward the satellite + ellipsoid + curved Earth limb below
      this.camState.targetLook
        .copy(this.heroAnchorPos)
        .addScaledVector(this.basisX, 0.22)
        .addScaledVector(this.basisY, -0.32)
        .addScaledVector(this.basisZ, 0.14);
    } else if (mode === 'BPLANE') {
      // Cam #3: Tactical B-Plane Conjunction Encounter Camera looking straight down approach corridor
      const dist = 2.05 * zMul;
      const baseYaw = 0.42 + yaw;
      const basePitch = 0.22 + pitch;
      this.camState.targetPos
        .copy(this.ellipsoidWorldPos)
        .addScaledVector(this.basisX, Math.sin(baseYaw) * dist)
        .addScaledVector(this.basisY, Math.sin(basePitch) * dist + 0.25)
        .addScaledVector(this.basisZ, Math.cos(baseYaw) * dist);
      this.camState.targetLook.lerpVectors(this.heroAnchorPos, this.ellipsoidWorldPos, 0.55);
    } else if (mode === 'AURORA') {
      // Cam #4: High-Inclination Polar Aurora & Geomagnetic Drag vantage over the Northern Auroral Oval
      const r = 21.5 * zMul;
      const theta = 0.55 + yaw + elapsedSec * 0.04;
      const phi = Math.max(0.28, Math.min(1.15, 0.52 + pitch));
      this.camState.targetPos.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta),
      );
      this.camState.targetLook.set(0, 4.2, 0);
    } else {
      // Cam #2: Walker-Delta 53°: 72/6/1 Global Orbital Shell + NYC->TYO Laser ISL vs Subsea Fiber
      const r = 29.5 * zMul;
      const theta = 0.72 + yaw + (this.state.paused ? 0 : elapsedSec * 0.035);
      const phi = Math.max(0.25, Math.min(2.6, 1.06 + pitch));
      this.camState.targetPos.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta),
      );
      this.camState.targetLook.set(0, 0, 0);
    }

    if (!this.camState.initialized) {
      this.camState.initialized = true;
      this.camState.currentPos.copy(this.camState.targetPos);
      this.camState.currentLook.copy(this.camState.targetLook);
    } else {
      const posSpeed = this.tourState.active ? 4.4 : 5.6;
      const lookSpeed = this.tourState.active ? 5.0 : 6.2;
      dampVector3(this.camState.currentPos, this.camState.targetPos, posSpeed, dt);
      dampVector3(this.camState.currentLook, this.camState.targetLook, lookSpeed, dt);
    }

    this.camera.position.copy(this.camState.currentPos);
    // Keep horizon cleanly aligned with Earth radial Up in close orbital modes!
    if (alignHeroUp) {
      this.scratchVecC.copy(this.basisY);
      this.camera.up.lerp(this.scratchVecC, dampFactor(6.0, dt)).normalize();
    } else {
      this.scratchVecC.set(0, 1, 0);
      this.camera.up.lerp(this.scratchVecC, dampFactor(6.0, dt)).normalize();
    }
    this.camera.lookAt(this.camState.currentLook);
  }

  private getCanvasRect(): DOMRect {
    if (!this.cachedCanvasRect) {
      this.cachedCanvasRect = this.runtime.renderer.domElement.getBoundingClientRect();
    }
    return this.cachedCanvasRect;
  }

  private raycastAtClientPoint(clientX: number, clientY: number): {
    kind: 'ELLIPSOID' | 'SPACECRAFT' | 'SHELL_SAT' | null;
    satId?: string;
  } {
    const rect = this.getCanvasRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return { kind: null };
    }
    this.pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = this.runtime.scratch.raycaster;
    raycaster.setFromCamera(this.pointerNdc, this.camera);

    const isCloseCam = this.tourState.active
      ? this.tourPose.isCloseCam
      : this.state.cameraMode === 'RENDEZVOUS' || this.state.cameraMode === 'BPLANE';

    if (isCloseCam) {
      const closeHits = raycaster.intersectObjects(
        [this.fosterEllipsoidMesh, this.fosterCoreMesh, this.debrisHeroMesh, this.heroHitboxMesh],
        false,
      );
      if (closeHits.length > 0) {
        const kind = closeHits[0].object.userData?.kind;
        if (kind === 'ELLIPSOID') return { kind: 'ELLIPSOID' };
        if (kind === 'SPACECRAFT') return { kind: 'SPACECRAFT' };
      }
      return { kind: null };
    }

    // In Shell / Aurora view, raycast Walker-Delta InstancedMesh to sever/restore Optical ISL
    const instHits = raycaster.intersectObject(this.satBusInstanced, false);
    if (instHits.length > 0 && instHits[0].instanceId !== undefined) {
      const satId = this.satIdByIndex[instHits[0].instanceId];
      if (satId) return { kind: 'SHELL_SAT', satId };
    }
    return { kind: null };
  }

  private handlePointerDown(e: PointerEvent): void {
    this.camState.isDragging = true;
    this.cachedCanvasRect = null;
    this.camState.downX = e.clientX;
    this.camState.downY = e.clientY;
    this.camState.lastX = e.clientX;
    this.camState.lastY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.camState.isDragging) {
      const dx = e.clientX - this.camState.lastX;
      const dy = e.clientY - this.camState.lastY;
      this.camState.lastX = e.clientX;
      this.camState.lastY = e.clientY;
      if (
        this.tourState.active &&
        Math.hypot(e.clientX - this.camState.downX, e.clientY - this.camState.downY) > 4
      ) {
        this.tourState = stopGuidedTour(this.tourState);
        this.callbacks.onTourInterrupt?.();
      }
      this.camState.targetYawOffset -= dx * 0.0065;
      this.camState.targetPitchOffset = Math.max(
        -0.85,
        Math.min(0.85, this.camState.targetPitchOffset + dy * 0.0055),
      );
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 46) {
      return;
    }
    this.lastHoverRaycastMs = now;

    // Hover feedback (only notify when target changes — zero continuous React churn)
    const hit = this.raycastAtClientPoint(e.clientX, e.clientY);
    const nextHover =
      hit.kind === 'SHELL_SAT' ? hit.satId ?? null : hit.kind;
    this.hoveredTarget = nextHover;
    if (nextHover !== this.lastHoverString) {
      this.lastHoverString = nextHover;
      const dom = this.runtime.renderer.domElement;
      dom.style.cursor = nextHover ? 'pointer' : 'grab';
      this.callbacks.onHoverChange?.(nextHover);
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.camState.isDragging) return;
    this.camState.isDragging = false;
    const moveDist = Math.hypot(e.clientX - this.camState.downX, e.clientY - this.camState.downY);
    if (moveDist < 6) {
      const hit = this.raycastAtClientPoint(e.clientX, e.clientY);
      if (hit.kind === 'ELLIPSOID' || hit.kind === 'SPACECRAFT') {
        this.callbacks.onClickEllipsoidBurn();
      } else if (hit.kind === 'SHELL_SAT' && hit.satId) {
        this.callbacks.onClickShellSatellite(hit.satId);
      }
    }
  }

  private handleWheel(e: WheelEvent): void {
    // Rule 12 (Anti-Scroll-Trap Law): bare mouse wheel MUST scroll the page natively!
    // Only zoom the 3D camera when holding Ctrl / Meta / Alt.
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      return;
    }
    e.preventDefault();
    this.zoomBy(e.deltaY * 0.0008);
  }

  public zoomBy(deltaMul: number): void {
    this.camState.targetZoomMul = Math.max(
      0.58,
      Math.min(1.85, this.camState.targetZoomMul + deltaMul),
    );
  }

  /**
   * Synchronous PNG snapshot for export buttons (works with preserveDrawingBuffer: false per Rule 10!).
   */
  public captureSnapshotDataUrl(): string {
    this.runtime.renderer.render(this.scene, this.camera);
    return this.runtime.renderer.domElement.toDataURL('image/png');
  }

  public dispose(): void {
    const dom = this.runtime.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('scroll', this.onScrollInvalidateBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    this.reducedMotionMql?.removeEventListener?.('change', this.onReducedMotionChange);
    this.livingActors.dispose();
    this.runtime.dispose();
  }
}
