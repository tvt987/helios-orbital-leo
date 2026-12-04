import React, { useEffect, useMemo, useState } from "react";
import {
  DEBRIS_CATALOG,
  STATION_LIST,
  assessConjunctionAndAvoidance,
  generateWalkerDeltaConstellation,
  routeIslVsFiber,
} from "./engines/orbitalEngine";
import { CameraMode, OrbitalScene3D } from "./components/OrbitalScene3D";
import { LatencyComparisonChart } from "./components/LatencyComparisonChart";
import { BPlaneConjunctionPlot } from "./components/BPlaneConjunctionPlot";
import { TelemetryExportPanel } from "./components/TelemetryExportPanel";

type WorkbenchTab = "ROUTING" | "CONJUNCTION" | "TELEMETRY";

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
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("ROUTING");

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

  const totalSats = numPlanes * satsPerPlane;

  // Deterministic live orbital clock loop (updates ~15 Hz for crisp telemetry + smooth 3D motion)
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

  // Ensure targetSatId always exists when plane/slot counts change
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

  return (
    <div className="app-shell">
      {/* Top Mission Control Telemetry Header */}
      <header className="mission-header">
        <div className="brand-block">
          <span className="brand-kicker">
            HELIOS ORBITAL FDS // DETERMINISTIC LEO ASTRODYNAMICS TWIN
          </span>
          <h1 className="brand-title">
            HELIOS-ORBITAL-LEO // OPTICAL ISL ROUTING &amp; KESSLER AVOIDANCE
          </h1>
          <span className="brand-sub">
            WALKER-DELTA KEPLERIAN SOLVER · VACUUM LASER DIJKSTRA · FOSTER-1992 B-PLANE · HOHMANN / TSIOLKOVSKY CAM
          </span>
        </div>

        <div className="header-telemetry-strip">
          <div className="kpi-chip">
            <span className="kpi-chip-label">ORBITAL VELOCITY</span>
            <span className="kpi-chip-value ice">
              {constellation.keplerian.orbitalVelocityKmS.toFixed(3)} KM/S
            </span>
          </div>
          <div className="kpi-chip">
            <span className="kpi-chip-label">ORBITAL PERIOD</span>
            <span className="kpi-chip-value">
              {constellation.keplerian.orbitalPeriodMin.toFixed(2)} MIN
            </span>
          </div>
          <div className="kpi-chip">
            <span className="kpi-chip-label">{originId}-{destinationId} LASER RTT</span>
            <span className={`kpi-chip-value ${routing.leoBeatsFiber ? "emerald" : "gold"}`}>
              {routing.leoRttMs.toFixed(1)} MS
            </span>
          </div>
          <div className="kpi-chip">
            <span className="kpi-chip-label">CONJUNCTION Pc</span>
            <span
              className={`kpi-chip-value ${
                activeRisk === "RED" ? "coral" : activeRisk === "AMBER" ? "gold" : "emerald"
              }`}
            >
              {activePc < 1e-12 ? "< 1.0e-12" : activePc.toExponential(2)}
            </span>
          </div>
          <div
            className={`status-pill ${
              activeRisk === "RED" ? "red" : activeRisk === "AMBER" ? "amber" : "nominal"
            }`}
          >
            <span className="status-dot" />
            {burnExecuted
              ? "CAM NOMINAL"
              : activeRisk === "RED"
                ? "CONJUNCTION RED"
                : activeRisk === "AMBER"
                  ? "CONJUNCTION AMBER"
                  : "ORBIT NOMINAL"}
          </div>
        </div>
      </header>

      {/* 3 Workbench Tabs */}
      <nav className="tab-bar" aria-label="Mission Control Workbenches">
        <button
          type="button"
          className={`tab-btn ${activeTab === "ROUTING" ? "active" : ""}`}
          onClick={() => setActiveTab("ROUTING")}
        >
          01 // 3D LEO CONSTELLATION &amp; ISL LASER ROUTING
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "CONJUNCTION" ? "active" : ""}`}
          onClick={() => setActiveTab("CONJUNCTION")}
        >
          02 // KESSLER DEBRIS CONJUNCTION &amp; DELTA-V BURN LAB
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "TELEMETRY" ? "active" : ""}`}
          onClick={() => setActiveTab("TELEMETRY")}
        >
          03 // CCSDS CDM TELEMETRY &amp; TLE EPHEMERIS EXPORT
        </button>
      </nav>

      {/* Main Split Mission Stage: Interactive 3D Viewport + Active Workbench Controls */}
      <main className="stage-grid">
        <OrbitalScene3D
          constellation={constellation}
          routing={routing}
          originId={originId}
          destinationId={destinationId}
          targetSatId={safeTargetSatId}
          conjunctionRisk={activeRisk}
          burnExecuted={burnExecuted}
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
                <span className="panel-title">01 // OPTICAL ISL LASER ROUTER &amp; SHELL CONTROLS</span>
                <span className="panel-subtitle">
                  {constellation.islLinks.length} ACTIVE LASER LINKS
                </span>
              </div>
              <div className="panel-body">
                {/* Quick Corridor Presets */}
                <div className="field">
                  <div className="field-label">
                    <span>INTERCONTINENTAL CORRIDOR PRESETS</span>
                    <span className="field-value">{originId} &lt;-&gt; {destinationId}</span>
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
                      <span>ORIGIN GATEWAY</span>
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
                      <span>DESTINATION GATEWAY</span>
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
                      <span>SHELL ALTITUDE</span>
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
                      <span>INCLINATION</span>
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
                      <span>ORBITAL PLANES (P)</span>
                      <span className="field-value">{numPlanes} PLANES</span>
                    </label>
                    <select
                      id="planes-select"
                      className="select-input"
                      value={numPlanes}
                      onChange={(e) => setNumPlanes(Number(e.target.value))}
                    >
                      {[4, 6, 8, 9].map((p) => (
                        <option key={p} value={p}>
                          {p} PLANES ({p * satsPerPlane} TOTAL SATS)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="slots-select">
                      <span>SATS / PLANE</span>
                      <span className="field-value">{satsPerPlane} / PLANE</span>
                    </label>
                    <select
                      id="slots-select"
                      className="select-input"
                      value={satsPerPlane}
                      onChange={(e) => setSatsPerPlane(Number(e.target.value))}
                    >
                      {[8, 12, 16].map((s) => (
                        <option key={s} value={s}>
                          {s} SATS / PLANE ({numPlanes * s} TOTAL)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Routing Physics Telemetry Cards */}
                <div className="metric-grid">
                  <div className={`metric-card ${routing.leoBeatsFiber ? "highlight-emerald" : "highlight-ice"}`}>
                    <span className="metric-label">LEO OPTICAL ISL RTT</span>
                    <span className={`metric-val ${routing.leoBeatsFiber ? "emerald" : "ice"}`}>
                      {routing.leoRttMs.toFixed(2)} ms
                    </span>
                    <span className="metric-note">
                      {Math.round(routing.leoTotalPathKm).toLocaleString()} km vacuum · {routing.hopCount} sats
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">SUBSEA SMF-28 FIBER RTT</span>
                    <span className="metric-val gold">{routing.fiberRttMs.toFixed(2)} ms</span>
                    <span className="metric-note">
                      {Math.round(routing.subseaFiberKm).toLocaleString()} km fiber (n=1.47, 1.25x)
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">NET LATENCY ADVANTAGE</span>
                    <span className={`metric-val ${routing.leoBeatsFiber ? "emerald" : "coral"}`}>
                      {routing.leoBeatsFiber ? "-" : "+"}
                      {Math.abs(routing.latencySavingsMs).toFixed(2)} ms
                    </span>
                    <span className="metric-note">
                      {routing.leoBeatsFiber
                        ? `LEO FASTER BY ${routing.speedupPct.toFixed(1)}%`
                        : "SHORT-HAUL FIBER ADVANTAGE"}
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">MESH TOPOLOGY &amp; MAX LOS</span>
                    <span className="metric-val ice">
                      {Math.round(constellation.keplerian.maxIslLosKm).toLocaleString()} km
                    </span>
                    <span className="metric-note">
                      {constellation.connectedComponents === 1
                        ? "100% CONNECTED SINGLE MESH"
                        : `${constellation.connectedComponents} PARTITIONS`}
                    </span>
                  </div>
                </div>

                {/* Hop-by-Hop Optical Route Table */}
                <div>
                  <div className="field-label" style={{ marginBottom: "6px" }}>
                    <span>DIJKSTRA HOP-BY-HOP OPTICAL PATH TELEMETRY</span>
                    <span className="field-value">ONE-WAY {routing.leoOneWayMs.toFixed(2)} MS</span>
                  </div>
                  <table className="telemetry-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>LINK SEGMENT</th>
                        <th>MODE</th>
                        <th>RANGE (KM)</th>
                        <th>1-WAY (MS)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {routing.hops.map((hop, idx) => (
                        <tr key={`${hop.fromNode}-${hop.toNode}-${idx}`}>
                          <td>{String(idx + 1).padStart(2, "0")}</td>
                          <td>
                            {hop.fromNode} -&gt; {hop.toNode}
                          </td>
                          <td>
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
                          <td>{hop.distanceKm.toFixed(1)}</td>
                          <td>{hop.oneWayMs.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === "CONJUNCTION" && (
            <div className="panel">
              <div className="panel-header">
                <span className="panel-title">02 // KESSLER CONJUNCTION &amp; HOHMANN CAM LAB</span>
                <span className="panel-subtitle">
                  THRESHOLD: Pc &gt;= 1.0E-4 RED
                </span>
              </div>
              <div className="panel-body">
                {/* Threat Scenario Presets */}
                <div className="field">
                  <div className="field-label">
                    <span>INJECT KESSLER CONJUNCTION SCENARIO</span>
                    <span className="field-value">{debrisId}</span>
                  </div>
                  <div className="preset-row">
                    {THREAT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`preset-btn ${debrisId === p.debrisId && !burnExecuted ? "active" : ""}`}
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
                      <span>PROTECTED SATELLITE</span>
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
                      <span>KESSLER DEBRIS OBJECT</span>
                      <span className="field-value">ACTIVE</span>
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
                      <span>RADIAL MISS ΔR</span>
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
                      <span>IN-TRACK MISS ΔT</span>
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
                      <span>HOHMANN RAISE Δh</span>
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
                      <span>BURN LEAD TIME</span>
                      <span className="field-value">{leadOrbits.toFixed(1)} ORBITS</span>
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
                      <span>SPACECRAFT WET MASS m0</span>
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
                      <span>PROPULSION THRUSTER Isp</span>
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
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    className={`action-btn ${!burnExecuted ? "burn-armed" : ""}`}
                    onClick={handleExecuteAvoidanceBurn}
                  >
                    {burnExecuted
                      ? `AVOIDANCE ORBIT ACTIVE (+${deltaAltitudeKm.toFixed(1)} KM RAISED)`
                      : "EXECUTE DELTA-V AVOIDANCE BURN"}
                  </button>
                  {burnExecuted && (
                    <button
                      type="button"
                      className="action-btn secondary"
                      style={{ width: "auto", whiteSpace: "nowrap" }}
                      onClick={handleResetConjunction}
                    >
                      RESET THREAT
                    </button>
                  )}
                </div>

                {/* Burn & Tsiolkovsky Telemetry Cards */}
                <div className="metric-grid-3">
                  <div className={`metric-card ${burnExecuted ? "highlight-emerald" : "highlight-coral"}`}>
                    <span className="metric-label">ACTIVE MISS DIST</span>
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
                    <span className="metric-label">HOHMANN TOTAL Δv</span>
                    <span className="metric-val ice">
                      {assessment.totalDeltaVMS.toFixed(3)} m/s
                    </span>
                    <span className="metric-note">
                      Δv1 {assessment.deltaV1MS.toFixed(3)} + Δv2 {assessment.deltaV2MS.toFixed(3)}
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">TSIOLKOVSKY Δm</span>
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
                    <span className="metric-label">RADIAL / PHASING CLEARANCE</span>
                    <span className="metric-val emerald">
                      +{assessment.radialShiftKm.toFixed(2)} / +{assessment.alongTrackShiftKm.toFixed(2)} km
                    </span>
                    <span className="metric-note">
                      NEW ORBIT: {assessment.postBurnAltitudeKm.toFixed(2)} KM CIRCULAR
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">PRE -&gt; POST FOSTER Pc</span>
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
                      STATUS: {assessment.preBurnRiskLevel} -&gt; {assessment.postBurnRiskLevel}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "TELEMETRY" && (
            <TelemetryExportPanel
              constellation={constellation}
              assessment={assessment}
              burnExecuted={burnExecuted}
            />
          )}
        </section>
      </main>

      {/* Secondary Analytical Telemetry Stage: Crisp SVG Charts */}
      <section className="analytics-grid" aria-label="Analytical Visualizations">
        <LatencyComparisonChart
          config={constellationConfig}
          activeRouting={routing}
          onSelectPair={(o, d) => {
            setOriginId(o);
            setDestinationId(d);
            setActiveTab("ROUTING");
          }}
        />
        <BPlaneConjunctionPlot assessment={assessment} burnExecuted={burnExecuted} />
      </section>

      <footer className="footer-bar">
        <span>
          HELIOS-ORBITAL-LEO v1.0.0 · WGS84 GM=398600.4418 KM^3/S^2 · R_EARTH=6371.0 KM · 100% DETERMINISTIC ENGINE PARITY (PYTHON 3.12 FASTAPI / TYPESCRIPT)
        </span>
        <span>ARCHITECTED BY TRUONG VAN TINH (GITHUB.COM/TVT987)</span>
      </footer>
    </div>
  );
};

export default App;
