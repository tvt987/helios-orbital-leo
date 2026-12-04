import React, { useMemo, useState } from "react";
import {
  ConjunctionAvoidanceResult,
  ConstellationState,
  generateTleCatalog,
} from "../engines/orbitalEngine";

interface TelemetryExportPanelProps {
  constellation: ConstellationState;
  assessment: ConjunctionAvoidanceResult;
  burnExecuted: boolean;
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
  constellation,
  assessment,
  burnExecuted,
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
      setCopiedBanner(`${label} COPIED TO CLIPBOARD`);
    } catch {
      setCopiedBanner(`${label} READY — USE DOWNLOAD BUTTON`);
    }
    window.setTimeout(() => setCopiedBanner(null), 2400);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      {copiedBanner && (
        <div
          className="status-pill nominal"
          style={{ justifyContent: "center", padding: "8px 12px" }}
        >
          <span className="status-dot" />
          {copiedBanner}
        </div>
      )}

      {/* CCSDS CDM Export Card */}
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">CCSDS 508.0-B-1 CONJUNCTION DATA MESSAGE (CDM JSON)</span>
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
              COPY CDM JSON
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
              DOWNLOAD .CDM.JSON
            </button>
          </div>
          <pre className="code-pre">{cdmPayload}</pre>
        </div>
      </div>

      {/* NORAD TLE Catalog Export Card */}
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">
            NORAD TWO-LINE ELEMENT (TLE) EPHEMERIS CATALOG ({filteredTle.length} OBJECTS)
          </span>
          <span className="panel-subtitle">MODULO-10 CHECKSUM VERIFIED · 69-CHAR SPEC</span>
        </div>
        <div className="panel-body">
          <div className="control-grid">
            <div className="field">
              <label className="field-label" htmlFor="tle-plane-filter">
                <span>ORBITAL PLANE FILTER</span>
                <span className="field-value">{planeFilter === "ALL" ? "ALL PLANES" : `PLANE ${planeFilter}`}</span>
              </label>
              <select
                id="tle-plane-filter"
                className="select-input"
                value={planeFilter}
                onChange={(e) => setPlaneFilter(e.target.value)}
              >
                <option value="ALL">ALL PLANES ({tleCatalog.length} SATS)</option>
                {Array.from({ length: constellation.numPlanes }, (_, idx) => (
                  <option key={idx} value={String(idx + 1)}>
                    PLANE {String(idx + 1).padStart(2, "0")} ({constellation.totalSats / constellation.numPlanes} SATS)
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
                  COPY TLE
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
                  DOWNLOAD .TLE
                </button>
              </div>
            </div>
          </div>

          <pre className="code-pre">{tleText}</pre>
        </div>
      </div>
    </div>
  );
};
