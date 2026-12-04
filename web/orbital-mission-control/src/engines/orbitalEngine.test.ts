import { describe, expect, it } from "vitest";
import { COPY, MissionCopy } from "../i18n";
import {
  C_VACUUM_KM_S,
  FCC_DEORBIT_MAX_YEARS,
  G0_M_S2,
  GM_EARTH,
  R_EARTH,
  STATION_LIST,
  assessConjunctionAndAvoidance,
  buildMissionRiskDossier,
  classifyNoaaStorm,
  computeActiveDeorbitBurn,
  computeExosphericTempK,
  computeFoster2DPc,
  computeFsplDb,
  computeIturRainFadeDb,
  computeKeplerianMetrics,
  computeLinkBudget,
  computeNaturalDeorbitLifetimeYr,
  computeSlantRangeKm,
  computeThermosphericDensity,
  computeTleChecksum,
  eciToLatLon,
  euclideanDistance,
  generateTleCatalog,
  generateWalkerDeltaConstellation,
  greatCircleDistanceKm,
  hasUnobstructedLos,
  latLonToEci,
  routeIslVsFiber,
  selectDvbs2xModcod,
  simulateSolarDragAndKessler,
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

  // --- v2.0 Geomagnetic Solar Storm Drag, FCC 5-Year Rule & Kessler Cascade Tests ---

  it("computes Jacchia exospheric temperature and NOAA G0-G5 storm scale accurately", () => {
    const tQuiet = computeExosphericTempK(75, 1);
    const tNom = computeExosphericTempK(145, 3);
    const tG5 = computeExosphericTempK(290, 9);
    expect(tQuiet).toBeGreaterThan(600);
    expect(tNom).toBeCloseTo(933.402566, 4);
    expect(tG5).toBeGreaterThan(1750);
    expect(classifyNoaaStorm(0)).toBe("G0_QUIET");
    expect(classifyNoaaStorm(5)).toBe("G1_MINOR");
    expect(classifyNoaaStorm(6)).toBe("G2_MODERATE");
    expect(classifyNoaaStorm(7)).toBe("G3_STRONG");
    expect(classifyNoaaStorm(8)).toBe("G4_SEVERE");
    expect(classifyNoaaStorm(9)).toBe("G5_EXTREME");
  });

  it("verifies thermospheric density monotonicity in altitude, F10.7 flux, and Kp storm surge", () => {
    const d400 = computeThermosphericDensity(400, 145, 3).densityKgM3;
    const d550 = computeThermosphericDensity(550, 145, 3).densityKgM3;
    const d800 = computeThermosphericDensity(800, 145, 3).densityKgM3;
    expect(d400).toBeGreaterThan(d550);
    expect(d550).toBeGreaterThan(d800);

    const dQuiet = computeThermosphericDensity(550, 75, 1).densityKgM3;
    const dStorm = computeThermosphericDensity(550, 290, 9).densityKgM3;
    expect(dStorm).toBeGreaterThan(d550 * 10);
    expect(d550).toBeGreaterThan(dQuiet * 2);
  });

  it("matches exact Python 3.12 backend numerical parity for solar drag & Kessler simulation", () => {
    const res = simulateSolarDragAndKessler({
      altitudeKm: 550,
      f107Sfu: 145,
      kpIndex: 3,
      ballisticCoeffKgM2: 45,
      wetMassKg: 260,
      ispS: 230,
      initialDebrisCount: 2400,
      activeSatellites: 72,
      postMissionDisposalRate: 0.9,
      launchCadencePerYear: 120,
    });
    expect(res.exosphericTempK).toBeCloseTo(933.402566, 4);
    expect(res.thermosphericDensityKgM3).toBeCloseTo(3.516035e-13, 17);
    expect(res.altitudeDecayKmPerMonth).toBeCloseTo(1.0792, 3);
    expect(res.stationKeepingDvMSYear).toBeCloseTo(7.1, 2);
    expect(res.naturalDeorbitLifetimeYr).toBeCloseTo(4.807, 2);
    expect(res.fcc5yrCompliant).toBe(true);
    expect(res.activeDeorbitDvMS).toBeCloseTo(99.08, 1);
    expect(res.debrisYear50Active).toBeCloseTo(485.6, 0);
    expect(res.debrisYear50Mitigated).toBeCloseTo(191.4, 0);
    expect(res.kesslerRegime).toBe("SELF_CLEANING");
  });

  it("scales King-Hele altitude decay and station-keeping Delta-V inversely with ballistic coefficient", () => {
    const b45 = simulateSolarDragAndKessler({ altitudeKm: 550, ballisticCoeffKgM2: 45 });
    const b90 = simulateSolarDragAndKessler({ altitudeKm: 550, ballisticCoeffKgM2: 90 });
    expect(b45.altitudeDecayKmPerMonth).toBeCloseTo(2.0 * b90.altitudeDecayKmPerMonth, 8);
    expect(b45.stationKeepingDvMSYear).toBeCloseTo(2.0 * b90.stationKeepingDvMSYear, 8);
  });

  it("captures G5 extreme geomagnetic storm drag surge (>10x decay & >80 m/s/yr SK Delta-V)", () => {
    const nominal = simulateSolarDragAndKessler({ altitudeKm: 550, f107Sfu: 145, kpIndex: 3 });
    const g5 = simulateSolarDragAndKessler({ altitudeKm: 550, f107Sfu: 290, kpIndex: 9 });
    expect(g5.noaaStormScale).toBe("G5_EXTREME");
    expect(g5.altitudeDecayKmPerMonth).toBeGreaterThan(nominal.altitudeDecayKmPerMonth * 10);
    expect(g5.stationKeepingDvMSYear).toBeGreaterThan(80);
    expect(g5.naturalDeorbitLifetimeYr).toBeLessThan(1.0);
  });

  it("enforces FCC 5-year post-mission de-orbit rule across solar min, nominal, and upper LEO shells", () => {
    const low = simulateSolarDragAndKessler({ altitudeKm: 450, f107Sfu: 145, kpIndex: 3 });
    const min550 = simulateSolarDragAndKessler({ altitudeKm: 550, f107Sfu: 75, kpIndex: 1 });
    const high800 = simulateSolarDragAndKessler({ altitudeKm: 800, f107Sfu: 145, kpIndex: 3 });
    expect(low.fcc5yrCompliant).toBe(true);
    expect(low.naturalDeorbitLifetimeYr).toBeLessThanOrEqual(FCC_DEORBIT_MAX_YEARS);
    expect(min550.fcc5yrCompliant).toBe(false);
    expect(min550.naturalDeorbitLifetimeYr).toBeGreaterThan(FCC_DEORBIT_MAX_YEARS);
    expect(high800.fcc5yrCompliant).toBe(false);
    expect(high800.naturalDeorbitLifetimeYr).toBeGreaterThan(50);
  });

  it("computes retrograde active de-orbit perigee-lowering burn and Tsiolkovsky propellant", () => {
    const d200 = computeActiveDeorbitBurn(200, 260, 230);
    const d550 = computeActiveDeorbitBurn(550, 260, 230);
    const d850 = computeActiveDeorbitBurn(850, 260, 230);
    expect(d200.dvMS).toBe(0);
    expect(d200.propellantKg).toBe(0);
    expect(d550.dvMS).toBeGreaterThan(95);
    expect(d550.dvMS).toBeLessThan(105);
    expect(d850.dvMS).toBeGreaterThan(d550.dvMS);
    const expectedProp = 260 * (1 - Math.exp(-d550.dvMS / (230 * G0_M_S2)));
    expect(d550.propellantKg).toBeCloseTo(expectedProp, 9);
  });

  it("shows Krypton Hall thruster dramatically slashes annual station-keeping propellant mass", () => {
    const chem = simulateSolarDragAndKessler({ altitudeKm: 500, f107Sfu: 210, kpIndex: 7, ispS: 230 });
    const hall = simulateSolarDragAndKessler({ altitudeKm: 500, f107Sfu: 210, kpIndex: 7, ispS: 1600 });
    expect(chem.stationKeepingDvMSYear).toBeCloseTo(hall.stationKeepingDvMSYear, 8);
    expect(hall.annualSkPropellantKg).toBeLessThan(chem.annualSkPropellantKg / 5);
  });

  it("transitions 50-year Kessler trajectory from SELF_CLEANING to ELEVATED_GROWTH to SUPERCRITICAL_CASCADE", () => {
    const clean = simulateSolarDragAndKessler({ altitudeKm: 550, f107Sfu: 145, kpIndex: 3, postMissionDisposalRate: 0.9 });
    const elev = simulateSolarDragAndKessler({ altitudeKm: 700, f107Sfu: 145, kpIndex: 3, postMissionDisposalRate: 0.9 });
    const casc = simulateSolarDragAndKessler({
      altitudeKm: 850,
      f107Sfu: 110,
      kpIndex: 2,
      postMissionDisposalRate: 0.6,
      launchCadencePerYear: 240,
    });
    expect(clean.trajectory).toHaveLength(51);
    expect(clean.kesslerRegime).toBe("SELF_CLEANING");
    expect(elev.kesslerRegime).toBe("ELEVATED_GROWTH");
    expect(casc.kesslerRegime).toBe("SUPERCRITICAL_CASCADE");
    expect(casc.debrisYear50Active).toBeGreaterThan(casc.initialDebrisCount * 5);
  });

  it("ensures FCC 99% PMD mitigated curve never exceeds active policy debris count across all 50 years", () => {
    const res = simulateSolarDragAndKessler({
      altitudeKm: 800,
      f107Sfu: 120,
      kpIndex: 2,
      postMissionDisposalRate: 0.65,
      launchCadencePerYear: 200,
    });
    expect(res.debrisYear50Mitigated).toBeLessThan(res.debrisYear50Active);
    expect(res.cumulativeBreakups50yrMitigated).toBeLessThan(res.cumulativeBreakups50yrActive);
    for (const pt of res.trajectory) {
      expect(pt.debrisMitigatedFcc).toBeLessThanOrEqual(pt.debrisActivePolicy);
    }
  });

  it("handles natural deorbit RK2 integrator edge conditions and rejects invalid solar drag parameters", () => {
    const reentry = computeNaturalDeorbitLifetimeYr(120, 145, 3, 45);
    expect(reentry.lifetimeYr).toBe(0);
    expect(reentry.capped).toBe(false);

    const capped = computeNaturalDeorbitLifetimeYr(1400, 75, 1, 120, 100);
    expect(capped.lifetimeYr).toBeCloseTo(100, 6);
    expect(capped.capped).toBe(true);

    expect(() => simulateSolarDragAndKessler({ f107Sfu: 400 })).toThrow();
    expect(() => simulateSolarDragAndKessler({ kpIndex: 11 })).toThrow();
    expect(() => simulateSolarDragAndKessler({ postMissionDisposalRate: 1.2 })).toThrow();
    expect(() => simulateSolarDragAndKessler({ ballisticCoeffKgM2: 5 })).toThrow();
  });

  it("assembles complete HELIOS-DOSSIER-3.0 Mission Risk Dossier with feeder link audit and 6 decade checkpoints", () => {
    const c = generateWalkerDeltaConstellation({ altitudeKm: 550, totalSats: 72, numPlanes: 6 });
    const r = routeIslVsFiber("NYC", "TYO", { altitudeKm: 550, totalSats: 72, numPlanes: 6 });
    const a = assessConjunctionAndAvoidance({ altitudeKm: 550 });
    const s = simulateSolarDragAndKessler({ altitudeKm: 550, activeSatellites: 72 });
    const lb = computeLinkBudget({ altitudeKm: 550, elevationDeg: 35, rainRateMmHr: 25 });
    const dossier = buildMissionRiskDossier(c, r, a, true, s, lb);

    expect(dossier.SCHEMA_VERSION).toBe("HELIOS-DOSSIER-3.0");
    expect(dossier.SHELL_SUMMARY.ALTITUDE_KM).toBe(550);
    expect(dossier.OPTICAL_ROUTING_AUDIT.CORRIDOR).toBe("NYC->TYO");
    expect(dossier.CONJUNCTION_AUDIT.BURN_EXECUTED).toBe(true);
    expect(dossier.SPACE_WEATHER_AND_FCC_AUDIT.FCC_5YR_COMPLIANT).toBe(true);
    expect(dossier.KESSLER_50YR_PROJECTION.DECADE_CHECKPOINTS).toHaveLength(6);
    expect(dossier.KESSLER_50YR_PROJECTION.DECADE_CHECKPOINTS[5].year).toBe(50);
    expect(dossier.FEEDER_LINK_BUDGET_AUDIT?.ACTIVE_MODCOD).toBe("8PSK 3/5");
    expect(dossier.FEEDER_LINK_BUDGET_AUDIT?.KA_THROUGHPUT_MBPS).toBeCloseTo(809.1, 1);
  });

  // --- v3.0 Ka-Band vs 1550 nm Optical Feeder-Link Budget & ITU-R Site Diversity Tests ---

  it("computes exact spherical-Earth slant range at zenith and monotonically across elevation", () => {
    const d90 = computeSlantRangeKm(550, 90);
    const d45 = computeSlantRangeKm(550, 45);
    const d35 = computeSlantRangeKm(550, 35);
    const d10 = computeSlantRangeKm(550, 10);
    expect(d90).toBeCloseTo(550, 6);
    expect(d10).toBeGreaterThan(d35);
    expect(d35).toBeGreaterThan(d45);
    expect(d45).toBeGreaterThan(d90);
    expect(d35).toBeCloseTo(891.53, 1);
    expect(d10).toBeCloseTo(1815.08, 1);
  });

  it("verifies Friis FSPL monotonicity with slant range and 6.02 dB frequency doubling law", () => {
    const f14 = computeFsplDb(891.53, 14);
    const f28 = computeFsplDb(891.53, 28);
    const f40 = computeFsplDb(891.53, 40);
    expect(f28 - f14).toBeCloseTo(6.0206, 3);
    expect(f40).toBeGreaterThan(f28);

    const near = computeFsplDb(550, 28);
    const far = computeFsplDb(1815.08, 28);
    expect(near).toBeCloseTo(176.2, 1);
    expect(far).toBeGreaterThan(near);
  });

  it("computes ITU-R P.838 rain fade zero in clear sky and surging above 30 dB in monsoon", () => {
    const r0 = computeIturRainFadeDb(28, 35, 0);
    expect(r0.specificAttenDbKm).toBe(0);
    expect(r0.rainFadeDb).toBe(0);

    const r12 = computeIturRainFadeDb(28, 35, 12);
    const r25 = computeIturRainFadeDb(28, 35, 25);
    const r65 = computeIturRainFadeDb(28, 35, 65);
    expect(r12.rainFadeDb).toBeGreaterThan(0);
    expect(r25.rainFadeDb).toBeGreaterThan(r12.rainFadeDb);
    expect(r65.rainFadeDb).toBeGreaterThan(r25.rainFadeDb);
    expect(r65.rainFadeDb).toBeGreaterThan(30);
  });

  it("increases ITU-R rain fade at higher RF frequency and lower elevation angles", () => {
    const ku = computeIturRainFadeDb(14, 35, 30).rainFadeDb;
    const ka = computeIturRainFadeDb(28, 35, 30).rainFadeDb;
    const qv = computeIturRainFadeDb(40, 35, 30).rainFadeDb;
    expect(qv).toBeGreaterThan(ka);
    expect(ka).toBeGreaterThan(ku);

    const highEl = computeIturRainFadeDb(28, 75, 30).rainFadeDb;
    const lowEl = computeIturRainFadeDb(28, 15, 30).rainFadeDb;
    expect(lowEl).toBeGreaterThan(highEl);
  });

  it("steps down ETSI DVB-S2X ACM MODCOD ladder cleanly into VL-SNR and LINK_OUTAGE", () => {
    const hi = selectDvbs2xModcod(24);
    expect(hi.modcod).toBe("256APSK 3/4");
    expect(hi.spectralEff).toBe(5.9);
    expect(hi.marginDb).toBeCloseTo(4.4, 5);

    const mid = selectDvbs2xModcod(11);
    expect(mid.modcod).toBe("16APSK 3/4");

    const vlsnr = selectDvbs2xModcod(-1.5);
    expect(vlsnr.modcod).toBe("QPSK 1/4 VL-SNR");

    const out = selectDvbs2xModcod(-6.0);
    expect(out.modcod).toBe("LINK_OUTAGE");
    expect(out.spectralEff).toBe(0);
    expect(out.marginDb).toBeLessThan(0);
  });

  it("matches exact Python 3.12 backend numerical parity for Ka-Band/Optical link budget", () => {
    const res = computeLinkBudget({
      altitudeKm: 550,
      elevationDeg: 35,
      carrierFreqGhz: 28,
      rainRateMmHr: 25,
      cloudCoverPct: 35,
      bandwidthMhz: 500,
      txEirpDbw: 44,
      rxGOverTDbK: 24,
      siteDiversityActive: false,
    });
    expect(res.slantRangeKm).toBeCloseTo(891.53, 2);
    expect(res.fsplDb).toBeCloseTo(180.39, 2);
    expect(res.rainFadeDb).toBeCloseTo(19.9, 2);
    expect(res.cN0DbHz).toBeCloseTo(93.71, 2);
    expect(res.esN0Db).toBeCloseTo(7.13, 2);
    expect(res.ebN0MarginDb).toBeCloseTo(1.63, 2);
    expect(res.activeModcod).toBe("8PSK 3/5");
    expect(res.kaThroughputMbps).toBeCloseTo(809.1, 1);
    expect(res.diversityKaThroughputMbps).toBeCloseTo(2681.8, 1);
  });

  it("proves 1-click Site Diversity Handover recovers >1.4 Gbps feeder throughput during 65 mm/hr monsoon", () => {
    const outage = computeLinkBudget({
      elevationDeg: 35,
      rainRateMmHr: 65,
      cloudCoverPct: 92,
      siteDiversityActive: false,
    });
    expect(outage.activeModcod).toBe("LINK_OUTAGE");
    expect(outage.kaThroughputMbps).toBe(0);
    expect(outage.linkStatus).toBe("RAIN_FADE_OUTAGE");
    expect(outage.recommendedBearer).toBe("SITE_DIVERSITY_REQUIRED");
    expect(outage.diversityGainMbps).toBeGreaterThan(1400);

    const restored = computeLinkBudget({
      elevationDeg: 35,
      rainRateMmHr: 65,
      cloudCoverPct: 92,
      siteDiversityActive: true,
    });
    expect(restored.kaThroughputMbps).toBeGreaterThan(1400);
    expect(restored.opticalThroughputMbps).toBe(10000);
    expect(restored.linkStatus).toBe("NOMINAL_HIGH_CAPACITY");
  });

  it("selects 1550 nm Optical FSO in clear sky and Ka-Band RF under heavy cloud cover", () => {
    const clear = computeLinkBudget({ elevationDeg: 35, rainRateMmHr: 0, cloudCoverPct: 5 });
    expect(clear.recommendedBearer).toBe("OPTICAL_1550NM");
    expect(clear.opticalThroughputMbps).toBe(10000);

    const cloudy = computeLinkBudget({ elevationDeg: 35, rainRateMmHr: 12, cloudCoverPct: 60 });
    expect(cloudy.opticalThroughputMbps).toBe(0);
    expect(cloudy.kaThroughputMbps).toBeGreaterThan(1400);
    expect(cloudy.recommendedBearer).toBe("KA_BAND_RF");
  });

  it("generates monotonic 11-point elevation sweep curve (10 deg to 90 deg)", () => {
    const res = computeLinkBudget({ elevationDeg: 35, rainRateMmHr: 25, cloudCoverPct: 35 });
    expect(res.elevationCurve).toHaveLength(11);
    expect(res.elevationCurve[0].elevationDeg).toBe(10);
    expect(res.elevationCurve[10].elevationDeg).toBe(90);
    for (let i = 0; i < res.elevationCurve.length - 1; i++) {
      expect(res.elevationCurve[i].slantRangeKm).toBeGreaterThan(res.elevationCurve[i + 1].slantRangeKm);
      expect(res.elevationCurve[i].fsplDb).toBeGreaterThan(res.elevationCurve[i + 1].fsplDb);
      expect(res.elevationCurve[i].kaDiversityThroughputMbps).toBeGreaterThanOrEqual(
        res.elevationCurve[i].kaThroughputMbps
      );
    }
  });

  it("scales Ka feeder throughput with channel bandwidth and receiver C/N0 linearly with EIRP", () => {
    const bw250 = computeLinkBudget({ bandwidthMhz: 250, rainRateMmHr: 0 });
    const bw1000 = computeLinkBudget({ bandwidthMhz: 1000, rainRateMmHr: 0 });
    expect(bw1000.kaThroughputMbps).toBeGreaterThan(bw250.kaThroughputMbps * 2.5);

    const low = computeLinkBudget({ txEirpDbw: 34, rainRateMmHr: 15 });
    const hi = computeLinkBudget({ txEirpDbw: 54, rainRateMmHr: 15 });
    expect(hi.cN0DbHz).toBeCloseTo(low.cN0DbHz + 20, 1);
    expect(hi.kaThroughputMbps).toBeGreaterThan(low.kaThroughputMbps);
  });

  it("demonstrates 14 GHz Ku-band superior rain-fade resilience over 28 GHz Ka-band in heavy rain", () => {
    const ku = computeLinkBudget({ carrierFreqGhz: 14, elevationDeg: 35, rainRateMmHr: 45 });
    const ka = computeLinkBudget({ carrierFreqGhz: 28, elevationDeg: 35, rainRateMmHr: 45 });
    expect(ku.rainFadeDb).toBeLessThan(ka.rainFadeDb / 2);
    expect(ku.kaThroughputMbps).toBeGreaterThan(ka.kaThroughputMbps);
  });

  it("blocks 1550 nm optical feeder under low-elevation overcast clouds (>50 dB attenuation)", () => {
    const clearLow = computeLinkBudget({ elevationDeg: 10, rainRateMmHr: 0, cloudCoverPct: 5 });
    const cloudLow = computeLinkBudget({ elevationDeg: 10, rainRateMmHr: 0, cloudCoverPct: 85 });
    expect(clearLow.opticalThroughputMbps).toBeGreaterThanOrEqual(5000);
    expect(cloudLow.opticalThroughputMbps).toBe(0);
    expect(cloudLow.opticalCloudAttenDb).toBeGreaterThan(50);
  });

  it("rejects out-of-range elevation, rain rate, frequency, and cloud cover inputs", () => {
    expect(() => computeLinkBudget({ elevationDeg: 4 })).toThrow();
    expect(() => computeLinkBudget({ rainRateMmHr: 95 })).toThrow();
    expect(() => computeLinkBudget({ carrierFreqGhz: 60 })).toThrow();
    expect(() => computeLinkBudget({ cloudCoverPct: 120 })).toThrow();
    expect(() => computeLinkBudget({ bandwidthMhz: 10 })).toThrow();
  });

  it("produces deterministic repeatable link budgets across identical inputs", () => {
    const a = computeLinkBudget({ elevationDeg: 25, rainRateMmHr: 32, cloudCoverPct: 50, carrierFreqGhz: 28 });
    const b = computeLinkBudget({ elevationDeg: 25, rainRateMmHr: 32, cloudCoverPct: 50, carrierFreqGhz: 28 });
    expect(a).toEqual(b);
  });

  it("enforces complete EN and VI i18n dictionary key parity with zero empty strings", () => {
    const enKeys = (Object.keys(COPY.EN) as Array<keyof MissionCopy>).sort();
    const viKeys = (Object.keys(COPY.VI) as Array<keyof MissionCopy>).sort();
    expect(viKeys).toEqual(enKeys);
    for (const key of enKeys) {
      expect(COPY.EN[key].trim().length).toBeGreaterThan(0);
      expect(COPY.VI[key].trim().length).toBeGreaterThan(0);
    }
  });

  it("enforces strict zero-emoji invariant across all EN and VI Mission Control UI strings", () => {
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
    for (const locale of ["EN", "VI"] as const) {
      for (const value of Object.values(COPY[locale])) {
        expect(emojiRe.test(value)).toBe(false);
      }
    }
  });
});
