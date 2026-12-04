import React from "react";
import {
  ConjunctionAvoidanceResult,
  ConstellationState,
  DEBRIS_CATALOG,
} from "../engines/orbitalEngine";
import { MissionCopy } from "../i18n";

export interface ThreatPreset {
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

export const THREAT_PRESETS: ThreatPreset[] = [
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

interface ConjunctionLabPanelProps {
  t: MissionCopy;
  constellation: ConstellationState;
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
  onApplyPreset: (preset: ThreatPreset) => void;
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
}

export const ConjunctionLabPanel: React.FC<ConjunctionLabPanelProps> = ({
  t,
  constellation,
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
  onApplyPreset,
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
}) => {
  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">{t.tab02Header}</span>
        <span className="panel-subtitle">{t.tab02Sub}</span>
      </div>
      <div className="panel-body">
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
                className={`preset-btn ${debrisId === p.debrisId && !burnExecuted ? "active" : ""}`}
                onClick={() => onApplyPreset(p)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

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
              onChange={(e) => onTargetSatChange(e.target.value)}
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
              onChange={(e) => onDebrisChange(e.target.value)}
            >
              {DEBRIS_CATALOG.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} ({d.source})
                </option>
              ))}
            </select>
          </div>
        </div>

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
              onChange={(e) => onMissRadialChange(Number(e.target.value))}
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
              onChange={(e) => onMissIntrackChange(Number(e.target.value))}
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
              onChange={(e) => onDeltaAltitudeChange(Number(e.target.value))}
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
              onChange={(e) => onLeadOrbitsChange(Number(e.target.value))}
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
              onChange={(e) => onWetMassChange(Number(e.target.value))}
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
              onChange={(e) => onIspChange(Number(e.target.value))}
            >
              <option value={230}>LMP-103S GREEN MONOPROP (230 s)</option>
              <option value={220}>HYDRAZINE CHEMICAL CAM (220 s)</option>
              <option value={1600}>KRYPTON HALL-EFFECT ION (1600 s)</option>
            </select>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className={`action-btn ${!burnExecuted ? "burn-armed" : ""}`}
            style={{ flex: 1 }}
            onClick={onExecuteBurn}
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
              onClick={onResetConjunction}
            >
              {t.resetThreat}
            </button>
          )}
        </div>

        <div className="metric-grid-3">
          <div className={`metric-card ${burnExecuted ? "highlight-emerald" : "highlight-coral"}`}>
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
            <span className="metric-val ice">{assessment.totalDeltaVMS.toFixed(3)} m/s</span>
            <span className="metric-note">
              Δv1 {assessment.deltaV1MS.toFixed(3)} + Δv2 {assessment.deltaV2MS.toFixed(3)}
            </span>
          </div>
          <div className="metric-card">
            <span className="metric-label">{t.tsiolkovskyMass}</span>
            <span className="metric-val gold">{assessment.propellantMassG.toFixed(1)} g</span>
            <span className="metric-note">
              m0={wetMassKg}kg · Isp={ispS}s
            </span>
          </div>
        </div>

        <div className="metric-grid">
          <div className="metric-card">
            <span className="metric-label">{t.radialPhasingClearance}</span>
            <span className="metric-val emerald">
              +{assessment.radialShiftKm.toFixed(2)} / +{assessment.alongTrackShiftKm.toFixed(2)} km
            </span>
            <span className="metric-note">
              {t.newOrbitPrefix}: {assessment.postBurnAltitudeKm.toFixed(2)} KM CIRCULAR
            </span>
          </div>
          <div className="metric-card">
            <span className="metric-label">{t.prePostFosterPc}</span>
            <span className="metric-val">
              <span style={{ color: "var(--coral)" }}>{assessment.preBurnPc.toExponential(2)}</span>{" "}
              -&gt;{" "}
              <span style={{ color: "var(--emerald)" }}>
                {assessment.postBurnPc < 1e-12 ? "<1e-12" : assessment.postBurnPc.toExponential(1)}
              </span>
            </span>
            <span className="metric-note">
              {t.statusLabel}: {assessment.preBurnRiskLevel} -&gt; {assessment.postBurnRiskLevel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConjunctionLabPanel;
