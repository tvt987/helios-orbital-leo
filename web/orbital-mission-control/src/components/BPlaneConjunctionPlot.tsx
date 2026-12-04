import React from "react";
import { ConjunctionAvoidanceResult } from "../engines/orbitalEngine";

interface BPlaneConjunctionPlotProps {
  assessment: ConjunctionAvoidanceResult;
  burnExecuted: boolean;
}

export const BPlaneConjunctionPlot: React.FC<BPlaneConjunctionPlotProps> = ({
  assessment,
  burnExecuted,
}) => {
  const width = 640;
  const height = 310;
  const cx = 215;
  const cy = 160;

  // Frame covers 3.5-sigma covariance around debris center (0, 0) for crisp B-plane resolution
  const maxSpanX = Math.max(260, assessment.sigmaRadialM * 4.2, Math.abs(assessment.preBurnMissRadialM) * 1.6);
  const maxSpanY = Math.max(280, assessment.sigmaIntrackM * 3.4, Math.abs(assessment.preBurnMissIntrackM) * 1.6);
  const halfPlotW = 165;
  const halfPlotH = 120;

  const toSvgX = (meters: number) => cx + (meters / maxSpanX) * halfPlotW;
  const toSvgY = (meters: number) => cy - (meters / maxSpanY) * halfPlotH;

  const preX = toSvgX(assessment.preBurnMissRadialM);
  const preY = toSvgY(assessment.preBurnMissIntrackM);

  // Clamp post-burn marker to outer safe margin boundary with directional vector if far outside 3-sigma frame
  const rawPostX = toSvgX(assessment.postBurnMissRadialM);
  const rawPostY = toSvgY(assessment.postBurnMissIntrackM);
  const dx = rawPostX - cx;
  const dy = rawPostY - cy;
  const distSvg = Math.hypot(dx, dy) || 1;
  const maxVectorLen = 148;
  const clamped = distSvg > maxVectorLen;
  const postX = clamped ? cx + (dx / distSvg) * maxVectorLen : rawPostX;
  const postY = clamped ? cy + (dy / distSvg) * maxVectorLen : rawPostY;

  const hbrRx = Math.max(4, (assessment.hardBodyRadiusM / maxSpanX) * halfPlotW);
  const hbrRy = Math.max(4, (assessment.hardBodyRadiusM / maxSpanY) * halfPlotH);

  const sigmas = [1, 2, 3];

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">
          2D ENCOUNTER B-PLANE COVARIANCE PLOT // FOSTER-1992 INTEGRAL
        </span>
        <span className="panel-subtitle">
          R_HBR = {assessment.hardBodyRadiusM.toFixed(1)} M · V_REL ={" "}
          {assessment.relativeVelocityKmS.toFixed(1)} KM/S
        </span>
      </div>
      <div className="panel-body">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="img"
          aria-label="2D Encounter B-Plane Miss Distance and Covariance Ellipsoid Plot"
          style={{ display: "block" }}
        >
          {/* Plot Box */}
          <rect
            x={26}
            y={22}
            width={378}
            height={264}
            fill="#040811"
            stroke="rgba(148,163,184,0.18)"
            strokeWidth={1}
          />

          {/* Axes Crosshairs */}
          <line
            x1={26}
            y1={cy}
            x2={404}
            y2={cy}
            stroke="rgba(148,163,184,0.22)"
            strokeDasharray="3 3"
          />
          <line
            x1={cx}
            y1={22}
            x2={cx}
            y2={286}
            stroke="rgba(148,163,184,0.22)"
            strokeDasharray="3 3"
          />

          {/* 3-sigma, 2-sigma, 1-sigma Covariance Ellipses centered on Debris Origin */}
          {sigmas
            .slice()
            .reverse()
            .map((k) => {
              const rx = (assessment.sigmaRadialM * k / maxSpanX) * halfPlotW;
              const ry = (assessment.sigmaIntrackM * k / maxSpanY) * halfPlotH;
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
                    x={cx + rx - 2}
                    y={cy - 4}
                    fill="#64748b"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="end"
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
            strokeWidth={1.4}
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
          <text
            x={preX + 8}
            y={preY + 3}
            fill="#FB7185"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            PRE {(assessment.preBurnMissKm * 1000).toFixed(0)}m
          </text>

          {/* Post-Burn Maneuver Displacement Vector */}
          <line
            x1={preX}
            y1={preY}
            x2={postX}
            y2={postY}
            stroke="#34D399"
            strokeWidth={burnExecuted ? 2.2 : 1.3}
            strokeDasharray={burnExecuted ? undefined : "5 3"}
          />
          <circle
            cx={postX}
            cy={postY}
            r={6}
            fill={burnExecuted ? "#34D399" : "rgba(52,211,153,0.22)"}
            stroke="#34D399"
            strokeWidth={1.8}
          />
          <text
            x={Math.min(392, postX - 4)}
            y={Math.max(36, postY - 10)}
            fill="#34D399"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
            textAnchor="end"
          >
            POST {assessment.postBurnMissKm.toFixed(2)} km {clamped ? "(OUTSIDE 3σ)" : ""}
          </text>

          {/* Axis Labels */}
          <text
            x={215}
            y={302}
            fill="#94a3b8"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
            textAnchor="middle"
          >
            RADIAL MISS ΔR [±{Math.round(maxSpanX)} M]
          </text>
          <text
            x={14}
            y={155}
            fill="#94a3b8"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
            textAnchor="middle"
            transform="rotate(-90 14 155)"
          >
            IN-TRACK ΔT [±{Math.round(maxSpanY)} M]
          </text>

          {/* Right Telemetry Readout Block inside SVG */}
          <g transform="translate(420, 26)">
            <rect
              x={0}
              y={0}
              width={208}
              height={260}
              fill="#060B16"
              stroke="rgba(148,163,184,0.18)"
            />
            <text
              x={12}
              y={22}
              fill="#38BDF8"
              fontSize="10"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              B-PLANE CONJUNCTION AUDIT
            </text>
            <line x1={12} y1={31} x2={196} y2={31} stroke="rgba(148,163,184,0.16)" />

            <text x={12} y={52} fill="#64748b" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              PRE-BURN MISS
            </text>
            <text x={12} y={68} fill="#FB7185" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {(assessment.preBurnMissKm * 1000).toFixed(1)} m
            </text>

            <text x={12} y={92} fill="#64748b" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              PRE-BURN FOSTER Pc
            </text>
            <text x={12} y={108} fill="#FB7185" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {assessment.preBurnPc.toExponential(3)}
            </text>

            <line x1={12} y1={124} x2={196} y2={124} stroke="rgba(148,163,184,0.16)" />

            <text x={12} y={145} fill="#64748b" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              POST-BURN MISS
            </text>
            <text x={12} y={161} fill="#34D399" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {assessment.postBurnMissKm.toFixed(3)} km
            </text>

            <text x={12} y={185} fill="#64748b" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              POST-BURN FOSTER Pc
            </text>
            <text x={12} y={201} fill="#34D399" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {assessment.postBurnPc < 1e-12 ? "< 1.000e-12" : assessment.postBurnPc.toExponential(3)}
            </text>

            <text x={12} y={226} fill="#64748b" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              EXECUTION STATE
            </text>
            <text
              x={12}
              y={243}
              fill={burnExecuted ? "#34D399" : "#FBBF24"}
              fontSize="11"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {burnExecuted ? "CAM EXECUTED // NOMINAL" : "CAM ARMED // STANDBY"}
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
};
