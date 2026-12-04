/**
 * Helios Orbital LEO Astrodynamics Twin (TypeScript).
 * Deterministic mathematical parity with services/orbital-engine-python/app/astrodynamics.py.
 */

export const GM_EARTH = 398600.4418; // km^3 / s^2
export const R_EARTH = 6371.0; // km
export const C_VACUUM_KM_S = 299792.458; // km / s
export const FIBER_REFRACTIVE_INDEX = 1.47;
export const FIBER_ROUTING_FACTOR = 1.25;
export const FIBER_TERMINAL_RTT_MS = 2.0;
export const LASER_HOP_PROCESSING_MS = 0.35;
export const EARTH_OMEGA_RAD_S = 7.2921159e-5; // rad / s
export const G0_M_S2 = 9.80665; // m / s^2
export const ATMOSPHERE_LIMB_KM = 50.0;
export const MAX_ISL_RANGE_KM = 4800.0;

export const RED_PC_THRESHOLD = 1.0e-4;
export const AMBER_PC_THRESHOLD = 1.0e-5;

export type Vec3 = [number, number, number];
export type RiskLevel = "RED" | "AMBER" | "NOMINAL";

export interface GroundStation {
  id: string;
  name: string;
  country: string;
  latDeg: number;
  lonDeg: number;
}

export const GROUND_STATIONS: Record<string, GroundStation> = {
  NYC: { id: "NYC", name: "New York", country: "USA", latDeg: 40.7128, lonDeg: -74.006 },
  LON: { id: "LON", name: "London", country: "GBR", latDeg: 51.5074, lonDeg: -0.1278 },
  FRA: { id: "FRA", name: "Frankfurt", country: "DEU", latDeg: 50.1109, lonDeg: 8.6821 },
  SIN: { id: "SIN", name: "Singapore", country: "SGP", latDeg: 1.3521, lonDeg: 103.8198 },
  SGN: { id: "SGN", name: "Ho Chi Minh City", country: "VNM", latDeg: 10.8231, lonDeg: 106.6297 },
  TYO: { id: "TYO", name: "Tokyo", country: "JPN", latDeg: 35.6762, lonDeg: 139.6503 },
  SYD: { id: "SYD", name: "Sydney", country: "AUS", latDeg: -33.8688, lonDeg: 151.2093 },
};

export const STATION_LIST: GroundStation[] = Object.values(GROUND_STATIONS);

export interface DebrisCatalogEntry {
  id: string;
  noradId: number;
  source: string;
  altitudeKm: number;
  incDeg: number;
  raanDeg: number;
  u0Deg: number;
  rcsM2: number;
}

export const DEBRIS_CATALOG: DebrisCatalogEntry[] = [
  { id: "COSMOS-1408-DEB-01", noradId: 49863, source: "COSMOS 1408 ASAT", altitudeKm: 550.0, incDeg: 82.5, raanDeg: 18.0, u0Deg: 42.0, rcsM2: 0.42 },
  { id: "COSMOS-1408-DEB-02", noradId: 49879, source: "COSMOS 1408 ASAT", altitudeKm: 553.0, incDeg: 82.6, raanDeg: 64.0, u0Deg: 118.0, rcsM2: 0.19 },
  { id: "FENGYUN-1C-DEB-07", noradId: 31120, source: "FENGYUN 1C ASAT", altitudeKm: 558.0, incDeg: 98.8, raanDeg: 112.0, u0Deg: 205.0, rcsM2: 0.31 },
  { id: "IRIDIUM-33-DEB-14", noradId: 33771, source: "IRIDIUM 33 COLLISION", altitudeKm: 546.0, incDeg: 86.4, raanDeg: 158.0, u0Deg: 310.0, rcsM2: 0.27 },
  { id: "COSMOS-2251-DEB-09", noradId: 34454, source: "COSMOS 2251 COLLISION", altitudeKm: 551.5, incDeg: 74.0, raanDeg: 210.0, u0Deg: 75.0, rcsM2: 0.35 },
  { id: "SL-16-RB-FRAG-03", noradId: 41205, source: "ZENIT-2 R/B BREAKUP", altitudeKm: 548.5, incDeg: 71.0, raanDeg: 255.0, u0Deg: 162.0, rcsM2: 0.64 },
  { id: "COSMOS-1408-DEB-19", noradId: 50012, source: "COSMOS 1408 ASAT", altitudeKm: 552.0, incDeg: 82.4, raanDeg: 298.0, u0Deg: 248.0, rcsM2: 0.14 },
  { id: "FENGYUN-1C-DEB-22", noradId: 31458, source: "FENGYUN 1C ASAT", altitudeKm: 547.0, incDeg: 99.1, raanDeg: 340.0, u0Deg: 15.0, rcsM2: 0.22 },
  { id: "ARIANE-5-DEB-04", noradId: 39110, source: "ARIANE 5 ESC-A FRAG", altitudeKm: 555.5, incDeg: 97.4, raanDeg: 42.0, u0Deg: 288.0, rcsM2: 0.18 },
  { id: "BREEZE-M-DEB-11", noradId: 38992, source: "BREEZE-M TANK BREAKUP", altitudeKm: 549.0, incDeg: 64.8, raanDeg: 135.0, u0Deg: 134.0, rcsM2: 0.51 },
  { id: "COSMOS-2251-DEB-18", noradId: 34612, source: "COSMOS 2251 COLLISION", altitudeKm: 554.0, incDeg: 74.1, raanDeg: 182.0, u0Deg: 26.0, rcsM2: 0.29 },
  { id: "IRIDIUM-33-DEB-29", noradId: 33945, source: "IRIDIUM 33 COLLISION", altitudeKm: 551.0, incDeg: 86.3, raanDeg: 318.0, u0Deg: 190.0, rcsM2: 0.24 },
];

export interface KeplerianMetrics {
  altitudeKm: number;
  semiMajorAxisKm: number;
  orbitalVelocityKmS: number;
  orbitalPeriodS: number;
  orbitalPeriodMin: number;
  meanMotionRadS: number;
  revsPerDay: number;
  maxIslLosKm: number;
}

export interface SatelliteState {
  satId: string;
  noradId: number;
  planeIndex: number;
  slotIndex: number;
  altitudeKm: number;
  inclinationDeg: number;
  raanDeg: number;
  argLatDeg: number;
  eciKm: Vec3;
  velocityKmS: Vec3;
  speedKmS: number;
  latDeg: number;
  lonDeg: number;
  isManeuvered: boolean;
}

export interface DebrisState {
  debrisId: string;
  noradId: number;
  source: string;
  altitudeKm: number;
  inclinationDeg: number;
  raanDeg: number;
  argLatDeg: number;
  eciKm: Vec3;
  speedKmS: number;
  rcsM2: number;
}

export interface ISLLink {
  fromSat: string;
  toSat: string;
  distanceKm: number;
  linkType: "INTRA_PLANE" | "CROSS_PLANE";
}

export interface ConstellationConfig {
  altitudeKm?: number;
  inclinationDeg?: number;
  totalSats?: number;
  numPlanes?: number;
  phasingFactor?: number;
  epochSeconds?: number;
  maneuveredSatId?: string | null;
  maneuverDeltaAltKm?: number;
}

export interface ConstellationState {
  altitudeKm: number;
  inclinationDeg: number;
  totalSats: number;
  numPlanes: number;
  phasingFactor: number;
  epochSeconds: number;
  keplerian: KeplerianMetrics;
  satellites: SatelliteState[];
  islLinks: ISLLink[];
  debris: DebrisState[];
  connectedComponents: number;
}

export interface RouteHop {
  fromNode: string;
  toNode: string;
  linkType: "UPLINK" | "ISL_INTRA" | "ISL_CROSS" | "DOWNLINK";
  distanceKm: number;
  oneWayMs: number;
}

export interface RoutingComparison {
  origin: GroundStation;
  destination: GroundStation;
  greatCircleKm: number;
  subseaFiberKm: number;
  fiberSpeedKmS: number;
  fiberRttMs: number;
  leoTotalPathKm: number;
  leoRttMs: number;
  leoOneWayMs: number;
  latencySavingsMs: number;
  speedupPct: number;
  leoBeatsFiber: boolean;
  hopCount: number;
  satellitePath: string[];
  hops: RouteHop[];
}

export interface ConjunctionParams {
  satId?: string;
  debrisId?: string;
  altitudeKm?: number;
  missRadialM?: number;
  missIntrackM?: number;
  hardBodyRadiusM?: number;
  sigmaRadialM?: number;
  sigmaIntrackM?: number;
  relativeVelocityKmS?: number;
  deltaAltitudeKm?: number;
  leadOrbits?: number;
  wetMassKg?: number;
  ispS?: number;
  tcaIso?: string;
}

export interface CCSDSConjunctionDataMessage {
  CCSDS_CDM_VERS: string;
  CREATION_DATE: string;
  ORIGINATOR: string;
  MESSAGE_ID: string;
  TCA: string;
  MISS_DISTANCE_M: number;
  RELATIVE_SPEED_M_S: number;
  COLLISION_PROBABILITY: number;
  COLLISION_PROBABILITY_METHOD: string;
  SCREENING_VOLUME_SHAPE: string;
  OBJECT1: {
    OBJECT: string;
    OBJECT_DESIGNATOR: string;
    OBJECT_NAME: string;
    OBJECT_TYPE: string;
    MANEUVERABLE: string;
    ALTITUDE_KM: number;
    WET_MASS_KG: number;
    COVARIANCE_METHOD: string;
  };
  OBJECT2: {
    OBJECT: string;
    OBJECT_DESIGNATOR: string;
    OBJECT_NAME: string;
    OBJECT_TYPE: string;
    MANEUVERABLE: string;
    HARD_BODY_RADIUS_M: number;
  };
  MITIGATION_PLAN: {
    MANEUVER_TYPE: string;
    DELTA_ALTITUDE_KM: number;
    LEAD_ORBITS: number;
    DELTA_V1_M_S: number;
    DELTA_V2_M_S: number;
    TOTAL_DELTA_V_M_S: number;
    PROPELLANT_MASS_G: number;
    POST_BURN_MISS_DISTANCE_M: number;
    POST_BURN_PC: number;
    POST_BURN_STATUS: RiskLevel;
  };
}

export interface ConjunctionAvoidanceResult {
  satId: string;
  debrisId: string;
  initialAltitudeKm: number;
  postBurnAltitudeKm: number;
  relativeVelocityKmS: number;
  hardBodyRadiusM: number;
  sigmaRadialM: number;
  sigmaIntrackM: number;
  preBurnMissRadialM: number;
  preBurnMissIntrackM: number;
  preBurnMissKm: number;
  preBurnPc: number;
  preBurnRiskLevel: RiskLevel;
  deltaAltitudeKm: number;
  leadOrbits: number;
  deltaV1MS: number;
  deltaV2MS: number;
  totalDeltaVMS: number;
  radialShiftKm: number;
  alongTrackShiftKm: number;
  postBurnMissRadialM: number;
  postBurnMissIntrackM: number;
  postBurnMissKm: number;
  postBurnPc: number;
  postBurnRiskLevel: RiskLevel;
  wetMassKg: number;
  ispS: number;
  propellantMassKg: number;
  propellantMassG: number;
  ccsdsCdm: CCSDSConjunctionDataMessage;
}

export interface TLEEntry {
  satId: string;
  noradId: string;
  line0: string;
  line1: string;
  line2: string;
}

const DEG2RAD = Math.PI / 180.0;
const RAD2DEG = 180.0 / Math.PI;

export function wrapLonDeg(deg: number): number {
  return ((((deg + 180.0) % 360.0) + 360.0) % 360.0) - 180.0;
}

export function wrapDeg360(deg: number): number {
  return ((deg % 360.0) + 360.0) % 360.0;
}

export function euclideanDistance(a: Vec3, b: Vec3): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function computeKeplerianMetrics(altitudeKm: number): KeplerianMetrics {
  if (altitudeKm < 200.0 || altitudeKm > 2000.0) {
    throw new Error("altitudeKm must be within LEO regime [200, 2000] km");
  }
  const r = R_EARTH + altitudeKm;
  const v = Math.sqrt(GM_EARTH / r);
  const n = Math.sqrt(GM_EARTH / (r * r * r));
  const periodS = (2.0 * Math.PI) / n;
  const revsPerDay = 86400.0 / periodS;
  const limbR = R_EARTH + ATMOSPHERE_LIMB_KM;
  const maxLos = 2.0 * Math.sqrt(Math.max(0.0, r * r - limbR * limbR));

  return {
    altitudeKm,
    semiMajorAxisKm: r,
    orbitalVelocityKmS: v,
    orbitalPeriodS: periodS,
    orbitalPeriodMin: periodS / 60.0,
    meanMotionRadS: n,
    revsPerDay,
    maxIslLosKm: maxLos,
  };
}

export function latLonToEci(
  latDeg: number,
  lonDeg: number,
  altitudeKm = 0.0,
  epochSeconds = 0.0
): Vec3 {
  const r = R_EARTH + altitudeKm;
  const latR = latDeg * DEG2RAD;
  const thetaGst = EARTH_OMEGA_RAD_S * epochSeconds;
  const lonEci = lonDeg * DEG2RAD + thetaGst;
  return [
    r * Math.cos(latR) * Math.cos(lonEci),
    r * Math.cos(latR) * Math.sin(lonEci),
    r * Math.sin(latR),
  ];
}

export function eciToLatLon(
  x: number,
  y: number,
  z: number,
  epochSeconds = 0.0
): [number, number] {
  const r = Math.sqrt(x * x + y * y + z * z);
  const latDeg = Math.asin(Math.max(-1.0, Math.min(1.0, z / r))) * RAD2DEG;
  const thetaGst = EARTH_OMEGA_RAD_S * epochSeconds;
  const lonDeg = wrapLonDeg((Math.atan2(y, x) - thetaGst) * RAD2DEG);
  return [latDeg, lonDeg];
}

export function greatCircleDistanceKm(
  lat1Deg: number,
  lon1Deg: number,
  lat2Deg: number,
  lon2Deg: number
): number {
  const p1 = lat1Deg * DEG2RAD;
  const p2 = lat2Deg * DEG2RAD;
  const dp = (lat2Deg - lat1Deg) * DEG2RAD;
  const dl = (lon2Deg - lon1Deg) * DEG2RAD;
  const a =
    Math.sin(dp / 2.0) * Math.sin(dp / 2.0) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2.0) * Math.sin(dl / 2.0);
  const c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));
  return R_EARTH * c;
}

export function hasUnobstructedLos(
  a: Vec3,
  b: Vec3,
  limbRadiusKm = R_EARTH + ATMOSPHERE_LIMB_KM
): boolean {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const abSq = dx * dx + dy * dy + dz * dz;
  if (abSq === 0.0) return true;
  const t = -(a[0] * dx + a[1] * dy + a[2] * dz) / abSq;
  const tc = Math.max(0.0, Math.min(1.0, t));
  const cx = a[0] + tc * dx;
  const cy = a[1] + tc * dy;
  const cz = a[2] + tc * dz;
  return cx * cx + cy * cy + cz * cz >= limbRadiusKm * limbRadiusKm;
}

function orbitalElementsToEciRv(
  altitudeKm: number,
  inclinationDeg: number,
  raanRad: number,
  argLatRad: number
): { pos: Vec3; vel: Vec3; speed: number } {
  const r = R_EARTH + altitudeKm;
  const v = Math.sqrt(GM_EARTH / r);
  const inc = inclinationDeg * DEG2RAD;

  const cosO = Math.cos(raanRad);
  const sinO = Math.sin(raanRad);
  const cosU = Math.cos(argLatRad);
  const sinU = Math.sin(argLatRad);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);

  const pos: Vec3 = [
    r * (cosO * cosU - sinO * sinU * cosI),
    r * (sinO * cosU + cosO * sinU * cosI),
    r * (sinU * sinI),
  ];
  const vel: Vec3 = [
    v * (-cosO * sinU - sinO * cosU * cosI),
    v * (-sinO * sinU + cosO * cosU * cosI),
    v * (cosU * sinI),
  ];
  return { pos, vel, speed: v };
}

interface AdjacencyEdge {
  distanceKm: number;
  linkType: "ISL_INTRA" | "ISL_CROSS";
}

function buildIslGraph(
  satellites: SatelliteState[],
  numPlanes: number,
  maxRangeKm = MAX_ISL_RANGE_KM
): {
  adj: Map<number, Map<number, AdjacencyEdge>>;
  links: ISLLink[];
  connectedComponents: number;
} {
  const n = satellites.length;
  const perPlane = Math.floor(n / numPlanes);
  const adj = new Map<number, Map<number, AdjacencyEdge>>();
  for (let i = 0; i < n; i++) {
    adj.set(i, new Map());
  }
  const edgeRecords = new Map<string, { lo: number; hi: number; link: ISLLink }>();

  for (let i = 0; i < n; i++) {
    const sat = satellites[i];
    const p = sat.planeIndex;
    const s = sat.slotIndex;

    // 2 intra-plane laser terminals
    for (const ds of [-1, 1]) {
      const j = p * perPlane + ((s + ds + perPlane) % perPlane);
      if (j === i) continue;
      const d = euclideanDistance(sat.eciKm, satellites[j].eciKm);
      if (hasUnobstructedLos(sat.eciKm, satellites[j].eciKm)) {
        adj.get(i)!.set(j, { distanceKm: d, linkType: "ISL_INTRA" });
        adj.get(j)!.set(i, { distanceKm: d, linkType: "ISL_INTRA" });
        const lo = Math.min(i, j);
        const hi = Math.max(i, j);
        const key = `${lo}:${hi}`;
        edgeRecords.set(key, {
          lo,
          hi,
          link: {
            fromSat: satellites[lo].satId,
            toSat: satellites[hi].satId,
            distanceKm: Number(d.toFixed(3)),
            linkType: "INTRA_PLANE",
          },
        });
      }
    }

    // Up to 2 nearest unobstructed cross-plane laser terminals
    const candidates: Array<{ d: number; j: number }> = [];
    for (let j = 0; j < n; j++) {
      const other = satellites[j];
      if (other.planeIndex === p) continue;
      const d = euclideanDistance(sat.eciKm, other.eciKm);
      if (d <= maxRangeKm && hasUnobstructedLos(sat.eciKm, other.eciKm)) {
        candidates.push({ d, j });
      }
    }
    candidates.sort((a, b) => (a.d !== b.d ? a.d - b.d : a.j - b.j));
    for (const cand of candidates.slice(0, 2)) {
      if (!adj.get(i)!.has(cand.j)) {
        adj.get(i)!.set(cand.j, { distanceKm: cand.d, linkType: "ISL_CROSS" });
        adj.get(cand.j)!.set(i, { distanceKm: cand.d, linkType: "ISL_CROSS" });
        const lo = Math.min(i, cand.j);
        const hi = Math.max(i, cand.j);
        const key = `${lo}:${hi}`;
        if (!edgeRecords.has(key)) {
          edgeRecords.set(key, {
            lo,
            hi,
            link: {
              fromSat: satellites[lo].satId,
              toSat: satellites[hi].satId,
              distanceKm: Number(cand.d.toFixed(3)),
              linkType: "CROSS_PLANE",
            },
          });
        }
      }
    }
  }

  // Connected components
  const visited = new Set<number>();
  let connectedComponents = 0;
  for (let idx = 0; idx < n; idx++) {
    if (visited.has(idx)) continue;
    connectedComponents++;
    const stack = [idx];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (visited.has(cur)) continue;
      visited.add(cur);
      for (const nxt of adj.get(cur)!.keys()) {
        if (!visited.has(nxt)) stack.push(nxt);
      }
    }
  }

  const links = Array.from(edgeRecords.values())
    .sort((a, b) => (a.lo !== b.lo ? a.lo - b.lo : a.hi - b.hi))
    .map((item) => item.link);

  return { adj, links, connectedComponents };
}

export function generateWalkerDeltaConstellation(
  config: ConstellationConfig = {}
): ConstellationState {
  const altitudeKm = config.altitudeKm ?? 550.0;
  const inclinationDeg = config.inclinationDeg ?? 53.0;
  const totalSats = config.totalSats ?? 72;
  const numPlanes = config.numPlanes ?? 6;
  const phasingFactor = config.phasingFactor ?? 1;
  const epochSeconds = config.epochSeconds ?? 0.0;
  const maneuveredSatId = config.maneuveredSatId ?? null;
  const maneuverDeltaAltKm = config.maneuverDeltaAltKm ?? 0.0;

  if (numPlanes < 2 || numPlanes > 24) {
    throw new Error("numPlanes must be in [2, 24]");
  }
  if (totalSats < numPlanes * 3 || totalSats > 240) {
    throw new Error("totalSats must be at least 3 per plane and at most 240");
  }
  if (totalSats % numPlanes !== 0) {
    throw new Error("totalSats must be evenly divisible by numPlanes");
  }
  if (inclinationDeg < 10.0 || inclinationDeg > 110.0) {
    throw new Error("inclinationDeg must be in [10, 110] degrees");
  }

  const keplerian = computeKeplerianMetrics(altitudeKm);
  const perPlane = totalSats / numPlanes;
  const satellites: SatelliteState[] = [];

  for (let p = 0; p < numPlanes; p++) {
    const raanRad = (2.0 * Math.PI * p) / numPlanes;
    const raanDeg = wrapDeg360(raanRad * RAD2DEG);
    for (let s = 0; s < perPlane; s++) {
      const satId = `HEL-${String(p + 1).padStart(2, "0")}-${String(s + 1).padStart(2, "0")}`;
      const noradId = 61000 + p * 100 + (s + 1);
      const isManeuvered =
        maneuveredSatId !== null && satId === maneuveredSatId && maneuverDeltaAltKm > 0.0;
      const satAlt = altitudeKm + (isManeuvered ? maneuverDeltaAltKm : 0.0);
      const satR = R_EARTH + satAlt;
      const satN = Math.sqrt(GM_EARTH / (satR * satR * satR));

      const u0Rad = 2.0 * Math.PI * (s / perPlane + (phasingFactor * p) / totalSats);
      const uRad = u0Rad + satN * epochSeconds;
      const { pos, vel, speed } = orbitalElementsToEciRv(satAlt, inclinationDeg, raanRad, uRad);
      const [latDeg, lonDeg] = eciToLatLon(pos[0], pos[1], pos[2], epochSeconds);

      satellites.push({
        satId,
        noradId,
        planeIndex: p,
        slotIndex: s,
        altitudeKm: satAlt,
        inclinationDeg,
        raanDeg,
        argLatDeg: wrapDeg360(uRad * RAD2DEG),
        eciKm: pos,
        velocityKmS: vel,
        speedKmS: speed,
        latDeg,
        lonDeg,
        isManeuvered,
      });
    }
  }

  const { links, connectedComponents } = buildIslGraph(satellites, numPlanes);

  const debris: DebrisState[] = DEBRIS_CATALOG.map((entry) => {
    const dAlt = entry.altitudeKm + (altitudeKm - 550.0);
    const dR = R_EARTH + dAlt;
    const dN = Math.sqrt(GM_EARTH / (dR * dR * dR));
    const raanR = entry.raanDeg * DEG2RAD;
    const uR = entry.u0Deg * DEG2RAD + dN * epochSeconds;
    const { pos, speed } = orbitalElementsToEciRv(dAlt, entry.incDeg, raanR, uR);
    return {
      debrisId: entry.id,
      noradId: entry.noradId,
      source: entry.source,
      altitudeKm: dAlt,
      inclinationDeg: entry.incDeg,
      raanDeg: entry.raanDeg,
      argLatDeg: wrapDeg360(uR * RAD2DEG),
      eciKm: pos,
      speedKmS: speed,
      rcsM2: entry.rcsM2,
    };
  });

  return {
    altitudeKm,
    inclinationDeg,
    totalSats,
    numPlanes,
    phasingFactor,
    epochSeconds,
    keplerian,
    satellites,
    islLinks: links,
    debris,
    connectedComponents,
  };
}

interface DijkstraItem {
  costMs: number;
  node: number;
  path: number[];
}

export function routeIslVsFiber(
  originId: string,
  destinationId: string,
  config: ConstellationConfig = {}
): RoutingComparison {
  const originKey = originId.toUpperCase();
  const destKey = destinationId.toUpperCase();
  const origin = GROUND_STATIONS[originKey];
  const dest = GROUND_STATIONS[destKey];
  if (!origin) throw new Error(`Unknown origin station: ${originId}`);
  if (!dest) throw new Error(`Unknown destination station: ${destinationId}`);
  if (originKey === destKey) {
    throw new Error("originId and destinationId must be distinct");
  }

  const constellation = generateWalkerDeltaConstellation(config);
  const { satellites, numPlanes, epochSeconds } = constellation;
  const { adj } = buildIslGraph(satellites, numPlanes);

  const originEci = latLonToEci(origin.latDeg, origin.lonDeg, 0.0, epochSeconds);
  const destEci = latLonToEci(dest.latDeg, dest.lonDeg, 0.0, epochSeconds);

  const gcKm = greatCircleDistanceKm(origin.latDeg, origin.lonDeg, dest.latDeg, dest.lonDeg);
  const subseaFiberKm = gcKm * FIBER_ROUTING_FACTOR;
  const fiberSpeedKmS = C_VACUUM_KM_S / FIBER_REFRACTIVE_INDEX;
  const fiberRttMs = 2.0 * (subseaFiberKm / fiberSpeedKmS) * 1000.0 + FIBER_TERMINAL_RTT_MS;

  const originSats = satellites
    .map((s, idx) => ({ d: euclideanDistance(originEci, s.eciKm), idx }))
    .sort((a, b) => (a.d !== b.d ? a.d - b.d : a.idx - b.idx))
    .slice(0, 3);

  const destSats = satellites
    .map((s, idx) => ({ d: euclideanDistance(destEci, s.eciKm), idx }))
    .sort((a, b) => (a.d !== b.d ? a.d - b.d : a.idx - b.idx))
    .slice(0, 3);
  const destMap = new Map<number, number>(destSats.map((item) => [item.idx, item.d]));

  // Deterministic min-priority queue for Dijkstra
  const pq: DijkstraItem[] = originSats.map(({ d, idx }) => ({
    costMs: (d / C_VACUUM_KM_S) * 1000.0 + LASER_HOP_PROCESSING_MS,
    node: idx,
    path: [idx],
  }));

  const popMin = (): DijkstraItem | undefined => {
    if (pq.length === 0) return undefined;
    let bestIdx = 0;
    for (let i = 1; i < pq.length; i++) {
      if (
        pq[i].costMs < pq[bestIdx].costMs ||
        (pq[i].costMs === pq[bestIdx].costMs && pq[i].node < pq[bestIdx].node)
      ) {
        bestIdx = i;
      }
    }
    const item = pq[bestIdx];
    pq.splice(bestIdx, 1);
    return item;
  };

  const bestCost = new Map<number, number>();
  let chosenPath: number[] | null = null;

  while (pq.length > 0) {
    const cur = popMin()!;
    if (cur.node === -2) {
      chosenPath = cur.path;
      break;
    }
    if (bestCost.has(cur.node)) continue;
    bestCost.set(cur.node, cur.costMs);

    const dDown = destMap.get(cur.node);
    if (dDown !== undefined) {
      const downMs = (dDown / C_VACUUM_KM_S) * 1000.0;
      pq.push({ costMs: cur.costMs + downMs, node: -2, path: cur.path });
    }

    const neighbors = adj.get(cur.node);
    if (neighbors) {
      for (const [v, edge] of neighbors.entries()) {
        if (!bestCost.has(v)) {
          const hopMs = (edge.distanceKm / C_VACUUM_KM_S) * 1000.0 + LASER_HOP_PROCESSING_MS;
          pq.push({
            costMs: cur.costMs + hopMs,
            node: v,
            path: [...cur.path, v],
          });
        }
      }
    }
  }

  if (!chosenPath) {
    throw new Error("No optical ISL path available between stations for current geometry");
  }

  const hops: RouteHop[] = [];
  const firstSat = satellites[chosenPath[0]];
  const upKm = euclideanDistance(originEci, firstSat.eciKm);
  hops.push({
    fromNode: origin.id,
    toNode: firstSat.satId,
    linkType: "UPLINK",
    distanceKm: upKm,
    oneWayMs: (upKm / C_VACUUM_KM_S) * 1000.0 + LASER_HOP_PROCESSING_MS,
  });

  for (let k = 0; k < chosenPath.length - 1; k++) {
    const uIdx = chosenPath[k];
    const vIdx = chosenPath[k + 1];
    const edge = adj.get(uIdx)!.get(vIdx)!;
    hops.push({
      fromNode: satellites[uIdx].satId,
      toNode: satellites[vIdx].satId,
      linkType: edge.linkType,
      distanceKm: edge.distanceKm,
      oneWayMs: (edge.distanceKm / C_VACUUM_KM_S) * 1000.0 + LASER_HOP_PROCESSING_MS,
    });
  }

  const lastSat = satellites[chosenPath[chosenPath.length - 1]];
  const downKm = euclideanDistance(lastSat.eciKm, destEci);
  hops.push({
    fromNode: lastSat.satId,
    toNode: dest.id,
    linkType: "DOWNLINK",
    distanceKm: downKm,
    oneWayMs: (downKm / C_VACUUM_KM_S) * 1000.0,
  });

  const leoTotalPathKm = hops.reduce((acc, h) => acc + h.distanceKm, 0.0);
  const leoOneWayMs = hops.reduce((acc, h) => acc + h.oneWayMs, 0.0);
  const leoRttMs = 2.0 * leoOneWayMs;
  const latencySavingsMs = fiberRttMs - leoRttMs;
  const speedupPct = (latencySavingsMs / fiberRttMs) * 100.0;

  return {
    origin,
    destination: dest,
    greatCircleKm: gcKm,
    subseaFiberKm,
    fiberSpeedKmS,
    fiberRttMs,
    leoTotalPathKm,
    leoRttMs,
    leoOneWayMs,
    latencySavingsMs,
    speedupPct,
    leoBeatsFiber: leoRttMs < fiberRttMs,
    hopCount: chosenPath.length,
    satellitePath: chosenPath.map((idx) => satellites[idx].satId),
    hops,
  };
}

export function computeFoster2DPc(
  missRadialM: number,
  missIntrackM: number,
  hardBodyRadiusM: number,
  sigmaRadialM: number,
  sigmaIntrackM: number,
  nr = 16,
  ntheta = 32
): number {
  if (hardBodyRadiusM <= 0.0) throw new Error("hardBodyRadiusM must be > 0");
  if (sigmaRadialM <= 0.0 || sigmaIntrackM <= 0.0) {
    throw new Error("covariance sigmas must be > 0");
  }
  const dr = hardBodyRadiusM / nr;
  const dtheta = (2.0 * Math.PI) / ntheta;
  const norm = 1.0 / (2.0 * Math.PI * sigmaRadialM * sigmaIntrackM);
  let integral = 0.0;

  for (let ir = 0; ir < nr; ir++) {
    const r = (ir + 0.5) * dr;
    const cellArea = r * dr * dtheta;
    for (let it = 0; it < ntheta; it++) {
      const theta = (it + 0.5) * dtheta;
      const x = r * Math.cos(theta);
      const y = r * Math.sin(theta);
      const zx = (x - missRadialM) / sigmaRadialM;
      const zy = (y - missIntrackM) / sigmaIntrackM;
      const exponent = -0.5 * (zx * zx + zy * zy);
      if (exponent > -700.0) {
        integral += Math.exp(exponent) * cellArea;
      }
    }
  }
  return Math.min(1.0, Math.max(0.0, norm * integral));
}

export function classifyConjunctionRisk(pc: number): RiskLevel {
  if (pc >= RED_PC_THRESHOLD) return "RED";
  if (pc >= AMBER_PC_THRESHOLD) return "AMBER";
  return "NOMINAL";
}

export function assessConjunctionAndAvoidance(
  params: ConjunctionParams = {}
): ConjunctionAvoidanceResult {
  const satId = params.satId ?? "HEL-01-03";
  const debrisId = params.debrisId ?? "COSMOS-1408-DEB-01";
  const altitudeKm = params.altitudeKm ?? 550.0;
  const missRadialM = params.missRadialM ?? 60.0;
  const missIntrackM = params.missIntrackM ?? 60.0;
  const hardBodyRadiusM = params.hardBodyRadiusM ?? 15.0;
  const sigmaRadialM = params.sigmaRadialM ?? 45.0;
  const sigmaIntrackM = params.sigmaIntrackM ?? 120.0;
  const relativeVelocityKmS = params.relativeVelocityKmS ?? 11.4;
  const deltaAltitudeKm = params.deltaAltitudeKm ?? 2.5;
  const leadOrbits = params.leadOrbits ?? 0.5;
  const wetMassKg = params.wetMassKg ?? 260.0;
  const ispS = params.ispS ?? 230.0;
  const tcaIso = params.tcaIso ?? "2026-12-04T06:42:18.400Z";

  if (altitudeKm < 200.0 || altitudeKm > 2000.0) {
    throw new Error("altitudeKm must be within [200, 2000] km");
  }
  if (deltaAltitudeKm <= 0.0 || deltaAltitudeKm > 50.0) {
    throw new Error("deltaAltitudeKm must be in (0, 50] km");
  }
  if (leadOrbits < 0.5 || leadOrbits > 5.0) {
    throw new Error("leadOrbits must be in [0.5, 5.0]");
  }
  if (wetMassKg <= 0.0 || ispS <= 0.0) {
    throw new Error("wetMassKg and ispS must be positive");
  }

  const preMissKm = Math.hypot(missRadialM, missIntrackM) / 1000.0;
  const prePc = computeFoster2DPc(
    missRadialM,
    missIntrackM,
    hardBodyRadiusM,
    sigmaRadialM,
    sigmaIntrackM
  );
  const preRisk = classifyConjunctionRisk(prePc);

  const r1 = R_EARTH + altitudeKm;
  const r2 = r1 + deltaAltitudeKm;
  const aTransfer = 0.5 * (r1 + r2);

  const v1 = Math.sqrt(GM_EARTH / r1);
  const vpTransfer = Math.sqrt(GM_EARTH * (2.0 / r1 - 1.0 / aTransfer));
  const vaTransfer = Math.sqrt(GM_EARTH * (2.0 / r2 - 1.0 / aTransfer));
  const v2 = Math.sqrt(GM_EARTH / r2);

  const deltaV1MS = (vpTransfer - v1) * 1000.0;
  const deltaV2MS = (v2 - vaTransfer) * 1000.0;
  const totalDeltaVMS = deltaV1MS + deltaV2MS;

  const periodInitialS = 2.0 * Math.PI * Math.sqrt((r1 * r1 * r1) / GM_EARTH);
  const periodTransferS = 2.0 * Math.PI * Math.sqrt((aTransfer * aTransfer * aTransfer) / GM_EARTH);
  const alongTrackShiftKm = v1 * leadOrbits * (periodTransferS - periodInitialS);

  const phaseAngle = 2.0 * Math.PI * leadOrbits;
  const radialShiftKm = 0.5 * deltaAltitudeKm * (1.0 - Math.cos(phaseAngle));

  const postRadialM = missRadialM + radialShiftKm * 1000.0;
  const postIntrackM = missIntrackM + alongTrackShiftKm * 1000.0;
  const postMissKm = Math.hypot(postRadialM, postIntrackM) / 1000.0;
  const postPc = computeFoster2DPc(
    postRadialM,
    postIntrackM,
    hardBodyRadiusM,
    sigmaRadialM,
    sigmaIntrackM
  );
  const postRisk = classifyConjunctionRisk(postPc);

  const propellantMassKg = wetMassKg * (1.0 - Math.exp(-totalDeltaVMS / (ispS * G0_M_S2)));
  const propellantMassG = propellantMassKg * 1000.0;

  const ccsdsCdm: CCSDSConjunctionDataMessage = {
    CCSDS_CDM_VERS: "1.0",
    CREATION_DATE: "2026-12-04T04:00:00.000Z",
    ORIGINATOR: "HELIOS_ORBITAL_FDS",
    MESSAGE_ID: `CDM-${satId}-${debrisId}-20261204`,
    TCA: tcaIso,
    MISS_DISTANCE_M: Number((preMissKm * 1000.0).toFixed(2)),
    RELATIVE_SPEED_M_S: Number((relativeVelocityKmS * 1000.0).toFixed(2)),
    COLLISION_PROBABILITY: Number(prePc.toExponential(6)),
    COLLISION_PROBABILITY_METHOD: "FOSTER-1992-2D-BPLANE",
    SCREENING_VOLUME_SHAPE: "ELLIPSOID",
    OBJECT1: {
      OBJECT: "OBJECT1",
      OBJECT_DESIGNATOR: satId,
      OBJECT_NAME: `HELIOS LEO ${satId}`,
      OBJECT_TYPE: "PAYLOAD",
      MANEUVERABLE: "YES",
      ALTITUDE_KM: Number(altitudeKm.toFixed(3)),
      WET_MASS_KG: Number(wetMassKg.toFixed(2)),
      COVARIANCE_METHOD: "CALCULATED",
    },
    OBJECT2: {
      OBJECT: "OBJECT2",
      OBJECT_DESIGNATOR: debrisId,
      OBJECT_NAME: debrisId,
      OBJECT_TYPE: "DEBRIS",
      MANEUVERABLE: "NO",
      HARD_BODY_RADIUS_M: Number(hardBodyRadiusM.toFixed(2)),
    },
    MITIGATION_PLAN: {
      MANEUVER_TYPE: "HOHMANN_PHASING_CAM",
      DELTA_ALTITUDE_KM: Number(deltaAltitudeKm.toFixed(3)),
      LEAD_ORBITS: Number(leadOrbits.toFixed(2)),
      DELTA_V1_M_S: Number(deltaV1MS.toFixed(4)),
      DELTA_V2_M_S: Number(deltaV2MS.toFixed(4)),
      TOTAL_DELTA_V_M_S: Number(totalDeltaVMS.toFixed(4)),
      PROPELLANT_MASS_G: Number(propellantMassG.toFixed(2)),
      POST_BURN_MISS_DISTANCE_M: Number((postMissKm * 1000.0).toFixed(2)),
      POST_BURN_PC: Number(postPc.toExponential(6)),
      POST_BURN_STATUS: postRisk,
    },
  };

  return {
    satId,
    debrisId,
    initialAltitudeKm: altitudeKm,
    postBurnAltitudeKm: altitudeKm + deltaAltitudeKm,
    relativeVelocityKmS,
    hardBodyRadiusM,
    sigmaRadialM,
    sigmaIntrackM,
    preBurnMissRadialM: missRadialM,
    preBurnMissIntrackM: missIntrackM,
    preBurnMissKm: preMissKm,
    preBurnPc: prePc,
    preBurnRiskLevel: preRisk,
    deltaAltitudeKm,
    leadOrbits,
    deltaV1MS,
    deltaV2MS,
    totalDeltaVMS,
    radialShiftKm,
    alongTrackShiftKm,
    postBurnMissRadialM: postRadialM,
    postBurnMissIntrackM: postIntrackM,
    postBurnMissKm: postMissKm,
    postBurnPc: postPc,
    postBurnRiskLevel: postRisk,
    wetMassKg,
    ispS,
    propellantMassKg,
    propellantMassG,
    ccsdsCdm,
  };
}

export function computeTleChecksum(line68: string): number {
  let total = 0;
  const slice = line68.slice(0, 68);
  for (let i = 0; i < slice.length; i++) {
    const ch = slice[i];
    if (ch >= "0" && ch <= "9") {
      total += ch.charCodeAt(0) - 48;
    } else if (ch === "-") {
      total += 1;
    }
  }
  return total % 10;
}

function padFixed(val: number, width: number, decimals: number): string {
  return val.toFixed(decimals).padStart(width, " ");
}

export function generateTleCatalog(
  state: ConstellationState,
  epochYear = 26,
  epochDay = 338.16666667
): TLEEntry[] {
  const epochStr = `${String(epochYear).padStart(2, "0")}${epochDay.toFixed(8).padStart(12, "0")}`;

  return state.satellites.map((sat) => {
    const r = R_EARTH + sat.altitudeKm;
    const periodS = 2.0 * Math.PI * Math.sqrt((r * r * r) / GM_EARTH);
    const revsPerDay = 86400.0 / periodS;
    const norad5 = String(sat.noradId).padStart(5, "0");

    const l1Body = `1 ${norad5}U 26042A   ${epochStr}  .00001240  00000-0  84210-4 0  999`;
    const l1_68 = l1Body.slice(0, 68).padEnd(68, " ");
    const line1 = `${l1_68}${computeTleChecksum(l1_68)}`;

    const l2Body =
      `2 ${norad5} ` +
      `${padFixed(sat.inclinationDeg, 8, 4)} ` +
      `${padFixed(sat.raanDeg, 8, 4)} ` +
      `0001200 ` +
      `${padFixed(0.0, 8, 4)} ` +
      `${padFixed(sat.argLatDeg, 8, 4)} ` +
      `${padFixed(revsPerDay, 11, 8)}` +
      `${String(1420).padStart(5, " ")}`;
    const l2_68 = l2Body.slice(0, 68).padEnd(68, " ");
    const line2 = `${l2_68}${computeTleChecksum(l2_68)}`;

    return {
      satId: sat.satId,
      noradId: String(sat.noradId),
      line0: `HELIOS ${sat.satId}`,
      line1,
      line2,
    };
  });
}
