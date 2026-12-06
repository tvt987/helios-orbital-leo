import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ORBITAL_ACTIVITY_PHASES,
  ORBITAL_PHASE_SPECS,
  createInitialChoreographyPose,
  createInitialDirectorState,
  evaluateChoreographyPoseInto,
  getNextActivityPhase,
  getPhaseSpec,
  selectActivityPhase,
  stepActivityDirector,
  toggleAutoCycle,
} from "./orbitalActivityDirector";

describe("Wave 18 Orbital Living World Activity Director", () => {
  it("initializes cleanly in ORBIT_WATCH with auto-cycle active and valid 4-phase catalog", () => {
    const state = createInitialDirectorState();
    expect(state.activePhase).toBe("ORBIT_WATCH");
    expect(state.autoCycle).toBe(true);
    expect(state.phaseElapsedSec).toBe(0);
    expect(state.transitionCount).toBe(0);
    expect(ORBITAL_ACTIVITY_PHASES).toEqual([
      "ORBIT_WATCH",
      "DOCKING_LOCK",
      "SOLAR_DEPLOY",
      "DEBRIS_BURN",
    ]);

    for (let i = 0; i < ORBITAL_ACTIVITY_PHASES.length; i++) {
      const id = ORBITAL_ACTIVITY_PHASES[i];
      const spec = getPhaseSpec(id);
      expect(spec.index).toBe(i);
      expect(spec.durationSec).toBeGreaterThan(0);
      expect(spec.stepCode).toBe(`0${i + 1}`);
    }
  });

  it("cycles deterministically through all 4 choreography phases and wraps back to ORBIT_WATCH", () => {
    expect(getNextActivityPhase("ORBIT_WATCH")).toBe("DOCKING_LOCK");
    expect(getNextActivityPhase("DOCKING_LOCK")).toBe("SOLAR_DEPLOY");
    expect(getNextActivityPhase("SOLAR_DEPLOY")).toBe("DEBRIS_BURN");
    expect(getNextActivityPhase("DEBRIS_BURN")).toBe("ORBIT_WATCH");

    let state = createInitialDirectorState("ORBIT_WATCH", true);
    const seen: string[] = [state.activePhase];

    const totalSteps = Math.ceil((ORBITAL_PHASE_SPECS.ORBIT_WATCH.durationSec * 4) / 0.05) + 4;
    for (let i = 0; i < totalSteps; i++) {
      const res = stepActivityDirector(state, 0.05);
      state = res.state;
      if (res.phaseChanged) {
        seen.push(state.activePhase);
      }
    }

    expect(seen).toEqual([
      "ORBIT_WATCH",
      "DOCKING_LOCK",
      "SOLAR_DEPLOY",
      "DEBRIS_BURN",
      "ORBIT_WATCH",
    ]);
    expect(state.transitionCount).toBe(4);
  });

  it("handles manual phase selection, auto-cycle toggle, and clamped/invalid dt safely", () => {
    let state = createInitialDirectorState("ORBIT_WATCH", true);

    expect(stepActivityDirector(state, -1).state).toEqual(state);
    expect(stepActivityDirector(state, Number.NaN).state).toEqual(state);

    const spikeRes = stepActivityDirector(state, 10.0);
    expect(spikeRes.phaseChanged).toBe(false);
    expect(spikeRes.state.phaseElapsedSec).toBeCloseTo(0.05, 6);

    state = selectActivityPhase(spikeRes.state, "DOCKING_LOCK");
    expect(state.activePhase).toBe("DOCKING_LOCK");
    expect(state.autoCycle).toBe(false);
    expect(state.phaseElapsedSec).toBe(0);
    expect(state.transitionCount).toBe(1);

    for (let i = 0; i < 250; i++) {
      const res = stepActivityDirector(state, 0.05);
      state = res.state;
      expect(res.phaseChanged).toBe(false);
      expect(state.activePhase).toBe("DOCKING_LOCK");
    }

    state = toggleAutoCycle(state);
    expect(state.autoCycle).toBe(true);
    const nextRes = stepActivityDirector(state, 0.05);
    expect(nextRes.phaseChanged).toBe(true);
    expect(nextRes.state.activePhase).toBe("SOLAR_DEPLOY");
  });

  it("converges Living World choreography poses accurately across all 4 mission phases in place", () => {
    const pose = createInitialChoreographyPose("ORBIT_WATCH");

    let state = createInitialDirectorState("ORBIT_WATCH", false);
    for (let i = 0; i < 60; i++) {
      const ref = evaluateChoreographyPoseInto(state, i * 0.05, 0.05, pose);
      expect(ref).toBe(pose);
    }
    expect(pose.dockingProgress).toBeLessThan(0.4);
    expect(pose.solarDeployFactor).toBeLessThan(0.25);
    expect(pose.debrisBurnStrength).toBeCloseTo(0, 3);

    state = selectActivityPhase(state, "DOCKING_LOCK");
    for (let i = 0; i < 60; i++) {
      evaluateChoreographyPoseInto(state, i * 0.05, 0.05, pose);
    }
    expect(pose.dockingProgress).toBeGreaterThan(0.98);
    expect(pose.captureRingGlow).toBeGreaterThan(0.98);
    expect(pose.rcsPulseStrength).toBeGreaterThan(0.5);

    state = selectActivityPhase(state, "SOLAR_DEPLOY");
    for (let i = 0; i < 80; i++) {
      evaluateChoreographyPoseInto(state, i * 0.05, 0.05, pose);
    }
    expect(pose.dockingProgress).toBeGreaterThan(0.99);
    expect(pose.solarDeployFactor).toBeGreaterThan(0.98);
    expect(pose.downlinkStrength).toBeGreaterThan(0.98);

    state = selectActivityPhase(state, "DEBRIS_BURN");
    for (let i = 0; i < 80; i++) {
      evaluateChoreographyPoseInto(state, i * 0.05, 0.05, pose);
    }
    expect(pose.debrisBurnStrength).toBeGreaterThan(0.98);
    expect(pose.orbitalLiftDelta).toBeGreaterThan(0.18);
    expect(pose.directorRightArmLift).toBeGreaterThan(0.8);
  });

  it("enforces Wave 18 zero-PointLight, back-tilted hair, disposal, and zero-emoji invariants", () => {
    const actorsSrc = readFileSync(
      resolve(process.cwd(), "src/graphics/livingOrbitalActors.ts"),
      "utf-8",
    );
    const stageSrc = readFileSync(
      resolve(process.cwd(), "src/graphics/orbitalStageScene.ts"),
      "utf-8",
    );
    const sceneCompSrc = readFileSync(
      resolve(process.cwd(), "src/components/OrbitalScene3D.tsx"),
      "utf-8",
    );

    expect(actorsSrc).not.toMatch(/new\s+(?:THREE\.)?PointLight\b/);
    expect(stageSrc).not.toMatch(/new\s+(?:THREE\.)?PointLight\b/);
    expect(actorsSrc).toContain("Math.PI * 0.48");
    expect(actorsSrc).toContain("hairCrown.rotation.x = -0.62");
    expect(actorsSrc).toContain("public dispose(): void");
    expect(actorsSrc).toContain("this.consoleHudTexture.dispose()");
    expect(stageSrc).toContain("this.livingActors.dispose()");

    const emojiRe = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
    expect(emojiRe.test(actorsSrc)).toBe(false);
    expect(emojiRe.test(sceneCompSrc)).toBe(false);
  });
});
