import React, { useMemo } from "react";
import { ConstellationConfig, RoutingComparison, routeIslVsFiber } from "../engines/orbitalEngine";

interface LatencyComparisonChartProps {
  config: ConstellationConfig;
  activeRouting: RoutingComparison;
  onSelectPair: (originId: string, destinationId: string) => void;
}

const BENCHMARK_PAIRS: Array<[string, string]> = [
  ["FRA", "SYD"],
  ["SGN", "NYC"],
  ["NYC", "TYO"],
  ["LON", "SIN"],
  ["NYC", "LON"],
  ["LON", "FRA"],
];

export const LatencyComparisonChart: React.FC<LatencyComparisonChartProps> = ({
  config,
  activeRouting,
  onSelectPair,
}) => {
  const rows = useMemo(() => {
    const pairs: Array<[string, string]> = [...BENCHMARK_PAIRS];
    const activeKey = `${activeRouting.origin.id}-${activeRouting.destination.id}`;
    const reverseKey = `${activeRouting.destination.id}-${activeRouting.origin.id}`;
    const alreadyPresent = pairs.some(
      ([a, b]) => `${a}-${b}` === activeKey || `${a}-${b}` === reverseKey
    );
    if (!alreadyPresent) {
      pairs.unshift([activeRouting.origin.id, activeRouting.destination.id]);
    }
    return pairs.map(([o, d]) => {
      const isActive =
        (o === activeRouting.origin.id && d === activeRouting.destination.id) ||
        (d === activeRouting.origin.id && o === activeRouting.destination.id);
      const data = isActive ? activeRouting : routeIslVsFiber(o, d, config);
      return {
        key: `${o}-${d}`,
        originId: o,
        destinationId: d,
        isActive,
        data,
      };
    });
  }, [config, activeRouting]);

  const maxRtt = Math.max(
    220,
    ...rows.map((r) => Math.max(r.data.fiberRttMs, r.data.leoRttMs))
  );

  const svgWidth = 640;
  const rowHeight = 46;
  const topPad = 28;
  const bottomPad = 28;
  const leftLabelW = 104;
  const rightStatW = 128;
  const plotW = svgWidth - leftLabelW - rightStatW;
  const svgHeight = topPad + rows.length * rowHeight + bottomPad;

  const ticks = [0, 50, 100, 150, 200, 250].filter((t) => t <= maxRtt + 20);

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">
          RTT BENCHMARK // LEO VACUUM OPTICAL ISL VS SUBSEA SMF-28 FIBER
        </span>
        <span className="panel-subtitle">
          C = 299,792 KM/S VS C/1.47 (1.25X CABLE TORTUOSITY)
        </span>
      </div>
      <div className="panel-body">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          width="100%"
          role="img"
          aria-label="LEO Vacuum Optical ISL versus Subsea Fiber Round Trip Latency Comparison"
          style={{ display: "block" }}
        >
          {/* Vertical Gridlines */}
          {ticks.map((tick) => {
            const x = leftLabelW + (tick / maxRtt) * plotW;
            return (
              <g key={tick}>
                <line
                  x1={x}
                  y1={topPad - 8}
                  x2={x}
                  y2={svgHeight - bottomPad}
                  stroke="rgba(148,163,184,0.14)"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={svgHeight - 8}
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  textAnchor="middle"
                >
                  {tick}ms
                </text>
              </g>
            );
          })}

          {/* Legend Header */}
          <g transform={`translate(${leftLabelW}, 14)`}>
            <rect x={0} y={-8} width={10} height={6} fill="#34D399" />
            <text
              x={15}
              y={-2}
              fill="#94a3b8"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              LEO OPTICAL ISL RTT
            </text>
            <rect x={160} y={-8} width={10} height={6} fill="#FBBF24" fillOpacity={0.78} />
            <text
              x={175}
              y={-2}
              fill="#94a3b8"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              SUBSEA FIBER RTT
            </text>
          </g>

          {/* Corridor Bars */}
          {rows.map((row, idx) => {
            const y0 = topPad + idx * rowHeight;
            const leoW = Math.max(2, (row.data.leoRttMs / maxRtt) * plotW);
            const fiberW = Math.max(2, (row.data.fiberRttMs / maxRtt) * plotW);
            const delta = row.data.latencySavingsMs;
            const leoWins = row.data.leoBeatsFiber;

            return (
              <g
                key={row.key}
                style={{ cursor: "pointer" }}
                onClick={() => onSelectPair(row.originId, row.destinationId)}
              >
                {row.isActive && (
                  <rect
                    x={2}
                    y={y0 + 1}
                    width={svgWidth - 4}
                    height={rowHeight - 4}
                    fill="rgba(56, 189, 248, 0.08)"
                    stroke="rgba(56, 189, 248, 0.45)"
                    strokeWidth={1}
                  />
                )}

                <text
                  x={10}
                  y={y0 + 18}
                  fill={row.isActive ? "#38BDF8" : "#E2E8F0"}
                  fontSize="11"
                  fontWeight={row.isActive ? "700" : "600"}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {row.originId} -&gt; {row.destinationId}
                </text>
                <text
                  x={10}
                  y={y0 + 32}
                  fill="#64748b"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {Math.round(row.data.greatCircleKm).toLocaleString()} km
                </text>

                {/* LEO Bar */}
                <rect
                  x={leftLabelW}
                  y={y0 + 8}
                  width={leoW}
                  height={11}
                  fill={leoWins ? "#34D399" : "#38BDF8"}
                />
                <text
                  x={leftLabelW + leoW + 5}
                  y={y0 + 17}
                  fill={leoWins ? "#34D399" : "#38BDF8"}
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {row.data.leoRttMs.toFixed(1)}
                </text>

                {/* Subsea Fiber Bar */}
                <rect
                  x={leftLabelW}
                  y={y0 + 23}
                  width={fiberW}
                  height={10}
                  fill="#FBBF24"
                  fillOpacity={0.75}
                />
                <text
                  x={leftLabelW + fiberW + 5}
                  y={y0 + 31}
                  fill="#FBBF24"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {row.data.fiberRttMs.toFixed(1)}
                </text>

                {/* Delta Callout */}
                <text
                  x={svgWidth - 10}
                  y={y0 + 19}
                  fill={leoWins ? "#34D399" : "#FB7185"}
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  textAnchor="end"
                >
                  {leoWins ? `-${delta.toFixed(1)} ms` : `+${Math.abs(delta).toFixed(1)} ms`}
                </text>
                <text
                  x={svgWidth - 10}
                  y={y0 + 32}
                  fill="#64748b"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  textAnchor="end"
                >
                  {leoWins ? `LEO -${row.data.speedupPct.toFixed(0)}%` : "FIBER SHORT-HAUL"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
