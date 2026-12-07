import * as THREE from "three";
import type { OrbitalChoreographyPose } from "../engines/orbitalActivityDirector";

export interface LivingOrbitalMaterials {
  readonly kaptonMat: THREE.MeshStandardMaterial;
  readonly solarMat: THREE.MeshStandardMaterial;
  readonly titaniumMat: THREE.MeshStandardMaterial;
  readonly obsidianMat: THREE.MeshStandardMaterial;
  readonly carbonMat: THREE.MeshStandardMaterial;
}

const ISL_PACKET_COUNT = 5;
const ABLATION_PULSE_COUNT = 4;
const CRYO_SEGMENTS_PER_LINE = 8;
const CRYO_PULSE_COUNT = 6;
const APPROACH_RING_COUNT = 4;
const BURN_CHEVRON_COUNT = 6;

const ARM_L1 = 0.27;
const ARM_L2 = 0.26;

function createMiniDishGeometry(radius: number, depth: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector2(Math.max(0.003, t * radius), depth * t * t));
  }
  for (let i = 10; i >= 0; i--) {
    const t = i / 10;
    pts.push(new THREE.Vector2(Math.max(0.003, t * radius), depth * t * t - 0.006));
  }
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

function createNozzleBellGeometry(throatR: number, exitR: number, len: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(throatR * 0.82, 0),
    new THREE.Vector2(throatR, len * 0.18),
    new THREE.Vector2(exitR * 0.84, len * 0.65),
    new THREE.Vector2(exitR, len),
    new THREE.Vector2(exitR * 0.88, len),
    new THREE.Vector2(throatR * 0.65, len * 0.22),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Wave 21A Context-Authentic Non-Human Interactive Orbital Robotics Rig for Helios Orbital LEO.
 * - Primary Actor: MEV-3 Autonomous Orbital Servicing Tug w/ Articulated Canadarm-3 Grapple Arm
 *   & Pulsing Cryogenic Propellant Transfer Umbilical Lines.
 * - Secondary Actor: Autonomous Kessler Debris-Interceptor Micro-Sat w/ Live Laser Ablation Beam,
 *   3D Tracking Reticle on COSMOS-1408, and 1550 nm Optical ISL Laser Relay.
 * Zero PointLights, zero per-frame allocations, complete GPU disposal.
 */
export class LivingOrbitalActorsRig {
  public readonly root = new THREE.Group();

  // 1. Primary Actor: MEV-3 Autonomous Orbital Servicing Tug
  private readonly mevTugGroup = new THREE.Group();
  private readonly mevPortInnerPivot = new THREE.Group();
  private readonly mevPortOuterPivot = new THREE.Group();
  private readonly mevStbdInnerPivot = new THREE.Group();
  private readonly mevStbdOuterPivot = new THREE.Group();
  private readonly mevRcsPlumes: THREE.Mesh[] = [];
  private readonly mevRcsPlumeMat: THREE.MeshBasicMaterial;
  private readonly mevCryoTankRingMat: THREE.MeshBasicMaterial;
  private readonly mevStatusLedMat: THREE.MeshBasicMaterial;

  // 1b. Articulated Canadarm-3 Robotic Grapple Arm (Analytic 2-Link IK in root space)
  private readonly armRootGroup = new THREE.Group();
  private readonly armShoulderGroup = new THREE.Group();
  private readonly armUpperBoomGroup = new THREE.Group();
  private readonly armElbowGroup = new THREE.Group();
  private readonly armForearmBoomGroup = new THREE.Group();
  private readonly armWristGroup = new THREE.Group();
  private readonly armClawPivots: THREE.Group[] = [];
  private readonly armServoLedMat: THREE.MeshBasicMaterial;
  private readonly armLidarBeamMesh: THREE.Mesh;
  private readonly armLidarBeamMat: THREE.MeshBasicMaterial;

  // 1c. Twin Pulsing Cryogenic Propellant Transfer Umbilical Lines
  private readonly cryoLinesGroup = new THREE.Group();
  private readonly cryoSegmentsA: THREE.Mesh[] = [];
  private readonly cryoSegmentsB: THREE.Mesh[] = [];
  private readonly cryoPulsesA: THREE.Mesh[] = [];
  private readonly cryoPulsesB: THREE.Mesh[] = [];
  private readonly cryoTubeMat: THREE.MeshStandardMaterial;
  private readonly cryoPulseMat: THREE.MeshBasicMaterial;

  // 2. Secondary Actor: Autonomous Kessler Debris-Interceptor Micro-Sat
  private readonly interceptorGroup = new THREE.Group();
  private readonly interceptorTurretGroup = new THREE.Group();
  private readonly interceptorLensMat: THREE.MeshBasicMaterial;
  private readonly interceptorRcsPlumes: THREE.Mesh[] = [];
  private readonly interceptorRcsMat: THREE.MeshBasicMaterial;

  // 2b. Laser Ablation Beam + 3D Rotating Tracking Reticle on COSMOS-1408 Debris
  private readonly ablationGroup = new THREE.Group();
  private readonly ablationCoreMesh: THREE.Mesh;
  private readonly ablationHaloMesh: THREE.Mesh;
  private readonly ablationCoreMat: THREE.MeshBasicMaterial;
  private readonly ablationHaloMat: THREE.MeshBasicMaterial;
  private readonly ablationPulses: THREE.Mesh[] = [];
  private readonly ablationPulseMat: THREE.MeshBasicMaterial;

  private readonly debrisReticleGroup = new THREE.Group();
  private readonly reticleOuterRing: THREE.Mesh;
  private readonly reticleInnerRing: THREE.Mesh;
  private readonly reticleSparkMesh: THREE.Mesh;
  private readonly reticleOuterMat: THREE.MeshBasicMaterial;
  private readonly reticleInnerMat: THREE.MeshBasicMaterial;
  private readonly reticleSparkMat: THREE.MeshBasicMaterial;

  // 3. Orbital Hub Capture Lock Ring + MEV-3 Rendezvous Corridor Guides
  private readonly captureRingGroup = new THREE.Group();
  private readonly captureRingMat: THREE.MeshStandardMaterial;
  private readonly captureRingHaloMat: THREE.MeshBasicMaterial;
  private readonly approachCorridorGroup = new THREE.Group();
  private readonly approachGuideMat: THREE.MeshBasicMaterial;

  // 4. 1550 nm Optical ISL Laser Relay Beam (Host Satellite LCT <-> Interceptor Micro-Sat)
  private readonly islRelayGroup = new THREE.Group();
  private readonly islCoreMesh: THREE.Mesh;
  private readonly islHaloMesh: THREE.Mesh;
  private readonly islCoreMat: THREE.MeshBasicMaterial;
  private readonly islHaloMat: THREE.MeshBasicMaterial;
  private readonly islPackets: THREE.Mesh[] = [];
  private readonly islPacketMat: THREE.MeshBasicMaterial;

  // 5. Amber Delta-V Debris-Avoidance Burn Ring on Host Satellite Aft Plane
  private readonly burnRingGroup = new THREE.Group();
  private readonly burnOuterRingMat: THREE.MeshBasicMaterial;
  private readonly burnInnerRingMat: THREE.MeshBasicMaterial;
  private readonly burnChevronMat: THREE.MeshBasicMaterial;
  private readonly burnChevrons: THREE.Mesh[] = [];

  // Owned GPU resources tracked for strict disposal
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];

  // Pre-allocated scratch math objects (ZERO per-frame heap allocations!)
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpC = new THREE.Vector3();
  private readonly tmpD = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpBend = new THREE.Vector3();
  private readonly tmpCross = new THREE.Vector3();
  private readonly tmpStart = new THREE.Vector3();
  private readonly tmpEnd = new THREE.Vector3();
  private readonly tmpCtrl = new THREE.Vector3();
  private readonly tmpBezPrev = new THREE.Vector3();
  private readonly tmpBezCurr = new THREE.Vector3();
  private readonly tmpCollar = new THREE.Vector3(0, 0.008, 0.334);
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpPoleHint = new THREE.Vector3(-0.52, 0.82, 0.22).normalize();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpColorA = new THREE.Color();
  private readonly tmpColorB = new THREE.Color();

  public constructor(sharedMats: LivingOrbitalMaterials) {
    this.root.name = "HeliosOrbitalRoboticsRig";

    // Materials for MEV-3 Servicing Tug & Canadarm-3
    this.mevRcsPlumeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.mevCryoTankRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.mevStatusLedMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.94,
      }),
    );
    this.armServoLedMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.armLidarBeamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.cryoTubeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.25,
        transparent: true,
        opacity: 0.92,
        roughness: 0.25,
        metalness: 0.45,
      }),
    );
    this.cryoPulseMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa7f3d0,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    // 1. Build Primary Actor: MEV-3 Autonomous Orbital Servicing Tug + Canadarm-3 + Cryo Lines
    this.buildMevServicingTug(sharedMats);
    this.armLidarBeamMesh = this.buildCanadarmGrappleArm(sharedMats);
    this.buildCryogenicTransferLines();
    this.root.add(this.mevTugGroup, this.armRootGroup, this.cryoLinesGroup);

    // 2. Build Secondary Actor: Autonomous Kessler Debris-Interceptor Micro-Sat
    this.interceptorLensMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.95,
      }),
    );
    this.interceptorRcsMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.buildDebrisInterceptorMicroSat(sharedMats);
    this.root.add(this.interceptorGroup);

    // 2b. Build Laser Ablation Beam + 3D Tracking Reticle on COSMOS-1408 Debris
    this.ablationCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa7f3d0,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.ablationHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.ablationPulseMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x6ee7b7,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const ablationParts = this.buildAblationLaserBeam();
    this.ablationCoreMesh = ablationParts.core;
    this.ablationHaloMesh = ablationParts.halo;

    this.reticleOuterMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.reticleInnerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.reticleSparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const reticleParts = this.buildDebrisTrackingReticle();
    this.reticleOuterRing = reticleParts.outer;
    this.reticleInnerRing = reticleParts.inner;
    this.reticleSparkMesh = reticleParts.spark;
    this.root.add(this.ablationGroup, this.debrisReticleGroup);

    // 3. Build Orbital Hub Capture Lock Ring + MEV-3 Rendezvous Corridor Guides
    this.captureRingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x10b981,
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.82,
      }),
    );
    this.captureRingHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.approachGuideMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.buildCaptureAndApproachRig(sharedMats);
    this.root.add(this.captureRingGroup, this.approachCorridorGroup);

    // 4. Build 1550 nm Optical ISL Laser Relay Beam (Host Satellite <-> Interceptor Micro-Sat)
    this.islCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa7f3d0,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.islHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.islPacketMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const islParts = this.buildOpticalIslRelayBeam();
    this.islCoreMesh = islParts.core;
    this.islHaloMesh = islParts.halo;
    this.root.add(this.islRelayGroup);

    // 5. Build Amber Delta-V Debris-Avoidance Burn Ring
    this.burnOuterRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.burnInnerRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.burnChevronMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.buildDebrisBurnRing();
    this.root.add(this.burnRingGroup);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  private buildMevServicingTug(sharedMats: LivingOrbitalMaterials): void {
    const ceramicHullMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0x1e293b,
        emissiveIntensity: 0.14,
        roughness: 0.28,
        metalness: 0.36,
        envMapIntensity: 1.2,
      }),
    );
    const cryoTankMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.22,
        roughness: 0.2,
        metalness: 0.88,
        envMapIntensity: 1.35,
      }),
    );
    const lidarOpticMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.5,
        roughness: 0.08,
        metalness: 0.86,
      }),
    );
    const goldFrameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0c66e,
        emissive: 0x854d0e,
        emissiveIntensity: 0.24,
        roughness: 0.28,
        metalness: 0.88,
      }),
    );

    // 1. Octagonal Gold-Kapton MLI Core Servicing Chassis (centered around z = +0.02)
    const coreGeo = this.trackGeo(new THREE.CylinderGeometry(0.132, 0.142, 0.24, 8));
    coreGeo.rotateX(Math.PI / 2);
    const coreMesh = new THREE.Mesh(coreGeo, sharedMats.kaptonMat);
    coreMesh.position.set(0, 0, 0.02);
    coreMesh.castShadow = true;
    coreMesh.receiveShadow = true;
    this.mevTugGroup.add(coreMesh);

    // Forward Machined Titanium Grapple & Avionics Bulkhead (facing -Z toward Host Satellite!)
    const foreBulkGeo = this.trackGeo(new THREE.CylinderGeometry(0.118, 0.134, 0.09, 8));
    foreBulkGeo.rotateX(Math.PI / 2);
    const foreBulk = new THREE.Mesh(foreBulkGeo, sharedMats.titaniumMat);
    foreBulk.position.set(0, 0, -0.14);
    foreBulk.castShadow = true;
    this.mevTugGroup.add(foreBulk);

    // Recessed Obsidian Docking Probe Faceplate + Machined Capture Alignment Ring
    const faceGeo = this.trackGeo(new THREE.CylinderGeometry(0.092, 0.098, 0.024, 8));
    faceGeo.rotateX(Math.PI / 2);
    const faceMesh = new THREE.Mesh(faceGeo, sharedMats.obsidianMat);
    faceMesh.position.set(0, 0, -0.19);
    const probeRingGeo = this.trackGeo(new THREE.TorusGeometry(0.072, 0.01, 10, 22));
    const probeRing = new THREE.Mesh(probeRingGeo, sharedMats.titaniumMat);
    probeRing.position.set(0, 0, -0.204);
    const statusHaloGeo = this.trackGeo(new THREE.TorusGeometry(0.052, 0.0055, 8, 20));
    const statusHalo = new THREE.Mesh(statusHaloGeo, this.mevStatusLedMat);
    statusHalo.position.set(0, 0, -0.208);
    this.mevTugGroup.add(faceMesh, probeRing, statusHalo);

    // 4 Structural Forged-Carbon Longerons framing the Gold-MLI Core
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.018, 0.018, 0.34));
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, sharedMats.carbonMat);
        rail.position.set(sx * 0.11, sy * 0.11, 0.01);
        rail.rotation.z = Math.PI / 4;
        this.mevTugGroup.add(rail);
      }
    }

    // Twin Pressurized Spherical Titanium Cryogenic Propellant Tanks (Port & Starboard Dorsal Bays)
    const tankGeo = this.trackGeo(new THREE.SphereGeometry(0.054, 16, 12));
    const tankBandGeo = this.trackGeo(new THREE.TorusGeometry(0.055, 0.005, 8, 20));
    const valveGeo = this.trackGeo(new THREE.CylinderGeometry(0.012, 0.015, 0.042, 10));
    valveGeo.rotateX(Math.PI / 2);

    for (const sx of [-1, 1]) {
      const tank = new THREE.Mesh(tankGeo, cryoTankMat);
      tank.position.set(sx * 0.118, 0.058, -0.025);
      tank.castShadow = true;

      const band = new THREE.Mesh(tankBandGeo, this.mevCryoTankRingMat);
      band.position.copy(tank.position);
      band.rotation.y = Math.PI / 2;

      const valve = new THREE.Mesh(valveGeo, sharedMats.titaniumMat);
      valve.position.set(sx * 0.095, 0.058, -0.145);

      this.mevTugGroup.add(tank, band, valve);
    }

    // Forward Stereo Rendezvous LIDAR Pod & Optical Star Tracker Baffle on Fore Deck
    const lidarHousingGeo = this.trackGeo(new THREE.BoxGeometry(0.082, 0.028, 0.042));
    const lidarHousing = new THREE.Mesh(lidarHousingGeo, ceramicHullMat);
    lidarHousing.position.set(-0.042, 0.118, -0.152);
    const lidarLensGeo = this.trackGeo(new THREE.CylinderGeometry(0.009, 0.01, 0.014, 10));
    lidarLensGeo.rotateX(Math.PI / 2);
    for (const dx of [-0.022, 0.022]) {
      const lens = new THREE.Mesh(lidarLensGeo, lidarOpticMat);
      lens.position.set(-0.042 + dx, 0.118, -0.175);
      this.mevTugGroup.add(lens);
    }
    this.mevTugGroup.add(lidarHousing);

    // Sculpted Aft Titanium Propulsion Service Module + Central Hall-Effect Ion Thruster + Gold Thermal Ring
    const aftBayGeo = this.trackGeo(new THREE.CylinderGeometry(0.132, 0.118, 0.125, 8));
    aftBayGeo.rotateX(Math.PI / 2);
    const aftBay = new THREE.Mesh(aftBayGeo, sharedMats.titaniumMat);
    aftBay.position.set(0, 0, 0.192);
    aftBay.castShadow = true;

    const aftWellGeo = this.trackGeo(new THREE.CylinderGeometry(0.095, 0.104, 0.024, 8));
    aftWellGeo.rotateX(Math.PI / 2);
    const aftWell = new THREE.Mesh(aftWellGeo, sharedMats.obsidianMat);
    aftWell.position.set(0, 0, 0.256);

    const aftFlangeGeo = this.trackGeo(new THREE.TorusGeometry(0.116, 0.01, 8, 22));
    const aftFlange = new THREE.Mesh(aftFlangeGeo, sharedMats.kaptonMat);
    aftFlange.position.set(0, 0, 0.254);

    // Central Hall-Effect Thruster Bell + Sapphire Ion Discharge Ring + 4 Gold Reaction-Wheel Pods
    const mainBellGeo = this.trackGeo(createNozzleBellGeometry(0.026, 0.048, 0.056));
    mainBellGeo.rotateX(Math.PI / 2);
    const mainBell = new THREE.Mesh(mainBellGeo, sharedMats.obsidianMat);
    mainBell.position.set(0, 0, 0.254);
    const ionHaloGeo = this.trackGeo(new THREE.TorusGeometry(0.036, 0.0055, 8, 20));
    const ionHalo = new THREE.Mesh(ionHaloGeo, lidarOpticMat);
    ionHalo.position.set(0, 0, 0.304);
    this.mevTugGroup.add(aftBay, aftWell, aftFlange, mainBell, ionHalo);

    const rwPodGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.018, 0.024, 10));
    rwPodGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pod = new THREE.Mesh(rwPodGeo, sharedMats.kaptonMat);
      pod.position.set(Math.cos(a) * 0.076, Math.sin(a) * 0.076, 0.264);
      this.mevTugGroup.add(pod);
    }

    // Dorsal High-Gain Telemetry Mini-Dish on Aft Module
    const dishGeo = this.trackGeo(createMiniDishGeometry(0.052, 0.02));
    const dishMesh = new THREE.Mesh(dishGeo, sharedMats.titaniumMat);
    dishMesh.position.set(0, 0.136, 0.165);
    dishMesh.rotation.set(-0.35, 0, 0.22);
    this.mevTugGroup.add(dishMesh);

    // Twin Unfolding Gold/Sapphire Accordion Solar Array Wings mounted cleanly on Aft Flanks
    const panelW = 0.175;
    const panelH = 0.115;
    const panelGeo = this.trackGeo(new THREE.BoxGeometry(panelW, 0.01, panelH));
    const frameGeo = this.trackGeo(new THREE.BoxGeometry(panelW + 0.012, 0.014, 0.01));
    const pinGeo = this.trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.145, 8));
    pinGeo.rotateX(Math.PI / 2);

    const buildWing = (
      side: -1 | 1,
      innerPivot: THREE.Group,
      outerPivot: THREE.Group,
    ) => {
      innerPivot.position.set(side * 0.145, -0.01, 0.19);
      const rootPin = new THREE.Mesh(pinGeo, sharedMats.titaniumMat);
      innerPivot.add(rootPin);

      const innerPanel = new THREE.Mesh(panelGeo, sharedMats.solarMat);
      innerPanel.position.set(side * (panelW * 0.5 + 0.014), 0, 0);
      innerPanel.castShadow = true;
      const inFrameA = new THREE.Mesh(frameGeo, goldFrameMat);
      inFrameA.position.set(side * (panelW * 0.5 + 0.014), 0, panelH * 0.5);
      const inFrameB = new THREE.Mesh(frameGeo, goldFrameMat);
      inFrameB.position.set(side * (panelW * 0.5 + 0.014), 0, -panelH * 0.5);
      innerPivot.add(innerPanel, inFrameA, inFrameB);

      outerPivot.position.set(side * (panelW + 0.026), 0, 0);
      const midPin = new THREE.Mesh(pinGeo, goldFrameMat);
      outerPivot.add(midPin);

      const outerPanel = new THREE.Mesh(panelGeo, sharedMats.solarMat);
      outerPanel.position.set(side * (panelW * 0.5 + 0.012), 0, 0);
      outerPanel.castShadow = true;
      const outFrameA = new THREE.Mesh(frameGeo, goldFrameMat);
      outFrameA.position.set(side * (panelW * 0.5 + 0.012), 0, panelH * 0.5);
      const outFrameB = new THREE.Mesh(frameGeo, goldFrameMat);
      outFrameB.position.set(side * (panelW * 0.5 + 0.012), 0, -panelH * 0.5);
      outerPivot.add(outerPanel, outFrameA, outFrameB);

      innerPivot.add(outerPivot);
      this.mevTugGroup.add(innerPivot);
    };
    buildWing(-1, this.mevPortInnerPivot, this.mevPortOuterPivot);
    buildWing(1, this.mevStbdInnerPivot, this.mevStbdOuterPivot);

    // 4 Cold-Gas Blue RCS Thruster Pods & Luminous Additive Plume Cones
    const podGeo = this.trackGeo(new THREE.BoxGeometry(0.026, 0.022, 0.052));
    const plumeGeo = this.trackGeo(new THREE.ConeGeometry(0.022, 0.14, 10, 1, true));
    plumeGeo.rotateX(Math.PI);
    plumeGeo.translate(0, 0.072, 0);

    const rcsSpecs: Array<{ pos: [number, number, number]; dir: [number, number, number] }> = [
      { pos: [-0.125, 0.068, -0.095], dir: [-0.82, 0.44, 0.36] },
      { pos: [0.125, 0.068, -0.095], dir: [0.82, 0.44, 0.36] },
      { pos: [-0.125, -0.068, -0.095], dir: [-0.82, -0.44, 0.36] },
      { pos: [0.125, -0.068, -0.095], dir: [0.82, -0.44, 0.36] },
    ];
    for (const spec of rcsSpecs) {
      const pod = new THREE.Mesh(podGeo, sharedMats.obsidianMat);
      pod.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      this.mevTugGroup.add(pod);

      const plume = new THREE.Mesh(plumeGeo, this.mevRcsPlumeMat);
      plume.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      this.tmpDir.set(spec.dir[0], spec.dir[1], spec.dir[2]).normalize();
      plume.quaternion.setFromUnitVectors(this.tmpUp, this.tmpDir);
      this.mevTugGroup.add(plume);
      this.mevRcsPlumes.push(plume);
    }

    this.mevTugGroup.scale.setScalar(0.95);
  }

  private buildCanadarmGrappleArm(sharedMats: LivingOrbitalMaterials): THREE.Mesh {
    // Authentic Canadarm-3 white beta-cloth thermal insulation + titanium actuators + gold MLI joint cuffs
    const betaClothMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        emissive: 0x1e293b,
        emissiveIntensity: 0.16,
        roughness: 0.36,
        metalness: 0.22,
        envMapIntensity: 1.15,
      }),
    );

    // 1. Motorized Shoulder Gimbal Base
    const shoulderDrumGeo = this.trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.056, 14));
    const shoulderDrum = new THREE.Mesh(shoulderDrumGeo, sharedMats.titaniumMat);
    const shoulderLedGeo = this.trackGeo(new THREE.TorusGeometry(0.034, 0.0045, 8, 18));
    shoulderLedGeo.rotateX(Math.PI / 2);
    const shoulderLed = new THREE.Mesh(shoulderLedGeo, this.armServoLedMat);
    this.armShoulderGroup.add(shoulderDrum, shoulderLed);
    this.armRootGroup.add(this.armShoulderGroup);

    // 2. Upper Robotic Boom (aligned along local +Y from 0 to ARM_L1)
    const upperShaftGeo = this.trackGeo(new THREE.CylinderGeometry(0.017, 0.02, ARM_L1 - 0.032, 14));
    upperShaftGeo.translate(0, ARM_L1 * 0.5, 0);
    const upperShaft = new THREE.Mesh(upperShaftGeo, betaClothMat);
    upperShaft.castShadow = true;
    this.armUpperBoomGroup.add(upperShaft);

    // Gold-Kapton thermal cuffs & external braided cable rail along upper boom
    const cuffGeo = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 14));
    for (const frac of [0.16, 0.5, 0.84]) {
      const cuff = new THREE.Mesh(cuffGeo, frac === 0.5 ? sharedMats.kaptonMat : sharedMats.obsidianMat);
      cuff.position.y = ARM_L1 * frac;
      this.armUpperBoomGroup.add(cuff);
    }
    const cableGeo = this.trackGeo(new THREE.BoxGeometry(0.006, ARM_L1 - 0.04, 0.009));
    const upperCable = new THREE.Mesh(cableGeo, sharedMats.carbonMat);
    upperCable.position.set(0, ARM_L1 * 0.5, 0.02);
    this.armUpperBoomGroup.add(upperCable);
    this.armRootGroup.add(this.armUpperBoomGroup);

    // 3. Motorized Elbow Joint Assembly (dual clevis + cyan/emerald rotary actuator ring + optical cam)
    const elbowBarrelGeo = this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.062, 14));
    elbowBarrelGeo.rotateZ(Math.PI / 2);
    const elbowBarrel = new THREE.Mesh(elbowBarrelGeo, sharedMats.titaniumMat);
    const elbowRingGeo = this.trackGeo(new THREE.TorusGeometry(0.027, 0.0045, 8, 18));
    elbowRingGeo.rotateY(Math.PI / 2);
    const elbowRingA = new THREE.Mesh(elbowRingGeo, this.armServoLedMat);
    elbowRingA.position.x = 0.026;
    const elbowRingB = new THREE.Mesh(elbowRingGeo, this.armServoLedMat);
    elbowRingB.position.x = -0.026;
    const elbowCamGeo = this.trackGeo(new THREE.BoxGeometry(0.022, 0.02, 0.032));
    const elbowCam = new THREE.Mesh(elbowCamGeo, sharedMats.obsidianMat);
    elbowCam.position.set(0, 0.03, 0);
    this.armElbowGroup.add(elbowBarrel, elbowRingA, elbowRingB, elbowCam);
    this.armRootGroup.add(this.armElbowGroup);

    // 4. Forearm Robotic Boom (aligned along local +Y from 0 to ARM_L2)
    const foreShaftGeo = this.trackGeo(new THREE.CylinderGeometry(0.014, 0.017, ARM_L2 - 0.034, 14));
    foreShaftGeo.translate(0, ARM_L2 * 0.5, 0);
    const foreShaft = new THREE.Mesh(foreShaftGeo, betaClothMat);
    foreShaft.castShadow = true;
    this.armForearmBoomGroup.add(foreShaft);

    const foreCuffGeo = this.trackGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.022, 14));
    for (const frac of [0.22, 0.56, 0.84]) {
      const cuff = new THREE.Mesh(foreCuffGeo, frac === 0.56 ? sharedMats.kaptonMat : sharedMats.titaniumMat);
      cuff.position.y = ARM_L2 * frac;
      this.armForearmBoomGroup.add(cuff);
    }
    this.armRootGroup.add(this.armForearmBoomGroup);

    // 5. Wrist Gimbal & 3-Claw Latching End Effector (LEE) Grapple Mechanism (aligned along local +Y)
    const wristDrumGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.02, 0.044, 14));
    const wristDrum = new THREE.Mesh(wristDrumGeo, sharedMats.titaniumMat);
    const wristRingGeo = this.trackGeo(new THREE.TorusGeometry(0.026, 0.0042, 8, 18));
    wristRingGeo.rotateX(Math.PI / 2);
    const wristRing = new THREE.Mesh(wristRingGeo, this.armServoLedMat);
    wristRing.position.y = 0.014;
    this.armWristGroup.add(wristDrum, wristRing);

    const clawBaseGeo = this.trackGeo(new THREE.BoxGeometry(0.009, 0.036, 0.012));
    const clawTipGeo = this.trackGeo(new THREE.BoxGeometry(0.008, 0.024, 0.01));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const mount = new THREE.Group();
      mount.rotation.y = a;

      const pivot = new THREE.Group();
      pivot.position.set(0, 0.022, 0.022);

      const fingerBase = new THREE.Mesh(clawBaseGeo, sharedMats.titaniumMat);
      fingerBase.position.set(0, 0.018, 0);
      const fingerTip = new THREE.Mesh(clawTipGeo, sharedMats.kaptonMat);
      fingerTip.position.set(0, 0.039, -0.008);
      fingerTip.rotation.x = -0.55;

      pivot.add(fingerBase, fingerTip);
      mount.add(pivot);
      this.armWristGroup.add(mount);
      this.armClawPivots.push(pivot);
    }
    this.armRootGroup.add(this.armWristGroup);

    // Subtle cyan LIDAR rangefinder beam from LEE tip to docking collar during standoff inspection
    const lidarGeo = this.trackGeo(new THREE.CylinderGeometry(0.0038, 0.012, 1.0, 10, 1, true));
    const lidarBeam = new THREE.Mesh(lidarGeo, this.armLidarBeamMat);
    this.armRootGroup.add(lidarBeam);
    return lidarBeam;
  }

  private buildCryogenicTransferLines(): void {
    const segGeo = this.trackGeo(new THREE.CylinderGeometry(0.0068, 0.0068, 1.0, 8));
    const pulseGeo = this.trackGeo(new THREE.SphereGeometry(0.0135, 10, 8));

    for (let i = 0; i < CRYO_SEGMENTS_PER_LINE; i++) {
      const segA = new THREE.Mesh(segGeo, this.cryoTubeMat);
      const segB = new THREE.Mesh(segGeo, this.cryoTubeMat);
      this.cryoLinesGroup.add(segA, segB);
      this.cryoSegmentsA.push(segA);
      this.cryoSegmentsB.push(segB);
    }
    for (let i = 0; i < CRYO_PULSE_COUNT; i++) {
      const pA = new THREE.Mesh(pulseGeo, this.cryoPulseMat);
      const pB = new THREE.Mesh(pulseGeo, this.cryoPulseMat);
      this.cryoLinesGroup.add(pA, pB);
      this.cryoPulsesA.push(pA);
      this.cryoPulsesB.push(pB);
    }
  }

  private buildDebrisInterceptorMicroSat(sharedMats: LivingOrbitalMaterials): void {
    const goldAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0c66e,
        emissive: 0x854d0e,
        emissiveIntensity: 0.28,
        roughness: 0.25,
        metalness: 0.9,
      }),
    );

    // 1. Sleek Faceted Stealth-Obsidian & Titanium Hexagonal Interceptor Hull (Nose faces -Z!)
    const hullGeo = this.trackGeo(new THREE.CylinderGeometry(0.072, 0.094, 0.22, 6));
    hullGeo.rotateX(Math.PI / 2);
    const hullMesh = new THREE.Mesh(hullGeo, sharedMats.obsidianMat);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    this.interceptorGroup.add(hullMesh);

    // Gold-Kapton MLI Dorsal/Ventral Thermal Armor Plates
    const armorGeo = this.trackGeo(new THREE.BoxGeometry(0.118, 0.022, 0.145));
    const topArmor = new THREE.Mesh(armorGeo, sharedMats.kaptonMat);
    topArmor.position.set(0, 0.072, 0.01);
    const botArmor = new THREE.Mesh(armorGeo, sharedMats.kaptonMat);
    botArmor.position.set(0, -0.072, 0.01);
    this.interceptorGroup.add(topArmor, botArmor);

    // Machined Titanium Forward Shroud & Aft Propulsion Collar
    const shroudGeo = this.trackGeo(new THREE.CylinderGeometry(0.056, 0.074, 0.058, 6));
    shroudGeo.rotateX(Math.PI / 2);
    const shroudMesh = new THREE.Mesh(shroudGeo, sharedMats.titaniumMat);
    shroudMesh.position.set(0, 0, -0.132);
    const aftCollarGeo = this.trackGeo(new THREE.CylinderGeometry(0.088, 0.072, 0.048, 6));
    aftCollarGeo.rotateX(Math.PI / 2);
    const aftCollar = new THREE.Mesh(aftCollarGeo, sharedMats.titaniumMat);
    aftCollar.position.set(0, 0, 0.128);
    this.interceptorGroup.add(shroudMesh, aftCollar);

    // 2. Forward Gimbaled High-Energy Laser Ablation Turret (at local z = -0.165)
    this.interceptorTurretGroup.position.set(0, 0, -0.165);
    const turretSphereGeo = this.trackGeo(new THREE.SphereGeometry(0.042, 14, 10));
    const turretSphere = new THREE.Mesh(turretSphereGeo, sharedMats.titaniumMat);
    const barrelGeo = this.trackGeo(new THREE.CylinderGeometry(0.018, 0.024, 0.068, 12));
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, sharedMats.obsidianMat);
    barrel.position.set(0, 0, -0.042);
    const emitterLensGeo = this.trackGeo(new THREE.SphereGeometry(0.017, 12, 10));
    const emitterLens = new THREE.Mesh(emitterLensGeo, this.interceptorLensMat);
    emitterLens.position.set(0, 0, -0.076);
    const emitterRingGeo = this.trackGeo(new THREE.TorusGeometry(0.025, 0.004, 8, 18));
    const emitterRing = new THREE.Mesh(emitterRingGeo, this.interceptorLensMat);
    emitterRing.position.set(0, 0, -0.07);
    this.interceptorTurretGroup.add(turretSphere, barrel, emitterLens, emitterRing);
    this.interceptorGroup.add(this.interceptorTurretGroup);

    // 3. Dorsal 1550 nm Optical ISL Relay Terminal (tracks Host Satellite LCT!)
    const islMastGeo = this.trackGeo(new THREE.CylinderGeometry(0.018, 0.024, 0.042, 10));
    const islMast = new THREE.Mesh(islMastGeo, sharedMats.titaniumMat);
    islMast.position.set(0, 0.095, 0.025);
    const islDomeGeo = this.trackGeo(new THREE.SphereGeometry(0.022, 12, 10));
    const islDome = new THREE.Mesh(islDomeGeo, this.interceptorLensMat);
    islDome.position.set(0, 0.118, 0.025);
    this.interceptorGroup.add(islMast, islDome);

    // 4. Twin Swept Dihedral Photovoltaic Solar Fin Wings
    const finPanelGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.009, 0.108));
    const finRailGeo = this.trackGeo(new THREE.BoxGeometry(0.248, 0.013, 0.01));
    const finRootGeo = this.trackGeo(new THREE.BoxGeometry(0.036, 0.016, 0.036));
    for (const sx of [-1, 1]) {
      const finGroup = new THREE.Group();
      finGroup.position.set(sx * 0.09, 0.004, 0.032);
      finGroup.rotation.z = sx * 0.24;
      finGroup.rotation.y = sx * -0.16;

      const root = new THREE.Mesh(finRootGeo, sharedMats.titaniumMat);
      const panel = new THREE.Mesh(finPanelGeo, sharedMats.solarMat);
      panel.position.set(sx * 0.135, 0, 0);
      panel.castShadow = true;
      const railA = new THREE.Mesh(finRailGeo, goldAccentMat);
      railA.position.set(sx * 0.135, 0, 0.054);
      const railB = new THREE.Mesh(finRailGeo, goldAccentMat);
      railB.position.set(sx * 0.135, 0, -0.054);

      finGroup.add(root, panel, railA, railB);
      this.interceptorGroup.add(finGroup);
    }

    // 5. Aft Hall Maneuvering Jet + Lateral Evasive RCS Plumes
    const rcsGeo = this.trackGeo(new THREE.ConeGeometry(0.022, 0.15, 10, 1, true));
    rcsGeo.rotateX(Math.PI);
    rcsGeo.translate(0, 0.075, 0);

    const plumeSpecs: Array<{ pos: [number, number, number]; dir: [number, number, number] }> = [
      { pos: [0, 0, 0.155], dir: [0, 0, 1] },
      { pos: [-0.088, -0.042, 0.06], dir: [-0.85, -0.52, 0.1] },
      { pos: [-0.088, 0.042, 0.06], dir: [-0.85, 0.52, 0.1] },
    ];
    for (const spec of plumeSpecs) {
      const plume = new THREE.Mesh(rcsGeo, this.interceptorRcsMat);
      plume.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      this.tmpDir.set(spec.dir[0], spec.dir[1], spec.dir[2]).normalize();
      plume.quaternion.setFromUnitVectors(this.tmpUp, this.tmpDir);
      this.interceptorGroup.add(plume);
      this.interceptorRcsPlumes.push(plume);
    }

    this.interceptorGroup.scale.setScalar(0.92);
  }

  private buildAblationLaserBeam(): { core: THREE.Mesh; halo: THREE.Mesh } {
    const coreGeo = this.trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 1.0, 10, 1, true));
    const haloGeo = this.trackGeo(new THREE.CylinderGeometry(0.0185, 0.0185, 1.0, 12, 1, true));
    const core = new THREE.Mesh(coreGeo, this.ablationCoreMat);
    const halo = new THREE.Mesh(haloGeo, this.ablationHaloMat);
    this.ablationGroup.add(core, halo);

    const pulseGeo = this.trackGeo(new THREE.OctahedronGeometry(0.0155, 0));
    for (let i = 0; i < ABLATION_PULSE_COUNT; i++) {
      const p = new THREE.Mesh(pulseGeo, this.ablationPulseMat);
      this.ablationGroup.add(p);
      this.ablationPulses.push(p);
    }
    return { core, halo };
  }

  private buildDebrisTrackingReticle(): {
    outer: THREE.Mesh;
    inner: THREE.Mesh;
    spark: THREE.Mesh;
  } {
    const outerGeo = this.trackGeo(new THREE.TorusGeometry(0.152, 0.0065, 8, 28));
    const outer = new THREE.Mesh(outerGeo, this.reticleOuterMat);

    const innerGeo = this.trackGeo(new THREE.TorusGeometry(0.106, 0.0045, 8, 24));
    const inner = new THREE.Mesh(innerGeo, this.reticleInnerMat);

    // 4 Corner Lock-On Bracket Ticks bolted onto Outer Reticle
    const tickGeo = this.trackGeo(new THREE.BoxGeometry(0.044, 0.0085, 0.0085));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const tick = new THREE.Mesh(tickGeo, this.reticleOuterMat);
      tick.position.set(Math.cos(a) * 0.172, Math.sin(a) * 0.172, 0);
      tick.rotation.z = a;
      outer.add(tick);
    }

    // Additive Laser Ablation Surface Plasma Flare
    const sparkGeo = this.trackGeo(new THREE.SphereGeometry(0.036, 12, 10));
    const spark = new THREE.Mesh(sparkGeo, this.reticleSparkMat);

    this.debrisReticleGroup.add(outer, inner, spark);
    return { outer, inner, spark };
  }

  private buildCaptureAndApproachRig(sharedMats: LivingOrbitalMaterials): void {
    // Capture Lock Ring mounted flush onto Hero Orbital Hub fore docking port (z = +0.334)
    this.captureRingGroup.position.set(0, 0.008, 0.334);
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.118, 0.015, 12, 28));
    const ringMesh = new THREE.Mesh(ringGeo, this.captureRingMat);
    const haloGeo = this.trackGeo(new THREE.TorusGeometry(0.142, 0.026, 10, 28));
    const haloMesh = new THREE.Mesh(haloGeo, this.captureRingHaloMat);
    this.captureRingGroup.add(ringMesh, haloMesh);

    // 4 Machined Capture Alignment Petals
    const petalGeo = this.trackGeo(new THREE.BoxGeometry(0.036, 0.016, 0.042));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const petal = new THREE.Mesh(petalGeo, sharedMats.titaniumMat);
      petal.position.set(Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0.012);
      petal.rotation.z = a;
      this.captureRingGroup.add(petal);
    }

    // Segmented MEV-3 Rendezvous Approach Corridor Guide Rings along fore-servicing axis
    const guideGeo = this.trackGeo(new THREE.TorusGeometry(0.095, 0.005, 8, 22));
    for (let i = 0; i < APPROACH_RING_COUNT; i++) {
      const t = (i + 1) / (APPROACH_RING_COUNT + 1);
      const guide = new THREE.Mesh(guideGeo, this.approachGuideMat);
      const px = -0.02 - t * 0.14;
      const py = 0.0 - t * 0.075;
      const pz = 0.42 + t * 0.36;
      guide.position.set(px, py, pz);
      guide.rotation.y = -0.22;
      guide.scale.setScalar(0.84 + t * 0.3);
      this.approachCorridorGroup.add(guide);
    }
  }

  private buildOpticalIslRelayBeam(): { core: THREE.Mesh; halo: THREE.Mesh } {
    const coreGeo = this.trackGeo(new THREE.CylinderGeometry(0.0048, 0.0048, 1.0, 10, 1, true));
    const haloGeo = this.trackGeo(new THREE.CylinderGeometry(0.0155, 0.0155, 1.0, 12, 1, true));
    const core = new THREE.Mesh(coreGeo, this.islCoreMat);
    const halo = new THREE.Mesh(haloGeo, this.islHaloMat);
    this.islRelayGroup.add(core, halo);

    const packetGeo = this.trackGeo(new THREE.OctahedronGeometry(0.015, 0));
    for (let i = 0; i < ISL_PACKET_COUNT; i++) {
      const pkt = new THREE.Mesh(packetGeo, this.islPacketMat);
      this.islRelayGroup.add(pkt);
      this.islPackets.push(pkt);
    }
    return { core, halo };
  }

  private buildDebrisBurnRing(): void {
    this.burnRingGroup.position.set(0, 0, -0.26);

    const outerGeo = this.trackGeo(new THREE.TorusGeometry(0.46, 0.018, 10, 36));
    const outerRing = new THREE.Mesh(outerGeo, this.burnOuterRingMat);
    const innerGeo = this.trackGeo(new THREE.TorusGeometry(0.35, 0.012, 10, 32));
    const innerRing = new THREE.Mesh(innerGeo, this.burnInnerRingMat);
    this.burnRingGroup.add(outerRing, innerRing);

    const chevGeo = this.trackGeo(new THREE.ConeGeometry(0.032, 0.092, 4));
    chevGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < BURN_CHEVRON_COUNT; i++) {
      const chev = new THREE.Mesh(chevGeo, this.burnChevronMat);
      this.burnRingGroup.add(chev);
      this.burnChevrons.push(chev);
    }
  }

  private orientSegmentBetween(
    mesh: THREE.Mesh,
    start: THREE.Vector3,
    end: THREE.Vector3,
    radiusScale: number,
  ): number {
    this.tmpDir.subVectors(end, start);
    const len = Math.max(0.004, this.tmpDir.length());
    this.tmpMid.addVectors(start, end).multiplyScalar(0.5);
    this.tmpDir.divideScalar(len);
    this.tmpQuat.setFromUnitVectors(this.tmpUp, this.tmpDir);
    mesh.position.copy(this.tmpMid);
    mesh.quaternion.copy(this.tmpQuat);
    mesh.scale.set(radiusScale, len, radiusScale);
    return len;
  }

  private updateCryoLine(
    segments: THREE.Mesh[],
    pulses: THREE.Mesh[],
    start: THREE.Vector3,
    ctrl: THREE.Vector3,
    end: THREE.Vector3,
    elapsedSec: number,
    phaseOffset: number,
    strength: number,
  ): void {
    const n = segments.length;
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const a0 = (1 - t0) * (1 - t0);
      const b0 = 2 * (1 - t0) * t0;
      const c0 = t0 * t0;
      this.tmpBezPrev.set(
        a0 * start.x + b0 * ctrl.x + c0 * end.x,
        a0 * start.y + b0 * ctrl.y + c0 * end.y,
        a0 * start.z + b0 * ctrl.z + c0 * end.z,
      );

      const a1 = (1 - t1) * (1 - t1);
      const b1 = 2 * (1 - t1) * t1;
      const c1 = t1 * t1;
      this.tmpBezCurr.set(
        a1 * start.x + b1 * ctrl.x + c1 * end.x,
        a1 * start.y + b1 * ctrl.y + c1 * end.y,
        a1 * start.z + b1 * ctrl.z + c1 * end.z,
      );

      this.orientSegmentBetween(segments[i], this.tmpBezPrev, this.tmpBezCurr, 0.72 + strength * 0.42);
    }

    const flowSpeed = 0.52 + strength * 0.58;
    for (let i = 0; i < pulses.length; i++) {
      const u = (elapsedSec * flowSpeed + i / pulses.length + phaseOffset) % 1.0;
      const au = (1 - u) * (1 - u);
      const bu = 2 * (1 - u) * u;
      const cu = u * u;
      pulses[i].position.set(
        au * start.x + bu * ctrl.x + cu * end.x,
        au * start.y + bu * ctrl.y + cu * end.y,
        au * start.z + bu * ctrl.z + cu * end.z,
      );
      pulses[i].scale.setScalar(0.65 + strength * 0.55);
    }
  }

  /**
   * Per-frame animation update driven by OrbitalChoreographyPose & live COSMOS-1408 debris position.
   * Zero per-frame heap allocations; respects visibility culling for wide globe modes.
   */
  public update(
    pose: OrbitalChoreographyPose,
    elapsedSec: number,
    heroAnchorPos: THREE.Vector3,
    heroQuat: THREE.Quaternion,
    heroVisualScale: number,
    isCloseCam: boolean,
    burnExecuted: boolean,
    debrisLocalPos: THREE.Vector3,
  ): void {
    // Anchor orbital robotics rig cleanly in Hero Satellite RTN frame
    this.root.position.copy(heroAnchorPos);
    this.root.quaternion.copy(heroQuat);
    this.root.scale.setScalar(heroVisualScale);

    // Visibility culling in wide globe modes (72/6/1 Shell, Polar Aurora, Ground Pass)
    this.mevTugGroup.visible = isCloseCam;
    this.armRootGroup.visible = isCloseCam;
    this.interceptorGroup.visible = isCloseCam;
    this.ablationGroup.visible = isCloseCam;
    this.debrisReticleGroup.visible = isCloseCam;
    this.islRelayGroup.visible = isCloseCam;
    this.approachCorridorGroup.visible = isCloseCam && pose.dockingProgress < 0.88;

    const effectiveBurn = Math.max(pose.debrisBurnStrength, burnExecuted ? 0.72 : 0.0);
    const isAblationAmber = effectiveBurn > 0.35;

    if (isCloseCam) {
      // --- 1. Animate Primary Actor: MEV-3 Autonomous Orbital Servicing Tug (3/4 Side-Profile Servicing Station) ---
      const d = Math.max(0, Math.min(1, pose.dockingProgress));
      const smoothD = d * d * (3 - 2 * d);
      const hoverY = Math.sin(elapsedSec * 1.15) * 0.012 * (1 - smoothD * 0.7);
      const mevX = -0.18 + smoothD * 0.1;
      const mevY = -0.11 + smoothD * 0.04 + hoverY;
      const mevZ = 0.96 - smoothD * 0.16;

      this.mevTugGroup.position.set(mevX, mevY, mevZ);
      // Aim MEV-3 forward bulkhead (-Z) cleanly toward Host Satellite docking collar
      const toCollarX = this.tmpCollar.x - mevX;
      const toCollarY = this.tmpCollar.y - mevY;
      const toCollarZ = this.tmpCollar.z - mevZ;
      const mevYaw = Math.atan2(-toCollarX, -toCollarZ);
      const mevPitch = Math.atan2(toCollarY, Math.hypot(toCollarX, toCollarZ)) * 0.65;
      this.mevTugGroup.rotation.set(
        mevPitch,
        mevYaw,
        Math.sin(elapsedSec * 0.8) * 0.022 * (1 - smoothD * 0.6),
      );
      this.mevTugGroup.updateMatrix();

      // Unfold MEV-3 Twin Gold/Sapphire Accordion Solar Array Wings
      const sf = Math.max(0, Math.min(1, pose.solarDeployFactor));
      const wingPitch = 0.32 + Math.sin(elapsedSec * 0.55) * 0.05;
      const innerFold = (1 - sf) * 1.28;
      const outerFold = (1 - sf) * 2.48;
      this.mevPortInnerPivot.rotation.set(wingPitch, innerFold, 0);
      this.mevPortOuterPivot.rotation.set(0, -outerFold, 0);
      this.mevStbdInnerPivot.rotation.set(wingPitch, -innerFold, 0);
      this.mevStbdOuterPivot.rotation.set(0, outerFold, 0);

      // Pulse MEV-3 Cold-Gas Blue RCS Thrusters
      const rcsActive = pose.rcsPulseStrength > 0.04;
      this.mevRcsPlumeMat.opacity = Math.min(0.88, pose.rcsPulseStrength * 0.8);
      for (let i = 0; i < this.mevRcsPlumes.length; i++) {
        const plume = this.mevRcsPlumes[i];
        plume.visible = rcsActive;
        if (rcsActive) {
          const jetPulse = 0.72 + 0.36 * Math.abs(Math.sin(elapsedSec * 9.2 + i * 1.35));
          const lenScale = (0.35 + pose.rcsPulseStrength * 1.0) * jetPulse;
          plume.scale.set(
            0.85 + pose.rcsPulseStrength * 0.32,
            lenScale,
            0.85 + pose.rcsPulseStrength * 0.32,
          );
        }
      }

      // Illuminate MEV-3 Cryo Tank Rings & Status Halo
      const cryoStr = pose.cryoTransferStrength;
      this.tmpColorA.setHex(0x38bdf8);
      this.tmpColorB.setHex(0x34d399);
      this.mevCryoTankRingMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, cryoStr);
      this.mevCryoTankRingMat.opacity =
        0.45 + 0.52 * (0.5 + 0.5 * Math.sin(elapsedSec * 5.2)) * Math.max(0.35, cryoStr);
      this.mevStatusLedMat.color.setHex(
        isAblationAmber ? 0xfbbf24 : cryoStr > 0.3 ? 0x34d399 : 0x38bdf8,
      );

      // --- 1b. Analytic 2-Link IK for Articulated Canadarm-3 Robotic Grapple Arm ---
      // Shoulder mount in root local space (from MEV-3 dorsal-port gimbal deck, visible in 3/4 broadside!)
      this.tmpA.set(-0.045, 0.092, -0.162).applyMatrix4(this.mevTugGroup.matrix);

      // Compute arm end-effector target across Stowed -> LIDAR Scan -> Clamped Docking Collar Grapple
      const g = Math.max(0, Math.min(1, pose.armGrappleFactor));
      // Stowed perch neatly above MEV-3 fore deck
      this.tmpC.set(-0.06, 0.16, -0.32).applyMatrix4(this.mevTugGroup.matrix);
      // Grapple anchor on Host Satellite Capture Lock Ring rim (upper-port quadrant facing camera!)
      this.tmpD.set(-0.088, 0.052, 0.342);

      if (g >= 0.5) {
        const tGrip = (g - 0.5) * 2.0;
        const smoothG = tGrip * tGrip * (3 - 2 * tGrip);
        // Hovering LIDAR inspection scan point -> exact docking ring clamp
        this.tmpB.set(
          -0.14 + pose.armScanOscillation * 0.032,
          0.095 + Math.cos(elapsedSec * 1.35) * 0.024,
          0.54 + pose.armScanOscillation * 0.022,
        );
        this.tmpB.lerp(this.tmpD, smoothG);
      } else {
        const tScan = g * 2.0;
        this.tmpB.set(
          -0.14 + pose.armScanOscillation * 0.032,
          0.095 + Math.cos(elapsedSec * 1.35) * 0.024,
          0.54 + pose.armScanOscillation * 0.022,
        );
        this.tmpB.lerpVectors(this.tmpC, this.tmpB, tScan);
      }

      // Solve 2-link IK: shoulder = tmpA, wrist = tmpB, elbow = tmpMid
      this.tmpDir.subVectors(this.tmpB, this.tmpA);
      const rawDist = this.tmpDir.length();
      const maxReach = ARM_L1 + ARM_L2 - 0.012;
      const dist = Math.max(0.12, Math.min(maxReach, rawDist));
      if (rawDist > 1e-4) {
        this.tmpDir.divideScalar(rawDist);
      } else {
        this.tmpDir.set(0, 0, -1);
      }
      // Clamp wrist cleanly within reach sphere if tug retreats abruptly
      this.tmpB.copy(this.tmpA).addScaledVector(this.tmpDir, dist);

      const cosAlpha = Math.max(
        -0.98,
        Math.min(0.98, (ARM_L1 * ARM_L1 + dist * dist - ARM_L2 * ARM_L2) / (2 * ARM_L1 * dist)),
      );
      const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

      // Stable upward-outboard elbow bend plane (never flips!)
      this.tmpCross.crossVectors(this.tmpDir, this.tmpPoleHint);
      if (this.tmpCross.lengthSq() < 1e-5) {
        this.tmpCross.set(1, 0, 0);
      } else {
        this.tmpCross.normalize();
      }
      this.tmpBend.crossVectors(this.tmpCross, this.tmpDir).normalize();

      // Elbow joint E = S + dir * (L1 * cosAlpha) + bend * (L1 * sinAlpha)
      this.tmpMid
        .copy(this.tmpA)
        .addScaledVector(this.tmpDir, ARM_L1 * cosAlpha)
        .addScaledVector(this.tmpBend, ARM_L1 * sinAlpha);

      // Position & orient Shoulder, Upper Boom, Elbow, Forearm Boom, and Wrist LEE
      this.armShoulderGroup.position.copy(this.tmpA);
      this.armShoulderGroup.quaternion.copy(this.mevTugGroup.quaternion);

      this.tmpDir.subVectors(this.tmpMid, this.tmpA).normalize();
      this.armUpperBoomGroup.position.copy(this.tmpA);
      this.armUpperBoomGroup.quaternion.setFromUnitVectors(this.tmpUp, this.tmpDir);

      this.armElbowGroup.position.copy(this.tmpMid);
      this.armElbowGroup.quaternion.copy(this.armUpperBoomGroup.quaternion);

      this.tmpDir.subVectors(this.tmpB, this.tmpMid).normalize();
      this.armForearmBoomGroup.position.copy(this.tmpMid);
      this.armForearmBoomGroup.quaternion.setFromUnitVectors(this.tmpUp, this.tmpDir);

      // Wrist LEE aims straight at the Host Satellite Capture Lock Ring!
      this.tmpDir.subVectors(this.tmpCollar, this.tmpB).normalize();
      this.armWristGroup.position.copy(this.tmpB);
      this.armWristGroup.quaternion.setFromUnitVectors(this.tmpUp, this.tmpDir);

      // Animate 3-Claw Titanium Grapple Jaws (open during LIDAR scan -> clamp tight on grapple!)
      const clawAngle = 0.42 * (1 - Math.max(0, (g - 0.45) / 0.55));
      for (let i = 0; i < this.armClawPivots.length; i++) {
        this.armClawPivots[i].rotation.x = clawAngle;
      }

      // Servo LED color: cyan scanning -> emerald locked -> amber stand-clear
      this.armServoLedMat.color.setHex(
        isAblationAmber ? 0xfbbf24 : g > 0.85 ? 0x34d399 : 0x38bdf8,
      );

      // Show cyan LIDAR rangefinder beam from LEE claws to Docking Collar during standoff scan
      const showLidar = g > 0.25 && g < 0.92;
      this.armLidarBeamMesh.visible = showLidar;
      if (showLidar) {
        this.orientSegmentBetween(this.armLidarBeamMesh, this.tmpB, this.tmpCollar, 0.85);
        this.armLidarBeamMat.opacity =
          (0.35 + 0.35 * Math.sin(elapsedSec * 7.5)) * (1 - Math.max(0, (g - 0.72) / 0.2));
      }

      // --- 1c. Animate Twin Pulsing Cryogenic Propellant Transfer Umbilical Lines ---
      const showCryo = cryoStr > 0.04;
      this.cryoLinesGroup.visible = showCryo;
      if (showCryo) {
        const cryoPulse = 0.82 + 0.18 * Math.sin(elapsedSec * 7.0);
        this.cryoTubeMat.opacity = Math.min(0.95, cryoStr * 0.92);
        this.cryoTubeMat.emissiveIntensity = (0.75 + cryoStr * 1.15) * cryoPulse;
        this.cryoPulseMat.opacity = Math.min(0.98, cryoStr * 0.95);

        // Line A: Starboard MEV-3 cryo valve -> lower-port docking manifold
        this.tmpStart.set(0.095, 0.052, -0.165).applyMatrix4(this.mevTugGroup.matrix);
        this.tmpEnd.set(-0.088, -0.056, 0.336);
        this.tmpCtrl.lerpVectors(this.tmpStart, this.tmpEnd, 0.5);
        this.tmpCtrl.y -= 0.145;
        this.tmpCtrl.z += 0.06;
        this.updateCryoLine(
          this.cryoSegmentsA,
          this.cryoPulsesA,
          this.tmpStart,
          this.tmpCtrl,
          this.tmpEnd,
          elapsedSec,
          0.0,
          cryoStr,
        );

        // Line B: Port MEV-3 cryo valve -> nadir-port docking manifold
        this.tmpStart.set(-0.095, 0.052, -0.165).applyMatrix4(this.mevTugGroup.matrix);
        this.tmpEnd.set(-0.048, -0.092, 0.336);
        this.tmpCtrl.lerpVectors(this.tmpStart, this.tmpEnd, 0.5);
        this.tmpCtrl.y -= 0.185;
        this.tmpCtrl.x -= 0.04;
        this.updateCryoLine(
          this.cryoSegmentsB,
          this.cryoPulsesB,
          this.tmpStart,
          this.tmpCtrl,
          this.tmpEnd,
          elapsedSec,
          0.35,
          cryoStr,
        );
      }

      // --- 2. Animate Secondary Actor: Autonomous Kessler Debris-Interceptor Micro-Sat ---
      const evade = Math.max(pose.interceptorEvadeFactor, burnExecuted ? 0.85 : 0.0);
      const smoothEvade = evade * evade * (3 - 2 * evade);
      const intX = 0.48 + smoothEvade * 0.18 + Math.sin(elapsedSec * 0.92) * 0.024;
      const intY = -0.08 + smoothEvade * 0.22 + Math.cos(elapsedSec * 1.1) * 0.018;
      const intZ = 1.06 + smoothEvade * 0.1;

      this.interceptorGroup.position.set(intX, intY, intZ);

      // Aim Interceptor nose (-Z) continuously at the live tumbling COSMOS-1408 debris fragment!
      const dxDeb = debrisLocalPos.x - intX;
      const dyDeb = debrisLocalPos.y - intY;
      const dzDeb = debrisLocalPos.z - intZ;
      const intYaw = Math.atan2(-dxDeb, -dzDeb);
      const intPitch = Math.atan2(dyDeb, Math.max(0.01, Math.hypot(dxDeb, dzDeb)));
      const evadeBank = -smoothEvade * 0.38 + Math.sin(elapsedSec * 1.4) * 0.03;
      this.interceptorGroup.rotation.set(intPitch, intYaw, evadeBank);
      this.interceptorGroup.updateMatrix();

      // Interceptor turret lens + maneuvering RCS plumes during evasive steer-clear
      this.interceptorLensMat.color.setHex(isAblationAmber ? 0xfbbf24 : 0x34d399);
      const intRcsStrength = Math.max(0.18, smoothEvade * 0.95);
      this.interceptorRcsMat.color.setHex(isAblationAmber ? 0xfde68a : 0x67e8f9);
      this.interceptorRcsMat.opacity = intRcsStrength * 0.78;
      for (let i = 0; i < this.interceptorRcsPlumes.length; i++) {
        const p = this.interceptorRcsPlumes[i];
        const showJet = i === 0 || smoothEvade > 0.12;
        p.visible = showJet;
        if (showJet) {
          const pulse = 0.75 + 0.35 * Math.abs(Math.sin(elapsedSec * 10.5 + i * 1.7));
          const lenS = (0.38 + intRcsStrength * 0.95) * pulse;
          p.scale.set(0.85 + intRcsStrength * 0.3, lenS, 0.85 + intRcsStrength * 0.3);
        }
      }

      // --- 2b. Orient Laser Ablation Beam & 3D Tracking Reticle onto Live COSMOS-1408 Debris ---
      // Laser muzzle position in root local space
      this.tmpStart.set(0, 0, -0.24).applyMatrix4(this.interceptorGroup.matrix);
      this.tmpEnd.copy(debrisLocalPos);

      const abl = Math.max(pose.laserAblationStrength, burnExecuted ? 0.95 : 0.0);
      const ablPulse = 0.84 + 0.16 * Math.sin(elapsedSec * 12.0);
      this.orientSegmentBetween(this.ablationCoreMesh, this.tmpStart, this.tmpEnd, 0.72 + abl * 0.72);
      this.orientSegmentBetween(this.ablationHaloMesh, this.tmpStart, this.tmpEnd, 0.82 + abl * 0.92);

      this.ablationCoreMat.color.setHex(isAblationAmber ? 0xfef08a : 0xa7f3d0);
      this.ablationHaloMat.color.setHex(isAblationAmber ? 0xf59e0b : 0x10b981);
      this.ablationPulseMat.color.setHex(isAblationAmber ? 0xfbbf24 : 0x6ee7b7);
      this.ablationCoreMat.opacity = (0.38 + abl * 0.58) * ablPulse;
      this.ablationHaloMat.opacity = (0.14 + abl * 0.34) * ablPulse;
      this.ablationPulseMat.opacity = 0.45 + abl * 0.52;

      const ablSpeed = 0.85 + abl * 1.25;
      for (let i = 0; i < this.ablationPulses.length; i++) {
        const frac = (elapsedSec * ablSpeed + i / this.ablationPulses.length) % 1.0;
        const pkt = this.ablationPulses[i];
        pkt.position.lerpVectors(this.tmpStart, this.tmpEnd, frac);
        pkt.scale.setScalar(0.6 + abl * 0.58);
        pkt.rotation.y = elapsedSec * 5.0 + i;
      }

      // Position & spin 3D Tracking Reticle directly centered on the incoming red COSMOS-1408 debris!
      this.debrisReticleGroup.position.copy(debrisLocalPos);
      this.tmpDir.subVectors(this.tmpStart, debrisLocalPos).normalize();
      this.debrisReticleGroup.quaternion.setFromUnitVectors(this.tmpUp, this.tmpDir);
      this.debrisReticleGroup.rotateX(Math.PI / 2);

      const reticleScale = 1.08 - abl * 0.16 + 0.04 * Math.sin(elapsedSec * 6.5);
      this.reticleOuterRing.scale.setScalar(reticleScale);
      this.reticleOuterRing.rotation.z = elapsedSec * (0.75 + abl * 1.15);
      this.reticleInnerRing.rotation.z = -elapsedSec * (1.2 + abl * 1.6);
      this.reticleOuterMat.color.setHex(isAblationAmber ? 0xf59e0b : 0x34d399);
      this.reticleInnerMat.color.setHex(isAblationAmber ? 0xfde68a : 0x38bdf8);
      this.reticleOuterMat.opacity = 0.45 + abl * 0.48;
      this.reticleInnerMat.opacity = 0.38 + abl * 0.48;

      // Ablation impact flare glowing on the debris surface facing the interceptor beam
      this.reticleSparkMesh.position.set(0, 0, 0.088);
      this.reticleSparkMesh.scale.setScalar(0.45 + abl * 0.95 + 0.22 * Math.sin(elapsedSec * 16.0));
      this.reticleSparkMat.color.setHex(isAblationAmber ? 0xfef08a : 0x6ee7b7);
      this.reticleSparkMat.opacity = (0.35 + abl * 0.62) * ablPulse;

      // --- 4. Orient 1550 nm Optical ISL Laser Relay Beam (Host Satellite LCT <-> Interceptor) ---
      // Host Satellite starboard-dorsal optical LCT aperture
      this.tmpStart.set(0.165, 0.285, 0.245);
      // Interceptor dorsal optical relay terminal in root local space
      this.tmpEnd.set(0, 0.118, 0.025).applyMatrix4(this.interceptorGroup.matrix);

      const dl = pose.downlinkStrength;
      const islPulse = 0.86 + 0.14 * Math.sin(elapsedSec * 8.2);
      this.orientSegmentBetween(this.islCoreMesh, this.tmpStart, this.tmpEnd, 0.65 + dl * 0.72);
      this.orientSegmentBetween(this.islHaloMesh, this.tmpStart, this.tmpEnd, 0.75 + dl * 0.85);

      this.islCoreMat.color.setHex(isAblationAmber ? 0xfde68a : 0xa7f3d0);
      this.islHaloMat.color.setHex(isAblationAmber ? 0xf59e0b : 0x2dd4bf);
      this.islCoreMat.opacity = (0.28 + dl * 0.64) * islPulse;
      this.islHaloMat.opacity = (0.12 + dl * 0.3) * islPulse;

      const islSpeed = 0.48 + dl * 0.78;
      this.islPacketMat.opacity = 0.38 + dl * 0.58;
      this.islPacketMat.color.setHex(isAblationAmber ? 0xfbbf24 : 0x67e8f9);
      for (let i = 0; i < this.islPackets.length; i++) {
        const pkt = this.islPackets[i];
        const frac = (elapsedSec * islSpeed + i / this.islPackets.length) % 1.0;
        pkt.position.lerpVectors(this.tmpStart, this.tmpEnd, frac);
        pkt.scale.setScalar(0.62 + dl * 0.52);
        pkt.rotation.y = elapsedSec * 4.2 + i;
      }
    } else {
      this.cryoLinesGroup.visible = false;
    }

    // --- 3. Animate Orbital Hub Capture Lock Ring + MEV-3 Rendezvous Corridor Guides ---
    const glow = pose.captureRingGlow;
    const lockPulse = 0.88 + 0.12 * Math.sin(elapsedSec * 5.2);
    this.tmpColorA.setHex(0x38bdf8);
    this.tmpColorB.setHex(0x34d399);
    this.captureRingMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, glow);
    this.captureRingMat.emissive.copy(this.tmpColorA).lerp(this.tmpColorB, glow);
    this.captureRingMat.emissiveIntensity = (0.48 + glow * 1.65) * lockPulse;
    this.captureRingHaloMat.opacity = glow * 0.58 * lockPulse;
    this.captureRingGroup.rotation.z = elapsedSec * (0.25 + glow * 0.45);

    const smoothDock = pose.dockingProgress * pose.dockingProgress * (3 - 2 * pose.dockingProgress);
    this.approachGuideMat.opacity =
      Math.max(0, (1 - smoothDock) * 0.44) * (0.78 + 0.22 * Math.sin(elapsedSec * 3.2));

    // --- 5. Animate Amber Delta-V Debris-Avoidance Burn Ring on Host Satellite Aft Plane ---
    this.burnRingGroup.visible = effectiveBurn > 0.02;
    if (this.burnRingGroup.visible) {
      const burnPulse = 0.82 + 0.18 * Math.sin(elapsedSec * 9.0);
      this.burnOuterRingMat.opacity = effectiveBurn * 0.78 * burnPulse;
      this.burnInnerRingMat.opacity = effectiveBurn * 0.92 * burnPulse;
      this.burnChevronMat.opacity = effectiveBurn * 0.9 * burnPulse;
      const ringScale = 0.92 + effectiveBurn * 0.16 + 0.04 * Math.sin(elapsedSec * 7.2);
      this.burnRingGroup.scale.setScalar(ringScale);
      this.burnRingGroup.rotation.z = elapsedSec * 1.45;

      for (let i = 0; i < this.burnChevrons.length; i++) {
        const chev = this.burnChevrons[i];
        const ang = (i / this.burnChevrons.length) * Math.PI * 2;
        const r = 0.41 + 0.03 * Math.sin(elapsedSec * 8.0 + i);
        const zPulse = ((elapsedSec * 1.2 + i * 0.16) % 1.0) * 0.16 - 0.08;
        chev.position.set(Math.cos(ang) * r, Math.sin(ang) * r, zPulse);
      }
    }
  }

  public dispose(): void {
    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.length = 0;
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
  }
}
