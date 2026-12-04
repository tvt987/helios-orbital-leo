import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ConstellationState,
  EARTH_OMEGA_RAD_S,
  R_EARTH,
  RiskLevel,
  RoutingComparison,
  STATION_LIST,
  Vec3,
  latLonToEci,
} from "../engines/orbitalEngine";
import { MissionCopy } from "../i18n";

export type CameraMode = "ORBIT" | "POLAR" | "EQUATORIAL" | "CONJUNCTION";

const CAMERA_PRESETS: Record<CameraMode, { phi: number; radius: number }> = {
  ORBIT: { phi: 1.12, radius: 3.05 },
  POLAR: { phi: 0.22, radius: 3.2 },
  EQUATORIAL: { phi: Math.PI / 2, radius: 2.95 },
  CONJUNCTION: { phi: 1.05, radius: 1.15 },
};

function disposeMaterialAndTextures(mat: THREE.Material): void {
  for (const value of Object.values(mat)) {
    if (
      value &&
      typeof value === "object" &&
      "isTexture" in value &&
      typeof (value as THREE.Texture).dispose === "function"
    ) {
      (value as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

interface OrbitalScene3DProps {
  t: MissionCopy;
  constellation: ConstellationState;
  routing: RoutingComparison;
  originId: string;
  destinationId: string;
  targetSatId: string;
  onSelectTargetSat: (satId: string) => void;
  conjunctionRisk: RiskLevel;
  burnExecuted: boolean;
  kpIndex: number;
  cameraMode: CameraMode;
  onCameraModeChange: (mode: CameraMode) => void;
  showIslMesh: boolean;
  onToggleIslMesh: () => void;
  showDebrisShell: boolean;
  onToggleDebrisShell: () => void;
  timeWarp: number;
  onTimeWarpChange: (warp: number) => void;
  cameraResetTick?: number;
  onTogglePause?: () => void;
}

function visualRadiusForAltitude(altitudeKm: number): number {
  const clamped = Math.max(200, Math.min(2000, altitudeKm));
  return 1.0 + 0.14 + ((clamped - 200) / 1800) * 0.22;
}

function eciToScene(
  eci: Vec3,
  altitudeKm: number,
  extraVisualLift = 0
): THREE.Vector3 {
  const mag = Math.hypot(eci[0], eci[1], eci[2]) || R_EARTH;
  const targetR =
    altitudeKm <= 0.01
      ? 1.008
      : visualRadiusForAltitude(altitudeKm) + extraVisualLift;
  const scale = targetR / mag;
  return new THREE.Vector3(eci[0] * scale, eci[2] * scale, -eci[1] * scale);
}

function buildCircleLoop(
  radius: number,
  inclinationDeg: number,
  raanDeg: number,
  segments = 96
): THREE.BufferGeometry {
  const inc = (inclinationDeg * Math.PI) / 180;
  const raan = (raanDeg * Math.PI) / 180;
  const cosO = Math.cos(raan);
  const sinO = Math.sin(raan);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = (i / segments) * Math.PI * 2;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    const x = radius * (cosO * cosU - sinO * sinU * cosI);
    const y = radius * (sinO * cosU + cosO * sinU * cosI);
    const z = radius * (sinU * sinI);
    pts.push(new THREE.Vector3(x, z, -y));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

function buildEarthGraticule(): {
  group: THREE.Group;
  materials: THREE.Material[];
} {
  const group = new THREE.Group();
  const baseMat = new THREE.LineBasicMaterial({
    color: 0x1d3b5c,
    transparent: true,
    opacity: 0.44,
  });
  const equatorMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.34,
  });

  for (let lat = -60; lat <= 60; lat += 30) {
    const latR = (lat * Math.PI) / 180;
    const r = 1.003 * Math.cos(latR);
    const y = 1.003 * Math.sin(latR);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      pts.push(new THREE.Vector3(r * Math.cos(a), y, -r * Math.sin(a)));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(geo, lat === 0 ? equatorMat : baseMat));
  }

  for (let lon = 0; lon < 180; lon += 30) {
    const lonR = (lon * Math.PI) / 180;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const x = 1.003 * Math.cos(a) * Math.cos(lonR);
      const z = -1.003 * Math.cos(a) * Math.sin(lonR);
      const y = 1.003 * Math.sin(a);
      pts.push(new THREE.Vector3(x, y, z));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(geo, baseMat));
  }
  return { group, materials: [baseMat, equatorMat] };
}

function buildGeodesicSurfaceArc(
  startUnit: THREE.Vector3,
  endUnit: THREE.Vector3,
  segments = 64
): THREE.BufferGeometry {
  const a = startUnit.clone().normalize();
  const b = endUnit.clone().normalize();
  const dot = Math.max(-1, Math.min(1, a.dot(b)));
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    let p: THREE.Vector3;
    if (sinOmega < 1e-4) {
      p = a.clone().lerp(b, t).normalize();
    } else {
      const s1 = Math.sin((1 - t) * omega) / sinOmega;
      const s2 = Math.sin(t * omega) / sinOmega;
      p = a.clone().multiplyScalar(s1).add(b.clone().multiplyScalar(s2)).normalize();
    }
    pts.push(p.multiplyScalar(1.012));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

export const OrbitalScene3D: React.FC<OrbitalScene3DProps> = ({
  t,
  constellation,
  routing,
  originId,
  destinationId,
  targetSatId,
  onSelectTargetSat,
  conjunctionRisk,
  burnExecuted,
  kpIndex,
  cameraMode,
  onCameraModeChange,
  showIslMesh,
  onToggleIslMesh,
  showDebrisShell,
  onToggleDebrisShell,
  timeWarp,
  onTimeWarpChange,
  cameraResetTick = 0,
  onTogglePause,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [inspectedSatId, setInspectedSatId] = useState<string | null>(null);

  const liveStateRef = useRef({
    constellation,
    routing,
    originId,
    destinationId,
    targetSatId,
    inspectedSatId,
    conjunctionRisk,
    burnExecuted,
    kpIndex,
    cameraMode,
    showIslMesh,
    showDebrisShell,
    paused: timeWarp === 0,
    cameraResetTick,
  });
  liveStateRef.current = {
    constellation,
    routing,
    originId,
    destinationId,
    targetSatId,
    inspectedSatId,
    conjunctionRisk,
    burnExecuted,
    kpIndex,
    cameraMode,
    showIslMesh,
    showDebrisShell,
    paused: timeWarp === 0,
    cameraResetTick,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || 760;
    const height = container.clientHeight || 520;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    // Strict zero-innerHTML DOM mount
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 100);

    // Lighting
    const ambient = new THREE.AmbientLight(0x88b8e6, 0.85);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    sun.position.set(6, 3.5, 5);
    scene.add(sun);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    // Deterministic Starfield
    const starCount = 850;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = ((i * 2654435761) % 10000) / 10000;
      const v = ((i * 2246822519) % 10000) / 10000;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 24 + (i % 7) * 1.4;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 0.06,
      transparent: true,
      opacity: 0.65,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // Earth Obsidian Core + Graticule + Dynamic Geomagnetic Atmosphere Fresnel Rim
    const earthGroup = new THREE.Group();
    const earthGeo = new THREE.SphereGeometry(1.0, 48, 36);
    const earthMat = new THREE.MeshPhongMaterial({
      color: 0x071429,
      emissive: 0x040b18,
      specular: 0x1d4ed8,
      shininess: 14,
    });
    const earthSphere = new THREE.Mesh(earthGeo, earthMat);
    earthGroup.add(earthSphere);
    const { group: graticuleGroup, materials: graticuleMaterials } = buildEarthGraticule();
    earthGroup.add(graticuleGroup);
    scene.add(earthGroup);

    const atmosphereMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(0x38bdf8) },
        uIntensity: { value: 0.72 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(clamp(0.74 - dot(vNormal, vViewDir), 0.0, 1.0), 2.3);
          gl_FragColor = vec4(uColor, rim * uIntensity);
        }
      `,
    });
    const atmosphereGeo = new THREE.SphereGeometry(1.068, 48, 36);
    const atmosphereMesh = new THREE.Mesh(atmosphereGeo, atmosphereMat);
    scene.add(atmosphereMesh);

    // Dynamic Scene Groups
    const orbitRingsGroup = new THREE.Group();
    const satellitesGroup = new THREE.Group();
    const islMeshGroup = new THREE.Group();
    const activeRouteGroup = new THREE.Group();
    const fiberArcGroup = new THREE.Group();
    const stationsGroup = new THREE.Group();
    const debrisGroup = new THREE.Group();
    const avoidanceOrbitGroup = new THREE.Group();

    scene.add(orbitRingsGroup);
    scene.add(avoidanceOrbitGroup);
    scene.add(satellitesGroup);
    scene.add(islMeshGroup);
    scene.add(activeRouteGroup);
    scene.add(fiberArcGroup);
    scene.add(stationsGroup);
    scene.add(debrisGroup);

    // Pre-allocated shared materials (zero per-frame material allocation!)
    const ringMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14 });
    const debrisBeltMat = new THREE.LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.18 });
    const raisedRingMat = new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.68 });
    const islMeshMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14 });
    const routeLineMat = new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.98 });
    const tubeUplinkMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 });
    const tubeIslMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.92 });
    const fiberDashMat = new THREE.LineDashedMaterial({
      color: 0xfbbf24,
      dashSize: 0.04,
      gapSize: 0.025,
      transparent: true,
      opacity: 0.76,
    });

    // Conjunction Alarm Sphere + Incoming Threat Vector + Thruster Plume
    const alarmGroup = new THREE.Group();
    const alarmCoreGeo = new THREE.SphereGeometry(0.068, 20, 16);
    const alarmCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const alarmWireGeo = new THREE.SphereGeometry(0.088, 16, 12);
    const alarmWireMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      wireframe: true,
      transparent: true,
      opacity: 0.72,
    });
    const thrusterGeo = new THREE.SphereGeometry(0.032, 12, 10);
    const thrusterMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.0,
    });
    const alarmCore = new THREE.Mesh(alarmCoreGeo, alarmCoreMat);
    const alarmWire = new THREE.Mesh(alarmWireGeo, alarmWireMat);
    const thrusterGlow = new THREE.Mesh(thrusterGeo, thrusterMat);
    alarmGroup.add(alarmCore, alarmWire, thrusterGlow);
    scene.add(alarmGroup);

    // Raycast selection reticle for inspected satellite
    const inspectRingGeo = new THREE.RingGeometry(0.036, 0.046, 24);
    const inspectRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const inspectReticle = new THREE.Mesh(inspectRingGeo, inspectRingMat);
    inspectReticle.visible = false;
    scene.add(inspectReticle);

    // Threat debris marker + intercept line
    const threatDebrisGeo = new THREE.OctahedronGeometry(0.022, 0);
    const threatDebrisMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
    const threatDebrisMesh = new THREE.Mesh(threatDebrisGeo, threatDebrisMat);
    scene.add(threatDebrisMesh);

    const threatVectorGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const threatVectorMat = new THREE.LineBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.85,
    });
    const threatVectorLine = new THREE.Line(threatVectorGeo, threatVectorMat);
    scene.add(threatVectorLine);

    // Photon pulse beads streaming along active Optical ISL route
    const pulseCount = 8;
    const pulseBeads: THREE.Mesh[] = [];
    const pulseGeo = new THREE.SphereGeometry(0.017, 10, 10);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0x6ee7b7 });
    for (let i = 0; i < pulseCount; i++) {
      const m = new THREE.Mesh(pulseGeo, pulseMat);
      scene.add(m);
      pulseBeads.push(m);
    }

    // Reusable geometries & materials for satellites, stations, debris
    const satGeo = new THREE.OctahedronGeometry(0.018, 0);
    const satMatNominal = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const satMatRoute = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const satMatAlert = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
    const satMatSafe = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const satMatInspected = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

    const stationGeo = new THREE.SphereGeometry(0.02, 12, 10);
    const stationMatBase = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const stationMatOrigin = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const stationMatDest = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    const debrisGeo = new THREE.TetrahedronGeometry(0.013, 0);
    const debrisMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.88,
    });

    const camSpherical = {
      theta: 0.65,
      phi: 1.12,
      radius: 3.05,
      targetTheta: 0.65,
      targetPhi: 1.12,
      targetRadius: 3.05,
      lookAt: new THREE.Vector3(0, 0, 0),
      targetLookAt: new THREE.Vector3(0, 0, 0),
      isDragging: false,
      downX: 0,
      downY: 0,
      lastX: 0,
      lastY: 0,
      lastMode: liveStateRef.current.cameraMode as CameraMode,
    };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let satMeshes: THREE.Mesh[] = [];

    const onPointerDown = (e: PointerEvent) => {
      camSpherical.isDragging = true;
      camSpherical.downX = e.clientX;
      camSpherical.downY = e.clientY;
      camSpherical.lastX = e.clientX;
      camSpherical.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!camSpherical.isDragging) return;
      const dx = e.clientX - camSpherical.lastX;
      const dy = e.clientY - camSpherical.lastY;
      camSpherical.lastX = e.clientX;
      camSpherical.lastY = e.clientY;
      camSpherical.targetTheta -= dx * 0.0065;
      camSpherical.targetPhi = Math.max(
        0.15,
        Math.min(Math.PI - 0.15, camSpherical.targetPhi - dy * 0.0065)
      );
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!camSpherical.isDragging) return;
      camSpherical.isDragging = false;
      const moveDist = Math.hypot(e.clientX - camSpherical.downX, e.clientY - camSpherical.downY);
      if (moveDist < 5 && satMeshes.length > 0) {
        const rect = renderer.domElement.getBoundingClientRect();
        if (
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom
        ) {
          pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObjects(satMeshes, false);
          if (hits.length > 0) {
            const hitSatId = hits[0].object.userData?.satId as string | undefined;
            if (hitSatId) {
              setInspectedSatId(hitSatId);
            }
          }
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camSpherical.targetRadius = Math.max(
        1.55,
        Math.min(5.2, camSpherical.targetRadius + e.deltaY * 0.0018)
      );
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let lastRingsKey = "";
    const stationMeshes = new Map<string, THREE.Mesh>();
    let debrisMeshes: THREE.Mesh[] = [];

    STATION_LIST.forEach((st) => {
      const m = new THREE.Mesh(stationGeo, stationMatBase);
      stationsGroup.add(m);
      stationMeshes.set(st.id, m);
    });

    let burnAnim = liveStateRef.current.burnExecuted ? 1.0 : 0.0;
    let routeWaypoints: THREE.Vector3[] = [];
    let rafId = 0;
    let disposed = false;
    let isTabVisible = !document.hidden;
    let isInViewport = true;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastResetTick = liveStateRef.current.cameraResetTick;
    let fpsWindowStart = lastTime;
    let fpsFrameCount = 0;

    const reducedMotionQuery =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    let reducedMotion = reducedMotionQuery?.matches ?? false;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    reducedMotionQuery?.addEventListener?.("change", onMotionChange);

    const clearGroupGeometries = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        const geo = (child as THREE.Mesh | THREE.Line).geometry;
        if (geo) geo.dispose();
      }
    };

    const stormColorNominal = new THREE.Color(0x38bdf8);
    const stormColorMinor = new THREE.Color(0x2dd4bf);
    const stormColorSevere = new THREE.Color(0xfb7185);
    const tempAtmosphereColor = new THREE.Color(0x38bdf8);

    const animate = () => {
      if (disposed || !isTabVisible || !isInViewport) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);

      const now = performance.now();
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;

      const st = liveStateRef.current;
      if (st.cameraResetTick !== lastResetTick) {
        lastResetTick = st.cameraResetTick;
        camSpherical.targetTheta = 0.65;
        camSpherical.targetPhi = CAMERA_PRESETS.ORBIT.phi;
        camSpherical.targetRadius = CAMERA_PRESETS.ORBIT.radius;
        camSpherical.targetLookAt.set(0, 0, 0);
        camSpherical.lastMode = "ORBIT";
      }

      const simDt = st.paused || reducedMotion ? 0 : dt;
      elapsed += simDt;
      const { constellation: c, routing: route } = st;

      const targetBurn = st.burnExecuted ? 1.0 : 0.0;
      const burnAlpha = 1 - Math.exp(-3.2 * dt);
      burnAnim += (targetBurn - burnAnim) * burnAlpha;
      if (Math.abs(targetBurn - burnAnim) < 0.002) burnAnim = targetBurn;

      // Dynamic geomagnetic storm atmosphere glow feedback (responds to Tab 04 Kp index!)
      if (st.kpIndex >= 7) {
        const tStorm = Math.min(1, (st.kpIndex - 7) / 2);
        tempAtmosphereColor.copy(stormColorMinor).lerp(stormColorSevere, 0.5 + 0.5 * tStorm);
        atmosphereMat.uniforms.uColor.value.copy(tempAtmosphereColor);
        atmosphereMat.uniforms.uIntensity.value = 0.88 + 0.14 * Math.sin(elapsed * 3.4);
      } else if (st.kpIndex >= 5) {
        tempAtmosphereColor.copy(stormColorNominal).lerp(stormColorMinor, (st.kpIndex - 5) / 2);
        atmosphereMat.uniforms.uColor.value.copy(tempAtmosphereColor);
        atmosphereMat.uniforms.uIntensity.value = 0.8;
      } else {
        atmosphereMat.uniforms.uColor.value.copy(stormColorNominal);
        atmosphereMat.uniforms.uIntensity.value = 0.72;
      }

      earthGroup.rotation.y = EARTH_OMEGA_RAD_S * c.epochSeconds;

      const ringsKey = `${c.numPlanes}:${c.inclinationDeg}:${c.altitudeKm}:${st.targetSatId}:${st.burnExecuted ? 1 : 0}`;
      if (ringsKey !== lastRingsKey) {
        lastRingsKey = ringsKey;
        clearGroupGeometries(orbitRingsGroup);
        clearGroupGeometries(avoidanceOrbitGroup);
        const shellR = visualRadiusForAltitude(c.altitudeKm);
        for (let p = 0; p < c.numPlanes; p++) {
          const raanDeg = (360 * p) / c.numPlanes;
          const geo = buildCircleLoop(shellR, c.inclinationDeg, raanDeg, 96);
          orbitRingsGroup.add(new THREE.Line(geo, ringMat));
        }

        const belt1 = buildCircleLoop(shellR + 0.01, 82.5, 18.0, 96);
        const belt2 = buildCircleLoop(shellR + 0.015, 98.8, 112.0, 96);
        orbitRingsGroup.add(new THREE.Line(belt1, debrisBeltMat));
        orbitRingsGroup.add(new THREE.Line(belt2, debrisBeltMat));

        const targetSat = c.satellites.find((s) => s.satId === st.targetSatId);
        if (targetSat && st.burnExecuted) {
          const raisedGeo = buildCircleLoop(
            shellR + 0.085,
            targetSat.inclinationDeg,
            targetSat.raanDeg,
            96
          );
          avoidanceOrbitGroup.add(new THREE.Line(raisedGeo, raisedRingMat));
        }
      }

      if (satMeshes.length !== c.satellites.length) {
        while (satellitesGroup.children.length > 0) {
          satellitesGroup.remove(satellitesGroup.children[0]);
        }
        satMeshes = c.satellites.map((sat) => {
          const m = new THREE.Mesh(satGeo, satMatNominal);
          m.userData = { satId: sat.satId };
          satellitesGroup.add(m);
          return m;
        });
      }

      const routeSet = new Set(route.satellitePath);
      const satPosMap = new Map<string, THREE.Vector3>();
      let targetSatPos = new THREE.Vector3(1.18, 0, 0);
      let inspectedPos: THREE.Vector3 | null = null;

      for (let i = 0; i < c.satellites.length; i++) {
        const sat = c.satellites[i];
        const mesh = satMeshes[i];
        mesh.userData.satId = sat.satId;
        const isTarget = sat.satId === st.targetSatId;
        const isInspected = sat.satId === st.inspectedSatId;
        const extraLift = isTarget ? burnAnim * 0.085 : 0.0;
        const pos = eciToScene(sat.eciKm, c.altitudeKm, extraLift);
        mesh.position.copy(pos);
        satPosMap.set(sat.satId, pos);

        if (isInspected) {
          inspectedPos = pos.clone();
        }

        if (isTarget) {
          targetSatPos = pos.clone();
          mesh.material = st.burnExecuted ? satMatSafe : satMatAlert;
          mesh.scale.setScalar(1.65);
        } else if (isInspected) {
          mesh.material = satMatInspected;
          mesh.scale.setScalar(1.6);
        } else if (routeSet.has(sat.satId)) {
          mesh.material = satMatRoute;
          mesh.scale.setScalar(1.42);
        } else {
          mesh.material = satMatNominal;
          mesh.scale.setScalar(1.0);
        }
      }

      if (inspectedPos) {
        inspectReticle.visible = true;
        inspectReticle.position.copy(inspectedPos);
        inspectReticle.lookAt(camera.position);
      } else {
        inspectReticle.visible = false;
      }

      const stationPosMap = new Map<string, THREE.Vector3>();
      for (const station of STATION_LIST) {
        const eci = latLonToEci(station.latDeg, station.lonDeg, 0, c.epochSeconds);
        const pos = eciToScene(eci, 0);
        stationPosMap.set(station.id, pos);
        const mesh = stationMeshes.get(station.id)!;
        mesh.position.copy(pos);
        if (station.id === st.originId) {
          mesh.material = stationMatOrigin;
          mesh.scale.setScalar(1.6);
        } else if (station.id === st.destinationId) {
          mesh.material = stationMatDest;
          mesh.scale.setScalar(1.6);
        } else {
          mesh.material = stationMatBase;
          mesh.scale.setScalar(0.9);
        }
      }

      debrisGroup.visible = st.showDebrisShell;
      if (debrisMeshes.length !== c.debris.length) {
        while (debrisGroup.children.length > 0) {
          debrisGroup.remove(debrisGroup.children[0]);
        }
        debrisMeshes = c.debris.map(() => {
          const m = new THREE.Mesh(debrisGeo, debrisMat);
          debrisGroup.add(m);
          return m;
        });
      }
      for (let i = 0; i < c.debris.length; i++) {
        const d = c.debris[i];
        const pos = eciToScene(d.eciKm, d.altitudeKm, 0.008);
        debrisMeshes[i].position.copy(pos);
        debrisMeshes[i].rotation.x += dt * 1.6;
        debrisMeshes[i].rotation.y += dt * 1.1;
      }

      alarmGroup.position.copy(targetSatPos);
      const isAlertActive = !st.burnExecuted && st.conjunctionRisk !== "NOMINAL";
      const alarmColor = st.burnExecuted
        ? 0x34d399
        : st.conjunctionRisk === "AMBER"
          ? 0xfbbf24
          : 0xfb7185;
      alarmCoreMat.color.setHex(alarmColor);
      alarmWireMat.color.setHex(alarmColor);

      const pulse = isAlertActive
        ? 1.0 + 0.24 * Math.sin(elapsed * 5.2)
        : 0.78 + 0.05 * Math.sin(elapsed * 2.0);
      alarmGroup.scale.setScalar(pulse);
      alarmWire.rotation.y += dt * (isAlertActive ? 1.4 : 0.4);
      alarmWire.rotation.x += dt * 0.45;
      alarmCoreMat.opacity = isAlertActive ? 0.24 : 0.12;
      alarmWireMat.opacity = isAlertActive ? 0.8 : 0.45;

      const burnVelocityGlow = Math.sin(burnAnim * Math.PI);
      thrusterMat.opacity = burnVelocityGlow * 0.9;
      thrusterGlow.scale.setScalar(1.0 + burnVelocityGlow * 1.4);

      const nominalTargetSat = c.satellites.find((s) => s.satId === st.targetSatId);
      const nominalShellPos = nominalTargetSat
        ? eciToScene(nominalTargetSat.eciKm, c.altitudeKm, 0.0)
        : targetSatPos.clone();
      const tangent = new THREE.Vector3(-nominalShellPos.z, 0.35, nominalShellPos.x).normalize();
      const approachOsc = 0.055 + 0.03 * Math.cos(elapsed * 1.8);
      const threatPos = nominalShellPos.clone().addScaledVector(tangent, approachOsc);
      threatDebrisMesh.position.copy(threatPos);
      threatDebrisMesh.visible = st.showDebrisShell;

      threatVectorLine.visible = st.showDebrisShell;
      const tvAttr = threatVectorGeo.getAttribute("position") as THREE.BufferAttribute;
      tvAttr.setXYZ(0, threatPos.x, threatPos.y, threatPos.z);
      tvAttr.setXYZ(1, targetSatPos.x, targetSatPos.y, targetSatPos.z);
      tvAttr.needsUpdate = true;
      threatVectorMat.color.setHex(st.burnExecuted ? 0x34d399 : 0xfb7185);
      threatVectorMat.opacity = st.burnExecuted ? 0.42 : 0.9;

      clearGroupGeometries(islMeshGroup);
      if (st.showIslMesh) {
        const positions: number[] = [];
        for (const link of c.islLinks) {
          const a = satPosMap.get(link.fromSat);
          const b = satPosMap.get(link.toSat);
          if (a && b) {
            positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
          }
        }
        const meshGeo = new THREE.BufferGeometry();
        meshGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        islMeshGroup.add(new THREE.LineSegments(meshGeo, islMeshMat));
      }

      clearGroupGeometries(activeRouteGroup);
      clearGroupGeometries(fiberArcGroup);
      const origPos = stationPosMap.get(st.originId);
      const destPos = stationPosMap.get(st.destinationId);

      routeWaypoints = [];
      if (origPos && destPos) {
        routeWaypoints.push(origPos.clone());
        for (const satId of route.satellitePath) {
          const p = satPosMap.get(satId);
          if (p) routeWaypoints.push(p.clone());
        }
        routeWaypoints.push(destPos.clone());

        const routeGeo = new THREE.BufferGeometry().setFromPoints(routeWaypoints);
        activeRouteGroup.add(new THREE.Line(routeGeo, routeLineMat));

        for (let k = 0; k < routeWaypoints.length - 1; k++) {
          const a = routeWaypoints[k];
          const b = routeWaypoints[k + 1];
          const curve = new THREE.LineCurve3(a, b);
          const tubeGeo = new THREE.TubeGeometry(curve, 1, 0.0065, 6, false);
          const mat = k === 0 || k === routeWaypoints.length - 2 ? tubeUplinkMat : tubeIslMat;
          activeRouteGroup.add(new THREE.Mesh(tubeGeo, mat));
        }

        const fiberGeo = buildGeodesicSurfaceArc(origPos, destPos, 64);
        const fiberLine = new THREE.Line(fiberGeo, fiberDashMat);
        fiberLine.computeLineDistances();
        fiberArcGroup.add(fiberLine);
      }

      if (routeWaypoints.length >= 2) {
        const segLengths: number[] = [];
        let totalLen = 0;
        for (let k = 0; k < routeWaypoints.length - 1; k++) {
          const l = routeWaypoints[k].distanceTo(routeWaypoints[k + 1]);
          segLengths.push(l);
          totalLen += l;
        }
        for (let i = 0; i < pulseBeads.length; i++) {
          const frac = ((elapsed * 0.42 + i / pulseBeads.length) % 1.0) * totalLen;
          let acc = 0;
          let pos = routeWaypoints[0];
          for (let k = 0; k < segLengths.length; k++) {
            if (acc + segLengths[k] >= frac || k === segLengths.length - 1) {
              const localT = segLengths[k] > 0 ? (frac - acc) / segLengths[k] : 0;
              pos = routeWaypoints[k]
                .clone()
                .lerp(routeWaypoints[k + 1], Math.min(1, Math.max(0, localT)));
              break;
            }
            acc += segLengths[k];
          }
          pulseBeads[i].position.copy(pos);
          pulseBeads[i].visible = true;
        }
      }

      if (camSpherical.lastMode !== st.cameraMode) {
        camSpherical.lastMode = st.cameraMode;
        const preset = CAMERA_PRESETS[st.cameraMode] ?? CAMERA_PRESETS.ORBIT;
        camSpherical.targetPhi = preset.phi;
        camSpherical.targetRadius = preset.radius;
        if (st.cameraMode !== "CONJUNCTION") {
          camSpherical.targetLookAt.set(0, 0, 0);
        }
      }

      const camAlpha = 1 - Math.exp(-6.0 * dt);
      const lookAlpha = 1 - Math.exp(-5.0 * dt);
      if (st.cameraMode === "CONJUNCTION") {
        const dir = targetSatPos.clone().normalize();
        const desiredCam = targetSatPos
          .clone()
          .addScaledVector(dir, 0.85)
          .add(new THREE.Vector3(0.32, 0.28, 0.32));
        camera.position.lerp(desiredCam, 1 - Math.exp(-4.5 * dt));
        camSpherical.lookAt.lerp(targetSatPos, lookAlpha);
        camera.lookAt(camSpherical.lookAt);
      } else {
        if (!camSpherical.isDragging && st.cameraMode === "ORBIT") {
          camSpherical.targetTheta += simDt * 0.055;
        }
        camSpherical.theta += (camSpherical.targetTheta - camSpherical.theta) * camAlpha;
        camSpherical.phi += (camSpherical.targetPhi - camSpherical.phi) * camAlpha;
        camSpherical.radius += (camSpherical.targetRadius - camSpherical.radius) * camAlpha;
        camSpherical.lookAt.lerp(camSpherical.targetLookAt, lookAlpha);

        const sinPhi = Math.sin(camSpherical.phi);
        camera.position.set(
          camSpherical.radius * sinPhi * Math.sin(camSpherical.theta),
          camSpherical.radius * Math.cos(camSpherical.phi),
          camSpherical.radius * sinPhi * Math.cos(camSpherical.theta)
        );
        camera.lookAt(camSpherical.lookAt);
      }

      renderer.render(scene, camera);

      // Throttled 500ms FPS / Frame-Time telemetry pill update (zero 60Hz React re-renders)
      fpsFrameCount += 1;
      const windowMs = now - fpsWindowStart;
      if (windowMs >= 500) {
        const fps = Math.round((fpsFrameCount * 1000) / windowMs);
        const frameMs = windowMs / Math.max(1, fpsFrameCount);
        if (fpsTextRef.current) {
          fpsTextRef.current.textContent = st.paused
            ? `PAUSED | ${frameMs.toFixed(1)} ms`
            : `${fps} FPS | ${frameMs.toFixed(1)} ms`;
        }
        fpsWindowStart = now;
        fpsFrameCount = 0;
      }
    };

    const syncLoopState = () => {
      const shouldRun = isTabVisible && isInViewport && !disposed;
      if (shouldRun && !rafId) {
        lastTime = performance.now();
        fpsWindowStart = lastTime;
        fpsFrameCount = 0;
        rafId = requestAnimationFrame(animate);
      } else if (!shouldRun && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      syncLoopState();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isInViewport = entry.isIntersecting;
          syncLoopState();
        },
        { threshold: 0.05 }
      );
      observer.observe(container);
    }

    syncLoopState();

    return () => {
      disposed = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      document.removeEventListener("visibilitychange", onVisibilityChange);
      observer?.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      reducedMotionQuery?.removeEventListener?.("change", onMotionChange);
      scene.traverse((obj) => {
        const renderable = obj as THREE.Mesh | THREE.Line | THREE.Points;
        if (renderable.geometry && typeof renderable.geometry.dispose === "function") {
          renderable.geometry.dispose();
        }
        const mat = renderable.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) {
          mat.forEach(disposeMaterialAndTextures);
        } else if (mat) {
          disposeMaterialAndTextures(mat);
        }
      });
      clearGroupGeometries(orbitRingsGroup);
      clearGroupGeometries(avoidanceOrbitGroup);
      clearGroupGeometries(islMeshGroup);
      clearGroupGeometries(activeRouteGroup);
      clearGroupGeometries(fiberArcGroup);
      clearGroupGeometries(graticuleGroup);
      [
        ...graticuleMaterials,
        ringMat,
        debrisBeltMat,
        raisedRingMat,
        islMeshMat,
        routeLineMat,
        tubeUplinkMat,
        tubeIslMat,
        fiberDashMat,
        satMatNominal,
        satMatRoute,
        satMatAlert,
        satMatSafe,
        satMatInspected,
        stationMatBase,
        stationMatOrigin,
        stationMatDest,
        debrisMat,
      ].forEach(disposeMaterialAndTextures);
      [satGeo, stationGeo, debrisGeo].forEach((g) => g.dispose());
      scene.clear();
      renderer.dispose();
    };
  }, []);

  const targetSat = constellation.satellites.find((s) => s.satId === targetSatId);
  const inspectedSat = inspectedSatId
    ? constellation.satellites.find((s) => s.satId === inspectedSatId) ?? null
    : null;

  const camLabels: Record<CameraMode, string> = {
    ORBIT: t.camOrbit,
    POLAR: t.camPolar,
    EQUATORIAL: t.camEquatorial,
    CONJUNCTION: t.camConjunction,
  };

  return (
    <div className="panel viewport-panel">
      <div className="panel-header">
        <span className="panel-title">
          {t.viewportTitlePrefix} {constellation.inclinationDeg.toFixed(0)}DEG:{" "}
          {constellation.totalSats}/{constellation.numPlanes}/{constellation.phasingFactor}
        </span>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="panel-subtitle">
            {t.viewportHint} · T+{constellation.epochSeconds.toFixed(0)}S
          </span>
          <button
            type="button"
            onClick={onTogglePause}
            data-testid="fps-telemetry-pill"
            title="Toggle 3D Stage (Space)"
            className="hud-btn"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              borderColor: timeWarp === 0 ? "var(--gold)" : "var(--hairline-emerald)",
              color: timeWarp === 0 ? "var(--gold)" : "var(--emerald)",
              padding: "3px 8px",
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: timeWarp === 0 ? "var(--gold)" : "var(--emerald)",
                display: "inline-block",
              }}
            />
            <span ref={fpsTextRef}>{timeWarp === 0 ? "PAUSED | 0.0 ms" : "60 FPS | 16.7 ms"}</span>
          </button>
        </div>
      </div>

      {/* Dedicated Docked Controls Toolbar — Keeps 3D Earth 100% Unobstructed on Desktop & Mobile */}
      <div className="viewport-toolbar">
        <div className="hud-group" role="group" aria-label="Camera Presets">
          {(["ORBIT", "POLAR", "EQUATORIAL", "CONJUNCTION"] as CameraMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`hud-btn ${
                cameraMode === mode
                  ? mode === "CONJUNCTION" && !burnExecuted
                    ? "danger-active"
                    : "active"
                  : ""
              }`}
              onClick={() => onCameraModeChange(mode)}
            >
              {camLabels[mode]}
            </button>
          ))}
        </div>

        <div className="hud-group" role="group" aria-label="Simulation Controls">
          {[0, 1, 30, 120].map((warp) => (
            <button
              key={warp}
              type="button"
              className={`hud-btn ${timeWarp === warp ? "active" : ""}`}
              onClick={() => onTimeWarpChange(warp)}
            >
              {warp === 0 ? t.pause : `${warp}X`}
            </button>
          ))}
          <button
            type="button"
            className={`hud-btn ${showIslMesh ? "active" : ""}`}
            onClick={onToggleIslMesh}
          >
            {t.islMesh}
          </button>
          <button
            type="button"
            className={`hud-btn ${showDebrisShell ? "active" : ""}`}
            onClick={onToggleDebrisShell}
          >
            {t.debris}
          </button>
        </div>
      </div>

      <div className="viewport-canvas-wrap">
        {webglUnavailable ? (
          <div className="fallback-viewport">
            <div style={{ color: "var(--ice)", fontSize: "13px", fontWeight: 700 }}>
              WEBGL CONTEXT UNAVAILABLE — DETERMINISTIC TELEMETRY MODE ACTIVE
            </div>
            <div>
              SHELL: {constellation.altitudeKm.toFixed(1)} KM · {constellation.totalSats} SATS ·{" "}
              {constellation.keplerian.orbitalVelocityKmS.toFixed(3)} KM/S
            </div>
            <div>
              ACTIVE ISL ROUTE: {routing.origin.id} -&gt; {routing.satellitePath.join(" -> ")} -&gt;{" "}
              {routing.destination.id} ({routing.leoRttMs.toFixed(1)} MS)
            </div>
          </div>
        ) : (
          <div ref={mountRef} style={{ width: "100%", height: "100%" }} />
        )}
      </div>

      {/* Dedicated Docked Legend & Raycast Satellite Telemetry Inspector Strip */}
      <div className="viewport-statusbar">
        <div className="hud-legend-dock">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "#38BDF8" }} />
            {t.legendLeoSats} ({constellation.totalSats})
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "#34D399" }} />
            {t.legendIslPath}
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "#FBBF24" }} />
            {t.legendFiberArc}
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "#FB7185" }} />
            {t.legendDebris} ({constellation.debris.length})
          </span>
        </div>

        <div className="viewport-inspector-row">
          <div className="hud-readout-dock">
            {t.trackedLabel}: <strong style={{ color: "var(--ice)" }}>{targetSatId}</strong> ·{" "}
            {t.altLabel}:{" "}
            <strong style={{ color: burnExecuted ? "var(--emerald)" : "var(--coral)" }}>
              {targetSat ? targetSat.altitudeKm.toFixed(2) : constellation.altitudeKm.toFixed(2)} KM
            </strong>{" "}
            · {t.statusLabel}:{" "}
            <strong style={{ color: burnExecuted ? "var(--emerald)" : "var(--coral)" }}>
              {burnExecuted ? t.raisedSafeOrbit : `${t.conjunctionPrefix} ${conjunctionRisk}`}
            </strong>
          </div>

          {inspectedSat ? (
            <div className="hud-readout-dock inspected">
              <span>
                {t.selectedLabel}:{" "}
                <strong style={{ color: "var(--ice)" }}>{inspectedSat.satId}</strong> (NORAD{" "}
                {inspectedSat.noradId}) · LAT {inspectedSat.latDeg.toFixed(1)}° · LON{" "}
                {inspectedSat.lonDeg.toFixed(1)}° · {inspectedSat.speedKmS.toFixed(3)} KM/S
              </span>
              {inspectedSat.satId !== targetSatId && (
                <button
                  type="button"
                  className="hud-btn active"
                  style={{ padding: "3px 8px", fontSize: "10px" }}
                  onClick={() => onSelectTargetSat(inspectedSat.satId)}
                >
                  {t.setAsCamTarget}
                </button>
              )}
            </div>
          ) : (
            <div className="hud-readout-dock muted">{t.clickSatHint}</div>
          )}
        </div>
      </div>
    </div>
  );
};
