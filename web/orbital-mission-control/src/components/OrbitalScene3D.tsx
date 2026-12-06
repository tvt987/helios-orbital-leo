import React, { useEffect, useRef, useState } from "react";
import {
  ConstellationState,
  RiskLevel,
  RoutingComparison,
} from "../engines/orbitalEngine";
import {
  CameraMode,
  OrbitalSceneState,
  OrbitalStageController,
} from "../graphics/orbitalStageScene";
import type { ProjectedCalloutPin } from "../graphics";
import { MissionCopy } from "../i18n";

export type { CameraMode };
export type SunLightingMode = "TERMINATOR" | "DAYSIDE" | "ECLIPSE";

interface OrbitalScene3DProps {
  t: MissionCopy;
  constellation: ConstellationState;
  routing: RoutingComparison;
  originId: string;
  destinationId: string;
  targetSatId: string;
  severedSatIds: readonly string[];
  onClickEllipsoidBurn: () => void;
  onClickShellSatellite: (satId: string) => void;
  conjunctionRisk: RiskLevel;
  burnExecuted: boolean;
  preBurnPc: number;
  postBurnPc: number;
  deltaVMS: number;
  kpIndex: number;
  cameraMode: CameraMode;
  onCameraModeChange: (mode: CameraMode) => void;
  sunLightingMode: SunLightingMode;
  onSunLightingModeChange: (mode: SunLightingMode) => void;
  showIslMesh: boolean;
  onToggleIslMesh: () => void;
  showDebrisShell: boolean;
  onToggleDebrisShell: () => void;
  paused: boolean;
  timeWarp: number;
  onTogglePause: () => void;
  cameraResetTick: number;
}

function formatUtcClock(epochSec: number): string {
  const total = Math.floor(epochSec) % 86400;
  const hh = String(Math.floor(total / 3600)).padStart(2, "0");
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return `T+${hh}:${mm}:${ss}`;
}

export const OrbitalScene3D: React.FC<OrbitalScene3DProps> = ({
  t,
  constellation,
  routing,
  originId,
  destinationId,
  targetSatId,
  severedSatIds,
  onClickEllipsoidBurn,
  onClickShellSatellite,
  conjunctionRisk,
  burnExecuted,
  preBurnPc,
  postBurnPc,
  deltaVMS,
  kpIndex,
  cameraMode,
  onCameraModeChange,
  sunLightingMode,
  onSunLightingModeChange,
  showIslMesh,
  onToggleIslMesh,
  showDebrisShell,
  onToggleDebrisShell,
  paused,
  timeWarp,
  onTogglePause,
  cameraResetTick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<OrbitalStageController | null>(null);

  // Direct DOM refs updated inside rAF -> ZERO continuous React setState (Rule 9!)
  const fpsRef = useRef<HTMLSpanElement | null>(null);
  const clockRef = useRef<HTMLSpanElement | null>(null);
  const hoverBadgeRef = useRef<HTMLSpanElement | null>(null);
  const calloutARef = useRef<HTMLDivElement | null>(null);
  const calloutATitleRef = useRef<HTMLSpanElement | null>(null);
  const calloutASubRef = useRef<HTMLSpanElement | null>(null);
  const calloutABadgeRef = useRef<HTMLSpanElement | null>(null);
  const calloutBRef = useRef<HTMLDivElement | null>(null);
  const calloutBTitleRef = useRef<HTMLSpanElement | null>(null);
  const calloutBSubRef = useRef<HTMLSpanElement | null>(null);
  const calloutBBadgeRef = useRef<HTMLSpanElement | null>(null);

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [shaderInspectorOpen, setShaderInspectorOpen] = useState(false);
  const inspectorRef = useRef<{
    mountHud: (container: HTMLElement) => HTMLElement | null;
    unmountHud: () => void;
    apply: () => boolean;
    dispose: () => void;
    recordFrame: (cpuWorkMs: number) => unknown;
  } | null>(null);

  const callbacksRef = useRef({
    onClickEllipsoidBurn,
    onClickShellSatellite,
  });
  callbacksRef.current = {
    onClickEllipsoidBurn,
    onClickShellSatellite,
  };

  const sceneState: OrbitalSceneState = {
    constellation,
    routing,
    originId,
    destinationId,
    targetSatId,
    severedSatIds,
    conjunctionRisk,
    burnExecuted,
    preBurnPc,
    postBurnPc,
    deltaVMS,
    kpIndex,
    cameraMode,
    showIslMesh,
    showDebrisShell,
    paused,
    timeWarp,
    cameraResetTick,
    sunLightingMode,
  };

  const initialStateRef = useRef(sceneState);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const applyCalloutSlot = (
      pin: ProjectedCalloutPin | undefined,
      el: HTMLDivElement | null,
      titleEl: HTMLSpanElement | null,
      subEl: HTMLSpanElement | null,
      badgeEl: HTMLSpanElement | null,
    ) => {
      if (!el) return;
      if (!pin) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        return;
      }
      el.style.opacity = "1";
      const maxH = container.clientHeight || 620;
      const clampedY = Math.max(52, Math.min(maxH - 108, Math.round(pin.cardY)));
      el.style.transform = `translate3d(${Math.round(pin.cardX)}px, ${clampedY}px, 0)`;
      if (titleEl && titleEl.textContent !== pin.title) titleEl.textContent = pin.title;
      if (subEl && subEl.textContent !== (pin.subtitle ?? "")) subEl.textContent = pin.subtitle ?? "";
      if (badgeEl && badgeEl.textContent !== (pin.badge ?? "")) badgeEl.textContent = pin.badge ?? "";
    };

    try {
      const controller = new OrbitalStageController(container, initialStateRef.current, {
        onClickEllipsoidBurn: () => callbacksRef.current.onClickEllipsoidBurn(),
        onClickShellSatellite: (satId) => callbacksRef.current.onClickShellSatellite(satId),
        onHudTick: (fps, cpuMs, tier, simEpochSec) => {
          if (inspectorRef.current) {
            inspectorRef.current.apply();
            inspectorRef.current.recordFrame(cpuMs);
          }
          if (fpsRef.current) {
            const tierLabel = tier === "high-gpu" ? "GPU" : "SW";
            fpsRef.current.textContent = `${Math.min(60, Math.round(fps))} FPS · ${cpuMs.toFixed(1)}ms | ${tierLabel}`;
          }
          if (clockRef.current) {
            clockRef.current.textContent = formatUtcClock(simEpochSec);
          }
        },
        onCalloutsFrame: (pins) => {
          applyCalloutSlot(
            pins[0],
            calloutARef.current,
            calloutATitleRef.current,
            calloutASubRef.current,
            calloutABadgeRef.current,
          );
          applyCalloutSlot(
            pins[1],
            calloutBRef.current,
            calloutBTitleRef.current,
            calloutBSubRef.current,
            calloutBBadgeRef.current,
          );
        },
        onHoverChange: (label) => {
          if (hoverBadgeRef.current) {
            hoverBadgeRef.current.textContent = label
              ? label === "ELLIPSOID"
                ? "TARGET: 3σ B-PLANE (CLICK CAM BURN)"
                : label === "SPACECRAFT"
                  ? `TARGET: ${targetSatId} GOLD-MLI BUS`
                  : `NODE: ${label} (CLICK SEVER ISL)`
              : "";
            hoverBadgeRef.current.style.opacity = label ? "1" : "0";
          }
        },
      });
      controllerRef.current = controller;
    } catch {
      setWebglUnavailable(true);
      return;
    }

    return () => {
      inspectorRef.current?.dispose();
      inspectorRef.current = null;
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Push discrete state updates cleanly into Three.js controller without remounting canvas
  useEffect(() => {
    controllerRef.current?.syncStateToScene(sceneState);
  }, [
    constellation,
    routing,
    originId,
    destinationId,
    targetSatId,
    severedSatIds,
    conjunctionRisk,
    burnExecuted,
    preBurnPc,
    postBurnPc,
    deltaVMS,
    kpIndex,
    cameraMode,
    showIslMesh,
    showDebrisShell,
    paused,
    timeWarp,
    cameraResetTick,
    sunLightingMode,
  ]);

  const handleCapturePng = () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const dataUrl = ctrl.captureSnapshotDataUrl();
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `helios-orbital-${cameraMode.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const activePc = burnExecuted ? postBurnPc : preBurnPc;
  const camBadgeLabel =
    cameraMode === "RENDEZVOUS"
      ? t.camRendezvous
      : cameraMode === "SHELL"
        ? t.camShell
        : cameraMode === "BPLANE"
          ? t.camBPlane
          : t.camAurora;

  const lightBadgeLabel =
    sunLightingMode === "TERMINATOR"
      ? t.lightTerminator
      : sunLightingMode === "DAYSIDE"
        ? t.lightDayside
        : t.lightEclipse;

  return (
    <section className="hero-viewport-panel" aria-label="3D Orbital Spatial Stage">
      {/* Persistent WebGL2 Canvas Stage (Zero overlays per Rule 11!) */}
      <div className="hero-canvas-frame">
        {webglUnavailable ? (
          <div className="fallback-viewport">
            <span className="mono">{t.loadingScene}</span>
          </div>
        ) : (
          <div ref={mountRef} className="hero-canvas-mount" data-testid="orbital-webgl-mount" />
        )}

        {/* Top-Left Crisp Telemetry Pill (Solid Semi-Opaque Hairline, 0px blur!) */}
        <div className="hud-overlay-tl" data-testid="hud-stage-status">
          <span className="hud-pill hud-pill-gold">
            {camBadgeLabel} · {lightBadgeLabel}
          </span>
          <span
            className={`hud-pill ${
              burnExecuted
                ? "hud-pill-mint"
                : conjunctionRisk === "RED"
                  ? "hud-pill-crimson"
                  : "hud-pill-gold"
            }`}
          >
            {burnExecuted
              ? `${t.statusCamNominal} (${deltaVMS.toFixed(2)} m/s)`
              : `Pc ${activePc < 1e-12 ? "<1e-12" : activePc.toExponential(2)}`}
          </span>
          {severedSatIds.length > 0 && (
            <span className="hud-pill hud-pill-crimson">
              ISL CUT: {severedSatIds.length} · REROUTED {routing.leoRttMs.toFixed(1)}ms
            </span>
          )}
        </div>

        {/* Top-Right Direct-DOM FPS & Mission Clock (Rule 3 + Rule 9) */}
        <div className="hud-overlay-tr">
          <span ref={clockRef} className="hud-pill mono">
            T+00:00:00
          </span>
          <span ref={fpsRef} className="hud-pill fps-telemetry-pill mono">
            60 FPS · 1.8ms | SW
          </span>
        </div>

        {/* Hover Target Readout (Direct-DOM mutated) */}
        <span ref={hoverBadgeRef} className="hud-hover-chip mono" style={{ opacity: 0 }} />

        {/* Dynamic 3D-Projected Hover/Selection Callout Pins (Direct-DOM transforms, zero setState!) */}
        <div ref={calloutARef} className="spatial-callout" style={{ opacity: 0 }}>
          <div className="spatial-callout-top">
            <span ref={calloutATitleRef} className="spatial-callout-title" />
            <span ref={calloutABadgeRef} className="spatial-callout-badge" />
          </div>
          <span ref={calloutASubRef} className="spatial-callout-sub" />
        </div>
        <div ref={calloutBRef} className="spatial-callout" style={{ opacity: 0 }}>
          <div className="spatial-callout-top">
            <span ref={calloutBTitleRef} className="spatial-callout-title" />
            <span ref={calloutBBadgeRef} className="spatial-callout-badge" />
          </div>
          <span ref={calloutBSubRef} className="spatial-callout-sub" />
        </div>

        {/* Bottom Docked Camera & Lighting Strip inside Viewport */}
        <div className="hud-overlay-bottom">
          <div className="hud-cam-group" role="group" aria-label="Camera Presets">
            {(
              [
                ["RENDEZVOUS", t.camRendezvous],
                ["SHELL", t.camShell],
                ["BPLANE", t.camBPlane],
                ["AURORA", t.camAurora],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                data-testid={`cam-${mode.toLowerCase()}`}
                className={`hud-ctrl-btn ${cameraMode === mode ? "active" : ""}`}
                onClick={() => onCameraModeChange(mode)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hud-cam-group" role="group" aria-label="Orbital Lighting">
            {(
              [
                ["TERMINATOR", t.lightTerminator],
                ["DAYSIDE", t.lightDayside],
                ["ECLIPSE", t.lightEclipse],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                data-testid={`light-${mode.toLowerCase()}`}
                className={`hud-ctrl-btn ${sunLightingMode === mode ? "active-gold" : ""}`}
                onClick={() => onSunLightingModeChange(mode)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hud-cam-group">
            <button
              type="button"
              className={`hud-ctrl-btn ${showIslMesh ? "active" : ""}`}
              onClick={onToggleIslMesh}
            >
              {t.islMesh}
            </button>
            <button
              type="button"
              className={`hud-ctrl-btn ${showDebrisShell ? "active" : ""}`}
              onClick={onToggleDebrisShell}
            >
              {t.debris}
            </button>
            <button
              type="button"
              className={`hud-ctrl-btn ${paused ? "active-gold" : ""}`}
              onClick={onTogglePause}
            >
              {paused ? t.resume : t.pause}
            </button>
            <button
              type="button"
              className="hud-ctrl-btn"
              title="Zoom In (Ctrl + Scroll)"
              aria-label="Zoom In"
              onClick={() => controllerRef.current?.zoomBy(-0.16)}
            >
              +
            </button>
            <button
              type="button"
              className="hud-ctrl-btn"
              title="Zoom Out (Ctrl + Scroll)"
              aria-label="Zoom Out"
              onClick={() => controllerRef.current?.zoomBy(0.16)}
            >
              -
            </button>
            <button type="button" className="hud-ctrl-btn" onClick={handleCapturePng}>
              PNG
            </button>
            <button
              type="button"
              className={`hud-ctrl-btn ${shaderInspectorOpen ? "active" : ""}`}
              onClick={async () => {
                const ctrl = controllerRef.current;
                const host = mountRef.current?.parentElement;
                if (!ctrl || !host) return;
                if (!inspectorRef.current) {
                  const mod = await import("../tools/liveShaderMaterialInspector");
                  const handles = ctrl.getInspectorHandles();
                  inspectorRef.current = new mod.LiveShaderMaterialInspector({
                    scene: handles.scene,
                    renderer: handles.renderer,
                    sunLight: handles.sunLight,
                    hudOffsetBottomPx: 54,
                  });
                }
                const inst = inspectorRef.current;
                if (!inst) return;
                if (shaderInspectorOpen) {
                  inst.unmountHud();
                  setShaderInspectorOpen(false);
                } else {
                  inst.mountHud(host);
                  setShaderInspectorOpen(true);
                }
              }}
            >
              SHADER
            </button>
          </div>
        </div>
      </div>

      {/* Compact Direct-Interaction Status Bar */}
      <div className="hero-viewport-footer">
        <span className="hero-hint mono">
          {cameraMode === "RENDEZVOUS" || cameraMode === "BPLANE"
            ? t.clickEllipsoidHint
            : t.clickSatSeverHint}
        </span>
        <div className="hud-legend-inline mono">
          <span className="legend-dot-item">
            <i className="swatch gold" /> {t.legendGoldBus}
          </span>
          <span className="legend-dot-item">
            <i className="swatch mint" /> {t.legendIslPath}
          </span>
          <span className="legend-dot-item">
            <i className="swatch crimson" /> {t.legendDebris}
          </span>
          <span className="legend-dot-item">
            <i className="swatch ice" /> {t.legendAurora}
          </span>
        </div>
      </div>
    </section>
  );
};

export default OrbitalScene3D;
