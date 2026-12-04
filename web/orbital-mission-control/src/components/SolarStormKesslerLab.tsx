import React, { useState } from "react";
import {
  MissionRiskDossier,
  SolarDragKesslerResult,
} from "../engines/orbitalEngine";
import { MissionCopy } from "../i18n";

interface SolarStormKesslerLabProps {
  t: MissionCopy;
  altitudeKm: number;
  onAltitudeChange: (alt: number) => void;
  f107Sfu: number;
  onF107Change: (val: number) => void;
  kpIndex: number;
  onKpChange: (val: number) => void;
  ballisticCoeff: number;
  onBallisticCoeffChange: (val: number) => void;
  pmdRate: number;
  onPmdRateChange: (val: number) => void;
  initialDebrisCount: number;
  onInitialDebrisChange: (val: number) => void;
  launchCadence: number;
  onLaunchCadenceChange: (val: number) => void;
  result: SolarDragKesslerResult;
  dossier: MissionRiskDossier;
}

function downloadJsonFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatCompactCount(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(0)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

export const SolarStormKesslerLab: React.FC<SolarStormKesslerLabProps> = ({
  t,
  altitudeKm,
  onAltitudeChange,
  f107Sfu,
  onF107Change,
  kpIndex,
  onKpChange,
  ballisticCoeff,
  onBallisticCoeffChange,
  pmdRate,
  onPmdRateChange,
  initialDebrisCount,
  onInitialDebrisChange,
  launchCadence,
  onLaunchCadenceChange,
  result,
  dossier,
}) => {
  const [banner, setBanner] = useState<string | null>(null);

  const presets = [
    {
      id: "solar_min",
      label: t.presetSolarMin,
      alt: 550,
      f107: 75,
      kp: 1,
      pmd: 0.9,
      cadence: 120,
    },
    {
      id: "cycle25",
      label: t.presetCycle25,
      alt: 550,
      f107: 145,
      kp: 3,
      pmd: 0.9,
      cadence: 120,
    },
    {
      id: "g3",
      label: t.presetG3Strong,
      alt: 550,
      f107: 210,
      kp: 7,
      pmd: 0.9,
      cadence: 120,
    },
    {
      id: "g5",
      label: t.presetG5Extreme,
      alt: 550,
      f107: 290,
      kp: 9,
      pmd: 0.9,
      cadence: 120,
    },
    {
      id: "cascade850",
      label: t.presetCascade850,
      alt: 850,
      f107: 110,
      kp: 2,
      pmd: 0.6,
      cadence: 240,
    },
  ];

  const applyPreset = (p: (typeof presets)[number]) => {
    onAltitudeChange(p.alt);
    onF107Change(p.f107);
    onKpChange(p.kp);
    onPmdRateChange(p.pmd);
    onLaunchCadenceChange(p.cadence);
  };

  const dossierJson = JSON.stringify(dossier, null, 2);

  const handleCopyDossier = async () => {
    try {
      await navigator.clipboard.writeText(dossierJson);
      setBanner(`DOSSIER JSON ${t.copiedSuffix}`);
    } catch {
      setBanner(`DOSSIER JSON ${t.readyDownloadSuffix}`);
    }
    window.setTimeout(() => setBanner(null), 2400);
  };

  const handleDownloadDossier = () => {
    downloadJsonFile(
      `helios-mission-risk-dossier-${Math.round(altitudeKm)}km-kp${kpIndex}.json`,
      dossierJson
    );
  };

  // 50-Year Kessler Cascade SVG Chart geometry
  const svgW = 540;
  const svgH = 215;
  const padL = 52;
  const padR = 16;
  const padT = 30;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxY = Math.max(
    initialDebrisCount * 1.35,
    ...result.trajectory.map((pt) => Math.max(pt.debrisActivePolicy, pt.debrisMitigatedFcc))
  );
  const niceMaxY = maxY > 0 ? maxY * 1.08 : 3000;

  const toX = (yr: number) => padL + (yr / 50) * plotW;
  const toY = (val: number) => padT + plotH - (Math.min(niceMaxY, Math.max(0, val)) / niceMaxY) * plotH;

  const activePoints = result.trajectory
    .map((pt) => `${toX(pt.year).toFixed(1)},${toY(pt.debrisActivePolicy).toFixed(1)}`)
    .join(" ");
  const mitigatedPoints = result.trajectory
    .map((pt) => `${toX(pt.year).toFixed(1)},${toY(pt.debrisMitigatedFcc).toFixed(1)}`)
    .join(" ");

  const activeAreaPath = `M ${toX(0).toFixed(1)},${(padT + plotH).toFixed(1)} L ${result.trajectory
    .map((pt) => `${toX(pt.year).toFixed(1)},${toY(pt.debrisActivePolicy).toFixed(1)}`)
    .join(" L ")} L ${toX(50).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1.0].map((frac) => niceMaxY * frac);
  const xTicks = [0, 10, 20, 30, 40, 50];

  const activeLineColor =
    result.kesslerRegime === "SUPERCRITICAL_CASCADE"
      ? "#FB7185"
      : result.kesslerRegime === "ELEVATED_GROWTH"
        ? "#FBBF24"
        : "#38BDF8";

  const regimeLabel =
    result.kesslerRegime === "SUPERCRITICAL_CASCADE"
      ? t.regimeSupercritical
      : result.kesslerRegime === "ELEVATED_GROWTH"
        ? t.regimeElevated
        : t.regimeSelfCleaning;

  const stormClass =
    kpIndex >= 7 ? "coral" : kpIndex >= 5 ? "gold" : "ice";

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">{t.tab04Header}</span>
        <span className="panel-subtitle">{t.tab04Sub}</span>
      </div>

      <div className="panel-body">
        {banner && (
          <div className="status-pill nominal" style={{ justifyContent: "center", padding: "7px 10px" }}>
            <span className="status-dot" />
            {banner}
          </div>
        )}

        {/* Space Weather & Cascade Presets */}
        <div className="field">
          <div className="field-label">
            <span>{t.weatherPresetsLabel}</span>
            <span className="field-value">
              {result.noaaStormScale.replace("_", " ")} · {altitudeKm} KM
            </span>
          </div>
          <div className="preset-row">
            {presets.map((p) => {
              const isMatch =
                Math.abs(altitudeKm - p.alt) < 1 &&
                Math.abs(f107Sfu - p.f107) < 1 &&
                Math.abs(kpIndex - p.kp) < 0.2;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`preset-btn ${isMatch ? "active" : ""}`}
                  onClick={() => applyPreset(p)}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sliders Row 1: F10.7 + Kp */}
        <div className="control-grid">
          <div className="field">
            <label className="field-label" htmlFor="f107-range">
              <span>{t.solarFluxF107}</span>
              <span className="field-value">{f107Sfu} SFU</span>
            </label>
            <input
              id="f107-range"
              type="range"
              className="range-input"
              min={70}
              max={300}
              step={5}
              value={f107Sfu}
              onChange={(e) => onF107Change(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="kp-range">
              <span>{t.geomagKp}</span>
              <span className="field-value">
                Kp {kpIndex.toFixed(1)} ({result.noaaStormScale.split("_")[0]})
              </span>
            </label>
            <input
              id="kp-range"
              type="range"
              className="range-input"
              min={0}
              max={9}
              step={0.5}
              value={kpIndex}
              onChange={(e) => onKpChange(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Sliders Row 2: Shell Altitude + Ballistic Coeff */}
        <div className="control-grid">
          <div className="field">
            <label className="field-label" htmlFor="solar-alt-range">
              <span>{t.shellAltitude}</span>
              <span className="field-value">{altitudeKm} KM</span>
            </label>
            <input
              id="solar-alt-range"
              type="range"
              className="range-input"
              min={400}
              max={1200}
              step={25}
              value={altitudeKm}
              onChange={(e) => onAltitudeChange(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ballistic-range">
              <span>{t.ballisticCoeff}</span>
              <span className="field-value">{ballisticCoeff} KG/M²</span>
            </label>
            <input
              id="ballistic-range"
              type="range"
              className="range-input"
              min={20}
              max={160}
              step={5}
              value={ballisticCoeff}
              onChange={(e) => onBallisticCoeffChange(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Sliders Row 3: PMD Rate + Initial Debris / Launch Cadence */}
        <div className="control-grid-3">
          <div className="field">
            <label className="field-label" htmlFor="pmd-range">
              <span>{t.pmdCompliance}</span>
              <span className="field-value">{Math.round(pmdRate * 100)}%</span>
            </label>
            <input
              id="pmd-range"
              type="range"
              className="range-input"
              min={40}
              max={99}
              step={1}
              value={Math.round(pmdRate * 100)}
              onChange={(e) => onPmdRateChange(Number(e.target.value) / 100)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="init-debris-range">
              <span>{t.initialDebrisLabel}</span>
              <span className="field-value">{initialDebrisCount.toLocaleString()}</span>
            </label>
            <input
              id="init-debris-range"
              type="range"
              className="range-input"
              min={500}
              max={6000}
              step={100}
              value={initialDebrisCount}
              onChange={(e) => onInitialDebrisChange(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="launch-cadence-range">
              <span>{t.launchCadenceLabel}</span>
              <span className="field-value">{launchCadence}/YR</span>
            </label>
            <input
              id="launch-cadence-range"
              type="range"
              className="range-input"
              min={0}
              max={500}
              step={20}
              value={launchCadence}
              onChange={(e) => onLaunchCadenceChange(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Drag & FCC Compliance Metric Grid */}
        <div className="metric-grid">
          <div className={`metric-card ${kpIndex >= 7 ? "highlight-coral" : "highlight-ice"}`}>
            <span className="metric-label">{t.thermoDensityLabel}</span>
            <span className={`metric-val ${stormClass}`}>
              {result.thermosphericDensityKgM3.toExponential(2)} kg/m³
            </span>
            <span className="metric-note">
              T_exo {result.exosphericTempK.toFixed(0)} K · H {result.effectiveScaleHeightKm.toFixed(1)} km
            </span>
          </div>

          <div className={`metric-card ${result.altitudeDecayKmPerMonth >= 5 ? "highlight-coral" : ""}`}>
            <span className="metric-label">{t.orbitalDecayLabel}</span>
            <span className={`metric-val ${result.altitudeDecayKmPerMonth >= 5 ? "coral" : "ice"}`}>
              -{result.altitudeDecayKmPerMonth.toFixed(3)} km/mo
            </span>
            <span className="metric-note">
              -{result.altitudeDecayMPerDay.toFixed(1)} m/day · a_drag {result.dragAccelerationMS2.toExponential(1)} m/s²
            </span>
          </div>

          <div className="metric-card">
            <span className="metric-label">{t.stationKeepingLabel}</span>
            <span className="metric-val gold">
              {result.stationKeepingDvMSYear.toFixed(2)} m/s/yr
            </span>
            <span className="metric-note">
              {result.annualSkPropellantKg.toFixed(2)} kg/yr (Isp={result.ispS}s · m0={result.wetMassKg}kg)
            </span>
          </div>

          <div className={`metric-card ${result.fcc5yrCompliant ? "highlight-emerald" : "highlight-coral"}`}>
            <span className="metric-label">{t.fccRuleLabel}</span>
            <span className={`metric-val ${result.fcc5yrCompliant ? "emerald" : "coral"}`}>
              {result.deorbitLifetimeCapped ? ">100.0" : result.naturalDeorbitLifetimeYr.toFixed(2)} yr
            </span>
            <span className="metric-note">
              {result.fcc5yrCompliant ? t.fccCompliantBadge : t.fccNonCompliantBadge} · {t.activeDeorbitPrefix} {result.activeDeorbitDvMS.toFixed(1)} m/s
            </span>
          </div>
        </div>

        {/* 50-Year Kessler Debris Cascade SVG Chart */}
        <div className="kessler-chart-box">
          <div className="kessler-chart-head">
            <span className="field-label" style={{ margin: 0 }}>
              <span>{t.kesslerChartTitle}</span>
            </span>
            <span
              className={`status-pill ${
                result.kesslerRegime === "SUPERCRITICAL_CASCADE"
                  ? "red"
                  : result.kesslerRegime === "ELEVATED_GROWTH"
                    ? "amber"
                    : "nominal"
              }`}
              style={{ fontSize: "10px", padding: "2px 8px" }}
            >
              <span className="status-dot" />
              {regimeLabel}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            width="100%"
            role="img"
            aria-label="50-Year Kessler Debris Cascade Trajectory Chart"
            style={{ display: "block" }}
          >
            <defs>
              <linearGradient id="kesslerActiveFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeLineColor} stopOpacity="0.28" />
                <stop offset="100%" stopColor={activeLineColor} stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Legend Row */}
            <g transform={`translate(${padL}, 15)`}>
              <line x1={0} y1={-3} x2={16} y2={-3} stroke={activeLineColor} strokeWidth={2.2} />
              <text x={22} y={1} fill="#cbd5e1" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {t.kesslerLegendActive} ({formatCompactCount(result.debrisYear50Active)})
              </text>
              <line
                x1={230}
                y1={-3}
                x2={246}
                y2={-3}
                stroke="#34D399"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
              <text x={252} y={1} fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {t.kesslerLegendMitigated} ({formatCompactCount(result.debrisYear50Mitigated)})
              </text>
            </g>

            {/* Plot Background */}
            <rect
              x={padL}
              y={padT}
              width={plotW}
              height={plotH}
              fill="#040811"
              stroke="rgba(148,163,184,0.16)"
            />

            {/* Y-Axis Gridlines */}
            {yTicks.map((val, idx) => {
              const y = toY(val);
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={padL + plotW}
                    y2={y}
                    stroke="rgba(148,163,184,0.12)"
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 7}
                    y={y + 3.5}
                    fill="#64748b"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="end"
                  >
                    {formatCompactCount(val)}
                  </text>
                </g>
              );
            })}

            {/* Initial Baseline Dotted Line */}
            <line
              x1={padL}
              y1={toY(initialDebrisCount)}
              x2={padL + plotW}
              y2={toY(initialDebrisCount)}
              stroke="rgba(148,163,184,0.34)"
              strokeDasharray="2 3"
            />

            {/* X-Axis Ticks */}
            {xTicks.map((yr) => {
              const x = toX(yr);
              return (
                <g key={yr}>
                  <line
                    x1={x}
                    y1={padT}
                    x2={x}
                    y2={padT + plotH}
                    stroke="rgba(148,163,184,0.08)"
                  />
                  <text
                    x={x}
                    y={svgH - 10}
                    fill="#64748b"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="middle"
                  >
                    Y+{yr}
                  </text>
                </g>
              );
            })}

            {/* Area & Dual Trajectory Curves */}
            <path d={activeAreaPath} fill="url(#kesslerActiveFill)" />
            <polyline
              fill="none"
              stroke="#34D399"
              strokeWidth={1.8}
              strokeDasharray="5 3"
              points={mitigatedPoints}
            />
            <polyline
              fill="none"
              stroke={activeLineColor}
              strokeWidth={2.3}
              points={activePoints}
            />

            {/* Terminal Year-50 Dots */}
            <circle
              cx={toX(50)}
              cy={toY(result.debrisYear50Active)}
              r={4}
              fill={activeLineColor}
            />
            <circle
              cx={toX(50)}
              cy={toY(result.debrisYear50Mitigated)}
              r={3.5}
              fill="#34D399"
            />
          </svg>

          <div className="kessler-chart-foot">
            <span>
              {t.kesslerGrowthLabel}:{" "}
              <strong style={{ color: activeLineColor }}>
                {result.kesslerGrowthRatio.toFixed(2)}x
              </strong>
            </span>
            <span>
              {t.kesslerBreakupsLabel}:{" "}
              <strong style={{ color: "var(--text-primary)" }}>
                {result.cumulativeBreakups50yrActive.toFixed(1)}
              </strong>{" "}
              vs{" "}
              <strong style={{ color: "var(--emerald)" }}>
                {result.cumulativeBreakups50yrMitigated.toFixed(1)}
              </strong>{" "}
              (FCC 99%)
            </span>
          </div>
        </div>

        {/* 1-Click Mission Risk Dossier Export */}
        <div className="export-actions">
          <button
            type="button"
            className="action-btn secondary"
            style={{ flex: 1 }}
            onClick={handleCopyDossier}
          >
            {t.copyDossier}
          </button>
          <button
            type="button"
            className="action-btn"
            style={{ flex: 1.4, padding: "9px 12px", fontSize: "11px" }}
            onClick={handleDownloadDossier}
          >
            {t.exportDossierBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
