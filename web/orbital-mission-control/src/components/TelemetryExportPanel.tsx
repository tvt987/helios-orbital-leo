import React, { useMemo, useState } from "react";
import {
  ConjunctionAvoidanceResult,
  ConstellationState,
  MissionRiskDossier,
  generateTleCatalog,
} from "../engines/orbitalEngine";
import { MissionCopy } from "../i18n";

interface TelemetryExportPanelProps {
  t: MissionCopy;
  constellation: ConstellationState;
  assessment: ConjunctionAvoidanceResult;
  burnExecuted: boolean;
  dossier: MissionRiskDossier;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const TelemetryExportPanel: React.FC<TelemetryExportPanelProps> = ({
  t,
  constellation,
  assessment,
  burnExecuted,
  dossier,
}) => {
  const [planeFilter, setPlaneFilter] = useState<string>("ALL");
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);

  const cdmPayload = useMemo(() => {
    return JSON.stringify(
      {
        ...assessment.ccsdsCdm,
        EXECUTION_TELEMETRY: {
          BURN_EXECUTED: burnExecuted,
          ACTIVE_ALTITUDE_KM: burnExecuted
            ? Number(assessment.postBurnAltitudeKm.toFixed(3))
            : Number(assessment.initialAltitudeKm.toFixed(3)),
          ACTIVE_PC: burnExecuted
            ? Number(assessment.postBurnPc.toExponential(6))
            : Number(assessment.preBurnPc.toExponential(6)),
          ACTIVE_RISK_STATUS: burnExecuted
            ? assessment.postBurnRiskLevel
            : assessment.preBurnRiskLevel,
        },
      },
      null,
      2
    );
  }, [assessment, burnExecuted]);

  const dossierPayload = useMemo(() => JSON.stringify(dossier, null, 2), [dossier]);

  const tleCatalog = useMemo(() => generateTleCatalog(constellation), [constellation]);

  const filteredTle = useMemo(() => {
    if (planeFilter === "ALL") return tleCatalog;
    const prefix = `HEL-${planeFilter.padStart(2, "0")}-`;
    return tleCatalog.filter((entry) => entry.satId.startsWith(prefix));
  }, [tleCatalog, planeFilter]);

  const tleText = useMemo(
    () => filteredTle.map((e) => `${e.line0}\n${e.line1}\n${e.line2}`).join("\n"),
    [filteredTle]
  );

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBanner(`${label} ${t.copiedSuffix}`);
    } catch {
      setCopiedBanner(`${label} ${t.readyDownloadSuffix}`);
    }
    window.setTimeout(() => setCopiedBanner(null), 2400);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {copiedBanner && (
        <div
          className="status-pill nominal"
          style={{ justifyContent: "center", padding: "8px 12px" }}
        >
          <span className="status-dot" />
          {copiedBanner}
        </div>
      )}

      {/* Unified v2.0 Mission Risk Dossier Quick Export */}
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">{t.dossierQuickExportTitle}</span>
          <span className="panel-subtitle">{t.dossierQuickExportSub}</span>
        </div>
        <div className="panel-body">
          <div className="export-actions">
            <button
              type="button"
              className="action-btn secondary"
              style={{ flex: 1 }}
              onClick={() => handleCopy("MISSION RISK DOSSIER", dossierPayload)}
            >
              {t.copyDossier}
            </button>
            <button
              type="button"
              className="action-btn"
              style={{ flex: 1.3, padding: "9px 12px", fontSize: "11px" }}
              onClick={() =>
                downloadTextFile(
                  `helios-mission-risk-dossier-${Math.round(constellation.altitudeKm)}km.json`,
                  dossierPayload,
                  "application/json"
                )
              }
            >
              {t.exportDossierBtn}
            </button>
          </div>
        </div>
      </div>

      {/* CCSDS CDM Export Card */}
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">{t.cdmCardTitle}</span>
          <span className="panel-subtitle">{assessment.ccsdsCdm.MESSAGE_ID}</span>
        </div>
        <div className="panel-body">
          <div className="export-actions">
            <button
              type="button"
              className="action-btn secondary"
              style={{ flex: 1 }}
              onClick={() => handleCopy("CCSDS CDM JSON", cdmPayload)}
            >
              {t.copyCdmJson}
            </button>
            <button
              type="button"
              className="action-btn secondary"
              style={{ flex: 1 }}
              onClick={() =>
                downloadTextFile(
                  `${assessment.ccsdsCdm.MESSAGE_ID}.cdm.json`,
                  cdmPayload,
                  "application/json"
                )
              }
            >
              {t.downloadCdm}
            </button>
          </div>
          <pre className="code-pre" style={{ maxHeight: "230px" }}>
            {cdmPayload}
          </pre>
        </div>
      </div>

      {/* NORAD TLE Catalog Export Card */}
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">
            {t.tleCardTitle} ({filteredTle.length})
          </span>
          <span className="panel-subtitle">{t.tleCardSub}</span>
        </div>
        <div className="panel-body">
          <div className="control-grid">
            <div className="field">
              <label className="field-label" htmlFor="tle-plane-filter">
                <span>{t.planeFilterLabel}</span>
                <span className="field-value">
                  {planeFilter === "ALL" ? t.allPlanes : `${t.planePrefix} ${planeFilter}`}
                </span>
              </label>
              <select
                id="tle-plane-filter"
                className="select-input"
                value={planeFilter}
                onChange={(e) => setPlaneFilter(e.target.value)}
              >
                <option value="ALL">
                  {t.allPlanes} ({tleCatalog.length} SATS)
                </option>
                {Array.from({ length: constellation.numPlanes }, (_, idx) => (
                  <option key={idx} value={String(idx + 1)}>
                    {t.planePrefix} {String(idx + 1).padStart(2, "0")} (
                    {constellation.totalSats / constellation.numPlanes} SATS)
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ justifyContent: "flex-end" }}>
              <div className="export-actions">
                <button
                  type="button"
                  className="action-btn secondary"
                  style={{ flex: 1 }}
                  onClick={() => handleCopy("NORAD TLE CATALOG", tleText)}
                >
                  {t.copyTle}
                </button>
                <button
                  type="button"
                  className="action-btn secondary"
                  style={{ flex: 1 }}
                  onClick={() =>
                    downloadTextFile(
                      `helios-walker-${constellation.totalSats}-${constellation.numPlanes}.tle`,
                      tleText,
                      "text/plain"
                    )
                  }
                >
                  {t.downloadTle}
                </button>
              </div>
            </div>
          </div>

          <pre className="code-pre" style={{ maxHeight: "230px" }}>
            {tleText}
          </pre>
        </div>
      </div>
    </div>
  );
};
