import * as THREE from "three";
import type { OrbitalChoreographyPose } from "../engines/orbitalActivityDirector";

export interface LivingOrbitalMaterials {
  readonly kaptonMat: THREE.MeshStandardMaterial;
  readonly solarMat: THREE.MeshStandardMaterial;
  readonly titaniumMat: THREE.MeshStandardMaterial;
  readonly obsidianMat: THREE.MeshStandardMaterial;
  readonly carbonMat: THREE.MeshStandardMaterial;
}

const PHOTON_DOWNLINK_COUNT = 5;
const APPROACH_RING_COUNT = 4;
const BURN_CHEVRON_COUNT = 6;

function createConsoleHudTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Translucent Cryo-Space Midnight HUD plate
  ctx.fillStyle = "rgba(6, 15, 30, 0.84)";
  ctx.fillRect(0, 0, 512, 256);

  // Subtle cyan precision telemetry grid
  ctx.strokeStyle = "rgba(56, 189, 248, 0.18)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Outer HUD border + gold corner ticks
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 504, 248);

  ctx.fillStyle = "#f0c66e";
  ctx.fillRect(10, 10, 118, 18);
  ctx.fillStyle = "#04070e";
  ctx.font = "bold 12px monospace";
  ctx.fillText("HELIOS LEO FDS", 16, 23);

  ctx.fillStyle = "#2dd4bf";
  ctx.font = "bold 12px monospace";
  ctx.fillText("550KM // ISL 1550NM // LOCK", 142, 23);

  // Left half: Sinusoidal LEO Ground Track Orbit Wave
  ctx.strokeStyle = "#2dd4bf";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let x = 20; x <= 290; x += 4) {
    const t = (x - 20) / 270;
    const y = 112 + Math.sin(t * Math.PI * 2.4) * 46;
    if (x === 20) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Secondary golden orbital phase wave
  ctx.strokeStyle = "#f0c66e";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let x = 20; x <= 290; x += 4) {
    const t = (x - 20) / 270;
    const y = 112 + Math.cos(t * Math.PI * 2.4) * 34;
    if (x === 20) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Right half: Docking Target Reticle + B-Plane Rings
  const cx = 398;
  const cy = 118;
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  for (const r of [62, 42, 22]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "#2dd4bf";
  ctx.beginPath();
  ctx.moveTo(cx - 72, cy);
  ctx.lineTo(cx + 72, cy);
  ctx.moveTo(cx, cy - 72);
  ctx.lineTo(cx, cy + 72);
  ctx.stroke();
  ctx.fillStyle = "#34d399";
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  // Bottom telemetry bars
  const bars = [
    { label: "RCS", w: 94, col: "#38bdf8" },
    { label: "PWR", w: 118, col: "#f0c66e" },
    { label: "OPT", w: 126, col: "#2dd4bf" },
  ];
  bars.forEach((b, idx) => {
    const bx = 20 + idx * 158;
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 11px monospace";
    ctx.fillText(b.label, bx, 214);
    ctx.fillStyle = "rgba(148, 163, 184, 0.2)";
    ctx.fillRect(bx, 220, 138, 12);
    ctx.fillStyle = b.col;
    ctx.fillRect(bx, 220, b.w, 12);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDragonCapsuleGeometry(): THREE.LatheGeometry {
  // Smooth Dragon-class crew/cargo gumdrop ogive profile centered around y = 0
  // Nosecone docking port at y = +0.20, heatshield rim at y = -0.16
  const pts = [
    new THREE.Vector2(0.068, 0.21),
    new THREE.Vector2(0.088, 0.195),
    new THREE.Vector2(0.112, 0.15),
    new THREE.Vector2(0.145, 0.075),
    new THREE.Vector2(0.168, -0.02),
    new THREE.Vector2(0.176, -0.115),
    new THREE.Vector2(0.168, -0.152),
    new THREE.Vector2(0.138, -0.165),
    new THREE.Vector2(0.002, -0.165),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateX(-Math.PI / 2); // Align capsule nose forward toward -Z (facing Orbital Hub +Z docking port)
  geo.computeVertexNormals();
  return geo;
}

function createMiniDishGeometry(radius: number, depth: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector2(Math.max(0.003, t * radius), depth * t * t));
  }
  for (let i = 10; i >= 0; i--) {
    const t = i / 10;
    pts.push(new THREE.Vector2(Math.max(0.003, t * radius), depth * t * t - 0.008));
  }
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Modular Wave 18 Living World & Interactive Actors Rig for Helios Orbital LEO.
 * Zero PointLights, zero per-frame allocations, complete GPU disposal.
 */
export class LivingOrbitalActorsRig {
  public readonly root = new THREE.Group();

  // 1. Mission Control Flight Director + Foreground Holographic Orbit Console
  private readonly consoleGroup = new THREE.Group();
  private readonly directorTorsoGroup = new THREE.Group();
  private readonly directorHeadGroup = new THREE.Group();
  private readonly directorLeftArmGroup = new THREE.Group();
  private readonly directorRightArmGroup = new THREE.Group();
  private readonly directorLeftForearmGroup = new THREE.Group();
  private readonly directorRightForearmGroup = new THREE.Group();
  private readonly holoEarthMesh: THREE.Mesh;
  private readonly holoOrbitRingA: THREE.Mesh;
  private readonly holoOrbitRingB: THREE.Mesh;
  private readonly consoleRelayDishGroup = new THREE.Group();
  private readonly consoleRelayEmitterMat: THREE.MeshBasicMaterial;
  private readonly consoleHudMat: THREE.MeshBasicMaterial;
  private readonly consoleHudTexture: THREE.CanvasTexture | null;

  // 2. Dragon-Class Orbital Resupply Spacecraft & Docking Mechanics
  private readonly dragonGroup = new THREE.Group();
  private readonly dragonPortInnerPivot = new THREE.Group();
  private readonly dragonPortOuterPivot = new THREE.Group();
  private readonly dragonStbdInnerPivot = new THREE.Group();
  private readonly dragonStbdOuterPivot = new THREE.Group();
  private readonly rcsPlumes: THREE.Mesh[] = [];
  private readonly rcsPlumeMat: THREE.MeshBasicMaterial;

  // 3. Orbital Hub Capture Lock Ring + Rendezvous Corridor Guides
  private readonly captureRingGroup = new THREE.Group();
  private readonly captureRingMat: THREE.MeshStandardMaterial;
  private readonly captureRingHaloMat: THREE.MeshBasicMaterial;
  private readonly approachCorridorGroup = new THREE.Group();
  private readonly approachGuideMat: THREE.MeshBasicMaterial;

  // 4. Emerald/Cyan Inter-Satellite Optical Downlink Beam (Hub -> Director Console Dish)
  private readonly downlinkGroup = new THREE.Group();
  private readonly downlinkCoreMesh: THREE.Mesh;
  private readonly downlinkHaloMesh: THREE.Mesh;
  private readonly downlinkCoreMat: THREE.MeshBasicMaterial;
  private readonly downlinkHaloMat: THREE.MeshBasicMaterial;
  private readonly downlinkPackets: THREE.Mesh[] = [];
  private readonly downlinkPacketMat: THREE.MeshBasicMaterial;

  // 5. Amber Delta-V Debris-Avoidance Burn Ring
  private readonly burnRingGroup = new THREE.Group();
  private readonly burnOuterRingMat: THREE.MeshBasicMaterial;
  private readonly burnInnerRingMat: THREE.MeshBasicMaterial;
  private readonly burnChevronMat: THREE.MeshBasicMaterial;
  private readonly burnChevrons: THREE.Mesh[] = [];

  // Owned GPU resources tracked for strict disposal
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];

  // Pre-allocated scratch math objects (ZERO per-frame allocations!)
  private readonly tmpStart = new THREE.Vector3();
  private readonly tmpEnd = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpColorA = new THREE.Color();
  private readonly tmpColorB = new THREE.Color();

  public constructor(sharedMats: LivingOrbitalMaterials) {
    this.root.name = "HeliosLivingWorldActorsRoot";

    // Build procedural console display texture
    this.consoleHudTexture = createConsoleHudTexture();
    this.consoleHudMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.consoleHudTexture ?? undefined,
        color: 0xd8f3ff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.consoleRelayEmitterMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.92,
      }),
    );

    // 1. Build Flight Director & Foreground Holographic Orbit Console
    const holoParts = this.buildFlightDirectorConsole(sharedMats);
    this.holoEarthMesh = holoParts.holoEarth;
    this.holoOrbitRingA = holoParts.holoRingA;
    this.holoOrbitRingB = holoParts.holoRingB;
    this.root.add(this.consoleGroup);

    // 2. Build Dragon-Class Resupply Spacecraft w/ Unfolding Gold/Sapphire Solar Wings & Cold-Gas RCS
    this.rcsPlumeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.buildDragonResupplySpacecraft(sharedMats);
    this.root.add(this.dragonGroup);

    // 3. Build Orbital Hub Capture Lock Ring + Rendezvous Approach Corridor Guides
    this.captureRingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x10b981,
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.8,
      }),
    );
    this.captureRingHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.25,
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

    // 4. Build Emerald/Cyan Laser Inter-Satellite Optical Downlink Beam
    this.downlinkCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa7f3d0,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.downlinkHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.downlinkPacketMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const downlinkParts = this.buildOpticalDownlinkBeam();
    this.downlinkCoreMesh = downlinkParts.core;
    this.downlinkHaloMesh = downlinkParts.halo;
    this.root.add(this.downlinkGroup);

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

  private buildFlightDirectorConsole(sharedMats: LivingOrbitalMaterials): {
    holoEarth: THREE.Mesh;
    holoRingA: THREE.Mesh;
    holoRingB: THREE.Mesh;
  } {
    // Positioned cleanly in foreground lower-left of default RENDEZVOUS view (lifted above bottom camera dock!)
    // Facing 3/4 toward camera & right-hand docking corridor so facial expression reads crisply!
    this.consoleGroup.position.set(-0.92, 0.11, 0.72);
    this.consoleGroup.rotation.set(0.04, 0.16, 0);

    // --- A. Expressive 3D Mission Control Flight Director ---
    // Warm console-lit skin & crisp attire (ZERO PointLights: subtle self-bounce simulates HUD light!)
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xeeb996,
        emissive: 0x4b2e1e,
        emissiveIntensity: 0.28,
        roughness: 0.52,
        metalness: 0.04,
      }),
    );
    const noseMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe3a682,
        emissive: 0x452818,
        emissiveIntensity: 0.24,
        roughness: 0.54,
        metalness: 0.04,
      }),
    );
    const hairMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e1815,
        emissive: 0x0b0908,
        emissiveIntensity: 0.18,
        roughness: 0.58,
        metalness: 0.08,
      }),
    );
    const scleraMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xdbeafe,
        emissiveIntensity: 0.34,
        roughness: 0.2,
        metalness: 0.0,
      }),
    );
    const irisMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x0f172a,
        emissiveIntensity: 0.25,
        roughness: 0.15,
        metalness: 0.1,
      }),
    );
    const pupilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x050810,
      }),
    );
    const catchlightMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
    );
    const smileLipMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc96b63,
        emissive: 0x4f201d,
        emissiveIntensity: 0.28,
        roughness: 0.42,
        metalness: 0.02,
      }),
    );
    const smileToothMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
      }),
    );
    const vestWhiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        emissive: 0x1e293b,
        emissiveIntensity: 0.22,
        roughness: 0.38,
        metalness: 0.08,
      }),
    );
    const shirtNavyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x17325c,
        emissive: 0x0b1c38,
        emissiveIntensity: 0.24,
        roughness: 0.52,
        metalness: 0.06,
      }),
    );
    const patchGoldMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0c66e,
        emissive: 0xd9a441,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.72,
      }),
    );
    const headsetLedMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
      }),
    );

    // Torso anchor sitting behind the transparent desk (z = -0.05)
    this.directorTorsoGroup.position.set(-0.02, 0.02, -0.055);
    this.consoleGroup.add(this.directorTorsoGroup);

    // Lower torso navy shirt base
    const waistGeo = this.trackGeo(new THREE.CylinderGeometry(0.064, 0.072, 0.09, 16));
    const waistMesh = new THREE.Mesh(waistGeo, shirtNavyMat);
    waistMesh.position.set(0, 0.015, 0);
    waistMesh.scale.set(1.18, 1.0, 0.78);
    this.directorTorsoGroup.add(waistMesh);

    // Crisp white NASA-style Flight Director Vest
    const vestBodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.078, 0.068, 0.138, 18));
    const vestBody = new THREE.Mesh(vestBodyGeo, vestWhiteMat);
    vestBody.position.set(0, 0.095, 0);
    vestBody.scale.set(1.22, 1.0, 0.78);
    vestBody.castShadow = true;
    this.directorTorsoGroup.add(vestBody);

    // Rounded vest shoulders + navy collar yoke
    const shoulderCapGeo = this.trackGeo(new THREE.SphereGeometry(0.084, 18, 12));
    const shoulderCap = new THREE.Mesh(shoulderCapGeo, vestWhiteMat);
    shoulderCap.position.set(0, 0.15, 0);
    shoulderCap.scale.set(1.25, 0.44, 0.76);
    this.directorTorsoGroup.add(shoulderCap);

    // Center navy flight zipper seam + mandarin vest collar
    const zipGeo = this.trackGeo(new THREE.BoxGeometry(0.011, 0.135, 0.012));
    const zipMesh = new THREE.Mesh(zipGeo, shirtNavyMat);
    zipMesh.position.set(0, 0.098, 0.056);
    this.directorTorsoGroup.add(zipMesh);

    const collarGeo = this.trackGeo(new THREE.TorusGeometry(0.033, 0.011, 10, 20));
    collarGeo.rotateX(Math.PI / 2);
    const collarMesh = new THREE.Mesh(collarGeo, shirtNavyMat);
    collarMesh.position.set(0, 0.174, 0.002);
    this.directorTorsoGroup.add(collarMesh);

    // Mission Crest Patch (left chest) & Illuminated FDS ID Badge (right chest)
    const crestGeo = this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 14));
    crestGeo.rotateX(Math.PI / 2);
    const crestMesh = new THREE.Mesh(crestGeo, patchGoldMat);
    crestMesh.position.set(0.038, 0.125, 0.056);
    this.directorTorsoGroup.add(crestMesh);

    const badgeGeo = this.trackGeo(new THREE.BoxGeometry(0.024, 0.018, 0.006));
    const badgeMesh = new THREE.Mesh(badgeGeo, sharedMats.obsidianMat);
    badgeMesh.position.set(-0.038, 0.118, 0.056);
    const badgeStripGeo = this.trackGeo(new THREE.BoxGeometry(0.018, 0.005, 0.007));
    const badgeStrip = new THREE.Mesh(badgeStripGeo, headsetLedMat);
    badgeStrip.position.set(-0.038, 0.122, 0.057);
    this.directorTorsoGroup.add(badgeMesh, badgeStrip);

    // Neck
    const neckGeo = this.trackGeo(new THREE.CylinderGeometry(0.021, 0.025, 0.042, 14));
    const neckMesh = new THREE.Mesh(neckGeo, skinMat);
    neckMesh.position.set(0, 0.188, 0.002);
    this.directorTorsoGroup.add(neckMesh);

    // --- Expressive Head Group ---
    this.directorHeadGroup.position.set(0, 0.242, 0.008);
    this.directorTorsoGroup.add(this.directorHeadGroup);

    // Sculpted head ovoid
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.056, 24, 18));
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.scale.set(0.92, 1.06, 0.96);
    headMesh.castShadow = true;
    this.directorHeadGroup.add(headMesh);

    // Back-tilted Hair Dome (CRITICAL: thetaLength = 0.48 * PI, rotation.x = -0.62, z = -0.012 -> NEVER covers face!)
    const hairCrownGeo = this.trackGeo(
      new THREE.SphereGeometry(0.059, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
    );
    const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
    hairCrown.rotation.x = -0.62;
    hairCrown.position.set(0, 0.012, -0.012);
    hairCrown.scale.set(0.95, 1.04, 0.98);
    this.directorHeadGroup.add(hairCrown);

    // Rear nape volume strictly behind z = -0.024
    const hairBackGeo = this.trackGeo(new THREE.SphereGeometry(0.046, 16, 12));
    const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
    hairBack.position.set(0, -0.006, -0.026);
    hairBack.scale.set(0.96, 1.0, 0.72);
    this.directorHeadGroup.add(hairBack);

    // Subtle temples strictly behind eyes
    const templeGeo = this.trackGeo(new THREE.SphereGeometry(0.016, 10, 8));
    for (const sx of [-1, 1]) {
      const temple = new THREE.Mesh(templeGeo, hairMat);
      temple.position.set(sx * 0.046, 0.006, -0.008);
      temple.scale.set(0.55, 1.25, 0.85);
      this.directorHeadGroup.add(temple);
    }

    // Ears
    const earGeo = this.trackGeo(new THREE.SphereGeometry(0.012, 10, 8));
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(sx * 0.05, -0.002, 0.0);
      ear.scale.set(0.55, 1.05, 0.85);
      this.directorHeadGroup.add(ear);
    }

    // 3D Expressive Eyes (White Sclera + Dark Iris + Pupil + Bright White Catchlight!)
    const scleraGeo = this.trackGeo(new THREE.SphereGeometry(0.011, 14, 10));
    const irisGeo = this.trackGeo(new THREE.SphereGeometry(0.0068, 12, 10));
    const pupilGeo = this.trackGeo(new THREE.SphereGeometry(0.0038, 10, 8));
    const catchlightGeo = this.trackGeo(new THREE.SphereGeometry(0.0023, 8, 6));
    const browGeo = this.trackGeo(new THREE.TorusGeometry(0.014, 0.0023, 6, 12, Math.PI * 0.62));

    for (const sx of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(sx * 0.0195, 0.009, 0.0475);
      eyeGroup.rotation.y = sx * 0.14;

      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.scale.set(1.12, 0.92, 0.54);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(0, 0, 0.0044);
      iris.scale.set(1.0, 1.0, 0.45);

      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(0, 0, 0.0063);
      pupil.scale.set(1.0, 1.0, 0.38);

      const catchlight = new THREE.Mesh(catchlightGeo, catchlightMat);
      catchlight.position.set(0.0026, 0.0026, 0.0074);

      eyeGroup.add(sclera, iris, pupil, catchlight);
      this.directorHeadGroup.add(eyeGroup);

      // Arched Eyebrow cleanly above each eye
      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(sx * 0.02, 0.017, 0.049);
      brow.rotation.z = Math.PI * 0.19 - sx * 0.08;
      brow.rotation.y = sx * 0.16;
      this.directorHeadGroup.add(brow);
    }

    // Sculpted Nose
    const noseBridgeGeo = this.trackGeo(new THREE.CylinderGeometry(0.0038, 0.0058, 0.016, 10));
    const noseBridge = new THREE.Mesh(noseBridgeGeo, noseMat);
    noseBridge.position.set(0, -0.001, 0.053);
    noseBridge.rotation.x = -0.22;
    const noseTipGeo = this.trackGeo(new THREE.SphereGeometry(0.0062, 12, 10));
    const noseTip = new THREE.Mesh(noseTipGeo, noseMat);
    noseTip.position.set(0, -0.0075, 0.056);
    noseTip.scale.set(1.12, 0.85, 0.85);
    this.directorHeadGroup.add(noseBridge, noseTip);

    // Warm Expressive Smiling Mouth (Upward smile curve + subtle white smile highlight)
    const smileGeo = this.trackGeo(new THREE.TorusGeometry(0.0155, 0.0029, 8, 16, Math.PI * 0.72));
    const smileMesh = new THREE.Mesh(smileGeo, smileLipMat);
    smileMesh.position.set(0, -0.017, 0.0495);
    smileMesh.rotation.z = Math.PI + Math.PI * 0.14;
    const toothGeo = this.trackGeo(new THREE.TorusGeometry(0.0125, 0.0021, 6, 12, Math.PI * 0.58));
    const toothMesh = new THREE.Mesh(toothGeo, smileToothMat);
    toothMesh.position.set(0, -0.016, 0.0505);
    toothMesh.rotation.z = Math.PI + Math.PI * 0.21;
    this.directorHeadGroup.add(smileMesh, toothMesh);

    // Mission-Control Boom Headset (Titanium Arch + Obsidian Earcups + Cyan Comm Ring + Mic Boom)
    const headbandGeo = this.trackGeo(new THREE.TorusGeometry(0.061, 0.0038, 8, 22, Math.PI * 0.94));
    const headband = new THREE.Mesh(headbandGeo, sharedMats.titaniumMat);
    headband.position.set(0, 0.006, -0.004);
    headband.rotation.z = Math.PI * 0.03;
    headband.rotation.x = -0.2;
    this.directorHeadGroup.add(headband);

    const earcupGeo = this.trackGeo(new THREE.CylinderGeometry(0.016, 0.014, 0.014, 14));
    earcupGeo.rotateZ(Math.PI / 2);
    const earLedGeo = this.trackGeo(new THREE.TorusGeometry(0.011, 0.002, 8, 16));
    earLedGeo.rotateY(Math.PI / 2);
    for (const sx of [-1, 1]) {
      const cup = new THREE.Mesh(earcupGeo, sharedMats.obsidianMat);
      cup.position.set(sx * 0.056, 0.0, -0.002);
      const led = new THREE.Mesh(earLedGeo, headsetLedMat);
      led.position.set(sx * 0.064, 0.0, -0.002);
      this.directorHeadGroup.add(cup, led);
    }

    // Slender Microphone Boom curving cleanly from right earcup beside lower cheek (clear of smile!)
    const boomCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.057, -0.004, 0.004),
      new THREE.Vector3(0.054, -0.018, 0.036),
      new THREE.Vector3(0.029, -0.026, 0.052),
    ]);
    const boomGeo = this.trackGeo(new THREE.TubeGeometry(boomCurve, 12, 0.0021, 6, false));
    const boomMesh = new THREE.Mesh(boomGeo, sharedMats.obsidianMat);
    const micTipGeo = this.trackGeo(new THREE.SphereGeometry(0.0042, 8, 6));
    const micTip = new THREE.Mesh(micTipGeo, sharedMats.titaniumMat);
    micTip.position.set(0.028, -0.026, 0.053);
    this.directorHeadGroup.add(boomMesh, micTip);

    // --- Articulated Navy Shirt Arms & Sculpted Hands ---
    const upperArmGeo = this.trackGeo(new THREE.CylinderGeometry(0.021, 0.018, 0.115, 12));
    upperArmGeo.translate(0, -0.055, 0);
    const forearmGeo = this.trackGeo(new THREE.CylinderGeometry(0.017, 0.014, 0.105, 12));
    forearmGeo.translate(0, -0.05, 0);
    const handGeo = this.trackGeo(new THREE.SphereGeometry(0.016, 10, 8));

    const buildArm = (
      side: -1 | 1,
      shoulderPivot: THREE.Group,
      forearmPivot: THREE.Group,
    ) => {
      shoulderPivot.position.set(side * 0.104, 0.145, 0.002);
      const shoulderBall = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.023, 12, 10)),
        shirtNavyMat,
      );
      const upperArm = new THREE.Mesh(upperArmGeo, shirtNavyMat);
      shoulderPivot.add(shoulderBall, upperArm);

      forearmPivot.position.set(0, -0.108, 0);
      const forearm = new THREE.Mesh(forearmGeo, shirtNavyMat);
      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(0, -0.104, 0.004);
      hand.scale.set(0.95, 0.72, 1.25);
      forearmPivot.add(forearm, hand);
      shoulderPivot.add(forearmPivot);
      this.directorTorsoGroup.add(shoulderPivot);
    };
    buildArm(-1, this.directorLeftArmGroup, this.directorLeftForearmGroup);
    buildArm(1, this.directorRightArmGroup, this.directorRightForearmGroup);

    // --- B. Angled Transparent Holographic Orbit Console Desk ---
    const deskBaseMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1426,
        emissive: 0x061020,
        emissiveIntensity: 0.35,
        roughness: 0.34,
        metalness: 0.78,
      }),
    );
    const deskGlassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x164e63,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.48,
        transparent: true,
        opacity: 0.52,
        roughness: 0.12,
        metalness: 0.25,
      }),
    );
    const trimCyanMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
      }),
    );
    const trimGoldMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf0c66e,
        transparent: true,
        opacity: 0.85,
      }),
    );

    // Sculpted desk housing in front of Director (z = +0.09)
    const deskMainGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.034, 0.19));
    const deskMain = new THREE.Mesh(deskMainGeo, deskBaseMat);
    deskMain.position.set(0.01, -0.015, 0.1);
    deskMain.rotation.x = 0.24;
    this.consoleGroup.add(deskMain);

    // Translucent cyan holographic glass surface plate bolted onto desk
    const deskGlassGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.008, 0.155));
    const deskGlass = new THREE.Mesh(deskGlassGeo, deskGlassMat);
    deskGlass.position.set(0.01, 0.006, 0.102);
    deskGlass.rotation.x = 0.24;
    this.consoleGroup.add(deskGlass);

    // Luminous front edge hairline bar
    const edgeBarGeo = this.trackGeo(new THREE.BoxGeometry(0.468, 0.007, 0.009));
    const edgeBar = new THREE.Mesh(edgeBarGeo, trimCyanMat);
    edgeBar.position.set(0.01, -0.026, 0.194);
    this.consoleGroup.add(edgeBar);

    // Sleek lower pedestal apron anchoring the console frame
    const apronGeo = this.trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.11));
    const apron = new THREE.Mesh(apronGeo, deskBaseMat);
    apron.position.set(0.01, -0.095, 0.085);
    this.consoleGroup.add(apron);

    // Twin Angled Floating Translucent HUD Glass Telemetry Panes (Positioned wide of Director hands!)
    const hudPaneGeo = this.trackGeo(new THREE.PlaneGeometry(0.195, 0.098));
    const leftPane = new THREE.Mesh(hudPaneGeo, this.consoleHudMat);
    leftPane.position.set(-0.205, 0.088, 0.125);
    leftPane.rotation.set(-0.16, 0.42, 0);
    this.consoleGroup.add(leftPane);

    const rightPane = new THREE.Mesh(hudPaneGeo, this.consoleHudMat);
    rightPane.position.set(0.215, 0.088, 0.125);
    rightPane.rotation.set(-0.16, -0.4, 0);
    this.consoleGroup.add(rightPane);

    // Miniature Holographic Earth + Tilted Golden/Cyan LEO Orbit Rings hovering above desk center
    const holoEarthGeo = this.trackGeo(new THREE.SphereGeometry(0.036, 18, 14));
    const holoEarthMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.72,
      }),
    );
    const holoEarth = new THREE.Mesh(holoEarthGeo, holoEarthMat);
    holoEarth.position.set(0.01, 0.072, 0.11);
    this.consoleGroup.add(holoEarth);

    const holoRingGeo = this.trackGeo(new THREE.TorusGeometry(0.056, 0.0024, 6, 28));
    const holoRingA = new THREE.Mesh(holoRingGeo, trimGoldMat);
    holoRingA.position.copy(holoEarth.position);
    holoRingA.rotation.set(1.1, 0.3, 0);
    const holoRingB = new THREE.Mesh(holoRingGeo, trimCyanMat);
    holoRingB.position.copy(holoEarth.position);
    holoRingB.rotation.set(0.65, -0.7, 0.4);
    this.consoleGroup.add(holoRingA, holoRingB);

    // --- C. Compact Ground Optical Relay Dish mounted on Starboard Console Corner ---
    this.consoleRelayDishGroup.position.set(0.255, 0.025, 0.02);
    const dishBaseGeo = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.042, 12));
    const dishBase = new THREE.Mesh(dishBaseGeo, sharedMats.titaniumMat);
    const miniDishGeo = this.trackGeo(createMiniDishGeometry(0.056, 0.024));
    const miniDish = new THREE.Mesh(miniDishGeo, sharedMats.titaniumMat);
    miniDish.position.y = 0.022;
    const dishRimGeo = this.trackGeo(new THREE.TorusGeometry(0.055, 0.0045, 8, 20));
    dishRimGeo.rotateX(Math.PI / 2);
    const dishRim = new THREE.Mesh(dishRimGeo, this.consoleRelayEmitterMat);
    dishRim.position.y = 0.044;
    const emitterGeo = this.trackGeo(new THREE.SphereGeometry(0.012, 12, 10));
    const emitter = new THREE.Mesh(emitterGeo, this.consoleRelayEmitterMat);
    emitter.position.y = 0.05;
    this.consoleRelayDishGroup.add(dishBase, miniDish, dishRim, emitter);
    this.consoleGroup.add(this.consoleRelayDishGroup);

    return { holoEarth, holoRingA, holoRingB };
  }

  private buildDragonResupplySpacecraft(sharedMats: LivingOrbitalMaterials): void {
    const pearlHullMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        emissive: 0x1e293b,
        emissiveIntensity: 0.16,
        roughness: 0.24,
        metalness: 0.16,
        envMapIntensity: 1.25,
      }),
    );
    const cabinWindowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x7dd3fc,
        emissiveIntensity: 1.35,
        roughness: 0.1,
        metalness: 0.8,
      }),
    );
    const goldWingFrameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0c66e,
        emissive: 0x854d0e,
        emissiveIntensity: 0.25,
        roughness: 0.28,
        metalness: 0.88,
      }),
    );

    // 1. Sculpted Pearl-White Pressurized Dragon Crew/Cargo Capsule
    const capsuleGeo = this.trackGeo(createDragonCapsuleGeometry());
    const capsuleMesh = new THREE.Mesh(capsuleGeo, pearlHullMat);
    capsuleMesh.castShadow = true;
    capsuleMesh.receiveShadow = true;
    this.dragonGroup.add(capsuleMesh);

    // Forward Titanium Nosecone Docking Adapter (faces -Z toward Orbital Hub fore docking ring!)
    const dockCollarGeo = this.trackGeo(new THREE.CylinderGeometry(0.072, 0.082, 0.044, 18));
    dockCollarGeo.rotateX(Math.PI / 2);
    const dockCollar = new THREE.Mesh(dockCollarGeo, sharedMats.titaniumMat);
    dockCollar.position.set(0, 0, -0.22);
    const dockLipGeo = this.trackGeo(new THREE.TorusGeometry(0.074, 0.009, 10, 22));
    const dockLip = new THREE.Mesh(dockLipGeo, sharedMats.kaptonMat);
    dockLip.position.set(0, 0, -0.242);
    this.dragonGroup.add(dockCollar, dockLip);

    // Forged-Carbon Heat-Shield Rim separating Capsule & Aft Service Trunk
    const heatShieldGeo = this.trackGeo(new THREE.CylinderGeometry(0.175, 0.17, 0.036, 22));
    heatShieldGeo.rotateX(Math.PI / 2);
    const heatShield = new THREE.Mesh(heatShieldGeo, sharedMats.carbonMat);
    heatShield.position.set(0, 0, 0.165);
    this.dragonGroup.add(heatShield);

    // 3 Recessed Glowing Sapphire Cabin Viewports along Capsule Upper Shoulder
    const viewportGeo = this.trackGeo(new THREE.BoxGeometry(0.046, 0.024, 0.012));
    const viewportAngles = [-0.62, 0.0, 0.62];
    for (const ang of viewportAngles) {
      const vp = new THREE.Mesh(viewportGeo, cabinWindowMat);
      vp.position.set(Math.sin(ang) * 0.135, Math.cos(ang) * 0.135, -0.055);
      vp.lookAt(Math.sin(ang) * 0.5, Math.cos(ang) * 0.5, -0.22);
      this.dragonGroup.add(vp);
    }

    // 2. Unpressurized Aft Service Trunk (Pearl White + Structural Titanium Struts)
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.166, 0.162, 0.24, 22));
    trunkGeo.rotateX(Math.PI / 2);
    const trunkMesh = new THREE.Mesh(trunkGeo, pearlHullMat);
    trunkMesh.position.set(0, 0, 0.295);
    trunkMesh.castShadow = true;
    this.dragonGroup.add(trunkMesh);

    const trunkRingGeo = this.trackGeo(new THREE.TorusGeometry(0.165, 0.009, 8, 22));
    const trunkRingAft = new THREE.Mesh(trunkRingGeo, sharedMats.titaniumMat);
    trunkRingAft.position.set(0, 0, 0.415);
    this.dragonGroup.add(trunkRingAft);

    // 3. Twin Unfolding Gold/Sapphire Accordion Solar Array Wings on Service Trunk
    const panelW = 0.28;
    const panelH = 0.165;
    const panelGeo = this.trackGeo(new THREE.BoxGeometry(panelW, 0.012, panelH));
    const frameTopGeo = this.trackGeo(new THREE.BoxGeometry(panelW + 0.014, 0.016, 0.012));
    const hingePinGeo = this.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 8));
    hingePinGeo.rotateX(Math.PI / 2);

    const buildAccordionWing = (
      side: -1 | 1,
      innerPivot: THREE.Group,
      outerPivot: THREE.Group,
    ) => {
      // Hinge root mounted cleanly on trunk flank
      innerPivot.position.set(side * 0.172, 0, 0.295);
      const rootPin = new THREE.Mesh(hingePinGeo, sharedMats.titaniumMat);
      innerPivot.add(rootPin);

      // Inner Solar Panel
      const innerPanel = new THREE.Mesh(panelGeo, sharedMats.solarMat);
      innerPanel.position.set(side * (panelW * 0.5 + 0.018), 0, 0);
      innerPanel.castShadow = true;
      const innerFrameA = new THREE.Mesh(frameTopGeo, goldWingFrameMat);
      innerFrameA.position.set(side * (panelW * 0.5 + 0.018), 0, panelH * 0.5);
      const innerFrameB = new THREE.Mesh(frameTopGeo, goldWingFrameMat);
      innerFrameB.position.set(side * (panelW * 0.5 + 0.018), 0, -panelH * 0.5);
      innerPivot.add(innerPanel, innerFrameA, innerFrameB);

      // Outer Accordion Solar Panel hinged at outer edge of Inner Panel
      outerPivot.position.set(side * (panelW + 0.032), 0, 0);
      const midPin = new THREE.Mesh(hingePinGeo, goldWingFrameMat);
      outerPivot.add(midPin);

      const outerPanel = new THREE.Mesh(panelGeo, sharedMats.solarMat);
      outerPanel.position.set(side * (panelW * 0.5 + 0.014), 0, 0);
      outerPanel.castShadow = true;
      const outerFrameA = new THREE.Mesh(frameTopGeo, goldWingFrameMat);
      outerFrameA.position.set(side * (panelW * 0.5 + 0.014), 0, panelH * 0.5);
      const outerFrameB = new THREE.Mesh(frameTopGeo, goldWingFrameMat);
      outerFrameB.position.set(side * (panelW * 0.5 + 0.014), 0, -panelH * 0.5);
      outerPivot.add(outerPanel, outerFrameA, outerFrameB);

      innerPivot.add(outerPivot);
      this.dragonGroup.add(innerPivot);
    };
    buildAccordionWing(-1, this.dragonPortInnerPivot, this.dragonPortOuterPivot);
    buildAccordionWing(1, this.dragonStbdInnerPivot, this.dragonStbdOuterPivot);

    // 4. 4 Cold-Gas Blue RCS Thruster Pods & Luminous Additive Plume Cones (clean radial-aft braking jets!)
    const podGeo = this.trackGeo(new THREE.BoxGeometry(0.032, 0.024, 0.062));
    const plumeGeo = this.trackGeo(new THREE.ConeGeometry(0.026, 0.165, 12, 1, true));
    plumeGeo.rotateX(Math.PI); // Apex at thruster nozzle, flaring outward
    plumeGeo.translate(0, 0.085, 0);

    const rcsSpecs: Array<{
      pos: [number, number, number];
      dir: [number, number, number];
    }> = [
      { pos: [-0.132, 0.072, -0.085], dir: [-0.82, 0.44, 0.36] },
      { pos: [0.132, 0.072, -0.085], dir: [0.82, 0.44, 0.36] },
      { pos: [-0.132, -0.072, -0.085], dir: [-0.82, -0.44, 0.36] },
      { pos: [0.132, -0.072, -0.085], dir: [0.82, -0.44, 0.36] },
    ];

    for (const spec of rcsSpecs) {
      const pod = new THREE.Mesh(podGeo, sharedMats.obsidianMat);
      pod.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      this.dragonGroup.add(pod);

      const plume = new THREE.Mesh(plumeGeo, this.rcsPlumeMat);
      plume.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      this.tmpDir.set(spec.dir[0], spec.dir[1], spec.dir[2]).normalize();
      plume.quaternion.setFromUnitVectors(this.tmpUp, this.tmpDir);
      this.dragonGroup.add(plume);
      this.rcsPlumes.push(plume);
    }

    // Crisp sleek Dragon-class scale relative to Orbital Hub so entire capsule + trunk stay framed cleanly
    this.dragonGroup.scale.setScalar(0.84);
  }

  private buildCaptureAndApproachRig(sharedMats: LivingOrbitalMaterials): void {
    // Capture Lock Ring mounted flush onto Hero Orbital Hub fore docking port (z = +0.332)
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

    // Segmented Rendezvous Approach Corridor Guide Rings (fade smoothly once docked!)
    const guideGeo = this.trackGeo(new THREE.TorusGeometry(0.125, 0.0055, 8, 24));
    for (let i = 0; i < APPROACH_RING_COUNT; i++) {
      const t = (i + 1) / (APPROACH_RING_COUNT + 1);
      const guide = new THREE.Mesh(guideGeo, this.approachGuideMat);
      const px = (1 - t) * 0.08;
      const py = 0.008 + (1 - t) * -0.1;
      const pz = 0.44 + (1 - t) * 0.44;
      guide.position.set(px, py, pz);
      guide.scale.setScalar(0.84 + (1 - t) * 0.36);
      this.approachCorridorGroup.add(guide);
    }
  }

  private buildOpticalDownlinkBeam(): {
    core: THREE.Mesh;
    halo: THREE.Mesh;
  } {
    // Unit-height cylinders oriented dynamically along Hub -> Console Relay Dish!
    const coreGeo = this.trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 1.0, 10, 1, true));
    const haloGeo = this.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 12, 1, true));
    const core = new THREE.Mesh(coreGeo, this.downlinkCoreMat);
    const halo = new THREE.Mesh(haloGeo, this.downlinkHaloMat);
    this.downlinkGroup.add(core, halo);

    const packetGeo = this.trackGeo(new THREE.OctahedronGeometry(0.017, 0));
    for (let i = 0; i < PHOTON_DOWNLINK_COUNT; i++) {
      const pkt = new THREE.Mesh(packetGeo, this.downlinkPacketMat);
      this.downlinkGroup.add(pkt);
      this.downlinkPackets.push(pkt);
    }

    return { core, halo };
  }

  private buildDebrisBurnRing(): void {
    // Positioned around Hero Orbital Hub aft propulsion plane (z = -0.26)
    this.burnRingGroup.position.set(0, 0, -0.26);

    const outerGeo = this.trackGeo(new THREE.TorusGeometry(0.46, 0.018, 10, 36));
    const outerRing = new THREE.Mesh(outerGeo, this.burnOuterRingMat);
    const innerGeo = this.trackGeo(new THREE.TorusGeometry(0.35, 0.012, 10, 32));
    const innerRing = new THREE.Mesh(innerGeo, this.burnInnerRingMat);
    this.burnRingGroup.add(outerRing, innerRing);

    // 6 Orbiting Delta-V Directional Maneuver Chevrons
    const chevGeo = this.trackGeo(new THREE.ConeGeometry(0.032, 0.092, 4));
    chevGeo.rotateX(Math.PI / 2); // Point forward along orbital burn velocity (+Z)
    for (let i = 0; i < BURN_CHEVRON_COUNT; i++) {
      const chev = new THREE.Mesh(chevGeo, this.burnChevronMat);
      this.burnRingGroup.add(chev);
      this.burnChevrons.push(chev);
    }
  }

  /**
   * Per-frame animation update driven by OrbitalChoreographyPose.
   * Zero allocations; respects visibility culling for wide globe modes.
   */
  public update(
    pose: OrbitalChoreographyPose,
    elapsedSec: number,
    heroAnchorPos: THREE.Vector3,
    heroQuat: THREE.Quaternion,
    heroVisualScale: number,
    isCloseCam: boolean,
    burnExecuted: boolean,
  ): void {
    // Keep living rig anchored smoothly in Hero Orbital Hub RTN frame
    this.root.position.copy(heroAnchorPos);
    this.root.quaternion.copy(heroQuat);
    this.root.scale.setScalar(heroVisualScale);

    // Foreground Mission Control Flight Director console shows crisply in close-up Rendezvous/BPlane
    this.consoleGroup.visible = isCloseCam;
    this.downlinkGroup.visible = isCloseCam;
    this.approachCorridorGroup.visible = isCloseCam && pose.dockingProgress < 0.92;

    // 1. Animate Mission Control Flight Director + Holographic Orbit Console
    if (this.consoleGroup.visible) {
      const breath = pose.directorTorsoBreath;
      this.directorTorsoGroup.scale.set(1.0, 1.0 + breath * 0.016, 1.0);
      this.directorTorsoGroup.position.y = 0.02 + breath * 0.0025;

      this.directorHeadGroup.rotation.y = pose.directorHeadYaw;
      this.directorHeadGroup.rotation.x = pose.directorHeadPitch;
      this.directorHeadGroup.rotation.z = Math.sin(elapsedSec * 0.65) * 0.03;

      // Left arm smoothly works console telemetry cleanly over desk surface
      this.directorLeftArmGroup.rotation.x = -0.52 - pose.directorLeftArmLift * 0.24;
      this.directorLeftArmGroup.rotation.z = 0.08;
      this.directorLeftForearmGroup.rotation.x = -0.92 + Math.sin(elapsedSec * 2.5) * 0.1;
      this.directorLeftForearmGroup.rotation.y = 0.24;

      // Right arm executes phase gestures (Scan -> Confirm Lock -> Monitor Power -> Sign Off!)
      const signOffBoost = pose.phase === "DEBRIS_BURN" ? 0.34 : 0.0;
      this.directorRightArmGroup.rotation.x = -0.54 - pose.directorRightArmLift * 0.42 - signOffBoost;
      this.directorRightArmGroup.rotation.z = -0.06;
      this.directorRightForearmGroup.rotation.x =
        pose.phase === "DEBRIS_BURN"
          ? -0.45 + Math.sin(elapsedSec * 3.0) * 0.08
          : -0.9 + Math.cos(elapsedSec * 2.4) * 0.1;
      this.directorRightForearmGroup.rotation.y = -0.22;

      // Rotate miniature holographic Earth & orbital tracks smoothly
      this.holoEarthMesh.rotation.y = elapsedSec * 0.55;
      this.holoOrbitRingA.rotation.z = elapsedSec * 0.72;
      this.holoOrbitRingB.rotation.z = -elapsedSec * 0.58;

      // Aim console ground relay dish straight toward Orbital Hub nadir optical turret
      this.consoleRelayDishGroup.rotation.x = -0.42;
      this.consoleRelayDishGroup.rotation.z = -0.62;
      this.consoleRelayEmitterMat.opacity = 0.45 + 0.55 * pose.downlinkStrength;
    }

    // 2. Animate Dragon-Class Resupply Spacecraft along Curved Rendezvous Approach Arc -> Flush Docking
    // Scale = 0.84 -> nose lip sits at -0.203 local -> z = 0.535 mates FLUSH onto Orbital Hub capture ring at z = 0.334!
    const d = pose.dockingProgress;
    const smoothT = d * d * (3 - 2 * d);
    const arcLift = Math.sin(smoothT * Math.PI) * 0.075;
    const approachX = (1 - smoothT) * 0.09 + arcLift * 0.3;
    const approachY = 0.008 + (1 - smoothT) * -0.11 + arcLift;
    const approachZ = 0.534 + (1 - smoothT) * 0.42;

    this.dragonGroup.position.set(approachX, approachY, approachZ);
    this.dragonGroup.rotation.set(
      (1 - smoothT) * -0.11 + Math.sin(elapsedSec * 1.1) * 0.01 * (1 - smoothT),
      (1 - smoothT) * 0.14,
      Math.sin(elapsedSec * 0.85) * 0.018 * (1 - smoothT),
    );

    // Unfolding Twin Gold/Sapphire Accordion Solar Arrays (folded sleekly aft along +Z trunk when stowed!)
    const sf = Math.max(0, Math.min(1, pose.solarDeployFactor));
    const wingPitch = 0.34 + Math.sin(elapsedSec * 0.5) * 0.05;
    const innerFoldAngle = (1 - sf) * 1.32;
    const outerFoldAngle = (1 - sf) * 2.52;

    this.dragonPortInnerPivot.rotation.set(wingPitch, innerFoldAngle, 0);
    this.dragonPortOuterPivot.rotation.set(0, -outerFoldAngle, 0);
    this.dragonStbdInnerPivot.rotation.set(wingPitch, -innerFoldAngle, 0);
    this.dragonStbdOuterPivot.rotation.set(0, outerFoldAngle, 0);

    // Pulsing Cold-Gas Blue RCS Thruster Plumes
    const rcsActive = pose.rcsPulseStrength > 0.04;
    this.rcsPlumeMat.opacity = Math.min(0.88, pose.rcsPulseStrength * 0.82);
    for (let i = 0; i < this.rcsPlumes.length; i++) {
      const plume = this.rcsPlumes[i];
      plume.visible = rcsActive;
      if (rcsActive) {
        const jetPulse = 0.72 + 0.38 * Math.abs(Math.sin(elapsedSec * 9.5 + i * 1.35));
        const lenScale = (0.35 + pose.rcsPulseStrength * 1.05) * jetPulse;
        plume.scale.set(0.85 + pose.rcsPulseStrength * 0.35, lenScale, 0.85 + pose.rcsPulseStrength * 0.35);
      }
    }

    // 3. Animate Orbital Hub Emerald Capture Lock Ring + Rendezvous Guides
    const glow = pose.captureRingGlow;
    const lockPulse = 0.88 + 0.12 * Math.sin(elapsedSec * 5.2);
    this.tmpColorA.setHex(0x38bdf8);
    this.tmpColorB.setHex(0x34d399);
    this.captureRingMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, glow);
    this.captureRingMat.emissive.copy(this.tmpColorA).lerp(this.tmpColorB, glow);
    this.captureRingMat.emissiveIntensity = (0.45 + glow * 1.65) * lockPulse;
    this.captureRingHaloMat.opacity = glow * 0.58 * lockPulse;
    this.captureRingGroup.rotation.z = elapsedSec * (0.25 + glow * 0.45);

    this.approachGuideMat.opacity = Math.max(0, (1 - smoothT) * 0.44) * (0.78 + 0.22 * Math.sin(elapsedSec * 3.2));

    // 4. Orient Emerald/Cyan Optical Laser Downlink Beam (Orbital Hub Optical Port -> Director Console Dish)
    if (this.downlinkGroup.visible) {
      // Hub nadir-fore optical aperture in root local space
      this.tmpStart.set(-0.04, -0.21, 0.21);
      // Console relay dish emitter position transformed into root local space
      this.tmpEnd.set(0.255, 0.075, 0.02);
      this.tmpEnd.applyEuler(this.consoleGroup.rotation).add(this.consoleGroup.position);

      this.tmpDir.subVectors(this.tmpEnd, this.tmpStart);
      const beamLen = Math.max(0.01, this.tmpDir.length());
      this.tmpMid.addVectors(this.tmpStart, this.tmpEnd).multiplyScalar(0.5);
      this.tmpDir.divideScalar(beamLen);
      this.tmpQuat.setFromUnitVectors(this.tmpUp, this.tmpDir);

      const dl = pose.downlinkStrength;
      const beamPulse = 0.86 + 0.14 * Math.sin(elapsedSec * 8.0);
      this.downlinkCoreMesh.position.copy(this.tmpMid);
      this.downlinkCoreMesh.quaternion.copy(this.tmpQuat);
      this.downlinkCoreMesh.scale.set(0.65 + dl * 0.75, beamLen, 0.65 + dl * 0.75);

      this.downlinkHaloMesh.position.copy(this.tmpMid);
      this.downlinkHaloMesh.quaternion.copy(this.tmpQuat);
      this.downlinkHaloMesh.scale.set(0.75 + dl * 0.85, beamLen, 0.75 + dl * 0.85);

      // Shift beam subtly toward warm amber-emerald during high-priority Debris Burn command
      const isBurnMode = pose.debrisBurnStrength > 0.35;
      this.downlinkCoreMat.color.setHex(isBurnMode ? 0xfde68a : 0xa7f3d0);
      this.downlinkHaloMat.color.setHex(isBurnMode ? 0xf59e0b : 0x2dd4bf);
      this.downlinkCoreMat.opacity = (0.28 + dl * 0.68) * beamPulse;
      this.downlinkHaloMat.opacity = (0.12 + dl * 0.34) * beamPulse;

      // Animate racing photonic packets from Hub down to Flight Director's Console Relay Dish
      const speed = 0.45 + dl * 0.75;
      this.downlinkPacketMat.opacity = 0.35 + dl * 0.62;
      this.downlinkPacketMat.color.setHex(isBurnMode ? 0xfbbf24 : 0x67e8f9);
      for (let i = 0; i < this.downlinkPackets.length; i++) {
        const pkt = this.downlinkPackets[i];
        const frac = (elapsedSec * speed + i / this.downlinkPackets.length) % 1.0;
        pkt.position.lerpVectors(this.tmpStart, this.tmpEnd, frac);
        const s = 0.65 + dl * 0.55;
        pkt.scale.setScalar(s);
        pkt.rotation.y = elapsedSec * 4.0 + i;
      }
    }

    // 5. Animate Amber Delta-V Debris-Avoidance Burn Ring
    const effectiveBurn = Math.max(pose.debrisBurnStrength, burnExecuted ? 0.68 : 0.0);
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
    if (this.consoleHudTexture) {
      this.consoleHudTexture.dispose();
    }
  }
}
