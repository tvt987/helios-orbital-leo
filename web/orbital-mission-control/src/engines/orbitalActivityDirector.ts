export type OrbitalActivityPhase =
  | "ORBIT_WATCH"
  | "DOCKING_LOCK"
  | "SOLAR_DEPLOY"
  | "DEBRIS_BURN";

export type RoboticsChoreographyMode =
  | "LIDAR_SCAN"
  | "ARM_GRAPPLE"
  | "SOLAR_ISL"
  | "LASER_CAM";

export interface OrbitalPhaseSpec {
  readonly id: OrbitalActivityPhase;
  readonly index: number;
  readonly stepCode: string;
  readonly durationSec: number;
  readonly dockingTarget: number;
  readonly armGrappleTarget: number;
  readonly cryoTransferTarget: number;
  readonly rcsBurstTarget: number;
  readonly captureRingTarget: number;
  readonly solarDeployTarget: number;
  readonly downlinkTarget: number;
  readonly laserAblationTarget: number;
  readonly interceptorEvadeTarget: number;
  readonly debrisBurnTarget: number;
  readonly orbitalLiftTarget: number;
  readonly roboticsMode: RoboticsChoreographyMode;
}

export const ORBITAL_ACTIVITY_PHASES: readonly OrbitalActivityPhase[] = [
  "ORBIT_WATCH",
  "DOCKING_LOCK",
  "SOLAR_DEPLOY",
  "DEBRIS_BURN",
] as const;

export const ORBITAL_PHASE_SPECS: Readonly<Record<OrbitalActivityPhase, OrbitalPhaseSpec>> = {
  ORBIT_WATCH: {
    id: "ORBIT_WATCH",
    index: 0,
    stepCode: "01",
    durationSec: 8.5,
    dockingTarget: 0.42,
    armGrappleTarget: 0.52,
    cryoTransferTarget: 0.0,
    rcsBurstTarget: 0.48,
    captureRingTarget: 0.34,
    solarDeployTarget: 0.22,
    downlinkTarget: 0.64,
    laserAblationTarget: 0.56,
    interceptorEvadeTarget: 0.0,
    debrisBurnTarget: 0.0,
    orbitalLiftTarget: 0.0,
    roboticsMode: "LIDAR_SCAN",
  },
  DOCKING_LOCK: {
    id: "DOCKING_LOCK",
    index: 1,
    stepCode: "02",
    durationSec: 8.5,
    dockingTarget: 1.0,
    armGrappleTarget: 1.0,
    cryoTransferTarget: 1.0,
    rcsBurstTarget: 0.92,
    captureRingTarget: 1.0,
    solarDeployTarget: 0.44,
    downlinkTarget: 0.84,
    laserAblationTarget: 0.74,
    interceptorEvadeTarget: 0.08,
    debrisBurnTarget: 0.0,
    orbitalLiftTarget: 0.0,
    roboticsMode: "ARM_GRAPPLE",
  },
  SOLAR_DEPLOY: {
    id: "SOLAR_DEPLOY",
    index: 2,
    stepCode: "03",
    durationSec: 8.5,
    dockingTarget: 1.0,
    armGrappleTarget: 1.0,
    cryoTransferTarget: 0.82,
    rcsBurstTarget: 0.16,
    captureRingTarget: 0.92,
    solarDeployTarget: 1.0,
    downlinkTarget: 1.0,
    laserAblationTarget: 0.86,
    interceptorEvadeTarget: 0.15,
    debrisBurnTarget: 0.0,
    orbitalLiftTarget: 0.04,
    roboticsMode: "SOLAR_ISL",
  },
  DEBRIS_BURN: {
    id: "DEBRIS_BURN",
    index: 3,
    stepCode: "04",
    durationSec: 8.5,
    dockingTarget: 0.36,
    armGrappleTarget: 0.16,
    cryoTransferTarget: 0.0,
    rcsBurstTarget: 0.84,
    captureRingTarget: 0.48,
    solarDeployTarget: 0.64,
    downlinkTarget: 0.92,
    laserAblationTarget: 1.0,
    interceptorEvadeTarget: 1.0,
    debrisBurnTarget: 1.0,
    orbitalLiftTarget: 0.2,
    roboticsMode: "LASER_CAM",
  },
};

export interface OrbitalDirectorState {
  readonly activePhase: OrbitalActivityPhase;
  readonly autoCycle: boolean;
  readonly phaseElapsedSec: number;
  readonly transitionCount: number;
}

export interface OrbitalChoreographyPose {
  phase: OrbitalActivityPhase;
  phaseProgress: number;
  dockingProgress: number;
  armGrappleFactor: number;
  cryoTransferStrength: number;
  rcsPulseStrength: number;
  captureRingGlow: number;
  solarDeployFactor: number;
  downlinkStrength: number;
  laserAblationStrength: number;
  interceptorEvadeFactor: number;
  debrisBurnStrength: number;
  orbitalLiftDelta: number;
  armScanOscillation: number;
  reticleSpinPhase: number;
}

export function createInitialDirectorState(
  initialPhase: OrbitalActivityPhase = "ORBIT_WATCH",
  autoCycle = true,
): OrbitalDirectorState {
  return {
    activePhase: initialPhase,
    autoCycle,
    phaseElapsedSec: 0,
    transitionCount: 0,
  };
}

export function getPhaseSpec(phase: OrbitalActivityPhase): OrbitalPhaseSpec {
  return ORBITAL_PHASE_SPECS[phase];
}

export function getNextActivityPhase(phase: OrbitalActivityPhase): OrbitalActivityPhase {
  const idx = ORBITAL_ACTIVITY_PHASES.indexOf(phase);
  const nextIdx = (idx + 1) % ORBITAL_ACTIVITY_PHASES.length;
  return ORBITAL_ACTIVITY_PHASES[nextIdx];
}

export function selectActivityPhase(
  state: OrbitalDirectorState,
  phase: OrbitalActivityPhase,
  keepAutoCycle = false,
): OrbitalDirectorState {
  return {
    activePhase: phase,
    autoCycle: keepAutoCycle ? state.autoCycle : false,
    phaseElapsedSec: 0,
    transitionCount: state.transitionCount + 1,
  };
}

export function toggleAutoCycle(state: OrbitalDirectorState): OrbitalDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
  };
}

export function stepActivityDirector(
  state: OrbitalDirectorState,
  rawDtSec: number,
  maxStepSec = 0.05,
): { state: OrbitalDirectorState; phaseChanged: boolean } {
  const safeMax = Number.isFinite(maxStepSec) && maxStepSec > 0 ? maxStepSec : 0.05;
  const dt = Number.isFinite(rawDtSec) && rawDtSec > 0 ? Math.min(rawDtSec, safeMax) : 0;
  if (dt <= 0) {
    return { state, phaseChanged: false };
  }

  const spec = ORBITAL_PHASE_SPECS[state.activePhase];
  const nextElapsed = state.phaseElapsedSec + dt;

  if (state.autoCycle && nextElapsed >= spec.durationSec) {
    const nextPhase = getNextActivityPhase(state.activePhase);
    return {
      state: {
        activePhase: nextPhase,
        autoCycle: true,
        phaseElapsedSec: nextElapsed - spec.durationSec,
        transitionCount: state.transitionCount + 1,
      },
      phaseChanged: true,
    };
  }

  return {
    state: {
      ...state,
      phaseElapsedSec: Math.min(nextElapsed, spec.durationSec),
    },
    phaseChanged: false,
  };
}

export function createInitialChoreographyPose(
  phase: OrbitalActivityPhase = "ORBIT_WATCH",
): OrbitalChoreographyPose {
  const spec = ORBITAL_PHASE_SPECS[phase];
  return {
    phase,
    phaseProgress: 0,
    dockingProgress: spec.dockingTarget,
    armGrappleFactor: spec.armGrappleTarget,
    cryoTransferStrength: spec.cryoTransferTarget,
    rcsPulseStrength: spec.rcsBurstTarget,
    captureRingGlow: spec.captureRingTarget,
    solarDeployFactor: spec.solarDeployTarget,
    downlinkStrength: spec.downlinkTarget,
    laserAblationStrength: spec.laserAblationTarget,
    interceptorEvadeFactor: spec.interceptorEvadeTarget,
    debrisBurnStrength: spec.debrisBurnTarget,
    orbitalLiftDelta: spec.orbitalLiftTarget,
    armScanOscillation: 0,
    reticleSpinPhase: 0,
  };
}

function expDamp(current: number, target: number, speed: number, dt: number): number {
  const alpha = 1 - Math.exp(-Math.max(0, speed) * Math.max(0, dt));
  return current + (target - current) * alpha;
}

/**
 * Mutates `out` in-place (zero per-frame heap allocations!) to compute the
 * smoothed Living World orbital robotics choreography pose for MEV-3 & Interceptor actors.
 */
export function evaluateChoreographyPoseInto(
  state: OrbitalDirectorState,
  elapsedSec: number,
  dtSec: number,
  out: OrbitalChoreographyPose,
): OrbitalChoreographyPose {
  const dt = Number.isFinite(dtSec) && dtSec > 0 ? Math.min(dtSec, 0.05) : 0;
  const spec = ORBITAL_PHASE_SPECS[state.activePhase];
  const phaseProgress = Math.max(0, Math.min(1, state.phaseElapsedSec / spec.durationSec));

  // Subtle station-keeping micro-hover during Rendezvous Scan
  const watchHoverOffset =
    state.activePhase === "ORBIT_WATCH" ? Math.sin(elapsedSec * 0.95) * 0.055 : 0;
  const targetDocking = Math.max(0, Math.min(1, spec.dockingTarget + watchHoverOffset));

  // Pulsing cold-gas RCS firings during rendezvous, grapple lock, and evasive CAM retreat
  const rcsMod =
    state.activePhase === "DOCKING_LOCK"
      ? 0.65 + 0.35 * Math.abs(Math.sin(elapsedSec * 5.8))
      : state.activePhase === "DEBRIS_BURN"
        ? 0.72 + 0.28 * Math.abs(Math.sin(elapsedSec * 7.2))
        : state.activePhase === "ORBIT_WATCH"
          ? 0.45 + 0.55 * Math.max(0, Math.sin(elapsedSec * 3.1))
          : 0.42 + 0.58 * Math.abs(Math.sin(elapsedSec * 3.6));
  const targetRcs = spec.rcsBurstTarget * rcsMod;

  // Pulsing laser ablation intensity on Cosmos-1408 debris cone
  const ablationMod =
    state.activePhase === "DEBRIS_BURN"
      ? 0.88 + 0.12 * Math.sin(elapsedSec * 11.0)
      : 0.82 + 0.18 * Math.sin(elapsedSec * 4.5);
  const targetAblation = Math.min(1.0, spec.laserAblationTarget * ablationMod);

  out.phase = state.activePhase;
  out.phaseProgress = phaseProgress;
  out.dockingProgress = dt > 0 ? expDamp(out.dockingProgress, targetDocking, 7.4, dt) : targetDocking;
  out.armGrappleFactor =
    dt > 0 ? expDamp(out.armGrappleFactor, spec.armGrappleTarget, 7.0, dt) : spec.armGrappleTarget;
  out.cryoTransferStrength =
    dt > 0
      ? expDamp(out.cryoTransferStrength, spec.cryoTransferTarget, 7.6, dt)
      : spec.cryoTransferTarget;
  out.rcsPulseStrength = dt > 0 ? expDamp(out.rcsPulseStrength, targetRcs, 9.0, dt) : targetRcs;
  out.captureRingGlow =
    dt > 0 ? expDamp(out.captureRingGlow, spec.captureRingTarget, 8.5, dt) : spec.captureRingTarget;
  out.solarDeployFactor =
    dt > 0
      ? expDamp(out.solarDeployFactor, spec.solarDeployTarget, 6.8, dt)
      : spec.solarDeployTarget;
  out.downlinkStrength =
    dt > 0 ? expDamp(out.downlinkStrength, spec.downlinkTarget, 7.8, dt) : spec.downlinkTarget;
  out.laserAblationStrength =
    dt > 0 ? expDamp(out.laserAblationStrength, targetAblation, 8.2, dt) : targetAblation;
  out.interceptorEvadeFactor =
    dt > 0
      ? expDamp(out.interceptorEvadeFactor, spec.interceptorEvadeTarget, 6.4, dt)
      : spec.interceptorEvadeTarget;
  out.debrisBurnStrength =
    dt > 0 ? expDamp(out.debrisBurnStrength, spec.debrisBurnTarget, 7.6, dt) : spec.debrisBurnTarget;
  out.orbitalLiftDelta =
    dt > 0 ? expDamp(out.orbitalLiftDelta, spec.orbitalLiftTarget, 6.2, dt) : spec.orbitalLiftTarget;

  out.armScanOscillation = Math.sin(elapsedSec * 1.45);
  out.reticleSpinPhase = (elapsedSec * 0.45) % 1.0;

  return out;
}
