export type OrbitalActivityPhase =
  | "ORBIT_WATCH"
  | "DOCKING_LOCK"
  | "SOLAR_DEPLOY"
  | "DEBRIS_BURN";

export type DirectorGestureMode =
  | "SCAN"
  | "CONFIRM_LOCK"
  | "MONITOR_POWER"
  | "SIGN_OFF";

export interface OrbitalPhaseSpec {
  readonly id: OrbitalActivityPhase;
  readonly index: number;
  readonly stepCode: string;
  readonly durationSec: number;
  readonly dockingTarget: number;
  readonly rcsBurstTarget: number;
  readonly captureRingTarget: number;
  readonly solarDeployTarget: number;
  readonly downlinkTarget: number;
  readonly debrisBurnTarget: number;
  readonly orbitalLiftTarget: number;
  readonly directorPose: DirectorGestureMode;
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
    dockingTarget: 0.24,
    rcsBurstTarget: 0.45,
    captureRingTarget: 0.22,
    solarDeployTarget: 0.14,
    downlinkTarget: 0.48,
    debrisBurnTarget: 0.0,
    orbitalLiftTarget: 0.0,
    directorPose: "SCAN",
  },
  DOCKING_LOCK: {
    id: "DOCKING_LOCK",
    index: 1,
    stepCode: "02",
    durationSec: 8.5,
    dockingTarget: 1.0,
    rcsBurstTarget: 0.95,
    captureRingTarget: 1.0,
    solarDeployTarget: 0.36,
    downlinkTarget: 0.78,
    debrisBurnTarget: 0.0,
    orbitalLiftTarget: 0.0,
    directorPose: "CONFIRM_LOCK",
  },
  SOLAR_DEPLOY: {
    id: "SOLAR_DEPLOY",
    index: 2,
    stepCode: "03",
    durationSec: 8.5,
    dockingTarget: 1.0,
    rcsBurstTarget: 0.12,
    captureRingTarget: 0.88,
    solarDeployTarget: 1.0,
    downlinkTarget: 1.0,
    debrisBurnTarget: 0.0,
    orbitalLiftTarget: 0.04,
    directorPose: "MONITOR_POWER",
  },
  DEBRIS_BURN: {
    id: "DEBRIS_BURN",
    index: 3,
    stepCode: "04",
    durationSec: 8.5,
    dockingTarget: 1.0,
    rcsBurstTarget: 0.55,
    captureRingTarget: 0.72,
    solarDeployTarget: 0.72,
    downlinkTarget: 0.9,
    debrisBurnTarget: 1.0,
    orbitalLiftTarget: 0.2,
    directorPose: "SIGN_OFF",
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
  rcsPulseStrength: number;
  captureRingGlow: number;
  solarDeployFactor: number;
  downlinkStrength: number;
  debrisBurnStrength: number;
  orbitalLiftDelta: number;
  directorHeadYaw: number;
  directorHeadPitch: number;
  directorLeftArmLift: number;
  directorRightArmLift: number;
  directorTorsoBreath: number;
  consoleScanPhase: number;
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
    rcsPulseStrength: spec.rcsBurstTarget,
    captureRingGlow: spec.captureRingTarget,
    solarDeployFactor: spec.solarDeployTarget,
    downlinkStrength: spec.downlinkTarget,
    debrisBurnStrength: spec.debrisBurnTarget,
    orbitalLiftDelta: spec.orbitalLiftTarget,
    directorHeadYaw: 0,
    directorHeadPitch: 0,
    directorLeftArmLift: 0.2,
    directorRightArmLift: 0.25,
    directorTorsoBreath: 0,
    consoleScanPhase: 0,
  };
}

function expDamp(current: number, target: number, speed: number, dt: number): number {
  const alpha = 1 - Math.exp(-Math.max(0, speed) * Math.max(0, dt));
  return current + (target - current) * alpha;
}

/**
 * Mutates `out` in-place (zero per-frame heap allocations!) to compute the
 * smoothed Living World choreography pose for the 3D orbital actors.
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

  // Subtle living breathing and approach station-keeping hover during Orbit Watch
  const watchHoverOffset =
    state.activePhase === "ORBIT_WATCH" ? Math.sin(elapsedSec * 0.95) * 0.07 : 0;
  const targetDocking = Math.max(0, Math.min(1, spec.dockingTarget + watchHoverOffset));

  // Pulsing cold-gas RCS firings during approach and docking alignment
  const rcsMod =
    state.activePhase === "DOCKING_LOCK"
      ? 0.65 + 0.35 * Math.abs(Math.sin(elapsedSec * 5.8))
      : state.activePhase === "ORBIT_WATCH"
        ? 0.45 + 0.55 * Math.max(0, Math.sin(elapsedSec * 3.1))
        : 0.45 + 0.55 * Math.abs(Math.sin(elapsedSec * 4.0));
  const targetRcs = spec.rcsBurstTarget * rcsMod;

  // Expressive Flight Director kinematics per phase
  let targetHeadYaw = Math.sin(elapsedSec * 0.72) * 0.14;
  let targetHeadPitch = -0.05 + Math.sin(elapsedSec * 0.55) * 0.04;
  let targetLeftArm = 0.26 + Math.sin(elapsedSec * 1.9) * 0.08;
  let targetRightArm = 0.28 + Math.cos(elapsedSec * 2.1) * 0.08;

  if (spec.directorPose === "CONFIRM_LOCK") {
    targetHeadYaw = 0.18 + Math.sin(elapsedSec * 1.6) * 0.05;
    targetHeadPitch = -0.02 + Math.sin(elapsedSec * 3.4) * 0.06;
    targetLeftArm = 0.32 + Math.sin(elapsedSec * 2.2) * 0.05;
    targetRightArm = 0.72 + Math.sin(elapsedSec * 2.4) * 0.07;
  } else if (spec.directorPose === "MONITOR_POWER") {
    targetHeadYaw = 0.08 + Math.sin(elapsedSec * 1.1) * 0.16;
    targetHeadPitch = 0.03 + Math.sin(elapsedSec * 0.9) * 0.04;
    targetLeftArm = 0.52 + Math.sin(elapsedSec * 2.8) * 0.1;
    targetRightArm = 0.54 + Math.cos(elapsedSec * 2.6) * 0.1;
  } else if (spec.directorPose === "SIGN_OFF") {
    targetHeadYaw = -0.06 + Math.sin(elapsedSec * 1.2) * 0.07;
    targetHeadPitch = 0.05 + Math.sin(elapsedSec * 2.5) * 0.05;
    targetLeftArm = 0.28 + Math.sin(elapsedSec * 1.4) * 0.04;
    targetRightArm = 0.92 + Math.sin(elapsedSec * 2.0) * 0.06;
  }

  out.phase = state.activePhase;
  out.phaseProgress = phaseProgress;
  out.dockingProgress = dt > 0 ? expDamp(out.dockingProgress, targetDocking, 7.6, dt) : targetDocking;
  out.rcsPulseStrength = dt > 0 ? expDamp(out.rcsPulseStrength, targetRcs, 9.0, dt) : targetRcs;
  out.captureRingGlow =
    dt > 0 ? expDamp(out.captureRingGlow, spec.captureRingTarget, 8.5, dt) : spec.captureRingTarget;
  out.solarDeployFactor =
    dt > 0
      ? expDamp(out.solarDeployFactor, spec.solarDeployTarget, 6.8, dt)
      : spec.solarDeployTarget;
  out.downlinkStrength =
    dt > 0 ? expDamp(out.downlinkStrength, spec.downlinkTarget, 7.8, dt) : spec.downlinkTarget;
  out.debrisBurnStrength =
    dt > 0 ? expDamp(out.debrisBurnStrength, spec.debrisBurnTarget, 7.6, dt) : spec.debrisBurnTarget;
  out.orbitalLiftDelta =
    dt > 0 ? expDamp(out.orbitalLiftDelta, spec.orbitalLiftTarget, 6.2, dt) : spec.orbitalLiftTarget;

  out.directorHeadYaw =
    dt > 0 ? expDamp(out.directorHeadYaw, targetHeadYaw, 7.0, dt) : targetHeadYaw;
  out.directorHeadPitch =
    dt > 0 ? expDamp(out.directorHeadPitch, targetHeadPitch, 7.0, dt) : targetHeadPitch;
  out.directorLeftArmLift =
    dt > 0 ? expDamp(out.directorLeftArmLift, targetLeftArm, 7.4, dt) : targetLeftArm;
  out.directorRightArmLift =
    dt > 0 ? expDamp(out.directorRightArmLift, targetRightArm, 7.4, dt) : targetRightArm;
  out.directorTorsoBreath = Math.sin(elapsedSec * 1.85);
  out.consoleScanPhase = (elapsedSec * 0.42) % 1.0;

  return out;
}
