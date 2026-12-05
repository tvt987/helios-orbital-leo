import React from "react";
import {
  ConjunctionAvoidanceResult,
  ConstellationConfig,
  ConstellationState,
  J2SecularRates,
  LinkBudgetResult,
  MissionRiskDossier,
  OpticalIslLinkBudget,
  RoutingComparison,
  STATION_LIST,
  SolarDragKesslerResult,
} from "../engines/orbitalEngine";
import { MissionCopy } from "../i18n";
import { BPlaneConjunctionPlot } from "./BPlaneConjunctionPlot";
import { ConjunctionLabPanel, ThreatPreset } from "./ConjunctionLabPanel";
import { LatencyComparisonChart } from "./LatencyComparisonChart";
import { LinkBudgetDiversityLab } from "./LinkBudgetDiversityLab";
import { SolarStormKesslerLab } from "./SolarStormKesslerLab";
import { TelemetryExportPanel } from "./TelemetryExportPanel";

export type DeepLabKey = "ISL" | "CONJUNCTION" | "STORM" | "LINK" | "EXPORT";

const CORRIDOR_PRESETS: Array<{ label: string; origin: string; dest: string }> = [
  { label: "NYC -> TYO", origin: "NYC", dest: "TYO" },
  { label: "FRA -> SYD", origin: "FRA", dest: "SYD" },
  { label: "SGN -> NYC", origin: "SGN", dest: "NYC" },
  { label: "LON -> SIN", origin: "LON", dest: "SIN" },
  { label: "NYC -> LON", origin: "NYC", dest: "LON" },
  { label: "LON -> FRA", origin: "LON", dest: "FRA" },
];

export interface OrbitalDeepWorkbenchProps {
  t: MissionCopy;
  activeLab: DeepLabKey;
  onSelectLab: (lab: DeepLabKey) => void;
  constellationConfig: ConstellationConfig;
  constellation: ConstellationState;
  j2Rates: J2SecularRates;
  opticalIslBudget: OpticalIslLinkBudget;
  routing: RoutingComparison;
  originId: string;
  destinationId: string;
  onOriginChange: (id: string) => void;
  onDestChange: (id: string) => void;
  onSelectCorridor: (origin: string, dest: string) => void;
  altitudeKm: number;
  onAltitudeChange: (alt: number) => void;
  inclinationDeg: number;
  onInclinationChange: (inc: number) => void;
  numPlanes: number;
  onNumPlanesChange: (p: number) => void;
  satsPerPlane: number;
  onSatsPerPlaneChange: (s: number) => void;
  assessment: ConjunctionAvoidanceResult;
  safeTargetSatId: string;
  debrisId: string;
  missRadialM: number;
  missIntrackM: number;
  deltaAltitudeKm: number;
  leadOrbits: number;
  wetMassKg: number;
  ispS: number;
  burnExecuted: boolean;
  onApplyThreatPreset: (preset: ThreatPreset) => void;
  onTargetSatChange: (satId: string) => void;
  onDebrisChange: (debrisId: string) => void;
  onMissRadialChange: (val: number) => void;
  onMissIntrackChange: (val: number) => void;
  onDeltaAltitudeChange: (val: number) => void;
  onLeadOrbitsChange: (val: number) => void;
  onWetMassChange: (val: number) => void;
  onIspChange: (val: number) => void;
  onExecuteBurn: () => void;
  onResetConjunction: () => void;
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
  solarKessler: SolarDragKesslerResult;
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
  linkBudget: LinkBudgetResult;
  missionDossier: MissionRiskDossier;
}

/**
 * Single unified below-the-fold FDS Deep Workbench (bundled into ONE `workbench-deep` chunk per Rule 5).
 */
export const OrbitalDeepWorkbench: React.FC<OrbitalDeepWorkbenchProps> = (props) => {
  const {
    t,
    activeLab,
    onSelectLab,
    constellationConfig,
    constellation,
    j2Rates,
    opticalIslBudget,
    routing,
    originId,
    destinationId,
    onOriginChange,
    onDestChange,
    onSelectCorridor,
    altitudeKm,
    onAltitudeChange,
    inclinationDeg,
    onInclinationChange,
    numPlanes,
    onNumPlanesChange,
    satsPerPlane,
    onSatsPerPlaneChange,
    assessment,
    safeTargetSatId,
    debrisId,
    missRadialM,
    missIntrackM,
    deltaAltitudeKm,
    leadOrbits,
    wetMassKg,
    ispS,
    burnExecuted,
    onApplyThreatPreset,
    onTargetSatChange,
    onDebrisChange,
    onMissRadialChange,
    onMissIntrackChange,
    onDeltaAltitudeChange,
    onLeadOrbitsChange,
    onWetMassChange,
    onIspChange,
    onExecuteBurn,
    onResetConjunction,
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
    solarKessler,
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
    linkBudget,
    missionDossier,
  } = props;

  return (
    <section id="deep-fds-workbench" className="deep-workbench-section cv-auto" aria-label="Deep Astrodynamics Workbench">
      {/* Unified Deep Workbench Navigation Strip */}
      <div className="deep-lab-bar" role="tablist" aria-label="Flight Dynamics Modules">
        {(
          [
            ["ISL", t.labIsl],
            ["CONJUNCTION", t.labConjunction],
            ["STORM", t.labStorm],
            ["LINK", t.labLink],
            ["EXPORT", t.labExport],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeLab === key}
            data-testid={`lab-tab-${key.toLowerCase()}`}
            className={`deep-lab-btn ${activeLab === key ? "active" : ""}`}
            onClick={() => onSelectLab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Primary Active Coupled Module + Paired Analytical Visualization */}
      <div className="deep-workbench-grid">
        <div className="deep-col-primary">
          {activeLab === "ISL" && (
            <div className="panel">
              <div className="panel-header">
                <span className="panel-title">{t.tab01Header}</span>
                <span className="panel-subtitle">
                  {constellation.islLinks.length} {t.activeLaserLinks} · J2 Ω̇{" "}
                  {j2Rates.raanRateDegDay.toFixed(2)}°/d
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
                          onClick={() => onSelectCorridor(p.origin, p.dest)}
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
                      onChange={(e) => onOriginChange(e.target.value)}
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
                      onChange={(e) => onDestChange(e.target.value)}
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
                    <label className="field-label" htmlFor="alt-range-deep">
                      <span>{t.shellAltitude}</span>
                      <span className="field-value">{altitudeKm} KM</span>
                    </label>
                    <input
                      id="alt-range-deep"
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
                    <label className="field-label" htmlFor="inc-range-deep">
                      <span>{t.inclination}</span>
                      <span className="field-value">{inclinationDeg} DEG</span>
                    </label>
                    <input
                      id="inc-range-deep"
                      type="range"
                      className="range-input"
                      min={35}
                      max={98}
                      step={1}
                      value={inclinationDeg}
                      onChange={(e) => onInclinationChange(Number(e.target.value))}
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
                      onChange={(e) => onNumPlanesChange(Number(e.target.value))}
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
                      onChange={(e) => onSatsPerPlaneChange(Number(e.target.value))}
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
                      {Math.round(routing.leoTotalPathKm).toLocaleString()} km · {routing.hopCount} hops
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">{t.subseaFiberRtt}</span>
                    <span className="metric-val gold">{routing.fiberRttMs.toFixed(2)} ms</span>
                    <span className="metric-note">
                      {Math.round(routing.subseaFiberKm).toLocaleString()} km (n=1.47)
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">{t.railIslShannon}</span>
                    <span className="metric-val ice">
                      {opticalIslBudget.shannonThroughputGbps.toFixed(1)} Gbps
                    </span>
                    <span className="metric-note">
                      C/N0 {opticalIslBudget.cN0DbHz.toFixed(1)} dB-Hz · SNR {opticalIslBudget.snrDb.toFixed(1)} dB
                    </span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">{t.railJ2Raan}</span>
                    <span className="metric-val gold">
                      {j2Rates.raanRateDegDay.toFixed(3)}°/d
                    </span>
                    <span className="metric-note">
                      ω̇ {j2Rates.argpRateDegDay.toFixed(2)}°/d · {j2Rates.isSunSynchronous ? "SSO LOCKED" : "PROGRADE"}
                    </span>
                  </div>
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
          )}

          {activeLab === "CONJUNCTION" && (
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
              onApplyPreset={onApplyThreatPreset}
              onTargetSatChange={onTargetSatChange}
              onDebrisChange={onDebrisChange}
              onMissRadialChange={onMissRadialChange}
              onMissIntrackChange={onMissIntrackChange}
              onDeltaAltitudeChange={onDeltaAltitudeChange}
              onLeadOrbitsChange={onLeadOrbitsChange}
              onWetMassChange={onWetMassChange}
              onIspChange={onIspChange}
              onExecuteBurn={onExecuteBurn}
              onResetConjunction={onResetConjunction}
            />
          )}

          {activeLab === "STORM" && (
            <SolarStormKesslerLab
              t={t}
              altitudeKm={altitudeKm}
              onAltitudeChange={onAltitudeChange}
              f107Sfu={f107Sfu}
              onF107Change={onF107Change}
              kpIndex={kpIndex}
              onKpChange={onKpChange}
              ballisticCoeff={ballisticCoeff}
              onBallisticCoeffChange={onBallisticCoeffChange}
              pmdRate={pmdRate}
              onPmdRateChange={onPmdRateChange}
              initialDebrisCount={initialDebrisCount}
              onInitialDebrisChange={onInitialDebrisChange}
              launchCadence={launchCadence}
              onLaunchCadenceChange={onLaunchCadenceChange}
              result={solarKessler}
              dossier={missionDossier}
            />
          )}

          {activeLab === "LINK" && (
            <LinkBudgetDiversityLab
              t={t}
              elevationDeg={elevationDeg}
              onElevationChange={onElevationChange}
              carrierFreqGhz={carrierFreqGhz}
              onCarrierFreqChange={onCarrierFreqChange}
              rainRateMmHr={rainRateMmHr}
              onRainRateChange={onRainRateChange}
              cloudCoverPct={cloudCoverPct}
              onCloudCoverChange={onCloudCoverChange}
              bandwidthMhz={bandwidthMhz}
              onBandwidthChange={onBandwidthChange}
              siteDiversityActive={siteDiversityActive}
              onToggleSiteDiversity={onToggleSiteDiversity}
              result={linkBudget}
            />
          )}

          {activeLab === "EXPORT" && (
            <TelemetryExportPanel
              t={t}
              constellation={constellation}
              assessment={assessment}
              burnExecuted={burnExecuted}
              dossier={missionDossier}
            />
          )}
        </div>

        {/* Paired Always-Visible Analytical Charts (RTT Comparator + 2D B-Plane) */}
        <div className="deep-col-analytics">
          <LatencyComparisonChart
            t={t}
            config={constellationConfig}
            activeRouting={routing}
            onSelectPair={(o, d) => {
              onSelectCorridor(o, d);
              onSelectLab("ISL");
            }}
          />
          <BPlaneConjunctionPlot t={t} assessment={assessment} burnExecuted={burnExecuted} />
        </div>
      </div>
    </section>
  );
};

export default OrbitalDeepWorkbench;
