import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import {
  STATION_LIST,
  assessConjunctionAndAvoidance,
  buildMissionRiskDossier,
  computeLinkBudget,
  generateWalkerDeltaConstellation,
  routeIslVsFiber,
  simulateSolarDragAndKessler,
} from "./engines/orbitalEngine";
import type { CameraMode } from "./components/OrbitalScene3D";
import type { ThreatPreset } from "./components/ConjunctionLabPanel";
import { COPY, Locale } from "./i18n";

const OrbitalScene3D = lazy(() =>
  import("./components/OrbitalScene3D").then((m) => ({ default: m.OrbitalScene3D }))
);
const ConjunctionLabPanel = lazy(() =>
  import("./components/ConjunctionLabPanel").then((m) => ({ default: m.ConjunctionLabPanel }))
);
const TelemetryExportPanel = lazy(() =>
  import("./components/TelemetryExportPanel").then((m) => ({ default: m.TelemetryExportPanel }))
);
const SolarStormKesslerLab = lazy(() =>
  import("./components/SolarStormKesslerLab").then((m) => ({ default: m.SolarStormKesslerLab }))
);
const LinkBudgetDiversityLab = lazy(() =>
  import("./components/LinkBudgetDiversityLab").then((m) => ({ default: m.LinkBudgetDiversityLab }))
);
const LatencyComparisonChart = lazy(() =>
  import("./components/LatencyComparisonChart").then((m) => ({ default: m.LatencyComparisonChart }))
);
const BPlaneConjunctionPlot = lazy(() =>
  import("./components/BPlaneConjunctionPlot").then((m) => ({ default: m.BPlaneConjunctionPlot }))
);

type WorkbenchTab = "ROUTING" | "CONJUNCTION" | "TELEMETRY" | "SOLAR_STORM" | "LINK_BUDGET";

const CORRIDOR_PRESETS: Array<{ label: string; origin: string; dest: string }> = [
  { label: "NYC -> TYO", origin: "NYC", dest: "TYO" },
  { label: "FRA -> SYD", origin: "FRA", dest: "SYD" },
  { label: "SGN -> NYC", origin: "SGN", dest: "NYC" },
  { label: "LON -> SIN", origin: "LON", dest: "SIN" },
  { label: "NYC -> LON", origin: "NYC", dest: "LON" },
  { label: "LON -> FRA", origin: "LON", dest: "FRA" },
];

const MissionSkeleton: React.FC<{ label: string; minHeight?: number }> = ({
  label,
  minHeight = 360,
}) => (
  <div className="panel panel-skeleton" style={{ minHeight: `${minHeight}px` }}>
    <div className="skeleton-pulse-ring" />
    <span className="skeleton-label">{label}</span>
  </div>
);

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
  const [cameraResetTick, setCameraResetTick] = useState<number>(0);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const lastActiveWarpRef = useRef<number>(30);

  // Tab 02: Kessler Debris Conjunction & Burn Lab State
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

  // Tab 05: Ka-Band vs 1550 nm Optical Feeder Link Budget & Site Diversity State
  const [elevationDeg, setElevationDeg] = useState<number>(35);
  const [carrierFreqGhz, setCarrierFreqGhz] = useState<number>(28);
  const [rainRateMmHr, setRainRateMmHr] = useState<number>(25);
  const [cloudCoverPct, setCloudCoverPct] = useState<number>(35);
  const [bandwidthMhz, setBandwidthMhz] = useState<number>(500);
  const [siteDiversityActive, setSiteDiversityActive] = useState<boolean>(false);

  const totalSats = numPlanes * satsPerPlane;

  useEffect(() => {
    if (timeWarp > 0) {
      lastActiveWarpRef.current = timeWarp;
    }
    if (timeWarp === 0) return;
    let lastTs = performance.now();
    const onVisibility = () => {
      lastTs = performance.now();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const now = performance.now();
      const dtSec = Math.min((now - lastTs) / 1000, 0.2);
      lastTs = now;
      setEpochSeconds((prev) => (prev + dtSec * timeWarp) % 86400);
    }, 66);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(timer);
    };
  }, [timeWarp]);

  const togglePlayPause = () => {
    setTimeWarp((prev) => (prev === 0 ? lastActiveWarpRef.current || 30 : 0));
  };

  useEffect(() => {
    const TAB_ORDER: readonly WorkbenchTab[] = [
      "ROUTING",
      "CONJUNCTION",
      "TELEMETRY",
      "SOLAR_STORM",
      "LINK_BUDGET",
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key >= "1" && e.key <= "5") {
        const nextTab = TAB_ORDER[Number(e.key) - 1];
        if (nextTab) setActiveTab(nextTab);
      } else if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        setTimeWarp((prev) => (prev === 0 ? lastActiveWarpRef.current || 30 : 0));
      } else if (e.key === "r" || e.key === "R") {
        setCameraMode("ORBIT");
        setCameraResetTick((c) => c + 1);
      } else if (e.key === "l" || e.key === "L") {
        setLocale((prev) => (prev === "EN" ? "VI" : "EN"));
      } else if (e.key === "?") {
        setShowShortcuts((s) => !s);
      } else if (e.key === "Escape") {
        setShowShortcuts(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  const linkBudget = useMemo(
    () =>
      computeLinkBudget({
        altitudeKm,
        elevationDeg,
        carrierFreqGhz,
        rainRateMmHr,
        cloudCoverPct,
        bandwidthMhz,
        siteDiversityActive,
      }),
    [
      altitudeKm,
      elevationDeg,
      carrierFreqGhz,
      rainRateMmHr,
      cloudCoverPct,
      bandwidthMhz,
      siteDiversityActive,
    ]
  );

  const missionDossier = useMemo(
    () =>
      buildMissionRiskDossier(
        constellation,
        routing,
        assessment,
        burnExecuted,
        solarKessler,
        linkBudget
      ),
    [constellation, routing, assessment, burnExecuted, solarKessler, linkBudget]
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

            <button
              type="button"
              data-testid="shortcuts-toggle-btn"
              onClick={() => setShowShortcuts((s) => !s)}
              aria-expanded={showShortcuts}
              title={t.shortcutLegend}
              className={`hud-btn ${showShortcuts ? "active" : ""}`}
            >
              ?
            </button>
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
                linkBudget.kaThroughputMbps === 0
                  ? "coral"
                  : linkBudget.kaThroughputMbps >= 1400
                    ? "emerald"
                    : "gold"
              }`}
            >
              {solarKessler.noaaStormScale.split("_")[0]} ·{" "}
              {linkBudget.kaThroughputMbps >= 1000
                ? `${(linkBudget.kaThroughputMbps / 1000).toFixed(2)}G`
                : `${linkBudget.kaThroughputMbps.toFixed(0)}M`}
            </span>
          </div>
        </div>
      </header>

      {/* 5 Workbench Navigation Tabs */}
      <nav className="tab-bar tab-bar-5" aria-label="Mission Control Workbenches">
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
        <button
          type="button"
          className={`tab-btn ${activeTab === "LINK_BUDGET" ? "active" : ""}`}
          onClick={() => setActiveTab("LINK_BUDGET")}
        >
          {t.tab05}
        </button>
      </nav>

      {/* Main Split Mission Stage: Lazy-Loaded 3D Viewport + Active Workbench */}
      <main className="stage-grid">
        <Suspense fallback={<MissionSkeleton label={t.loadingScene} minHeight={640} />}>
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
            cameraResetTick={cameraResetTick}
            onTogglePause={togglePlayPause}
          />
        </Suspense>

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
            <Suspense fallback={<MissionSkeleton label={t.loadingWorkbench} minHeight={560} />}>
              <ConjunctionLabPanel
                t={t}
                constellation={constellation}
                assessment={assessment}
                safeTargetSatId={safeTargetSatId}
                debrisId={debrisId}
                missRadialM={missRadialM}
                missIntrackM={missIntrackM}
                deltaAltitudeKm={deltaAltitudeKm}
                leadOrbits={leadOrbits}
                wetMassKg={wetMassKg}
                ispS={ispS}
                burnExecuted={burnExecuted}
                onApplyPreset={applyThreatPreset}
                onTargetSatChange={(val) => {
                  setTargetSatId(val);
                  setBurnExecuted(false);
                }}
                onDebrisChange={(val) => {
                  setDebrisId(val);
                  setBurnExecuted(false);
                }}
                onMissRadialChange={(val) => {
                  setMissRadialM(val);
                  setBurnExecuted(false);
                }}
                onMissIntrackChange={(val) => {
                  setMissIntrackM(val);
                  setBurnExecuted(false);
                }}
                onDeltaAltitudeChange={setDeltaAltitudeKm}
                onLeadOrbitsChange={setLeadOrbits}
                onWetMassChange={setWetMassKg}
                onIspChange={setIspS}
                onExecuteBurn={handleExecuteAvoidanceBurn}
                onResetConjunction={handleResetConjunction}
              />
            </Suspense>
          )}

          {activeTab === "TELEMETRY" && (
            <Suspense fallback={<MissionSkeleton label={t.loadingWorkbench} minHeight={560} />}>
              <TelemetryExportPanel
                t={t}
                constellation={constellation}
                assessment={assessment}
                burnExecuted={burnExecuted}
                dossier={missionDossier}
              />
            </Suspense>
          )}

          {activeTab === "SOLAR_STORM" && (
            <Suspense fallback={<MissionSkeleton label={t.loadingWorkbench} minHeight={560} />}>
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
            </Suspense>
          )}

          {activeTab === "LINK_BUDGET" && (
            <Suspense fallback={<MissionSkeleton label={t.loadingWorkbench} minHeight={560} />}>
              <LinkBudgetDiversityLab
                t={t}
                elevationDeg={elevationDeg}
                onElevationChange={setElevationDeg}
                carrierFreqGhz={carrierFreqGhz}
                onCarrierFreqChange={setCarrierFreqGhz}
                rainRateMmHr={rainRateMmHr}
                onRainRateChange={setRainRateMmHr}
                cloudCoverPct={cloudCoverPct}
                onCloudCoverChange={setCloudCoverPct}
                bandwidthMhz={bandwidthMhz}
                onBandwidthChange={setBandwidthMhz}
                siteDiversityActive={siteDiversityActive}
                onToggleSiteDiversity={() => setSiteDiversityActive((v) => !v)}
                result={linkBudget}
              />
            </Suspense>
          )}
        </section>
      </main>

      {/* Secondary Analytical Telemetry Stage: Lazy-Loaded Crisp SVG Charts */}
      <section className="analytics-grid cv-auto" aria-label="Analytical Visualizations">
        <Suspense fallback={<MissionSkeleton label={t.loadingAnalytics} minHeight={340} />}>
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
        </Suspense>
        <Suspense fallback={<MissionSkeleton label={t.loadingAnalytics} minHeight={340} />}>
          <BPlaneConjunctionPlot t={t} assessment={assessment} burnExecuted={burnExecuted} />
        </Suspense>
      </section>

      <footer className="footer-bar">
        <span>{t.footerSpecs}</span>
        <span>{t.footerArchitect}</span>
      </footer>

      {showShortcuts && (
        <aside
          data-testid="shortcut-legend-pill"
          className="shortcut-popover"
          aria-label={t.shortcutTitle}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid var(--hairline)", paddingBottom: 6 }}>
            <span style={{ fontWeight: 700, color: "var(--ice)", fontSize: 10 }}>{t.shortcutTitle}</span>
            <button
              type="button"
              onClick={() => setShowShortcuts(false)}
              className="hud-btn"
              style={{ padding: "2px 6px", fontSize: 9 }}
            >
              {t.shortcutClose}
            </button>
          </div>
          <div className="shortcut-grid">
            <div className="shortcut-row">
              <span>{t.shortcutTabs}</span>
              <kbd className="shortcut-kbd">1-5</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutPlayPause}</span>
              <kbd className="shortcut-kbd">Space</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutResetCam}</span>
              <kbd className="shortcut-kbd">R</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutLang}</span>
              <kbd className="shortcut-kbd">L</kbd>
            </div>
            <div className="shortcut-row" style={{ gridColumn: "1 / -1", borderTop: "1px solid var(--hairline)", paddingTop: 6 }}>
              <span>{t.shortcutLegend}</span>
              <kbd className="shortcut-kbd">?</kbd>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};

export default App;
