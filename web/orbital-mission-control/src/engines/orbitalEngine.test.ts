import { describe, expect, it } from "vitest";
import {
  C_VACUUM_KM_S,
  G0_M_S2,
  GM_EARTH,
  R_EARTH,
  STATION_LIST,
  assessConjunctionAndAvoidance,
  computeFoster2DPc,
  computeKeplerianMetrics,
  computeTleChecksum,
  eciToLatLon,
  euclideanDistance,
  generateTleCatalog,
  generateWalkerDeltaConstellation,
  greatCircleDistanceKm,
  hasUnobstructedLos,
  latLonToEci,
  routeIslVsFiber,
} from "./orbitalEngine";

describe("Helios Orbital LEO Astrodynamics Twin", () => {
  it("computes exact Keplerian velocity, period, and revs/day at 550 km", () => {
    const m = computeKeplerianMetrics(550.0);
    const r = R_EARTH + 550.0;
    const expectedV = Math.sqrt(GM_EARTH / r);
    const expectedT = 2.0 * Math.PI * Math.sqrt((r * r * r) / GM_EARTH);
    expect(m.semiMajorAxisKm).toBeCloseTo(6921.0, 6);
    expect(m.orbitalVelocityKmS).toBeCloseTo(expectedV, 9);
    expect(m.orbitalVelocityKmS).toBeCloseTo(7.589, 3);
    expect(m.orbitalPeriodS).toBeCloseTo(expectedT, 6);
    expect(m.orbitalPeriodMin).toBeCloseTo(95.5, 0);
    expect(m.revsPerDay).toBeGreaterThan(15.0);
    expect(m.revsPerDay).toBeLessThan(15.2);
  });

  it("reduces velocity and increases orbital period at higher altitudes", () => {
    const low = computeKeplerianMetrics(400.0);
    const high = computeKeplerianMetrics(1200.0);
    expect(high.orbitalVelocityKmS).toBeLessThan(low.orbitalVelocityKmS);
    expect(high.orbitalPeriodS).toBeGreaterThan(low.orbitalPeriodS);
    expect(high.maxIslLosKm).toBeGreaterThan(low.maxIslLosKm);
  });

  it("rejects out-of-regime altitudes", () => {
    expect(() => computeKeplerianMetrics(100.0)).toThrow();
    expect(() => computeKeplerianMetrics(3500.0)).toThrow();
  });

  it("generates symmetric 72/6/1 Walker-Delta constellation in 1 connected ISL mesh", () => {
    const state = generateWalkerDeltaConstellation({
      altitudeKm: 550.0,
      inclinationDeg: 53.0,
      totalSats: 72,
      numPlanes: 6,
      phasingFactor: 1,
      epochSeconds: 0.0,
    });
    expect(state.satellites).toHaveLength(72);
    expect(state.debris).toHaveLength(12);
    expect(state.connectedComponents).toBe(1);

    const expectedR = R_EARTH + 550.0;
    for (const sat of state.satellites) {
      const rMag = Math.hypot(sat.eciKm[0], sat.eciKm[1], sat.eciKm[2]);
      const vMag = Math.hypot(sat.velocityKmS[0], sat.velocityKmS[1], sat.velocityKmS[2]);
      const dot =
        sat.eciKm[0] * sat.velocityKmS[0] +
        sat.eciKm[1] * sat.velocityKmS[1] +
        sat.eciKm[2] * sat.velocityKmS[2];
      expect(rMag).toBeCloseTo(expectedR, 4);
      expect(vMag).toBeCloseTo(state.keplerian.orbitalVelocityKmS, 5);
      expect(Math.abs(dot)).toBeLessThan(1e-4);
      expect(sat.latDeg).toBeGreaterThanOrEqual(-90);
      expect(sat.latDeg).toBeLessThanOrEqual(90);
      expect(sat.lonDeg).toBeGreaterThanOrEqual(-180);
      expect(sat.lonDeg).toBeLessThan(180);
    }
  });

  it("round-trips ECI <-> lat/lon accurately across Earth rotation epochs", () => {
    for (const epoch of [0, 1250, 43200]) {
      const eci = latLonToEci(10.8231, 106.6297, 0.0, epoch);
      const [lat, lon] = eciToLatLon(eci[0], eci[1], eci[2], epoch);
      expect(lat).toBeCloseTo(10.8231, 6);
      expect(lon).toBeCloseTo(106.6297, 6);
    }
  });

  it("detects Earth atmospheric limb obstruction on opposite-hemisphere laser beams", () => {
    const r = R_EARTH + 550.0;
    const a: [number, number, number] = [r, 0, 0];
    const opp: [number, number, number] = [-r, 0, 0];
    const near: [number, number, number] = [
      r * Math.cos((25 * Math.PI) / 180),
      r * Math.sin((25 * Math.PI) / 180),
      0,
    ];
    expect(hasUnobstructedLos(a, opp)).toBe(false);
    expect(hasUnobstructedLos(a, near)).toBe(true);
  });

  it("computes accurate great-circle distance NYC <-> Tokyo", () => {
    const d = greatCircleDistanceKm(40.7128, -74.006, 35.6762, 139.6503);
    expect(d).toBeGreaterThan(10800);
    expect(d).toBeLessThan(10900);
  });

  it("exposes all 7 global ground stations including Ho Chi Minh City", () => {
    const ids = STATION_LIST.map((s) => s.id);
    expect(ids).toEqual(["NYC", "LON", "FRA", "SIN", "SGN", "TYO", "SYD"]);
  });

  it("proves LEO optical ISL Dijkstra beats subsea optical fiber on NYC -> TYO", () => {
    const res = routeIslVsFiber("NYC", "TYO", {
      altitudeKm: 550,
      inclinationDeg: 53,
      totalSats: 72,
      numPlanes: 6,
      phasingFactor: 1,
      epochSeconds: 0,
    });
    expect(res.leoBeatsFiber).toBe(true);
    expect(res.leoRttMs).toBeLessThan(res.fiberRttMs);
    expect(res.latencySavingsMs).toBeGreaterThan(25.0);
    expect(res.speedupPct).toBeGreaterThan(20.0);
    expect(res.hops[0].linkType).toBe("UPLINK");
    expect(res.hops[res.hops.length - 1].linkType).toBe("DOWNLINK");

    const sumKm = res.hops.reduce((acc, h) => acc + h.distanceKm, 0);
    const sumMs = res.hops.reduce((acc, h) => acc + h.oneWayMs, 0);
    expect(sumKm).toBeCloseTo(res.leoTotalPathKm, 6);
    expect(2.0 * sumMs).toBeCloseTo(res.leoRttMs, 6);
  });

  it("beats subsea fiber across long-haul intercontinental corridors", () => {
    const pairs: Array<[string, string]> = [
      ["LON", "SIN"],
      ["FRA", "SYD"],
      ["SGN", "NYC"],
      ["NYC", "LON"],
    ];
    for (const [o, d] of pairs) {
      const res = routeIslVsFiber(o, d);
      expect(res.leoBeatsFiber).toBe(true);
      expect(res.leoRttMs).toBeLessThan(res.fiberRttMs);
    }
  });

  it("matches exact vacuum vs SMF-28 fiber refractive physics", () => {
    const res = routeIslVsFiber("FRA", "SYD");
    expect(res.fiberSpeedKmS).toBeCloseTo(C_VACUUM_KM_S / 1.47, 6);
    expect(res.subseaFiberKm).toBeCloseTo(res.greatCircleKm * 1.25, 6);
  });

  it("produces deterministic routing and handles invalid station errors", () => {
    const r1 = routeIslVsFiber("NYC", "TYO", { epochSeconds: 300 });
    const r2 = routeIslVsFiber("NYC", "TYO", { epochSeconds: 300 });
    expect(r1).toEqual(r2);
    expect(() => routeIslVsFiber("NYC", "NYC")).toThrow();
    expect(() => routeIslVsFiber("XXX", "TYO")).toThrow();
  });

  it("evaluates Foster 2D collision probability monotonically and matches Python parity", () => {
    const pcExact = computeFoster2DPc(60.0, 60.0, 15.0, 45.0, 120.0);
    // Verified parity with Python backend: 7.626668e-03
    expect(pcExact).toBeCloseTo(7.626668e-3, 6);

    const pcClose = computeFoster2DPc(20.0, 20.0, 15.0, 45.0, 120.0);
    const pcFar = computeFoster2DPc(1500.0, 1500.0, 15.0, 45.0, 120.0);
    expect(pcClose).toBeGreaterThan(pcExact);
    expect(pcExact).toBeGreaterThan(pcFar);
    expect(pcFar).toBeGreaterThanOrEqual(0);
    expect(pcClose).toBeLessThanOrEqual(1);
  });

  it("triggers RED alert for close conjunction and computes exact Hohmann Vis-Viva burn", () => {
    const res = assessConjunctionAndAvoidance({
      satId: "HEL-01-03",
      debrisId: "COSMOS-1408-DEB-01",
      altitudeKm: 550.0,
      missRadialM: 60.0,
      missIntrackM: 60.0,
      hardBodyRadiusM: 15.0,
      sigmaRadialM: 45.0,
      sigmaIntrackM: 120.0,
      deltaAltitudeKm: 2.5,
      leadOrbits: 0.5,
      wetMassKg: 260.0,
      ispS: 230.0,
    });
    expect(res.preBurnRiskLevel).toBe("RED");
    expect(res.preBurnPc).toBeGreaterThan(1e-4);
    expect(res.deltaV1MS).toBeCloseTo(0.6852, 3);
    expect(res.deltaV2MS).toBeCloseTo(0.6851, 3);
    expect(res.totalDeltaVMS).toBeCloseTo(1.3703, 3);
    expect(res.postBurnMissKm).toBeGreaterThan(6.0);
    expect(res.postBurnPc).toBeLessThan(1e-10);
    expect(res.postBurnRiskLevel).toBe("NOMINAL");
  });

  it("matches Tsiolkovsky rocket equation propellant mass and Isp efficiency", () => {
    const chem = assessConjunctionAndAvoidance({
      deltaAltitudeKm: 2.5,
      wetMassKg: 260.0,
      ispS: 230.0,
    });
    const expectedKg = 260.0 * (1.0 - Math.exp(-chem.totalDeltaVMS / (230.0 * G0_M_S2)));
    expect(chem.propellantMassKg).toBeCloseTo(expectedKg, 9);
    expect(chem.propellantMassG).toBeCloseTo(157.91, 1);

    const hall = assessConjunctionAndAvoidance({
      deltaAltitudeKm: 2.5,
      wetMassKg: 260.0,
      ispS: 1600.0,
    });
    expect(hall.propellantMassG).toBeLessThan(chem.propellantMassG / 5.0);
  });

  it("physically elevates maneuvered satellite altitude in constellation state", () => {
    const nominal = generateWalkerDeltaConstellation({ altitudeKm: 550.0 });
    const raised = generateWalkerDeltaConstellation({
      altitudeKm: 550.0,
      maneuveredSatId: "HEL-01-03",
      maneuverDeltaAltKm: 3.5,
    });
    const sNom = nominal.satellites.find((s) => s.satId === "HEL-01-03")!;
    const sRai = raised.satellites.find((s) => s.satId === "HEL-01-03")!;
    expect(sNom.isManeuvered).toBe(false);
    expect(sRai.isManeuvered).toBe(true);
    expect(sRai.altitudeKm).toBeCloseTo(553.5, 6);
    const rNom = euclideanDistance(sNom.eciKm, [0, 0, 0]);
    const rRai = euclideanDistance(sRai.eciKm, [0, 0, 0]);
    expect(rRai - rNom).toBeCloseTo(3.5, 5);
  });

  it("generates valid 69-char NORAD TLE lines with exact Modulo-10 checksums", () => {
    const state = generateWalkerDeltaConstellation({ totalSats: 36, numPlanes: 6 });
    const catalog = generateTleCatalog(state);
    expect(catalog).toHaveLength(36);
    for (const entry of catalog) {
      expect(entry.line1).toHaveLength(69);
      expect(entry.line2).toHaveLength(69);
      expect(entry.line1.startsWith("1 ")).toBe(true);
      expect(entry.line2.startsWith("2 ")).toBe(true);
      expect(Number(entry.line1.slice(-1))).toBe(computeTleChecksum(entry.line1.slice(0, 68)));
      expect(Number(entry.line2.slice(-1))).toBe(computeTleChecksum(entry.line2.slice(0, 68)));
    }
  });

  it("generates valid CCSDS 508.0-B-1 CDM telemetry object", () => {
    const res = assessConjunctionAndAvoidance({ satId: "HEL-02-04", debrisId: "FENGYUN-1C-DEB-07" });
    expect(res.ccsdsCdm.CCSDS_CDM_VERS).toBe("1.0");
    expect(res.ccsdsCdm.COLLISION_PROBABILITY_METHOD).toBe("FOSTER-1992-2D-BPLANE");
    expect(res.ccsdsCdm.OBJECT1.OBJECT_DESIGNATOR).toBe("HEL-02-04");
    expect(res.ccsdsCdm.OBJECT2.OBJECT_DESIGNATOR).toBe("FENGYUN-1C-DEB-07");
    expect(res.ccsdsCdm.MITIGATION_PLAN.POST_BURN_STATUS).toBe("NOMINAL");
  });

  it("validates Walker-Delta shell divisibility and plane bounds", () => {
    expect(() => generateWalkerDeltaConstellation({ totalSats: 70, numPlanes: 6 })).toThrow();
    expect(() => generateWalkerDeltaConstellation({ totalSats: 12, numPlanes: 1 })).toThrow();
    expect(() => generateWalkerDeltaConstellation({ inclinationDeg: 5 })).toThrow();
  });

  it("updates mean motion in TLE when a satellite executes a Hohmann raise burn", () => {
    const pre = generateWalkerDeltaConstellation({ totalSats: 24, numPlanes: 4 });
    const post = generateWalkerDeltaConstellation({
      totalSats: 24,
      numPlanes: 4,
      maneuveredSatId: "HEL-01-01",
      maneuverDeltaAltKm: 5.0,
    });
    const tlePre = generateTleCatalog(pre)[0];
    const tlePost = generateTleCatalog(post)[0];
    const mmPre = Number(tlePre.line2.slice(52, 63));
    const mmPost = Number(tlePost.line2.slice(52, 63));
    expect(mmPost).toBeLessThan(mmPre);
  });
});
