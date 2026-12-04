import React from "react";
import { LinkBudgetResult } from "../engines/orbitalEngine";
import { MissionCopy } from "../i18n";

interface LinkBudgetDiversityLabProps {
  t: MissionCopy;
  elevationDeg: number;
  onElevationChange: (val: number) => void;
  carrierFreqGhz: number;
  onCarrierFreqChange: (val: number) => void;
  rainRateMmHr: number;
  onRainRateChange: (val: number) => void;
  cloudCoverPct: number;
  onCloudCoverChange: (val: number) => void;
  bandwidthMhz: number;
  onBandwidthChange: (val: number) => void;
  siteDiversityActive: boolean;
  onToggleSiteDiversity: () => void;
  result: LinkBudgetResult;
}

export const LinkBudgetDiversityLab: React.FC<LinkBudgetDiversityLabProps> = ({
  t,
  elevationDeg,
  onElevationChange,
  carrierFreqGhz,
  onCarrierFreqChange,
  rainRateMmHr,
  onRainRateChange,
  cloudCoverPct,
  onCloudCoverChange,
  bandwidthMhz,
  onBandwidthChange,
  siteDiversityActive,
  onToggleSiteDiversity,
  result,
}) => {
  const presets = [
    { id: "clear", label: t.presetClearSky, el: 35, freq: 28, rain: 0, cloud: 5, div: false },
    { id: "mod", label: t.presetModerateRain, el: 35, freq: 28, rain: 12, cloud: 45, div: false },
    { id: "heavy", label: t.presetTropicalStorm, el: 35, freq: 28, rain: 25, cloud: 65, div: false },
    { id: "monsoon", label: t.presetMonsoon65, el: 35, freq: 28, rain: 65, cloud: 92, div: false },
    { id: "qv", label: t.presetQv40Ghz, el: 35, freq: 40, rain: 20, cloud: 50, div: false },
  ];

  const applyPreset = (p: (typeof presets)[number]) => {
    onElevationChange(p.el);
    onCarrierFreqChange(p.freq);
    onRainRateChange(p.rain);
    onCloudCoverChange(p.cloud);
    if (siteDiversityActive !== p.div) {
      onToggleSiteDiversity();
    }
  };

  // Dual-axis SVG Chart: Elevation (10°..90°) vs Throughput (Mbps, Left) & Primary Margin (dB, Right)
  const svgW = 540;
  const svgH = 225;
  const padL = 54;
  const padR = 46;
  const padT = 32;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxMbps = Math.max(
    3000,
    ...result.elevationCurve.map((pt) =>
      Math.max(pt.kaThroughputMbps, pt.kaDiversityThroughputMbps)
    )
  );
  const niceMaxMbps = Math.ceil(maxMbps / 500) * 500;
  const minMarginDb = -15;
  const maxMarginDb = 20;

  const toX = (el: number) => padL + ((el - 10) / 80) * plotW;
  const toYmbps = (mbps: number) =>
    padT + plotH - (Math.max(0, Math.min(niceMaxMbps, mbps)) / niceMaxMbps) * plotH;
  const toYdb = (db: number) =>
    padT +
    plotH -
    ((Math.max(minMarginDb, Math.min(maxMarginDb, db)) - minMarginDb) /
      (maxMarginDb - minMarginDb)) *
      plotH;

  const primaryKaPts = result.elevationCurve
    .map((pt) => `${toX(pt.elevationDeg).toFixed(1)},${toYmbps(pt.kaThroughputMbps).toFixed(1)}`)
    .join(" ");
  const diversityKaPts = result.elevationCurve
    .map(
      (pt) =>
        `${toX(pt.elevationDeg).toFixed(1)},${toYmbps(pt.kaDiversityThroughputMbps).toFixed(1)}`
    )
    .join(" ");
  const marginPts = result.elevationCurve
    .map((pt) => `${toX(pt.elevationDeg).toFixed(1)},${toYdb(pt.esN0MarginDb).toFixed(1)}`)
    .join(" ");

  const primaryAreaPath = `M ${toX(10).toFixed(1)},${(padT + plotH).toFixed(1)} L ${result.elevationCurve
    .map((pt) => `${toX(pt.elevationDeg).toFixed(1)},${toYmbps(pt.kaThroughputMbps).toFixed(1)}`)
    .join(" L ")} L ${toX(90).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const yMbpsTicks = [0, 0.25, 0.5, 0.75, 1.0].map((f) => niceMaxMbps * f);
  const yDbTicks = [-15, -5, 0, 10, 20];
  const xElTicks = [10, 20, 35, 50, 70, 90];

  const statusBadgeText =
    result.linkStatus === "NOMINAL_HIGH_CAPACITY"
      ? t.linkStatusNominal
      : result.linkStatus === "DEGRADED_ACM_STEPDOWN"
        ? t.linkStatusDegraded
        : t.linkStatusOutage;

  const statusBadgeClass =
    result.linkStatus === "NOMINAL_HIGH_CAPACITY"
      ? "nominal"
      : result.linkStatus === "DEGRADED_ACM_STEPDOWN"
        ? "amber"
        : "red";

  const bearerText =
    result.recommendedBearer === "OPTICAL_1550NM"
      ? t.bearerOptical
      : result.recommendedBearer === "KA_BAND_RF"
        ? t.bearerKaRf
        : t.bearerDiversityReq;

  const activeX = toX(elevationDeg);
  const activeY = toYmbps(result.kaThroughputMbps);

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">{t.tab05Header}</span>
        <span className="panel-subtitle">{t.tab05Sub}</span>
      </div>

      <div className="panel-body">
        {/* Propagation & Monsoon Presets */}
        <div className="field">
          <div className="field-label">
            <span>{t.linkPresetsLabel}</span>
            <span className="field-value">
              {carrierFreqGhz.toFixed(0)} GHZ · {rainRateMmHr.toFixed(0)} MM/HR
            </span>
          </div>
          <div className="preset-row">
            {presets.map((p) => {
              const isMatch =
                Math.abs(rainRateMmHr - p.rain) < 1 && Math.abs(carrierFreqGhz - p.freq) < 0.5;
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

        {/* Sliders Row 1: Elevation + Carrier Freq */}
        <div className="control-grid">
          <div className="field">
            <label className="field-label" htmlFor="link-el-range">
              <span>{t.elevationAngleLabel}</span>
              <span className="field-value">{elevationDeg.toFixed(0)} DEG</span>
            </label>
            <input
              id="link-el-range"
              type="range"
              className="range-input"
              min={10}
              max={90}
              step={5}
              value={elevationDeg}
              onChange={(e) => onElevationChange(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="link-freq-select">
              <span>{t.carrierFreqLabel}</span>
              <span className="field-value">{carrierFreqGhz.toFixed(1)} GHZ</span>
            </label>
            <select
              id="link-freq-select"
              className="select-input"
              value={carrierFreqGhz}
              onChange={(e) => onCarrierFreqChange(Number(e.target.value))}
            >
              <option value={14}>KU-BAND FEEDER (14.0 GHZ)</option>
              <option value={20}>KA-BAND DOWNLINK (20.0 GHZ)</option>
              <option value={28}>KA-BAND FEEDER (28.0 GHZ)</option>
              <option value={40}>Q/V-BAND HIGH-CAP (40.0 GHZ)</option>
            </select>
          </div>
        </div>

        {/* Sliders Row 2: Rain Rate + Cloud Cover + Bandwidth */}
        <div className="control-grid-3">
          <div className="field">
            <label className="field-label" htmlFor="link-rain-range">
              <span>{t.rainRateLabel}</span>
              <span className="field-value">{rainRateMmHr} MM/HR</span>
            </label>
            <input
              id="link-rain-range"
              type="range"
              className="range-input"
              min={0}
              max={80}
              step={1}
              value={rainRateMmHr}
              onChange={(e) => onRainRateChange(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="link-cloud-range">
              <span>{t.cloudCoverLabel}</span>
              <span className="field-value">{cloudCoverPct}%</span>
            </label>
            <input
              id="link-cloud-range"
              type="range"
              className="range-input"
              min={0}
              max={100}
              step={5}
              value={cloudCoverPct}
              onChange={(e) => onCloudCoverChange(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="link-bw-range">
              <span>{t.bandwidthLabel}</span>
              <span className="field-value">{bandwidthMhz} MHZ</span>
            </label>
            <input
              id="link-bw-range"
              type="range"
              className="range-input"
              min={250}
              max={1000}
              step={50}
              value={bandwidthMhz}
              onChange={(e) => onBandwidthChange(Number(e.target.value))}
            />
          </div>
        </div>

        {/* 1-Click Site Diversity Gateway Handover Command */}
        <button
          type="button"
          className={`action-btn ${!siteDiversityActive && result.primaryKaThroughputMbps < 1400 ? "burn-armed" : ""}`}
          onClick={onToggleSiteDiversity}
        >
          {siteDiversityActive
            ? `${t.diversityActiveBtn} (+${(result.diversityGainMbps / 1000).toFixed(2)} GBPS)`
            : `${t.diversityActivateBtn} (-> ${(result.diversityKaThroughputMbps / 1000).toFixed(2)} GBPS)`}
        </button>

        {/* RF + Optical Telemetry Cards */}
        <div className="metric-grid">
          <div className="metric-card highlight-ice">
            <span className="metric-label">{t.slantFsplLabel}</span>
            <span className="metric-val ice">{result.fsplDb.toFixed(2)} dB</span>
            <span className="metric-note">
              d = {result.slantRangeKm.toFixed(1)} km · gas {result.gaseousLossDb.toFixed(2)} dB
            </span>
          </div>

          <div className={`metric-card ${result.rainFadeDb >= 15 ? "highlight-coral" : ""}`}>
            <span className="metric-label">{t.rainFadeLabel}</span>
            <span className={`metric-val ${result.rainFadeDb >= 15 ? "coral" : "gold"}`}>
              {result.rainFadeDb.toFixed(2)} dB
            </span>
            <span className="metric-note">
              γ_R {result.rainSpecificAttenDbKm.toFixed(2)} dB/km · FSO cloud {result.opticalCloudAttenDb.toFixed(1)} dB
            </span>
          </div>

          <div className="metric-card">
            <span className="metric-label">{t.cn0ModcodLabel}</span>
            <span className="metric-val">{result.activeModcod}</span>
            <span className="metric-note">
              C/N0 {result.cN0DbHz.toFixed(1)} dB-Hz · Margin{" "}
              {result.ebN0MarginDb >= 0 ? "+" : ""}
              {result.ebN0MarginDb.toFixed(2)} dB
            </span>
          </div>

          <div
            className={`metric-card ${
              result.kaThroughputMbps >= 1400
                ? "highlight-emerald"
                : result.kaThroughputMbps > 0
                  ? ""
                  : "highlight-coral"
            }`}
          >
            <span className="metric-label">{t.feederThroughputLabel}</span>
            <span
              className={`metric-val ${
                result.kaThroughputMbps >= 1400
                  ? "emerald"
                  : result.kaThroughputMbps > 0
                    ? "gold"
                    : "coral"
              }`}
            >
              {result.kaThroughputMbps >= 1000
                ? `${(result.kaThroughputMbps / 1000).toFixed(2)} Gbps`
                : `${result.kaThroughputMbps.toFixed(0)} Mbps`}
            </span>
            <span className="metric-note">
              {t.opticalCompareLabel}:{" "}
              {result.opticalThroughputMbps > 0
                ? `${(result.opticalThroughputMbps / 1000).toFixed(1)} Gbps`
                : "CLOUD BLOCKED"}{" "}
              · {bearerText}
            </span>
          </div>
        </div>

        {/* SVG Elevation (10°–90°) vs Throughput & Rain-Fade Margin Curve */}
        <div className="kessler-chart-box">
          <div className="kessler-chart-head">
            <span className="field-label" style={{ margin: 0 }}>
              <span>{t.linkCurveTitle}</span>
            </span>
            <span
              className={`status-pill ${statusBadgeClass}`}
              style={{ fontSize: "10px", padding: "2px 8px" }}
            >
              <span className="status-dot" />
              {statusBadgeText}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            width="100%"
            role="img"
            aria-label="Elevation Angle versus Ka-Band Throughput, Site Diversity Recovery, and Rain-Fade Link Margin"
            style={{ display: "block" }}
          >
            <defs>
              <linearGradient id="kaPrimaryFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Legend Row */}
            <g transform={`translate(${padL}, 15)`}>
              <line x1={0} y1={-3} x2={14} y2={-3} stroke="#38BDF8" strokeWidth={2.2} />
              <text x={19} y={1} fill="#cbd5e1" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                {t.linkCurveLegendPrimary}
              </text>
              <line
                x1={162}
                y1={-3}
                x2={176}
                y2={-3}
                stroke="#34D399"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
              <text x={181} y={1} fill="#34D399" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                {t.linkCurveLegendDiversity}
              </text>
              <line
                x1={322}
                y1={-3}
                x2={336}
                y2={-3}
                stroke="#FBBF24"
                strokeWidth={1.8}
              />
              <text x={341} y={1} fill="#FBBF24" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                {t.linkCurveLegendMargin}
              </text>
            </g>

            {/* Plot Frame */}
            <rect
              x={padL}
              y={padT}
              width={plotW}
              height={plotH}
              fill="#040811"
              stroke="rgba(148,163,184,0.16)"
            />

            {/* Left Y-Axis (Mbps) Gridlines */}
            {yMbpsTicks.map((val, idx) => {
              const y = toYmbps(val);
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={padL + plotW}
                    y2={y}
                    stroke="rgba(148,163,184,0.12)"
                  />
                  <text
                    x={padL - 6}
                    y={y + 3.5}
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="end"
                  >
                    {val >= 1000 ? `${(val / 1000).toFixed(1)}G` : `${Math.round(val)}M`}
                  </text>
                </g>
              );
            })}

            {/* Right Y-Axis (dB Margin) Labels */}
            {yDbTicks.map((db) => {
              const y = toYdb(db);
              return (
                <text
                  key={db}
                  x={padL + plotW + 6}
                  y={y + 3.5}
                  fill={db === 0 ? "#FB7185" : "#FBBF24"}
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                  textAnchor="start"
                >
                  {db > 0 ? `+${db}` : db}dB
                </text>
              );
            })}

            {/* 0 dB Outage Threshold Line */}
            <line
              x1={padL}
              y1={toYdb(0)}
              x2={padL + plotW}
              y2={toYdb(0)}
              stroke="rgba(251, 113, 133, 0.35)"
              strokeDasharray="2 3"
            />

            {/* X-Axis Elevation Ticks */}
            {xElTicks.map((el) => {
              const x = toX(el);
              return (
                <g key={el}>
                  <line
                    x1={x}
                    y1={padT}
                    x2={x}
                    y2={padT + plotH}
                    stroke="rgba(148,163,184,0.08)"
                  />
                  <text
                    x={x}
                    y={svgH - 9}
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="middle"
                  >
                    {el}°
                  </text>
                </g>
              );
            })}

            {/* Curves: Primary Ka Area + Line, Site Diversity Ka Dashed, Margin Curve */}
            <path d={primaryAreaPath} fill="url(#kaPrimaryFill)" />
            <polyline
              fill="none"
              stroke="#34D399"
              strokeWidth={2}
              strokeDasharray="5 3"
              points={diversityKaPts}
            />
            <polyline
              fill="none"
              stroke="#38BDF8"
              strokeWidth={2.3}
              points={primaryKaPts}
            />
            <polyline
              fill="none"
              stroke="#FBBF24"
              strokeWidth={1.6}
              strokeOpacity={0.9}
              points={marginPts}
            />

            {/* Active Elevation Crosshair & Operating Dot */}
            <line
              x1={activeX}
              y1={padT}
              x2={activeX}
              y2={padT + plotH}
              stroke="rgba(226,232,240,0.45)"
              strokeDasharray="3 2"
            />
            <circle
              cx={activeX}
              cy={activeY}
              r={4.8}
              fill={siteDiversityActive ? "#34D399" : "#38BDF8"}
              stroke="#03060e"
              strokeWidth={1.5}
            />
          </svg>

          <div className="kessler-chart-foot">
            <span>
              {t.diversityRecoveryNote}
            </span>
            <span>
              {t.recommendedBearerLabel}:{" "}
              <strong style={{ color: "var(--emerald)" }}>{bearerText}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LinkBudgetDiversityLab;
