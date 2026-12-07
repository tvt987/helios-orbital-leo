import React, { useEffect, useRef, useState } from "react";
import {
  ConstellationState,
  RiskLevel,
  RoutingComparison,
} from "../engines/orbitalEngine";
import {
  CameraMode,
  OrbitalActivityPhase,
  OrbitalSceneState,
  OrbitalStageController,
  TourStopId,
} from "../graphics/orbitalStageScene";
import { getTourStopSpec } from "../engines/orbitalGuidedTour";
import type { ProjectedCalloutPin } from "../graphics";
import { MissionCopy } from "../i18n";

export type { CameraMode, OrbitalActivityPhase, TourStopId };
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
  activityPhase: OrbitalActivityPhase;
  activityAutoCycle: boolean;
  onSelectActivityPhase: (phase: OrbitalActivityPhase) => void;
  onToggleActivityAutoCycle: () => void;
  onActivityAutoAdvance: (phase: OrbitalActivityPhase) => void;
  tourActive: boolean;
  tourStopId: TourStopId;
  onToggleTour: () => void;
  onTourStopAdvance: (stopId: TourStopId) => void;
  onTourInterrupt: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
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
  activityPhase,
  activityAutoCycle,
  onSelectActivityPhase,
  onToggleActivityAutoCycle,
  onActivityAutoAdvance,
  tourActive,
  tourStopId,
  onToggleTour,
  onTourStopAdvance,
  onTourInterrupt,
  soundEnabled,
  onToggleSound,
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
    onActivityAutoAdvance,
    onTourStopAdvance,
    onTourInterrupt,
  });
  callbacksRef.current = {
    onClickEllipsoidBurn,
    onClickShellSatellite,
    onActivityAutoAdvance,
    onTourStopAdvance,
    onTourInterrupt,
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
    activityPhase,
    activityAutoCycle,
    tourActive,
    tourStopId,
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
        onActivityPhaseChange: (phase) => callbacksRef.current.onActivityAutoAdvance(phase),
        onTourStopChange: (stopId) => callbacksRef.current.onTourStopAdvance(stopId),
        onTourInterrupt: () => callbacksRef.current.onTourInterrupt(),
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
    activityPhase,
    activityAutoCycle,
    tourActive,
    tourStopId,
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

  const tourSpec = getTourStopSpec(tourStopId);
  const tourStopLabel =
    tourStopId === "MEV_SERVICING"
      ? t.tourStopMevServicing
      : tourStopId === "WALKER_SHELL"
        ? t.tourStopWalkerShell
        : tourStopId === "OPTICAL_ISL"
          ? t.tourStopOpticalIsl
          : t.tourStopGroundPass;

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
          {tourActive && (
            <span className="hud-pill hud-pill-ice" data-testid="hud-tour-pill">
              TOUR {tourSpec.stepCode}/04 · {tourStopLabel}
            </span>
          )}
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

          <div className="hud-cam-group" role="group" aria-label="Guided Tour & Audio Foley">
            <button
              type="button"
              data-testid="guided-tour-btn"
              aria-pressed={tourActive}
              className={`hud-ctrl-btn hud-ctrl-pill ${tourActive ? "active" : ""}`}
              onClick={onToggleTour}
            >
              <svg
                className="hud-btn-icon"
                width="11"
                height="11"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <circle cx="8" cy="8" r="6" />
                <polygon points="6.5,5.5 11,8 6.5,10.5" fill="currentColor" stroke="none" />
              </svg>
              <span>
                {tourActive ? `${t.tourLabel} ${tourSpec.index + 1}/4` : t.tourLabel}
              </span>
            </button>

            <button
              type="button"
              data-testid="audio-foley-btn"
              aria-pressed={soundEnabled}
              className={`hud-ctrl-btn hud-ctrl-pill ${soundEnabled ? "active-gold" : ""}`}
              onClick={onToggleSound}
            >
              <svg
                className="hud-btn-icon"
                width="11"
                height="11"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <path d="M2.5 6.2h2.8L9 3v10L5.3 9.8H2.5z" />
                {soundEnabled ? (
                  <>
                    <path d="M11.3 5.7a3.2 3.2 0 0 1 0 4.6" />
                    <path d="M13.2 3.8a5.8 5.8 0 0 1 0 8.4" />
                  </>
                ) : (
                  <path d="M11.2 5.8l3.2 4.4M14.4 5.8l-3.2 4.4" />
                )}
              </svg>
              <span>{soundEnabled ? t.soundOn : t.soundOff}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Wave 18 Mission Control Living Sequence Director Bar (Zero-Emoji, Bilingual EN/VI) */}
      <div className="hud-sequence-bar" role="region" aria-label={t.seqBarLabel}>
        <div className="seq-bar-head">
          <span className={`seq-live-dot ${activityPhase === "DEBRIS_BURN" ? "amber" : "mint"}`} aria-hidden="true" />
          <span className="seq-bar-title mono">{t.seqBarLabel}</span>
          <span className="seq-bar-telemetry mono">
            {activityPhase === "ORBIT_WATCH"
              ? t.seqDescOrbitWatch
              : activityPhase === "DOCKING_LOCK"
                ? t.seqDescDockingLock
                : activityPhase === "SOLAR_DEPLOY"
                  ? t.seqDescSolarDeploy
                  : t.seqDescDebrisBurn}
          </span>
        </div>

        <div className="seq-bar-controls" role="group" aria-label={t.seqBarLabel}>
          {(
            [
              ["ORBIT_WATCH", "01", t.seqPhaseOrbitWatch],
              ["DOCKING_LOCK", "02", t.seqPhaseDockingLock],
              ["SOLAR_DEPLOY", "03", t.seqPhaseSolarDeploy],
              ["DEBRIS_BURN", "04", t.seqPhaseDebrisBurn],
            ] as const
          ).map(([phaseId, stepNum, label]) => {
            const isActive = activityPhase === phaseId;
            const activeClass = isActive
              ? phaseId === "DEBRIS_BURN"
                ? "active-amber"
                : "active-mint"
              : "";
            return (
              <button
                key={phaseId}
                type="button"
                data-testid={`seq-phase-${phaseId.toLowerCase()}`}
                aria-pressed={isActive}
                className={`seq-phase-btn ${activeClass}`}
                onClick={() => onSelectActivityPhase(phaseId)}
              >
                <span className="seq-step-num">{stepNum}</span>
                <span>{label}</span>
              </button>
            );
          })}

          <button
            type="button"
            data-testid="seq-autocycle-btn"
            aria-pressed={activityAutoCycle}
            className={`seq-phase-btn seq-auto-btn ${activityAutoCycle ? "active-gold" : ""}`}
            onClick={onToggleActivityAutoCycle}
          >
            <span className={`seq-auto-dot ${activityAutoCycle ? "on" : ""}`} aria-hidden="true" />
            <span>{t.seqAutoCycle}</span>
          </button>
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
