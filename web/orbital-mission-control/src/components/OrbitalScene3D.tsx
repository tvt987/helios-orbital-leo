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

export type CameraMode = "ORBIT" | "POLAR" | "CONJUNCTION";

interface OrbitalScene3DProps {
  constellation: ConstellationState;
  routing: RoutingComparison;
  originId: string;
  destinationId: string;
  targetSatId: string;
  conjunctionRisk: RiskLevel;
  burnExecuted: boolean;
  cameraMode: CameraMode;
  onCameraModeChange: (mode: CameraMode) => void;
  showIslMesh: boolean;
  onToggleIslMesh: () => void;
  showDebrisShell: boolean;
  onToggleDebrisShell: () => void;
  timeWarp: number;
  onTimeWarpChange: (warp: number) => void;
}

function visualRadiusForAltitude(altitudeKm: number): number {
  // Subtle visual lift so 550 km LEO shell & Hohmann burns read crisply over the 1.0-unit Earth globe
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
  // Right-handed mapping: ECI (x, y, z) -> Three.js (x, z, -y) where +Y is North Pole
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

function buildEarthGraticule(): THREE.Group {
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

  // Latitude rings (-60 to +60 every 30 deg)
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

  // Longitude meridians every 30 deg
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
  return group;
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
  constellation,
  routing,
  originId,
  destinationId,
  targetSatId,
  conjunctionRisk,
  burnExecuted,
  cameraMode,
  onCameraModeChange,
  showIslMesh,
  onToggleIslMesh,
  showDebrisShell,
  onToggleDebrisShell,
  timeWarp,
  onTimeWarpChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Live reactive ref so WebGL animation loop never restarts on prop updates
  const liveStateRef = useRef({
    constellation,
    routing,
    originId,
    destinationId,
    targetSatId,
    conjunctionRisk,
    burnExecuted,
    cameraMode,
    showIslMesh,
    showDebrisShell,
  });
  liveStateRef.current = {
    constellation,
    routing,
    originId,
    destinationId,
    targetSatId,
    conjunctionRisk,
    burnExecuted,
    cameraMode,
    showIslMesh,
    showDebrisShell,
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
    const height = container.clientHeight || 540;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 100);

    // Lighting
    const ambient = new THREE.AmbientLight(0x88b8e6, 0.8);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    sun.position.set(6, 3.5, 5);
    scene.add(sun);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    // Starfield
    const starCount = 850;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      // Deterministic Halton-like distribution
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

    // Earth Obsidian Core + Graticule + Atmosphere Fresnel Rim
    const earthGroup = new THREE.Group();
    const earthSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 48, 36),
      new THREE.MeshPhongMaterial({
        color: 0x071429,
        emissive: 0x040b18,
        specular: 0x1d4ed8,
        shininess: 14,
      })
    );
    earthGroup.add(earthSphere);
    earthGroup.add(buildEarthGraticule());
    scene.add(earthGroup);

    const atmosphereMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(0x38bdf8) },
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
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(clamp(0.72 - dot(vNormal, vViewDir), 0.0, 1.0), 2.4);
          gl_FragColor = vec4(uColor, rim * 0.72);
        }
      `,
    });
    const atmosphereMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.065, 48, 36),
      atmosphereMat
    );
    scene.add(atmosphereMesh);

    // Dynamic Groups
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

    // Conjunction Alarm Sphere + Incoming Threat Vector + Thruster Plume
    const alarmGroup = new THREE.Group();
    const alarmCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 20, 16),
      new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    const alarmWire = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        wireframe: true,
        transparent: true,
        opacity: 0.72,
      })
    );
    const thrusterGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.0,
      })
    );
    alarmGroup.add(alarmCore, alarmWire, thrusterGlow);
    scene.add(alarmGroup);

    // Threat debris marker + intercept line
    const threatDebrisMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.022, 0),
      new THREE.MeshBasicMaterial({ color: 0xfb7185 })
    );
    scene.add(threatDebrisMesh);

    const threatVectorGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const threatVectorLine = new THREE.Line(
      threatVectorGeo,
      new THREE.LineBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0.85,
      })
    );
    scene.add(threatVectorLine);

    // Photon pulse beads streaming along active Optical ISL laser route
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
    const satGeo = new THREE.OctahedronGeometry(0.016, 0);
    const satMatNominal = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const satMatRoute = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const satMatAlert = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
    const satMatSafe = new THREE.MeshBasicMaterial({ color: 0x34d399 });

    const stationGeo = new THREE.SphereGeometry(0.019, 12, 10);
    const stationMatBase = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const stationMatOrigin = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const stationMatDest = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    const debrisGeo = new THREE.TetrahedronGeometry(0.013, 0);
    const debrisMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.88,
    });

    // Camera spherical controls (manual drag + smooth preset transitions)
    const camSpherical = {
      theta: 0.65,
      phi: 1.12,
      radius: 3.15,
      targetTheta: 0.65,
      targetPhi: 1.12,
      targetRadius: 3.15,
      lookAt: new THREE.Vector3(0, 0, 0),
      targetLookAt: new THREE.Vector3(0, 0, 0),
      isDragging: false,
      lastX: 0,
      lastY: 0,
      lastMode: liveStateRef.current.cameraMode as CameraMode,
    };

    const onPointerDown = (e: PointerEvent) => {
      camSpherical.isDragging = true;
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
    const onPointerUp = () => {
      camSpherical.isDragging = false;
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
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    // Track structural key to avoid recreating static orbit rings every frame
    let lastRingsKey = "";
    let satMeshes: THREE.Mesh[] = [];
    let stationMeshes: Map<string, THREE.Mesh> = new Map();
    let debrisMeshes: THREE.Mesh[] = [];

    // Initialize 7 station meshes once
    STATION_LIST.forEach((st) => {
      const m = new THREE.Mesh(stationGeo, stationMatBase);
      stationsGroup.add(m);
      stationMeshes.set(st.id, m);
    });

    // Smooth burn lift animation progress [0..1]
    let burnAnim = liveStateRef.current.burnExecuted ? 1.0 : 0.0;
    let routeWaypoints: THREE.Vector3[] = [];
    let rafId = 0;
    const clock = new THREE.Clock();

    const clearGroupLines = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        if ((child as THREE.Line).geometry) {
          (child as THREE.Line).geometry.dispose();
        }
      }
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const st = liveStateRef.current;
      const { constellation: c, routing: route } = st;

      // Smooth burn progress interpolation (physical orbital raise animation!)
      const targetBurn = st.burnExecuted ? 1.0 : 0.0;
      burnAnim += (targetBurn - burnAnim) * Math.min(1, dt * 2.8);
      if (Math.abs(targetBurn - burnAnim) < 0.002) burnAnim = targetBurn;

      // Rotate Earth graticule with sidereal rotation
      earthGroup.rotation.y = EARTH_OMEGA_RAD_S * c.epochSeconds;

      // Rebuild orbital plane rings + debris shell belt when geometry params change
      const ringsKey = `${c.numPlanes}:${c.inclinationDeg}:${c.altitudeKm}:${st.targetSatId}:${st.burnExecuted ? 1 : 0}`;
      if (ringsKey !== lastRingsKey) {
        lastRingsKey = ringsKey;
        clearGroupLines(orbitRingsGroup);
        clearGroupLines(avoidanceOrbitGroup);
        const shellR = visualRadiusForAltitude(c.altitudeKm);
        const ringMat = new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.14,
        });
        for (let p = 0; p < c.numPlanes; p++) {
          const raanDeg = (360 * p) / c.numPlanes;
          const geo = buildCircleLoop(shellR, c.inclinationDeg, raanDeg, 96);
          orbitRingsGroup.add(new THREE.Line(geo, ringMat));
        }

        // Kessler debris shell reference rings
        const debrisBeltMat = new THREE.LineBasicMaterial({
          color: 0xfb7185,
          transparent: true,
          opacity: 0.18,
        });
        const belt1 = buildCircleLoop(shellR + 0.01, 82.5, 18.0, 96);
        const belt2 = buildCircleLoop(shellR + 0.015, 98.8, 112.0, 96);
        orbitRingsGroup.add(new THREE.Line(belt1, debrisBeltMat));
        orbitRingsGroup.add(new THREE.Line(belt2, debrisBeltMat));

        // Raised avoidance orbit ring for maneuvered satellite
        const targetSat = c.satellites.find((s) => s.satId === st.targetSatId);
        if (targetSat && st.burnExecuted) {
          const raisedMat = new THREE.LineBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.65,
          });
          const raisedGeo = buildCircleLoop(
            shellR + 0.085,
            targetSat.inclinationDeg,
            targetSat.raanDeg,
            96
          );
          avoidanceOrbitGroup.add(new THREE.Line(raisedGeo, raisedMat));
        }
      }

      // Sync satellite mesh pool
      if (satMeshes.length !== c.satellites.length) {
        while (satellitesGroup.children.length > 0) {
          satellitesGroup.remove(satellitesGroup.children[0]);
        }
        satMeshes = c.satellites.map(() => {
          const m = new THREE.Mesh(satGeo, satMatNominal);
          satellitesGroup.add(m);
          return m;
        });
      }

      const routeSet = new Set(route.satellitePath);
      const satPosMap = new Map<string, THREE.Vector3>();
      let targetSatPos = new THREE.Vector3(1.18, 0, 0);

      for (let i = 0; i < c.satellites.length; i++) {
        const sat = c.satellites[i];
        const mesh = satMeshes[i];
        const isTarget = sat.satId === st.targetSatId;
        const extraLift = isTarget ? burnAnim * 0.085 : 0.0;
        const pos = eciToScene(sat.eciKm, c.altitudeKm, extraLift);
        mesh.position.copy(pos);
        satPosMap.set(sat.satId, pos);

        if (isTarget) {
          targetSatPos = pos.clone();
          mesh.material = st.burnExecuted ? satMatSafe : satMatAlert;
          mesh.scale.setScalar(1.65);
        } else if (routeSet.has(sat.satId)) {
          mesh.material = satMatRoute;
          mesh.scale.setScalar(1.42);
        } else {
          mesh.material = satMatNominal;
          mesh.scale.setScalar(1.0);
        }
      }

      // Update Ground Station beacons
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

      // Update Debris Cloud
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

      // Update Pulsing Conjunction Alarm Sphere & Approaching Debris Vector
      alarmGroup.position.copy(targetSatPos);
      const isAlertActive = !st.burnExecuted && st.conjunctionRisk !== "NOMINAL";
      const alarmColor = st.burnExecuted
        ? 0x34d399
        : st.conjunctionRisk === "AMBER"
          ? 0xfbbf24
          : 0xfb7185;
      (alarmCore.material as THREE.MeshBasicMaterial).color.setHex(alarmColor);
      (alarmWire.material as THREE.MeshBasicMaterial).color.setHex(alarmColor);

      const pulse = isAlertActive ? 1.0 + 0.24 * Math.sin(elapsed * 5.2) : 0.78 + 0.05 * Math.sin(elapsed * 2.0);
      alarmGroup.scale.setScalar(pulse);
      alarmWire.rotation.y += dt * (isAlertActive ? 1.4 : 0.4);
      alarmWire.rotation.x += dt * 0.45;
      (alarmCore.material as THREE.MeshBasicMaterial).opacity = isAlertActive ? 0.24 : 0.12;
      (alarmWire.material as THREE.MeshBasicMaterial).opacity = isAlertActive ? 0.8 : 0.45;

      // Brief thruster glow during mid-burn transition
      const burnVelocityGlow = Math.sin(burnAnim * Math.PI);
      (thrusterGlow.material as THREE.MeshBasicMaterial).opacity = burnVelocityGlow * 0.9;
      thrusterGlow.scale.setScalar(1.0 + burnVelocityGlow * 1.4);

      // Position incoming debris object on nominal shell near threatened sat (showing real separation once lifted!)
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
      (threatVectorLine.material as THREE.LineBasicMaterial).color.setHex(
        st.burnExecuted ? 0x34d399 : 0xfb7185
      );
      (threatVectorLine.material as THREE.LineBasicMaterial).opacity = st.burnExecuted ? 0.42 : 0.9;

      // Update Optional Ambient ISL Mesh
      clearGroupLines(islMeshGroup);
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
        const meshLines = new THREE.LineSegments(
          meshGeo,
          new THREE.LineBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.14,
          })
        );
        islMeshGroup.add(meshLines);
      }

      // Update Active Glowing Emerald Optical ISL Route + Geodesic Fiber Arc
      clearGroupLines(activeRouteGroup);
      clearGroupLines(fiberArcGroup);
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
        const routeLine = new THREE.Line(
          routeGeo,
          new THREE.LineBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.98,
          })
        );
        activeRouteGroup.add(routeLine);

        // Glowing tube segments for bold optical laser visibility
        for (let k = 0; k < routeWaypoints.length - 1; k++) {
          const a = routeWaypoints[k];
          const b = routeWaypoints[k + 1];
          const curve = new THREE.LineCurve3(a, b);
          const tubeGeo = new THREE.TubeGeometry(curve, 1, 0.0065, 6, false);
          const tubeMat = new THREE.MeshBasicMaterial({
            color: k === 0 || k === routeWaypoints.length - 2 ? 0x38bdf8 : 0x34d399,
            transparent: true,
            opacity: 0.92,
          });
          activeRouteGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
        }

        // Subsea fiber surface geodesic arc (Solar Gold reference)
        const fiberGeo = buildGeodesicSurfaceArc(origPos, destPos, 64);
        const fiberLine = new THREE.Line(
          fiberGeo,
          new THREE.LineDashedMaterial({
            color: 0xfbbf24,
            dashSize: 0.04,
            gapSize: 0.025,
            transparent: true,
            opacity: 0.72,
          })
        );
        fiberLine.computeLineDistances();
        fiberArcGroup.add(fiberLine);
      }

      // Animate photon pulse beads along active optical ISL path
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
              pos = routeWaypoints[k].clone().lerp(routeWaypoints[k + 1], Math.min(1, Math.max(0, localT)));
              break;
            }
            acc += segLengths[k];
          }
          pulseBeads[i].position.copy(pos);
          pulseBeads[i].visible = true;
        }
      }

      // Camera mode transition targets
      if (camSpherical.lastMode !== st.cameraMode) {
        camSpherical.lastMode = st.cameraMode;
        if (st.cameraMode === "ORBIT") {
          camSpherical.targetPhi = 1.12;
          camSpherical.targetRadius = 3.15;
          camSpherical.targetLookAt.set(0, 0, 0);
        } else if (st.cameraMode === "POLAR") {
          camSpherical.targetPhi = 0.22;
          camSpherical.targetRadius = 3.3;
          camSpherical.targetLookAt.set(0, 0, 0);
        } else if (st.cameraMode === "CONJUNCTION") {
          camSpherical.targetRadius = 1.15;
        }
      }

      if (st.cameraMode === "CONJUNCTION") {
        // Track the threatened satellite smoothly from slightly outside its orbital plane
        const dir = targetSatPos.clone().normalize();
        const desiredCam = targetSatPos
          .clone()
          .addScaledVector(dir, 0.85)
          .add(new THREE.Vector3(0.32, 0.28, 0.32));
        camera.position.lerp(desiredCam, Math.min(1, dt * 4.2));
        camSpherical.lookAt.lerp(targetSatPos, Math.min(1, dt * 5.0));
        camera.lookAt(camSpherical.lookAt);
      } else {
        if (!camSpherical.isDragging && st.cameraMode === "ORBIT") {
          camSpherical.targetTheta += dt * 0.055;
        }
        camSpherical.theta += (camSpherical.targetTheta - camSpherical.theta) * Math.min(1, dt * 6);
        camSpherical.phi += (camSpherical.targetPhi - camSpherical.phi) * Math.min(1, dt * 6);
        camSpherical.radius += (camSpherical.targetRadius - camSpherical.radius) * Math.min(1, dt * 6);
        camSpherical.lookAt.lerp(camSpherical.targetLookAt, Math.min(1, dt * 5));

        const sinPhi = Math.sin(camSpherical.phi);
        camera.position.set(
          camSpherical.radius * sinPhi * Math.sin(camSpherical.theta),
          camSpherical.radius * Math.cos(camSpherical.phi),
          camSpherical.radius * sinPhi * Math.cos(camSpherical.theta)
        );
        camera.lookAt(camSpherical.lookAt);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      clearGroupLines(orbitRingsGroup);
      clearGroupLines(avoidanceOrbitGroup);
      clearGroupLines(islMeshGroup);
      clearGroupLines(activeRouteGroup);
      clearGroupLines(fiberArcGroup);
      renderer.dispose();
    };
  }, []);

  const targetSat = constellation.satellites.find((s) => s.satId === targetSatId);

  return (
    <div className="panel viewport-panel">
      <div className="panel-header">
        <span className="panel-title">
          3D ORBITAL TELEMETRY VIEWPORT // WALKER-DELTA {constellation.inclinationDeg.toFixed(0)}DEG:{" "}
          {constellation.totalSats}/{constellation.numPlanes}/{constellation.phasingFactor}
        </span>
        <span className="panel-subtitle">
          DRAG TO ORBIT · SCROLL TO ZOOM · EPOCH T+{constellation.epochSeconds.toFixed(0)}S
        </span>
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

        {/* Top HUD Controls */}
        <div className="viewport-hud-top">
          <div className="hud-group" role="group" aria-label="Camera Modes">
            {(["ORBIT", "POLAR", "CONJUNCTION"] as CameraMode[]).map((mode) => (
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
                {mode === "CONJUNCTION" ? "CONJUNCTION FOCUS" : mode}
              </button>
            ))}
          </div>

          <div className="hud-group" role="group" aria-label="Simulation Time Warp">
            {[0, 1, 30, 120].map((warp) => (
              <button
                key={warp}
                type="button"
                className={`hud-btn ${timeWarp === warp ? "active" : ""}`}
                onClick={() => onTimeWarpChange(warp)}
              >
                {warp === 0 ? "PAUSE" : `${warp}X`}
              </button>
            ))}
            <button
              type="button"
              className={`hud-btn ${showIslMesh ? "active" : ""}`}
              onClick={onToggleIslMesh}
            >
              ISL MESH
            </button>
            <button
              type="button"
              className={`hud-btn ${showDebrisShell ? "active" : ""}`}
              onClick={onToggleDebrisShell}
            >
              DEBRIS
            </button>
          </div>
        </div>

        {/* Bottom HUD Telemetry & Legend */}
        <div className="viewport-hud-bottom">
          <div className="hud-legend">
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "#38BDF8" }} />
              LEO SATS ({constellation.totalSats})
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "#34D399" }} />
              OPTICAL ISL PATH
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "#FBBF24" }} />
              SUBSEA FIBER ARC
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "#FB7185" }} />
              KESSLER DEBRIS ({constellation.debris.length})
            </span>
          </div>

          <div className="hud-readout">
            TRACKED: <strong style={{ color: "var(--ice)" }}>{targetSatId}</strong> ·{" "}
            ALT:{" "}
            <strong style={{ color: burnExecuted ? "var(--emerald)" : "var(--coral)" }}>
              {targetSat ? targetSat.altitudeKm.toFixed(2) : constellation.altitudeKm.toFixed(2)} KM
            </strong>{" "}
            · STATUS:{" "}
            <strong style={{ color: burnExecuted ? "var(--emerald)" : "var(--coral)" }}>
              {burnExecuted ? "RAISED SAFE ORBIT" : `CONJUNCTION ${conjunctionRisk}`}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
};
