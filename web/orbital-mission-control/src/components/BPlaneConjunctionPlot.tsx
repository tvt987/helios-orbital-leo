import React from "react";
import { ConjunctionAvoidanceResult } from "../engines/orbitalEngine";
import { MissionCopy } from "../i18n";

interface BPlaneConjunctionPlotProps {
  t: MissionCopy;
  assessment: ConjunctionAvoidanceResult;
  burnExecuted: boolean;
}

export const BPlaneConjunctionPlot: React.FC<BPlaneConjunctionPlotProps> = ({
  t,
  assessment,
  burnExecuted,
}) => {
  const width = 420;
  const height = 300;
  const cx = 216;
  const cy = 148;

  const maxSpanX = Math.max(
    260,
    assessment.sigmaRadialM * 4.2,
    Math.abs(assessment.preBurnMissRadialM) * 1.6
  );
  const maxSpanY = Math.max(
    280,
    assessment.sigmaIntrackM * 3.4,
    Math.abs(assessment.preBurnMissIntrackM) * 1.6
  );
  const halfPlotW = 162;
  const halfPlotH = 114;

  const toSvgX = (meters: number) => cx + (meters / maxSpanX) * halfPlotW;
  const toSvgY = (meters: number) => cy - (meters / maxSpanY) * halfPlotH;

  const preX = toSvgX(assessment.preBurnMissRadialM);
  const preY = toSvgY(assessment.preBurnMissIntrackM);

  const rawPostX = toSvgX(assessment.postBurnMissRadialM);
  const rawPostY = toSvgY(assessment.postBurnMissIntrackM);
  const dx = rawPostX - cx;
  const dy = rawPostY - cy;
  const distSvg = Math.hypot(dx, dy) || 1;
  const maxVectorLen = 132;
  const clamped = distSvg > maxVectorLen;
  const postX = clamped ? cx + (dx / distSvg) * maxVectorLen : rawPostX;
  const postY = clamped ? cy + (dy / distSvg) * maxVectorLen : rawPostY;

  const hbrRx = Math.max(4.5, (assessment.hardBodyRadiusM / maxSpanX) * halfPlotW);
  const hbrRy = Math.max(4.5, (assessment.hardBodyRadiusM / maxSpanY) * halfPlotH);

  const sigmas = [1, 2, 3];
  const preLabel = `PRE ${(assessment.preBurnMissKm * 1000).toFixed(0)}m`;
  const postLabel = `POST ${assessment.postBurnMissKm.toFixed(2)} km${clamped ? ` (${t.outside3Sigma})` : ""}`;

  // Place PRE callout pill cleanly in upper-right with guaranteed separation from sigma labels (placed bottom-left)
  const prePillX = Math.min(314, preX + 10);
  const prePillY = Math.max(30, preY - 11);

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">{t.bplaneTitle}</span>
        <span className="panel-subtitle">
          R_HBR = {assessment.hardBodyRadiusM.toFixed(1)} M · V_REL ={" "}
          {assessment.relativeVelocityKmS.toFixed(1)} KM/S
        </span>
      </div>
      <div className="panel-body">
        <div className="bplane-layout">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            width="100%"
            role="img"
            aria-label="2D Encounter B-Plane Miss Distance and Covariance Ellipsoid Plot"
            style={{ display: "block" }}
          >
            {/* Plot Box */}
            <rect
              x={34}
              y={18}
              width={368}
              height={254}
              fill="#040811"
              stroke="rgba(148,163,184,0.18)"
              strokeWidth={1}
            />

            {/* Axes Crosshairs */}
            <line
              x1={34}
              y1={cy}
              x2={402}
              y2={cy}
              stroke="rgba(148,163,184,0.22)"
              strokeDasharray="3 3"
            />
            <line
              x1={cx}
              y1={18}
              x2={cx}
              y2={272}
              stroke="rgba(148,163,184,0.22)"
              strokeDasharray="3 3"
            />

            {/* 3-sigma, 2-sigma, 1-sigma Covariance Ellipses (Labels on Bottom-Left Quadrant -> ZERO Collision with PRE/POST!) */}
            {sigmas
              .slice()
              .reverse()
              .map((k) => {
                const rx = ((assessment.sigmaRadialM * k) / maxSpanX) * halfPlotW;
                const ry = ((assessment.sigmaIntrackM * k) / maxSpanY) * halfPlotH;
                return (
                  <g key={k}>
                    <ellipse
                      cx={cx}
                      cy={cy}
                      rx={rx}
                      ry={ry}
                      fill={
                        k === 1
                          ? "rgba(251, 113, 133, 0.14)"
                          : k === 2
                            ? "rgba(251, 191, 36, 0.06)"
                            : "rgba(56, 189, 248, 0.04)"
                      }
                      stroke={
                        k === 1
                          ? "rgba(251, 113, 133, 0.65)"
                          : k === 2
                            ? "rgba(251, 191, 36, 0.42)"
                            : "rgba(56, 189, 248, 0.35)"
                      }
                      strokeWidth={1}
                      strokeDasharray={k === 3 ? "4 3" : undefined}
                    />
                    <text
                      x={cx - rx + 3}
                      y={cy + 12}
                      fill="#94a3b8"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                      textAnchor="start"
                    >
                      {k}σ
                    </text>
                  </g>
                );
              })}

            {/* Combined Hard-Body Exclusion Disk */}
            <ellipse
              cx={cx}
              cy={cy}
              rx={hbrRx}
              ry={hbrRy}
              fill="rgba(251, 113, 133, 0.45)"
              stroke="#FB7185"
              strokeWidth={1.5}
            />
            <circle cx={cx} cy={cy} r={2.2} fill="#FB7185" />

            {/* Pre-Burn Approach Vector */}
            <line
              x1={cx}
              y1={cy}
              x2={preX}
              y2={preY}
              stroke="#FB7185"
              strokeWidth={1.5}
              strokeDasharray="3 2"
            />
            <circle
              cx={preX}
              cy={preY}
              r={5.5}
              fill={burnExecuted ? "rgba(251,113,133,0.28)" : "#FB7185"}
              stroke="#FB7185"
              strokeWidth={1.5}
            />
            <g transform={`translate(${prePillX}, ${prePillY})`}>
              <rect
                x={0}
                y={0}
                width={78}
                height={18}
                rx={2}
                fill="rgba(4, 8, 17, 0.92)"
                stroke="rgba(251, 113, 133, 0.5)"
                strokeWidth={0.8}
              />
              <text
                x={6}
                y={12.5}
                fill="#FB7185"
                fontSize="10"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {preLabel}
              </text>
            </g>

            {/* Post-Burn Maneuver Displacement Vector */}
            <line
              x1={preX}
              y1={preY}
              x2={postX}
              y2={postY}
              stroke="#34D399"
              strokeWidth={burnExecuted ? 2.2 : 1.4}
              strokeDasharray={burnExecuted ? undefined : "5 3"}
            />
            <circle
              cx={postX}
              cy={postY}
              r={6}
              fill={burnExecuted ? "#34D399" : "rgba(52,211,153,0.24)"}
              stroke="#34D399"
              strokeWidth={1.8}
            />
            <g transform={`translate(${Math.max(44, Math.min(204, postX - 160))}, 24)`}>
              <rect
                x={0}
                y={0}
                width={186}
                height={19}
                rx={2}
                fill="rgba(4, 8, 17, 0.92)"
                stroke="rgba(52, 211, 153, 0.5)"
                strokeWidth={0.8}
              />
              <text
                x={93}
                y={13}
                fill="#34D399"
                fontSize="10"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                textAnchor="middle"
              >
                {postLabel}
              </text>
            </g>

            {/* Axis Labels */}
            <text
              x={cx}
              y={290}
              fill="#94a3b8"
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
              textAnchor="middle"
            >
              {t.radialAxisLabel} [±{Math.round(maxSpanX)} M]
            </text>
            <text
              x={15}
              y={148}
              fill="#94a3b8"
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
              textAnchor="middle"
              transform="rotate(-90 15 148)"
            >
              {t.intrackAxisLabel} [±{Math.round(maxSpanY)} M]
            </text>
          </svg>

          {/* Dedicated Responsive HTML Telemetry Audit Card — Crisp on BOTH Desktop & Mobile */}
          <div className="bplane-audit-card">
            <div className="bplane-audit-title">{t.bplaneAuditHeader}</div>
            <div className="bplane-audit-grid">
              <div className="bplane-audit-item">
                <span className="metric-label">{t.preBurnMiss}</span>
                <span className="bplane-val coral">
                  {(assessment.preBurnMissKm * 1000).toFixed(1)} m
                </span>
              </div>
              <div className="bplane-audit-item">
                <span className="metric-label">{t.preBurnPc}</span>
                <span className="bplane-val coral">{assessment.preBurnPc.toExponential(3)}</span>
              </div>
              <div className="bplane-audit-item">
                <span className="metric-label">{t.postBurnMiss}</span>
                <span className="bplane-val emerald">{assessment.postBurnMissKm.toFixed(3)} km</span>
              </div>
              <div className="bplane-audit-item">
                <span className="metric-label">{t.postBurnPc}</span>
                <span className="bplane-val emerald">
                  {assessment.postBurnPc < 1e-12
                    ? "< 1.000e-12"
                    : assessment.postBurnPc.toExponential(3)}
                </span>
              </div>
            </div>
            <div className="bplane-audit-state">
              <span className="metric-label">{t.executionState}</span>
              <span className={`bplane-state-val ${burnExecuted ? "emerald" : "gold"}`}>
                {burnExecuted ? t.camExecutedNominal : t.camArmedStandby}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
