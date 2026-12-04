import React, { useEffect, useMemo, useState } from "react";
import {
  DEBRIS_CATALOG,
  STATION_LIST,
  assessConjunctionAndAvoidance,
  buildMissionRiskDossier,
  generateWalkerDeltaConstellation,
  routeIslVsFiber,
  simulateSolarDragAndKessler,
} from "./engines/orbitalEngine";
import { CameraMode, OrbitalScene3D } from "./components/OrbitalScene3D";
import { LatencyComparisonChart } from "./components/LatencyComparisonChart";
import { BPlaneConjunctionPlot } from "./components/BPlaneConjunctionPlot";
import { TelemetryExportPanel } from "./components/TelemetryExportPanel";
import { SolarStormKesslerLab } from "./components/SolarStormKesslerLab";
import { COPY, Locale } from "./i18n";

type WorkbenchTab = "ROUTING" | "CONJUNCTION" | "TELEMETRY" | "SOLAR_STORM";

interface ThreatPreset {
  id: string;
  label: string;
  satId: string;
  debrisId: string;
  missRadialM: number;
  missIntrackM: number;
  hardBodyRadiusM: number;
  relativeVelocityKmS: number;
  deltaAltitudeKm: number;
}

const THREAT_PRESETS: ThreatPreset[] = [
  {
    id: "cosmos",
    label: "COSMOS-1408 ASAT CRITICAL",
    satId: "HEL-01-03",
    debrisId: "COSMOS-1408-DEB-01",
    missRadialM: 60,
    missIntrackM: 60,
    hardBodyRadiusM: 15,
    relativeVelocityKmS: 11.4,
    deltaAltitudeKm: 2.5,
  },
  {
    id: "fengyun",
    label: "FENGYUN-1C RETROGRADE",
    satId: "HEL-02-05",
    debrisId: "FENGYUN-1C-DEB-07",
    missRadialM: 38,
    missIntrackM: 52,
    hardBodyRadiusM: 18,
    relativeVelocityKmS: 14.2,
    deltaAltitudeKm: 3.5,
  },
  {
    id: "iridium",
    label: "IRIDIUM-33 NEAR-MISS",
    satId: "HEL-03-04",
    debrisId: "IRIDIUM-33-DEB-14",
    missRadialM: 95,
    missIntrackM: 110,
    hardBodyRadiusM: 14,
    relativeVelocityKmS: 11.8,
    deltaAltitudeKm: 2.0,
  },
  {
    id: "amber",
    label: "AMBER SCREENING PASS",
    satId: "HEL-01-06",
    debrisId: "SL-16-RB-FRAG-03",
    missRadialM: 155,
    missIntrackM: 185,
    hardBodyRadiusM: 12,
    relativeVelocityKmS: 9.6,
    deltaAltitudeKm: 1.5,
  },
];

const CORRIDOR_PRESETS: Array<{ label: string; origin: string; dest: string }> = [
  { label: "NYC -> TYO", origin: "NYC", dest: "TYO" },
  { label: "FRA -> SYD", origin: "FRA", dest: "SYD" },
  { label: "SGN -> NYC", origin: "SGN", dest: "NYC" },
  { label: "LON -> SIN", origin: "LON", dest: "SIN" },
  { label: "NYC -> LON", origin: "NYC", dest: "LON" },
  { label: "LON -> FRA", origin: "LON", dest: "FRA" },
];

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>("EN");
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("ROUTING");
  const t = COPY[locale];

  // Walker-Delta Constellation Parameters
  const [altitudeKm, setAltitudeKm] = useState<number>(550);
  const [inclinationDeg, setInclinationDeg] = useState<number>(53);
  const [numPlanes, setNumPlanes] = useState<number>(6);
  const [satsPerPlane, setSatsPerPlane] = useState<number>(12);
  const [epochSeconds, setEpochSeconds] = useState<number>(0);
  const [timeWarp, setTimeWarp] = useState<number>(30);

  // Optical ISL Routing Parameters
  const [originId, setOriginId] = useState<string>("NYC");
  const [destinationId, setDestinationId] = useState<string>("TYO");

  // 3D Viewport HUD State
  const [cameraMode, setCameraMode] = useState<CameraMode>("ORBIT");
  const [showIslMesh, setShowIslMesh] = useState<boolean>(true);
  const [showDebrisShell, setShowDebrisShell] = useState<boolean>(true);

  // Kessler Debris Conjunction & Burn Lab State
  const [targetSatId, setTargetSatId] = useState<string>("HEL-01-03");
  const [debrisId, setDebrisId] = useState<string>("COSMOS-1408-DEB-01");
  const [missRadialM, setMissRadialM] = useState<number>(60);
  const [missIntrackM, setMissIntrackM] = useState<number>(60);
  const [hardBodyRadiusM, setHardBodyRadiusM] = useState<number>(15);
  const [relativeVelocityKmS, setRelativeVelocityKmS] = useState<number>(11.4);
  const [deltaAltitudeKm, setDeltaAltitudeKm] = useState<number>(2.5);
  const [leadOrbits, setLeadOrbits] = useState<number>(0.5);
  const [wetMassKg, setWetMassKg] = useState<number>(260);
  const [ispS, setIspS] = useState<number>(230);
  const [burnExecuted, setBurnExecuted] = useState<boolean>(false);

  // Tab 04: Geomagnetic Solar Storm & 50-Yr Kessler Cascade Lab State
  const [f107Sfu, setF107Sfu] = useState<number>(145);
  const [kpIndex, setKpIndex] = useState<number>(3.0);
  const [ballisticCoeff, setBallisticCoeff] = useState<number>(45);
  const [pmdRate, setPmdRate] = useState<number>(0.9);
  const [initialDebrisCount, setInitialDebrisCount] = useState<number>(2400);
  const [launchCadence, setLaunchCadence] = useState<number>(120);

  const totalSats = numPlanes * satsPerPlane;

  useEffect(() => {
    if (timeWarp === 0) return;
    let lastTs = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dtSec = (now - lastTs) / 1000;
      lastTs = now;
      setEpochSeconds((prev) => (prev + dtSec * timeWarp) % 86400);
    }, 66);
    return () => window.clearInterval(timer);
  }, [timeWarp]);

  const safeTargetSatId = useMemo(() => {
    const pMatch = targetSatId.match(/^HEL-(\d+)-(\d+)$/);
    if (pMatch) {
      const p = Number(pMatch[1]);
      const s = Number(pMatch[2]);
      if (p >= 1 && p <= numPlanes && s >= 1 && s <= satsPerPlane) {
        return targetSatId;
      }
    }
    return "HEL-01-01";
  }, [targetSatId, numPlanes, satsPerPlane]);

  const constellationConfig = useMemo(
    () => ({
      altitudeKm,
      inclinationDeg,
      totalSats,
      numPlanes,
      phasingFactor: 1,
      epochSeconds,
      maneuveredSatId: burnExecuted ? safeTargetSatId : null,
      maneuverDeltaAltKm: burnExecuted ? deltaAltitudeKm : 0,
    }),
    [
      altitudeKm,
      inclinationDeg,
      totalSats,
      numPlanes,
      epochSeconds,
      burnExecuted,
      safeTargetSatId,
      deltaAltitudeKm,
    ]
  );

  const constellation = useMemo(
    () => generateWalkerDeltaConstellation(constellationConfig),
    [constellationConfig]
  );

  const routing = useMemo(
    () => routeIslVsFiber(originId, destinationId, constellationConfig),
    [originId, destinationId, constellationConfig]
  );

  const assessment = useMemo(
    () =>
      assessConjunctionAndAvoidance({
        satId: safeTargetSatId,
        debrisId,
        altitudeKm,
        missRadialM,
        missIntrackM,
        hardBodyRadiusM,
        sigmaRadialM: 45.0,
        sigmaIntrackM: 120.0,
        relativeVelocityKmS,
        deltaAltitudeKm,
        leadOrbits,
        wetMassKg,
        ispS,
      }),
    [
      safeTargetSatId,
      debrisId,
      altitudeKm,
      missRadialM,
      missIntrackM,
      hardBodyRadiusM,
      relativeVelocityKmS,
      deltaAltitudeKm,
      leadOrbits,
      wetMassKg,
      ispS,
    ]
  );

  const solarKessler = useMemo(
    () =>
      simulateSolarDragAndKessler({
        altitudeKm,
        f107Sfu,
        kpIndex,
        ballisticCoeffKgM2: ballisticCoeff,
        wetMassKg,
        ispS,
        initialDebrisCount,
        activeSatellites: totalSats,
        postMissionDisposalRate: pmdRate,
        launchCadencePerYear: launchCadence,
      }),
    [
      altitudeKm,
      f107Sfu,
      kpIndex,
      ballisticCoeff,
      wetMassKg,
      ispS,
      initialDebrisCount,
      totalSats,
      pmdRate,
      launchCadence,
    ]
  );

  const missionDossier = useMemo(
    () => buildMissionRiskDossier(constellation, routing, assessment, burnExecuted, solarKessler),
    [constellation, routing, assessment, burnExecuted, solarKessler]
  );

  const activeRisk = burnExecuted ? assessment.postBurnRiskLevel : assessment.preBurnRiskLevel;
  const activePc = burnExecuted ? assessment.postBurnPc : assessment.preBurnPc;

  const applyThreatPreset = (preset: ThreatPreset) => {
    setTargetSatId(preset.satId);
    setDebrisId(preset.debrisId);
    setMissRadialM(preset.missRadialM);
    setMissIntrackM(preset.missIntrackM);
    setHardBodyRadiusM(preset.hardBodyRadiusM);
    setRelativeVelocityKmS(preset.relativeVelocityKmS);
    setDeltaAltitudeKm(preset.deltaAltitudeKm);
    setBurnExecuted(false);
    setCameraMode("CONJUNCTION");
  };

  const handleExecuteAvoidanceBurn = () => {
    setBurnExecuted(true);
    setCameraMode("CONJUNCTION");
  };

  const handleResetConjunction = () => {
    setBurnExecuted(false);
  };

  const handleOriginChange = (nextOrigin: string) => {
    if (nextOrigin === destinationId) {
      setDestinationId(originId);
    }
    setOriginId(nextOrigin);
  };

  const handleDestChange = (nextDest: string) => {
    if (nextDest === originId) {
      setOriginId(destinationId);
    }
    setDestinationId(nextDest);
  };

  const handleSelectSatFrom3D = (satId: string) => {
    setTargetSatId(satId);
    setBurnExecuted(false);
  };

  const statusText = burnExecuted
    ? t.statusCamNominal
    : activeRisk === "RED"
      ? t.statusConjunctionRed
      : activeRisk === "AMBER"
        ? t.statusConjunctionAmber
        : t.statusOrbitNominal;

  return (
    <div className="app-shell">
      {/* Top Mission Control Telemetry Header (2-Tier Balanced Architecture) */}
      <header className="mission-header">
        <div className="header-top-row">
          <div className="brand-block">
            <span className="brand-kicker">{t.brandKicker}</span>
            <h1 className="brand-title">{t.brandTitle}</h1>
            <span className="brand-sub">{t.brandSub}</span>
          </div>

          <div className="header-actions-right">
            <div className="lang-toggle" role="group" aria-label="Language Toggle">
              <button
                type="button"
                className={`lang-btn ${locale === "EN" ? "active" : ""}`}
                onClick={() => setLocale("EN")}
              >
                EN
              </button>
              <button
                type="button"
                className={`lang-btn ${locale === "VI" ? "active" : ""}`}
                onClick={() => setLocale("VI")}
              >
                VI
              </button>
            </div>

            <div
              className={`status-pill ${
                activeRisk === "RED" ? "red" : activeRisk === "AMBER" ? "amber" : "nominal"
              }`}
            >
              <span className="status-dot" />
              {statusText}
            </div>
          </div>
        </div>

        {/* Symmetrical 5-Column KPI Telemetry Strip */}
        <div className="header-telemetry-grid">
          <div className="kpi-chip">
            <span className="kpi-chip-label">{t.kpiVelocity}</span>
            <span className="kpi-chip-value ice">
              {constellation.keplerian.orbitalVelocityKmS.toFixed(3)} KM/S
            </span>
          </div>
          <div className="kpi-chip">
            <span className="kpi-chip-label">{t.kpiPeriod}</span>
            <span className="kpi-chip-value">
              {constellation.keplerian.orbitalPeriodMin.toFixed(2)} MIN
            </span>
          </div>
          <div className="kpi-chip">
            <span className="kpi-chip-label">
              {originId}-{destinationId} {t.kpiLaserRtt}
            </span>
            <span className={`kpi-chip-value ${routing.leoBeatsFiber ? "emerald" : "gold"}`}>
              {routing.leoRttMs.toFixed(1)} MS
            </span>
          </div>
          <div className="kpi-chip">
            <span className="kpi-chip-label">{t.kpiConjunctionPc}</span>
            <span
              className={`kpi-chip-value ${
                activeRisk === "RED" ? "coral" : activeRisk === "AMBER" ? "gold" : "emerald"
              }`}
            >
              {activePc < 1e-12 ? "< 1.0e-12" : activePc.toExponential(2)}
            </span>
          </div>
          <div className="kpi-chip kpi-chip-wide-mobile">
            <span className="kpi-chip-label">{t.kpiSpaceWeather}</span>
            <span
              className={`kpi-chip-value ${
                kpIndex >= 7
                  ? "coral"
                  : !solarKessler.fcc5yrCompliant
                    ? "gold"
                    : "emerald"
              }`}
            >
              {solarKessler.noaaStormScale.split("_")[0]} ·{" "}
              {solarKessler.fcc5yrCompliant ? "FCC PASS" : "FCC >5YR"}
            </span>
          </div>
        </div>
      </header>

      {/* 4 Workbench Navigation Tabs */}
      <nav className="tab-bar" aria-label="Mission Control Workbenches">
        <button
          type="button"
          className={`tab-btn ${activeTab === "ROUTING" ? "active" : ""}`}
          onClick={() => setActiveTab("ROUTING")}
        >
          {t.tab01}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "CONJUNCTION" ? "active" : ""}`}
          onClick={() => setActiveTab("CONJUNCTION")}
        >
          {t.tab02}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "TELEMETRY" ? "active" : ""}`}
          onClick={() => setActiveTab("TELEMETRY")}
        >
          {t.tab03}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "SOLAR_STORM" ? "active" : ""}`}
          onClick={() => setActiveTab("SOLAR_STORM")}
        >
          {t.tab04}
        </button>
      </nav>

      {/* Main Split Mission Stage: Interactive 3D Viewport + Active Workbench Controls */}
      <main className="stage-grid">
        <OrbitalScene3D
          t={t}
          constellation={constellation}
          routing={routing}
          originId={originId}
          destinationId={destinationId}
          targetSatId={safeTargetSatId}
          onSelectTargetSat={handleSelectSatFrom3D}
          conjunctionRisk={activeRisk}
          burnExecuted={burnExecuted}
          kpIndex={kpIndex}
          cameraMode={cameraMode}
          onCameraModeChange={setCameraMode}
          showIslMesh={showIslMesh}
          onToggleIslMesh={() => setShowIslMesh((v) => !v)}
          showDebrisShell={showDebrisShell}
          onToggleDebrisShell={() => setShowDebrisShell((v) => !v)}
          timeWarp={timeWarp}
          onTimeWarpChange={setTimeWarp}
        />

        {/* Right Workbench Panel */}
        <section aria-label="Active Mission Workbench">
          {activeTab === "ROUTING" && (
            <div className="panel">
              <div className="panel-header">
                <span className="panel-title">{t.tab01Header}</span>
                <span className="panel-subtitle">
                  {constellation.islLinks.length} {t.activeLaserLinks}
                </span>
              </div>
              <div className="panel-body">
                {/* Quick Corridor Presets */}
                <div className="field">
                  <div className="field-label">
                    <span>{t.corridorPresets}</span>
                    <span className="field-value">
                      {originId} &lt;-&gt; {destinationId}
                    </span>
                  </div>
                  <div className="preset-row">
                    {CORRIDOR_PRESETS.map((p) => {
                      const active = p.origin === originId && p.dest === destinationId;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          className={`preset-btn ${active ? "active" : ""}`}
                          onClick={() => {
                            setOriginId(p.origin);
                            setDestinationId(p.dest);
                          }}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Station Selectors */}
                <div className="control-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="origin-select">
                      <span>{t.originGateway}</span>
                      <span className="field-value">{originId}</span>
                    </label>
                    <select
                      id="origin-select"
                      className="select-input"
                      value={originId}
                      onChange={(e) => handleOriginChange(e.target.value)}
                    >
                      {STATION_LIST.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.id} — {st.name} ({st.country})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="dest-select">
                      <span>{t.destGateway}</span>
                      <span className="field-value">{destinationId}</span>
                    </label>
                    <select
                      id="dest-select"
                      className="select-input"
                      value={destinationId}
                      onChange={(e) => handleDestChange(e.target.value)}
                    >
                      {STATION_LIST.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.id} — {st.name} ({st.country})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Walker-Delta Shell Parameters */}
                <div className="control-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="alt-range">
                      <span>{t.shellAltitude}</span>
                      <span className="field-value">{altitudeKm} KM</span>
                    </label>
                    <input
                      id="alt-range"
                      type="range"
                      className="range-input"
                      min={400}
                      max={1200}
                      step={25}
                      value={altitudeKm}
                      onChange={(e) => setAltitudeKm(Number(e.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="inc-range">
                      <span>{t.inclination}</span>
                      <span className="field-value">{inclinationDeg} DEG</span>
                    </label>
                    <input
                      id="inc-range"
                      type="range"
                      className="range-input"
                      min={35}
                      max={98}
                      step={1}
                      value={inclinationDeg}
                      onChange={(e) => setInclinationDeg(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className="control-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="planes-select">
                      <span>{t.orbitalPlanes}</span>
                      <span className="field-value">
                        {numPlanes} {t.planesUnit}
                      </span>
                    </label>
                    <select
                      id="planes-select"
                      className="select-input"
                      value={numPlanes}
                      onChange={(e) => setNumPlanes(Number(e.target.value))}
                    >
                      {[4, 6, 8, 9].map((p) => (
                        <option key={p} value={p}>
                          {p} {t.planesUnit} ({p * satsPerPlane} {t.totalSatsUnit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="slots-select">
                      <span>{t.satsPerPlane}</span>
                      <span className="field-value">
                        {satsPerPlane} {t.perPlaneUnit}
                      </span>
                    </label>
                    <select
                      id="slots-select"
                      className="select-input"
                      value={satsPerPlane}
                      onChange={(e) => setSatsPerPlane(Number(e.target.value))}
                    >
                      {[8, 12, 16].map((s) => (
                        <option key={s} value={s}>
                          {s} {t.perPlaneUnit} ({numPlanes * s} {t.totalSatsUnit})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Routing Physics Telemetry Cards */}
                <div className="metric-grid">
                  <div
                    className={`metric-card ${
                      routing.leoBeatsFiber ? "highlight-emerald" : "highlight-ice"
                    }`}
                  >
                    <span className="metric-label">{t.leoIslRtt}</span>
                    <span className={`metric-val ${routing.leoBeatsFiber ? "emerald" : "ice"}`}>
                      {routing.leoRttMs.toFixed(2)} ms
                    </span>
                    <span className="metric-note">
                      {Math.round(routing.leoTotalPathKm).toLocaleString()} km vacuum ·{" "}
                      {routing.hopCount} sats
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">{t.subseaFiberRtt}</span>
                    <span className="metric-val gold">{routing.fiberRttMs.toFixed(2)} ms</span>
                    <span className="metric-note">
                      {Math.round(routing.subseaFiberKm).toLocaleString()} km fiber (n=1.47, 1.25x)
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">{t.netLatencyAdvantage}</span>
                    <span className={`metric-val ${routing.leoBeatsFiber ? "emerald" : "coral"}`}>
                      {routing.leoBeatsFiber ? "-" : "+"}
                      {Math.abs(routing.latencySavingsMs).toFixed(2)} ms
                    </span>
                    <span className="metric-note">
                      {routing.leoBeatsFiber
                        ? `${t.leoFasterBy} ${routing.speedupPct.toFixed(1)}%`
                        : t.shortHaulFiber}
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">{t.meshTopologyLos}</span>
                    <span className="metric-val ice">
                      {Math.round(constellation.keplerian.maxIslLosKm).toLocaleString()} km
                    </span>
                    <span className="metric-note">
                      {constellation.connectedComponents === 1
                        ? t.connectedSingleMesh
                        : `${constellation.connectedComponents} ${t.partitionsUnit}`}
                    </span>
                  </div>
                </div>

                {/* Hop-by-Hop Optical Route Table with Mobile-Safe Scroll Container */}
                <div>
                  <div className="field-label" style={{ marginBottom: "6px" }}>
                    <span>{t.dijkstraTelemetryTitle}</span>
                    <span className="field-value">
                      {t.oneWayPrefix} {routing.leoOneWayMs.toFixed(2)} MS
                    </span>
                  </div>
                  <div className="table-scroll-wrap">
                    <table className="telemetry-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>{t.colSegment}</th>
                          <th>{t.colMode}</th>
                          <th>{t.colRange}</th>
                          <th>{t.colOneWay}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {routing.hops.map((hop, idx) => (
                          <tr key={`${hop.fromNode}-${hop.toNode}-${idx}`}>
                            <td className="nowrap">{String(idx + 1).padStart(2, "0")}</td>
                            <td className="nowrap">
                              {hop.fromNode} -&gt; {hop.toNode}
                            </td>
                            <td className="nowrap">
                              <span
                                className={`tag ${
                                  hop.linkType === "UPLINK" || hop.linkType === "DOWNLINK"
                                    ? "uplink"
                                    : hop.linkType === "ISL_INTRA"
                                      ? "intra"
                                      : "cross"
                                }`}
                              >
                                {hop.linkType}
                              </span>
                            </td>
                            <td className="nowrap">{hop.distanceKm.toFixed(1)}</td>
                            <td className="nowrap">{hop.oneWayMs.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "CONJUNCTION" && (
            <div className="panel">
              <div className="panel-header">
                <span className="panel-title">{t.tab02Header}</span>
                <span className="panel-subtitle">{t.tab02Sub}</span>
              </div>
              <div className="panel-body">
                {/* Threat Scenario Presets */}
                <div className="field">
                  <div className="field-label">
                    <span>{t.injectScenario}</span>
                    <span className="field-value">{debrisId}</span>
                  </div>
                  <div className="preset-row">
                    {THREAT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`preset-btn ${
                          debrisId === p.debrisId && !burnExecuted ? "active" : ""
                        }`}
                        onClick={() => applyThreatPreset(p)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Protected Sat & Debris Selectors */}
                <div className="control-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="target-sat-select">
                      <span>{t.protectedSat}</span>
                      <span className="field-value">{safeTargetSatId}</span>
                    </label>
                    <select
                      id="target-sat-select"
                      className="select-input"
                      value={safeTargetSatId}
                      onChange={(e) => {
                        setTargetSatId(e.target.value);
                        setBurnExecuted(false);
                      }}
                    >
                      {constellation.satellites.slice(0, 24).map((s) => (
                        <option key={s.satId} value={s.satId}>
                          {s.satId} (NORAD {s.noradId})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="debris-select">
                      <span>{t.kesslerDebrisObj}</span>
                      <span className="field-value">{t.activeTag}</span>
                    </label>
                    <select
                      id="debris-select"
                      className="select-input"
                      value={debrisId}
                      onChange={(e) => {
                        setDebrisId(e.target.value);
                        setBurnExecuted(false);
                      }}
                    >
                      {DEBRIS_CATALOG.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.id} ({d.source})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Encounter Geometry & Burn Sliders */}
                <div className="control-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="miss-radial-range">
                      <span>{t.radialMiss}</span>
                      <span className="field-value">{missRadialM} M</span>
                    </label>
                    <input
                      id="miss-radial-range"
                      type="range"
                      className="range-input"
                      min={10}
                      max={350}
                      step={5}
                      value={missRadialM}
                      onChange={(e) => {
                        setMissRadialM(Number(e.target.value));
                        setBurnExecuted(false);
                      }}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="miss-intrack-range">
                      <span>{t.intrackMiss}</span>
                      <span className="field-value">{missIntrackM} M</span>
                    </label>
                    <input
                      id="miss-intrack-range"
                      type="range"
                      className="range-input"
                      min={10}
                      max={350}
                      step={5}
                      value={missIntrackM}
                      onChange={(e) => {
                        setMissIntrackM(Number(e.target.value));
                        setBurnExecuted(false);
                      }}
                    />
                  </div>
                </div>

                <div className="control-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="dh-range">
                      <span>{t.hohmannRaise}</span>
                      <span className="field-value">+{deltaAltitudeKm.toFixed(1)} KM</span>
                    </label>
                    <input
                      id="dh-range"
                      type="range"
                      className="range-input"
                      min={0.5}
                      max={10.0}
                      step={0.5}
                      value={deltaAltitudeKm}
                      onChange={(e) => setDeltaAltitudeKm(Number(e.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="lead-orbits-range">
                      <span>{t.burnLeadTime}</span>
                      <span className="field-value">
                        {leadOrbits.toFixed(1)} {t.orbitsUnit}
                      </span>
                    </label>
                    <input
                      id="lead-orbits-range"
                      type="range"
                      className="range-input"
                      min={0.5}
                      max={2.5}
                      step={0.5}
                      value={leadOrbits}
                      onChange={(e) => setLeadOrbits(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className="control-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="mass-range">
                      <span>{t.wetMass}</span>
                      <span className="field-value">{wetMassKg} KG</span>
                    </label>
                    <input
                      id="mass-range"
                      type="range"
                      className="range-input"
                      min={120}
                      max={800}
                      step={20}
                      value={wetMassKg}
                      onChange={(e) => setWetMassKg(Number(e.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="isp-select">
                      <span>{t.thrusterIsp}</span>
                      <span className="field-value">{ispS} S</span>
                    </label>
                    <select
                      id="isp-select"
                      className="select-input"
                      value={ispS}
                      onChange={(e) => setIspS(Number(e.target.value))}
                    >
                      <option value={230}>LMP-103S GREEN MONOPROP (230 s)</option>
                      <option value={220}>HYDRAZINE CHEMICAL CAM (220 s)</option>
                      <option value={1600}>KRYPTON HALL-EFFECT ION (1600 s)</option>
                    </select>
                  </div>
                </div>

                {/* Primary Maneuver Command */}
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className={`action-btn ${!burnExecuted ? "burn-armed" : ""}`}
                    style={{ flex: 1 }}
                    onClick={handleExecuteAvoidanceBurn}
                  >
                    {burnExecuted
                      ? `${t.avoidanceActivePrefix} (+${deltaAltitudeKm.toFixed(1)} KM)`
                      : t.executeBurn}
                  </button>
                  {burnExecuted && (
                    <button
                      type="button"
                      className="action-btn secondary"
                      style={{ width: "auto", whiteSpace: "nowrap" }}
                      onClick={handleResetConjunction}
                    >
                      {t.resetThreat}
                    </button>
                  )}
                </div>

                {/* Burn & Tsiolkovsky Telemetry Cards */}
                <div className="metric-grid-3">
                  <div
                    className={`metric-card ${burnExecuted ? "highlight-emerald" : "highlight-coral"}`}
                  >
                    <span className="metric-label">{t.activeMissDist}</span>
                    <span className={`metric-val ${burnExecuted ? "emerald" : "coral"}`}>
                      {burnExecuted
                        ? `${assessment.postBurnMissKm.toFixed(2)} km`
                        : `${(assessment.preBurnMissKm * 1000).toFixed(0)} m`}
                    </span>
                    <span className="metric-note">
                      {burnExecuted
                        ? `PRE: ${(assessment.preBurnMissKm * 1000).toFixed(0)} m`
                        : `POST: ${assessment.postBurnMissKm.toFixed(2)} km`}
                    </span>
                  </div>
                  <div className="metric-card highlight-ice">
                    <span className="metric-label">{t.hohmannTotalDv}</span>
                    <span className="metric-val ice">
                      {assessment.totalDeltaVMS.toFixed(3)} m/s
                    </span>
                    <span className="metric-note">
                      Δv1 {assessment.deltaV1MS.toFixed(3)} + Δv2 {assessment.deltaV2MS.toFixed(3)}
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">{t.tsiolkovskyMass}</span>
                    <span className="metric-val gold">
                      {assessment.propellantMassG.toFixed(1)} g
                    </span>
                    <span className="metric-note">
                      m0={wetMassKg}kg · Isp={ispS}s
                    </span>
                  </div>
                </div>

                <div className="metric-grid">
                  <div className="metric-card">
                    <span className="metric-label">{t.radialPhasingClearance}</span>
                    <span className="metric-val emerald">
                      +{assessment.radialShiftKm.toFixed(2)} / +
                      {assessment.alongTrackShiftKm.toFixed(2)} km
                    </span>
                    <span className="metric-note">
                      {t.newOrbitPrefix}: {assessment.postBurnAltitudeKm.toFixed(2)} KM CIRCULAR
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">{t.prePostFosterPc}</span>
                    <span className="metric-val">
                      <span style={{ color: "var(--coral)" }}>
                        {assessment.preBurnPc.toExponential(2)}
                      </span>{" "}
                      -&gt;{" "}
                      <span style={{ color: "var(--emerald)" }}>
                        {assessment.postBurnPc < 1e-12
                          ? "<1e-12"
                          : assessment.postBurnPc.toExponential(1)}
                      </span>
                    </span>
                    <span className="metric-note">
                      {t.statusLabel}: {assessment.preBurnRiskLevel} -&gt;{" "}
                      {assessment.postBurnRiskLevel}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "TELEMETRY" && (
            <TelemetryExportPanel
              t={t}
              constellation={constellation}
              assessment={assessment}
              burnExecuted={burnExecuted}
              dossier={missionDossier}
            />
          )}

          {activeTab === "SOLAR_STORM" && (
            <SolarStormKesslerLab
              t={t}
              altitudeKm={altitudeKm}
              onAltitudeChange={setAltitudeKm}
              f107Sfu={f107Sfu}
              onF107Change={setF107Sfu}
              kpIndex={kpIndex}
              onKpChange={setKpIndex}
              ballisticCoeff={ballisticCoeff}
              onBallisticCoeffChange={setBallisticCoeff}
              pmdRate={pmdRate}
              onPmdRateChange={setPmdRate}
              initialDebrisCount={initialDebrisCount}
              onInitialDebrisChange={setInitialDebrisCount}
              launchCadence={launchCadence}
              onLaunchCadenceChange={setLaunchCadence}
              result={solarKessler}
              dossier={missionDossier}
            />
          )}
        </section>
      </main>

      {/* Secondary Analytical Telemetry Stage: Crisp SVG Charts */}
      <section className="analytics-grid" aria-label="Analytical Visualizations">
        <LatencyComparisonChart
          t={t}
          config={constellationConfig}
          activeRouting={routing}
          onSelectPair={(o, d) => {
            setOriginId(o);
            setDestinationId(d);
            setActiveTab("ROUTING");
          }}
        />
        <BPlaneConjunctionPlot t={t} assessment={assessment} burnExecuted={burnExecuted} />
      </section>

      <footer className="footer-bar">
        <span>{t.footerSpecs}</span>
        <span>{t.footerArchitect}</span>
      </footer>
    </div>
  );
};

export default App;
