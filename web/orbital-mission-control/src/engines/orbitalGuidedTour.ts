export type TourStopId =
  | "MEV_SERVICING"
  | "WALKER_SHELL"
  | "OPTICAL_ISL"
  | "GROUND_PASS";

export interface GuidedTourStopSpec {
  readonly id: TourStopId;
  readonly index: number;
  readonly stepCode: string;
  readonly durationSec: number;
  readonly isCloseCam: boolean;
  readonly showIslOverlay: boolean;
  /** Local RTN camera offset for close-up stops or spherical [radius, azimuthRad, polarRad] for global stops */
  readonly camStart: readonly [number, number, number];
  readonly camEnd: readonly [number, number, number];
  readonly lookStart: readonly [number, number, number];
  readonly lookEnd: readonly [number, number, number];
}

export const GUIDED_TOUR_STOPS: readonly TourStopId[] = [
  "MEV_SERVICING",
  "WALKER_SHELL",
  "OPTICAL_ISL",
  "GROUND_PASS",
] as const;

export const GUIDED_TOUR_SPECS: Readonly<Record<TourStopId, GuidedTourStopSpec>> = {
  MEV_SERVICING: {
    id: "MEV_SERVICING",
    index: 0,
    stepCode: "01",
    durationSec: 5.5,
    isCloseCam: true,
    showIslOverlay: false,
    // Hero 3/4 broadside close-up of MEV-3 Servicing Tug, Canadarm-3 Grapple Arm, Cryo Lines, Gold-MLI Bus & Interceptor
    camStart: [-1.42, 0.52, 1.56],
    camEnd: [-1.14, 0.44, 1.74],
    lookStart: [0.06, -0.02, 0.48],
    lookEnd: [0.16, 0.0, 0.5],
  },
  WALKER_SHELL: {
    id: "WALKER_SHELL",
    index: 1,
    stepCode: "02",
    durationSec: 5.5,
    isCloseCam: false,
    showIslOverlay: true,
    // Global spherical sweep [radius, thetaRad, phiRad] showcasing 72/6/1 Walker-Delta constellation shell
    camStart: [28.6, 0.52, 1.06],
    camEnd: [26.8, 1.08, 0.92],
    lookStart: [0, 0, 0],
    lookEnd: [0, 0.3, 0],
  },
  OPTICAL_ISL: {
    id: "OPTICAL_ISL",
    index: 2,
    stepCode: "03",
    durationSec: 5.5,
    isCloseCam: true,
    showIslOverlay: false,
    // High dorsal-starboard 3/4 glide across 4 LCT optical lasercom beams, Interceptor ISL relay & ablation reticle
    camStart: [1.56, 1.08, 1.54],
    camEnd: [0.92, 0.88, 2.02],
    lookStart: [0.08, 0.04, 0.28],
    lookEnd: [0.16, -0.02, 0.42],
  },
  GROUND_PASS: {
    id: "GROUND_PASS",
    index: 3,
    stepCode: "04",
    durationSec: 5.5,
    isCloseCam: false,
    showIslOverlay: true,
    // Low-orbit pass offset [altitudeScale, tangentX, tangentY] around the active origin Ground Gateway
    camStart: [19.4, -4.6, 3.2],
    camEnd: [18.8, 4.4, 2.6],
    lookStart: [0, 0, 0],
    lookEnd: [0, 0, 0],
  },
};

export interface GuidedTourState {
  readonly active: boolean;
  readonly stopId: TourStopId;
  readonly stopElapsedSec: number;
  readonly transitionCount: number;
}

export interface GuidedTourPose {
  stopId: TourStopId;
  stopIndex: number;
  rawProgress: number;
  easedProgress: number;
  isCloseCam: boolean;
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

export function smootherstep(t: number): number {
  const x = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  return Math.max(0, Math.min(1, x * x * x * (x * (x * 6 - 15) + 10)));
}

export function createInitialTourState(
  active = false,
  initialStop: TourStopId = "MEV_SERVICING",
): GuidedTourState {
  return {
    active,
    stopId: initialStop,
    stopElapsedSec: 0,
    transitionCount: 0,
  };
}

export function getTourStopSpec(stopId: TourStopId): GuidedTourStopSpec {
  return GUIDED_TOUR_SPECS[stopId];
}

export function getNextTourStop(stopId: TourStopId): TourStopId {
  const idx = GUIDED_TOUR_STOPS.indexOf(stopId);
  return GUIDED_TOUR_STOPS[(idx + 1) % GUIDED_TOUR_STOPS.length];
}

export function startGuidedTour(
  state: GuidedTourState,
  stopId: TourStopId = "MEV_SERVICING",
): GuidedTourState {
  return {
    active: true,
    stopId,
    stopElapsedSec: 0,
    transitionCount: state.transitionCount + 1,
  };
}

export function stopGuidedTour(state: GuidedTourState): GuidedTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function toggleGuidedTour(state: GuidedTourState): GuidedTourState {
  return state.active ? stopGuidedTour(state) : startGuidedTour(state, "MEV_SERVICING");
}

export function selectTourStop(
  state: GuidedTourState,
  stopId: TourStopId,
  activate = true,
): GuidedTourState {
  return {
    active: activate,
    stopId,
    stopElapsedSec: 0,
    transitionCount: state.transitionCount + 1,
  };
}

export function stepGuidedTour(
  state: GuidedTourState,
  rawDtSec: number,
  maxStepSec = 0.05,
): { state: GuidedTourState; stopChanged: boolean } {
  if (!state.active) {
    return { state, stopChanged: false };
  }
  const safeMax = Number.isFinite(maxStepSec) && maxStepSec > 0 ? maxStepSec : 0.05;
  const dt = Number.isFinite(rawDtSec) && rawDtSec > 0 ? Math.min(rawDtSec, safeMax) : 0;
  if (dt <= 0) {
    return { state, stopChanged: false };
  }

  const spec = GUIDED_TOUR_SPECS[state.stopId];
  const nextElapsed = state.stopElapsedSec + dt;

  if (nextElapsed >= spec.durationSec) {
    const nextStop = getNextTourStop(state.stopId);
    return {
      state: {
        active: true,
        stopId: nextStop,
        stopElapsedSec: nextElapsed - spec.durationSec,
        transitionCount: state.transitionCount + 1,
      },
      stopChanged: true,
    };
  }

  return {
    state: {
      ...state,
      stopElapsedSec: nextElapsed,
    },
    stopChanged: false,
  };
}

export function createInitialTourPose(stopId: TourStopId = "MEV_SERVICING"): GuidedTourPose {
  const spec = GUIDED_TOUR_SPECS[stopId];
  return {
    stopId,
    stopIndex: spec.index,
    rawProgress: 0,
    easedProgress: 0,
    isCloseCam: spec.isCloseCam,
    camX: spec.camStart[0],
    camY: spec.camStart[1],
    camZ: spec.camStart[2],
    lookX: spec.lookStart[0],
    lookY: spec.lookStart[1],
    lookZ: spec.lookStart[2],
  };
}

/**
 * Evaluates the current Guided Tour camera trajectory in-place (ZERO per-frame heap allocations).
 */
export function evaluateTourPoseInto(
  state: GuidedTourState,
  out: GuidedTourPose,
): GuidedTourPose {
  const spec = GUIDED_TOUR_SPECS[state.stopId];
  const rawProgress = Math.max(0, Math.min(1, state.stopElapsedSec / spec.durationSec));
  const eased = smootherstep(rawProgress);

  out.stopId = spec.id;
  out.stopIndex = spec.index;
  out.rawProgress = rawProgress;
  out.easedProgress = eased;
  out.isCloseCam = spec.isCloseCam;
  out.camX = spec.camStart[0] + (spec.camEnd[0] - spec.camStart[0]) * eased;
  out.camY = spec.camStart[1] + (spec.camEnd[1] - spec.camStart[1]) * eased;
  out.camZ = spec.camStart[2] + (spec.camEnd[2] - spec.camStart[2]) * eased;
  out.lookX = spec.lookStart[0] + (spec.lookEnd[0] - spec.lookStart[0]) * eased;
  out.lookY = spec.lookStart[1] + (spec.lookEnd[1] - spec.lookStart[1]) * eased;
  out.lookZ = spec.lookStart[2] + (spec.lookEnd[2] - spec.lookStart[2]) * eased;
  return out;
}
