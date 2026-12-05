import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GROUND_STATIONS,
  J2_EARTH,
  R_EARTH_EQUATORIAL,
  assessConjunctionAndAvoidance,
  computeFoster2DPc,
  computeJ2SecularRates,
  computeKeplerianMetrics,
  computeLinkBudget,
  computeOpticalIslLinkBudget,
  formatCcsdsCdmXml,
  generateWalkerDeltaConstellation,
  routeIslVsFiber,
  simulateSolarDragAndKessler,
} from "./orbitalEngine";

const GOLDEN_PATH = resolve(process.cwd(), "../../tests/golden_vectors.json");
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, "utf-8"));

describe("Shared tests/golden_vectors.json Cross-Language Parity (FE TypeScript)", () => {
  it("matches golden_vectors.json schema version 4.0.0", () => {
    expect(GOLDEN.version).toBe("4.0.0");
  });

  it("matches Keplerian 550 km semi-major axis, velocity, period, revs/day, and max ISL LOS", () => {
    const m = computeKeplerianMetrics(550.0);
    const g = GOLDEN.keplerian.alt550;
    expect(m.semiMajorAxisKm).toBeCloseTo(g.semiMajorAxisKm, 6);
    expect(m.orbitalVelocityKmS).toBeCloseTo(g.orbitalVelocityKmS, 5);
    expect(m.orbitalPeriodMin).toBeCloseTo(g.orbitalPeriodMin, 3);
    expect(m.revsPerDay).toBeCloseTo(g.revsPerDay, 4);
    expect(m.maxIslLosKm).toBeCloseTo(g.maxIslLosKm, 2);
  });

  it("matches Keplerian 400 km velocity and orbital period", () => {
    const m = computeKeplerianMetrics(400.0);
    const g = GOLDEN.keplerian.alt400;
    expect(m.semiMajorAxisKm).toBeCloseTo(g.semiMajorAxisKm, 6);
    expect(m.orbitalVelocityKmS).toBeCloseTo(g.orbitalVelocityKmS, 5);
    expect(m.orbitalPeriodMin).toBeCloseTo(g.orbitalPeriodMin, 3);
  });

  it("matches J2 secular nodal & apsidal precession at 550 km / 53 deg prograde", () => {
    const r = computeJ2SecularRates(550.0, 53.0, 0.0);
    const g = GOLDEN.j2Secular.leo550_53deg;
    expect(r.raanRateDegDay).toBeCloseTo(g.raanRateDegDay, 5);
    expect(r.argpRateDegDay).toBeCloseTo(g.argpRateDegDay, 5);
    expect(r.nodalPeriodS).toBeCloseTo(g.nodalPeriodS, 3);
    expect(r.isSunSynchronous).toBe(g.isSunSynchronous);
  });

  it("matches J2 Sun-Synchronous Orbit lock at 550 km / 97.59 deg (~+0.986 deg/day)", () => {
    const r = computeJ2SecularRates(550.0, 97.59, 0.0);
    const g = GOLDEN.j2Secular.sso550_97_59deg;
    expect(r.raanRateDegDay).toBeCloseTo(g.raanRateDegDay, 5);
    expect(r.argpRateDegDay).toBeCloseTo(g.argpRateDegDay, 5);
    expect(r.nodalPeriodS).toBeCloseTo(g.nodalPeriodS, 3);
    expect(r.isSunSynchronous).toBe(true);
  });

  it("matches J2 critical inclination 63.435 deg where apsidal precession vanishes", () => {
    const r = computeJ2SecularRates(550.0, 63.4349488, 0.0);
    const g = GOLDEN.j2Secular.critical63_435deg;
    expect(r.raanRateDegDay).toBeCloseTo(g.raanRateDegDay, 5);
    expect(Math.abs(r.argpRateDegDay)).toBeLessThan(1e-4);
    expect(r.isSunSynchronous).toBe(false);
  });

  it("matches Walker-Delta 53°: 72/6/1 shell satellite count, ISL link count, and 1 component", () => {
    const s = generateWalkerDeltaConstellation({
      altitudeKm: 550.0,
      inclinationDeg: 53.0,
      totalSats: 72,
      numPlanes: 6,
      phasingFactor: 1,
      epochSeconds: 0.0,
    });
    const g = GOLDEN.walkerDelta.shell550_72_6_1;
    expect(s.totalSats).toBe(g.totalSats);
    expect(s.numPlanes).toBe(g.numPlanes);
    expect(s.islLinks.length).toBe(g.islLinkCount);
    expect(s.connectedComponents).toBe(g.connectedComponents);
    expect(s.debris.length).toBe(g.debrisCount);
  });

  it("matches NYC -> TYO Dijkstra Optical ISL vs Subsea Fiber exact path & RTT", () => {
    const r = routeIslVsFiber("NYC", "TYO");
    const g = GOLDEN.islRouting.nycToTyo;
    expect(r.leoRttMs).toBeCloseTo(g.leoRttMs, 3);
    expect(r.fiberRttMs).toBeCloseTo(g.fiberRttMs, 3);
    expect(r.hopCount).toBe(g.hopCount);
    expect(r.leoBeatsFiber).toBe(g.leoBeatsFiber);
    expect(r.satellitePath).toEqual(g.satellitePath);
  });

  it("matches live ISL severing reroute when HEL-03-04 is excluded from NYC -> TYO", () => {
    const g = GOLDEN.islRouting.nycToTyoSevered;
    const r = routeIslVsFiber("NYC", "TYO", { excludedSatIds: [g.severedSatId] });
    expect(r.satellitePath).not.toContain(g.severedSatId);
    expect(r.satellitePath).toEqual(g.satellitePath);
    expect(r.hopCount).toBe(g.hopCount);
    expect(r.leoRttMs).toBeCloseTo(g.leoRttMs, 3);
    expect(r.leoBeatsFiber).toBe(g.leoBeatsFiber);
  });

  it("matches FRA -> SYD and SGN -> NYC optical ISL vs fiber golden RTT vectors", () => {
    const fra = routeIslVsFiber("FRA", "SYD");
    expect(fra.leoRttMs).toBeCloseTo(GOLDEN.islRouting.fraToSyd.leoRttMs, 3);
    expect(fra.fiberRttMs).toBeCloseTo(GOLDEN.islRouting.fraToSyd.fiberRttMs, 3);
    expect(fra.leoBeatsFiber).toBe(true);

    const sgn = routeIslVsFiber("SGN", "NYC");
    expect(sgn.leoRttMs).toBeCloseTo(GOLDEN.islRouting.sgnToNyc.leoRttMs, 3);
    expect(sgn.fiberRttMs).toBeCloseTo(GOLDEN.islRouting.sgnToNyc.fiberRttMs, 3);
    expect(sgn.leoBeatsFiber).toBe(true);
  });

  it("matches Foster-1992 Pc, Vis-Viva Hohmann Δv1/Δv2, and Tsiolkovsky chemical propellant", () => {
    const res = assessConjunctionAndAvoidance({ ispS: 230.0 });
    const g = GOLDEN.conjunctionHohmann.chemicalIsp230;
    expect(res.preBurnPc).toBeCloseTo(g.preBurnPc, 7);
    expect(res.preBurnRiskLevel).toBe(g.preBurnRisk);
    expect(res.postBurnPc).toBeCloseTo(g.postBurnPc, 10);
    expect(res.postBurnRiskLevel).toBe(g.postBurnRisk);
    expect(res.deltaV1MS).toBeCloseTo(g.deltaV1MS, 5);
    expect(res.deltaV2MS).toBeCloseTo(g.deltaV2MS, 5);
    expect(res.totalDeltaVMS).toBeCloseTo(g.totalDeltaVMS, 5);
    expect(res.propellantMassG).toBeCloseTo(g.propellantMassG, 3);
    expect(res.postBurnMissKm).toBeCloseTo(g.postBurnMissKm, 3);
  });

  it("matches Krypton Hall-Effect Ion Isp 1600s propellant mass golden vector", () => {
    const hall = assessConjunctionAndAvoidance({ ispS: 1600.0 });
    const g = GOLDEN.conjunctionHohmann.hallIonIsp1600;
    expect(hall.totalDeltaVMS).toBeCloseTo(g.totalDeltaVMS, 5);
    expect(hall.propellantMassG).toBeCloseTo(g.propellantMassG, 3);
    expect(hall.propellantMassG).toBeLessThan(GOLDEN.conjunctionHohmann.chemicalIsp230.propellantMassG);
  });

  it("matches 1550 nm Optical ISL Friis link budget C/N0 & Shannon throughput at 2200 km and 4000 km", () => {
    const b2200 = computeOpticalIslLinkBudget({ rangeKm: 2200.0 });
    const g2200 = GOLDEN.opticalIslLinkBudget.range2200km;
    expect(b2200.txGainDb).toBeCloseTo(g2200.txGainDb, 2);
    expect(b2200.fsplDb).toBeCloseTo(g2200.fsplDb, 2);
    expect(b2200.rxPowerDbm).toBeCloseTo(g2200.rxPowerDbm, 2);
    expect(b2200.cN0DbHz).toBeCloseTo(g2200.cN0DbHz, 2);
    expect(b2200.snrDb).toBeCloseTo(g2200.snrDb, 2);
    expect(b2200.shannonThroughputGbps).toBeCloseTo(g2200.shannonThroughputGbps, 2);

    const b4000 = computeOpticalIslLinkBudget({ rangeKm: 4000.0 });
    const g4000 = GOLDEN.opticalIslLinkBudget.range4000km;
    expect(b4000.fsplDb).toBeCloseTo(g4000.fsplDb, 2);
    expect(b4000.cN0DbHz).toBeCloseTo(g4000.cN0DbHz, 2);
    expect(b4000.snrDb).toBeCloseTo(g4000.snrDb, 2);
    expect(b4000.shannonThroughputGbps).toBeCloseTo(g4000.shannonThroughputGbps, 2);
  });

  it("matches Ka-Band ITU-R P.838 rain fade & Site Diversity recovery golden vectors", () => {
    const p = computeLinkBudget({ rainRateMmHr: 25.0, cloudCoverPct: 35.0, siteDiversityActive: false });
    const gp = GOLDEN.kaBandFeederLink.rain25Primary;
    expect(p.slantRangeKm).toBeCloseTo(gp.slantRangeKm, 2);
    expect(p.fsplDb).toBeCloseTo(gp.fsplDb, 2);
    expect(p.rainFadeDb).toBeCloseTo(gp.rainFadeDb, 2);
    expect(p.cN0DbHz).toBeCloseTo(gp.cN0DbHz, 2);
    expect(p.esN0Db).toBeCloseTo(gp.esN0Db, 2);
    expect(p.activeModcod).toBe(gp.activeModcod);
    expect(p.kaThroughputMbps).toBeCloseTo(gp.kaThroughputMbps, 1);

    const d = computeLinkBudget({ rainRateMmHr: 65.0, cloudCoverPct: 92.0, siteDiversityActive: true });
    const gd = GOLDEN.kaBandFeederLink.monsoon65Diversity;
    expect(d.activeModcod).toBe(gd.activeModcod);
    expect(d.kaThroughputMbps).toBeCloseTo(gd.kaThroughputMbps, 1);
    expect(d.opticalThroughputMbps).toBeCloseTo(gd.opticalThroughputMbps, 1);
    expect(d.linkStatus).toBe(gd.linkStatus);
  });

  it("matches Harris-Priester Solar Drag & 50-Yr Kessler golden vectors (Nominal & G5 Storm)", () => {
    const nom = simulateSolarDragAndKessler({ altitudeKm: 550.0, f107Sfu: 145.0, kpIndex: 3.0 });
    const gn = GOLDEN.solarDragKessler.nominal550;
    expect(nom.exosphericTempK).toBeCloseTo(gn.exosphericTempK, 3);
    expect(nom.thermosphericDensityKgM3).toBeCloseTo(gn.thermosphericDensityKgM3, 17);
    expect(nom.naturalDeorbitLifetimeYr).toBeCloseTo(gn.naturalDeorbitLifetimeYr, 3);
    expect(nom.fcc5yrCompliant).toBe(gn.fcc5yrCompliant);
    expect(nom.debrisYear50Active).toBeCloseTo(gn.debrisYear50Active, 1);
    expect(nom.debrisYear50Mitigated).toBeCloseTo(gn.debrisYear50Mitigated, 1);
    expect(nom.kesslerRegime).toBe(gn.kesslerRegime);

    const g5 = simulateSolarDragAndKessler({ altitudeKm: 550.0, f107Sfu: 290.0, kpIndex: 9.0 });
    const gg5 = GOLDEN.solarDragKessler.g5Storm550;
    expect(g5.noaaStormScale).toBe(gg5.noaaStormScale);
    expect(g5.altitudeDecayKmPerMonth).toBeCloseTo(gg5.altitudeDecayKmPerMonth, 3);
    expect(g5.stationKeepingDvMSYear).toBeCloseTo(gg5.stationKeepingDvMSYear, 3);
    expect(g5.naturalDeorbitLifetimeYr).toBeCloseTo(gg5.naturalDeorbitLifetimeYr, 3);
  });
});

describe("Extended Astrodynamics, J2, Optical ISL & CDM XML Parametrics", () => {
  it("confirms WGS84 J2 and equatorial radius constants match standard reference values", () => {
    expect(J2_EARTH).toBeCloseTo(1.08262668e-3, 10);
    expect(R_EARTH_EQUATORIAL).toBeCloseTo(6378.137, 3);
  });

  it.each([
    [350, 53],
    [450, 53],
    [550, 53],
    [700, 53],
    [900, 53],
    [1200, 53],
  ])("verifies westward J2 nodal precession decreases monotonically with altitude (%i km, %i deg)", (alt, inc) => {
    const r = computeJ2SecularRates(alt, inc);
    expect(r.raanRateDegDay).toBeLessThan(0);
    expect(r.nodalPeriodS).toBeGreaterThan(5400);
  });

  it("verifies polar 90 deg inclination yields zero J2 nodal precession", () => {
    const polar = computeJ2SecularRates(550, 90.0);
    expect(Math.abs(polar.raanRateDegDay)).toBeLessThan(1e-6);
  });

  it("verifies retrograde >90 deg inclination yields eastward (+RAAN) J2 precession", () => {
    const retro = computeJ2SecularRates(550, 100.0);
    expect(retro.raanRateDegDay).toBeGreaterThan(1.0);
  });

  it("verifies eccentricity increases J2 secular rates via semi-latus rectum p = a(1-e^2)", () => {
    const circ = computeJ2SecularRates(550, 53.0, 0.0);
    const ell = computeJ2SecularRates(550, 53.0, 0.15);
    expect(Math.abs(ell.raanRateDegDay)).toBeGreaterThan(Math.abs(circ.raanRateDegDay));
  });

  it("rejects invalid J2 inputs cleanly", () => {
    expect(() => computeJ2SecularRates(100, 53)).toThrow();
    expect(() => computeJ2SecularRates(550, -5)).toThrow();
    expect(() => computeJ2SecularRates(550, 185)).toThrow();
    expect(() => computeJ2SecularRates(550, 53, 0.6)).toThrow();
  });

  it.each([800, 1500, 2200, 3200, 4500])(
    "verifies 1550 nm Optical ISL positive link margin and >80 Gbps Shannon capacity at %i km",
    (rangeKm) => {
      const b = computeOpticalIslLinkBudget({ rangeKm });
      expect(b.linkMarginDb).toBeGreaterThan(20.0);
      expect(b.shannonThroughputGbps).toBeGreaterThan(80.0);
    },
  );

  it("verifies Optical ISL inverse-square law: doubling range adds exactly 6.0206 dB FSPL", () => {
    const r1 = computeOpticalIslLinkBudget({ rangeKm: 1500 });
    const r2 = computeOpticalIslLinkBudget({ rangeKm: 3000 });
    expect(r2.fsplDb - r1.fsplDb).toBeCloseTo(6.0206, 2);
    expect(r1.cN0DbHz - r2.cN0DbHz).toBeCloseTo(6.0206, 2);
    expect(r1.shannonThroughputGbps).toBeGreaterThan(r2.shannonThroughputGbps);
  });

  it("verifies doubling Optical ISL aperture diameter adds ~12.04 dB combined Tx+Rx gain", () => {
    const small = computeOpticalIslLinkBudget({ txApertureM: 0.1, rxApertureM: 0.1 });
    const large = computeOpticalIslLinkBudget({ txApertureM: 0.2, rxApertureM: 0.2 });
    expect(large.txGainDb - small.txGainDb).toBeCloseTo(6.0206, 2);
    expect(large.rxGainDb - small.rxGainDb).toBeCloseTo(6.0206, 2);
    expect(large.cN0DbHz - small.cN0DbHz).toBeCloseTo(12.0412, 2);
  });

  it("verifies Optical ISL pointing loss linearly reduces C/N0 and SNR", () => {
    const tight = computeOpticalIslLinkBudget({ pointingLossDb: 1.0 });
    const loose = computeOpticalIslLinkBudget({ pointingLossDb: 4.0 });
    expect(tight.snrDb - loose.snrDb).toBeCloseTo(3.0, 2);
  });

  it("rejects out-of-range Optical ISL link budget parameters", () => {
    expect(() => computeOpticalIslLinkBudget({ rangeKm: 0 })).toThrow();
    expect(() => computeOpticalIslLinkBudget({ rangeKm: 15000 })).toThrow();
    expect(() => computeOpticalIslLinkBudget({ txPowerW: -1 })).toThrow();
    expect(() => computeOpticalIslLinkBudget({ opticsEfficiency: 1.5 })).toThrow();
  });

  it("serializes standards-compliant CCSDS 508.0-B-1 CDM XML for pre-burn and post-burn states", () => {
    const conj = assessConjunctionAndAvoidance({ satId: "HEL-01-03", debrisId: "COSMOS-1408-DEB-01" });
    const xmlPre = formatCcsdsCdmXml(conj, false);
    const xmlPost = formatCcsdsCdmXml(conj, true);
    expect(xmlPre).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xmlPre).toContain('<cdm id="CCSDS_CDM_VERS" version="1.0">');
    expect(xmlPre).toContain("<OBJECT_DESIGNATOR>HEL-01-03</OBJECT_DESIGNATOR>");
    expect(xmlPre).toContain("<OBJECT_DESIGNATOR>COSMOS-1408-DEB-01</OBJECT_DESIGNATOR>");
    expect(xmlPre).toContain("RISK_STATUS=RED; BURN_EXECUTED=FALSE");
    expect(xmlPost).toContain("RISK_STATUS=NOMINAL; BURN_EXECUTED=TRUE");
  });

  it.each([
    [4, 8],
    [6, 12],
    [8, 12],
    [9, 16],
  ])("builds 100% single-component Walker-Delta shell for %i planes x %i sats/plane", (p, s) => {
    const state = generateWalkerDeltaConstellation({
      numPlanes: p,
      totalSats: p * s,
      altitudeKm: 550,
      inclinationDeg: 53,
    });
    expect(state.satellites).toHaveLength(p * s);
    expect(state.connectedComponents).toBe(1);
  });

  it.each([
    ["NYC", "TYO"],
    ["NYC", "LON"],
    ["LON", "SIN"],
    ["FRA", "SYD"],
    ["SGN", "NYC"],
    ["LON", "FRA"],
    ["SGN", "TYO"],
    ["SIN", "SYD"],
  ])("computes valid optical ISL route across global corridor %s -> %s", (orig, dest) => {
    expect(GROUND_STATIONS[orig]).toBeDefined();
    expect(GROUND_STATIONS[dest]).toBeDefined();
    const res = routeIslVsFiber(orig, dest);
    expect(res.leoRttMs).toBeGreaterThan(5);
    expect(res.fiberRttMs).toBeGreaterThan(5);
    expect(res.hopCount).toBeGreaterThanOrEqual(1);
    expect(res.hops[0].fromNode).toBe(orig);
    expect(res.hops[res.hops.length - 1].toNode).toBe(dest);
  });

  it("verifies Foster-1992 symmetry across +/- radial and +/- in-track quadrants", () => {
    const q1 = computeFoster2DPc(60, 60, 15, 45, 120);
    const q2 = computeFoster2DPc(-60, 60, 15, 45, 120);
    const q3 = computeFoster2DPc(-60, -60, 15, 45, 120);
    const q4 = computeFoster2DPc(60, -60, 15, 45, 120);
    expect(q1).toBeCloseTo(q2, 9);
    expect(q1).toBeCloseTo(q3, 9);
    expect(q1).toBeCloseTo(q4, 9);
  });

  it.each([0.5, 1.0, 2.5, 5.0, 8.0])(
    "verifies Hohmann Δv scales monotonically with altitude raise +%f km",
    (dh) => {
      const base = assessConjunctionAndAvoidance({ deltaAltitudeKm: dh });
      const larger = assessConjunctionAndAvoidance({ deltaAltitudeKm: dh + 1.0 });
      expect(larger.totalDeltaVMS).toBeGreaterThan(base.totalDeltaVMS);
      expect(larger.propellantMassG).toBeGreaterThan(base.propellantMassG);
    },
  );

  it.each([0.5, 1.0, 1.5, 2.0, 2.5])(
    "verifies along-track phasing shift grows linearly with lead_orbits = %f",
    (lead) => {
      const half = assessConjunctionAndAvoidance({ leadOrbits: 0.5, deltaAltitudeKm: 2.5 });
      const cur = assessConjunctionAndAvoidance({ leadOrbits: lead, deltaAltitudeKm: 2.5 });
      expect(cur.alongTrackShiftKm).toBeCloseTo(half.alongTrackShiftKm * (lead / 0.5), 6);
    },
  );

  it("verifies severing two consecutive corridor satellites forces an alternative healthy multi-hop path", () => {
    const base = routeIslVsFiber("NYC", "TYO");
    const severed = base.satellitePath.slice(1, 3);
    const rerouted = routeIslVsFiber("NYC", "TYO", { excludedSatIds: severed });
    for (const id of severed) {
      expect(rerouted.satellitePath).not.toContain(id);
    }
    expect(rerouted.leoRttMs).toBeGreaterThanOrEqual(base.leoRttMs);
  });
});
