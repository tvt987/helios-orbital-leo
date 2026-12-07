import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  GUIDED_TOUR_SPECS,
  GUIDED_TOUR_STOPS,
  createInitialTourPose,
  createInitialTourState,
  evaluateTourPoseInto,
  getNextTourStop,
  getTourStopSpec,
  selectTourStop,
  smootherstep,
  startGuidedTour,
  stepGuidedTour,
  stopGuidedTour,
  toggleGuidedTour,
} from "./orbitalGuidedTour";
import {
  OrbitalAudioFoleyEngine,
  type AudioContextCtor,
  type MinimalAudioContext,
} from "./orbitalAudioFoley";

interface MockAudioEnv {
  readonly ctor: AudioContextCtor;
  readonly getInstanceCount: () => number;
  readonly getLatest: () => {
    state: string;
    suspendCalls: number;
    resumeCalls: number;
    closeCalls: number;
    oscillatorCount: number;
    stoppedOscillators: number;
    disconnectedNodes: number;
    triggerAllEnded: () => void;
  } | null;
}

function createMockAudioEnv(): MockAudioEnv {
  let instanceCount = 0;
  let latest: {
    state: string;
    suspendCalls: number;
    resumeCalls: number;
    closeCalls: number;
    oscillatorCount: number;
    stoppedOscillators: number;
    disconnectedNodes: number;
    triggerAllEnded: () => void;
  } | null = null;

  class MockAudioContext implements MinimalAudioContext {
    public currentTime = 1.0;
    public state = "running";
    public readonly destination = {
      connect: () => undefined,
      disconnect: () => undefined,
    };

    private readonly endedCallbacks: Array<() => void> = [];
    private readonly tracker = {
      state: "running",
      suspendCalls: 0,
      resumeCalls: 0,
      closeCalls: 0,
      oscillatorCount: 0,
      stoppedOscillators: 0,
      disconnectedNodes: 0,
      triggerAllEnded: () => {
        for (const cb of this.endedCallbacks) cb();
      },
    };

    public constructor() {
      instanceCount += 1;
      latest = this.tracker;
    }

    private makeParam(initial = 0) {
      return {
        value: initial,
        setValueAtTime: () => undefined,
        linearRampToValueAtTime: () => undefined,
        exponentialRampToValueAtTime: () => undefined,
        setTargetAtTime: () => undefined,
        cancelScheduledValues: () => undefined,
      };
    }

    public createGain() {
      return {
        gain: this.makeParam(1),
        connect: () => undefined,
        disconnect: () => {
          this.tracker.disconnectedNodes += 1;
        },
      };
    }

    public createBiquadFilter() {
      return {
        type: "lowpass" as BiquadFilterType,
        frequency: this.makeParam(200),
        Q: this.makeParam(1),
        connect: () => undefined,
        disconnect: () => {
          this.tracker.disconnectedNodes += 1;
        },
      };
    }

    public createOscillator() {
      this.tracker.oscillatorCount += 1;
      const osc = {
        type: "sine" as OscillatorType,
        frequency: this.makeParam(440),
        onended: null as (() => void) | null,
        connect: () => undefined,
        disconnect: () => {
          this.tracker.disconnectedNodes += 1;
        },
        start: () => undefined,
        stop: () => {
          this.tracker.stoppedOscillators += 1;
          if (osc.onended) {
            this.endedCallbacks.push(osc.onended);
          }
        },
      };
      return osc;
    }

    public async resume(): Promise<void> {
      this.state = "running";
      this.tracker.state = "running";
      this.tracker.resumeCalls += 1;
    }

    public async suspend(): Promise<void> {
      this.state = "suspended";
      this.tracker.state = "suspended";
      this.tracker.suspendCalls += 1;
    }

    public async close(): Promise<void> {
      this.state = "closed";
      this.tracker.state = "closed";
      this.tracker.closeCalls += 1;
    }
  }

  return {
    ctor: MockAudioContext,
    getInstanceCount: () => instanceCount,
    getLatest: () => latest,
  };
}

describe("Wave 19A+D Zero-Lag Hardening, Guided Cinematic Tour & Procedural Web Audio Foley", () => {
  it(
    "enforces bundle/preload hygiene: lazy postprocessing, excluded heavy preloads, and optimized SwiftShader shadows",
    async () => {
      const viteSrc = readFileSync(resolve(process.cwd(), "vite.config.ts"), "utf-8");
      const runtimeSrc = readFileSync(
        resolve(process.cwd(), "src/graphics/studioStageRuntime.ts"),
        "utf-8",
      );
      const appSrc = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf-8");
      const sceneSrc = readFileSync(
        resolve(process.cwd(), "src/components/OrbitalScene3D.tsx"),
        "utf-8",
      );
      const cssSrc = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf-8");

      // Module preload excludes heavy lazy chunks
      expect(viteSrc).toContain("modulePreload");
      expect(viteSrc).toContain("resolveDependencies");
      expect(viteSrc).toContain("ProjectDocsDrawer");
      expect(viteSrc).toContain("workbench-deep");
      expect(viteSrc).toContain("postprocessing");
      expect(viteSrc).toContain('"three-postprocessing"');
      expect(viteSrc).toContain('"orbital-engine"');

      // ZERO static postprocessing imports; lazy dynamic import() bypassed on SwiftShader + integrated GPUs
      expect(runtimeSrc).not.toMatch(/^\s*import\s+.*EffectComposer/m);
      expect(runtimeSrc).not.toMatch(/^\s*import\s+.*UnrealBloomPass/m);
      expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/EffectComposer.js')");
      expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/UnrealBloomPass.js')");
      expect(runtimeSrc).toContain("!this.tierProfile.isIntegratedGpu");

      // SwiftShader (256px), integrated GPU (512px, bloom bypassed), and discrete GPU (1024px) profiles
      const { detectRenderTier } = await import("../graphics/studioStageRuntime");
      const swTier = detectRenderTier(null);
      expect(swTier.tier).toBe("balanced-swiftshader");
      expect(swTier.shadowMapSize).toBeLessThanOrEqual(256);
      expect(swTier.enableBloom).toBe(false);

      const makeMockGl = (rendererStr: string, vendorStr: string) =>
        ({
          RENDERER: 0x1f01,
          VENDOR: 0x1f00,
          getExtension: () => null,
          getParameter: (p: number) => (p === 0x1f01 ? rendererStr : vendorStr),
        }) as unknown as WebGLRenderingContext;

      const igpuTier = detectRenderTier(makeMockGl("Intel(R) Iris(R) Xe Graphics", "Intel"));
      expect(igpuTier.tier).toBe("high-gpu");
      expect(igpuTier.isIntegratedGpu).toBe(true);
      expect(igpuTier.shadowMapSize).toBeLessThanOrEqual(512);
      expect(igpuTier.enableBloom).toBe(false);

      const dgpuTier = detectRenderTier(makeMockGl("NVIDIA GeForce RTX 4080", "NVIDIA"));
      expect(dgpuTier.tier).toBe("high-gpu");
      expect(dgpuTier.isIntegratedGpu).toBe(false);
      expect(dgpuTier.shadowMapSize).toBe(1024);

      // Non-urgent orbital slider & constellation transitions use startTransition + useDeferredValue
      expect(appSrc).toContain("useDeferredValue(inclinationDeg)");
      expect(appSrc).toContain("useDeferredValue(altitudeKm)");
      expect(appSrc).toContain("useDeferredValue(numPlanes)");
      expect(appSrc).toContain("useDeferredValue(satsPerPlane)");
      expect(appSrc).toContain("startTransition(() => setAltitudeKm(");
      expect(appSrc).toContain("startTransition(() => setInclinationDeg(");
      expect(appSrc).toContain("startTransition(() => setNumPlanes(");

      // Zero backdrop-filter, zero UI emojis, bilingual Sound & Tour toolbar pills
      expect(cssSrc).not.toContain("backdrop-filter");
      expect(sceneSrc).toContain('data-testid="guided-tour-btn"');
      expect(sceneSrc).toContain('data-testid="audio-foley-btn"');

      const emojiRe = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
      expect(emojiRe.test(sceneSrc)).toBe(false);
      expect(emojiRe.test(appSrc)).toBe(false);
    },
    15000,
  );

  it("glides deterministically through all 4 Guided Cinematic Camera Tour stops with clamped dt and zero allocations", () => {
    expect(GUIDED_TOUR_STOPS).toEqual([
      "MEV_SERVICING",
      "WALKER_SHELL",
      "OPTICAL_ISL",
      "GROUND_PASS",
    ]);
    expect(getNextTourStop("MEV_SERVICING")).toBe("WALKER_SHELL");
    expect(getNextTourStop("WALKER_SHELL")).toBe("OPTICAL_ISL");
    expect(getNextTourStop("OPTICAL_ISL")).toBe("GROUND_PASS");
    expect(getNextTourStop("GROUND_PASS")).toBe("MEV_SERVICING");

    expect(smootherstep(-0.5)).toBe(0);
    expect(smootherstep(0)).toBe(0);
    expect(smootherstep(0.5)).toBeCloseTo(0.5, 6);
    expect(smootherstep(1)).toBe(1);
    expect(smootherstep(2)).toBe(1);

    let state = createInitialTourState();
    expect(state.active).toBe(false);
    expect(state.stopId).toBe("MEV_SERVICING");

    // Stepping while inactive is a strict no-op
    expect(stepGuidedTour(state, 0.05)).toEqual({ state, stopChanged: false });

    // Start tour & test clamped dt / invalid dt guards
    state = toggleGuidedTour(state);
    expect(state.active).toBe(true);
    expect(stepGuidedTour(state, -1).state).toEqual(state);
    expect(stepGuidedTour(state, Number.NaN).state).toEqual(state);
    const spike = stepGuidedTour(state, 9.0);
    expect(spike.stopChanged).toBe(false);
    expect(spike.state.stopElapsedSec).toBeCloseTo(0.05, 6);

    // Cycle cleanly through all 4 stops and wrap back to MEV_SERVICING
    state = startGuidedTour(createInitialTourState(), "MEV_SERVICING");
    const visited: string[] = [state.stopId];
    const pose = createInitialTourPose("MEV_SERVICING");

    const steps = Math.ceil((GUIDED_TOUR_SPECS.MEV_SERVICING.durationSec * 4) / 0.05) + 4;
    for (let i = 0; i < steps; i++) {
      const res = stepGuidedTour(state, 0.05);
      state = res.state;
      const evaluated = evaluateTourPoseInto(state, pose);
      expect(evaluated).toBe(pose); // Zero-allocation in-place mutation
      expect(pose.easedProgress).toBeGreaterThanOrEqual(0);
      expect(pose.easedProgress).toBeLessThanOrEqual(1);
      if (res.stopChanged) {
        visited.push(state.stopId);
      }
    }

    expect(visited).toEqual([
      "MEV_SERVICING",
      "WALKER_SHELL",
      "OPTICAL_ISL",
      "GROUND_PASS",
      "MEV_SERVICING",
    ]);

    // Verify close-up vs global framing flags across the 4 stops
    expect(getTourStopSpec("MEV_SERVICING").isCloseCam).toBe(true);
    expect(getTourStopSpec("WALKER_SHELL").isCloseCam).toBe(false);
    expect(getTourStopSpec("OPTICAL_ISL").isCloseCam).toBe(true);
    expect(getTourStopSpec("GROUND_PASS").isCloseCam).toBe(false);

    // Manual selection and stop
    state = selectTourStop(state, "OPTICAL_ISL", true);
    expect(state.stopId).toBe("OPTICAL_ISL");
    expect(state.stopElapsedSec).toBe(0);
    state = stopGuidedTour(state);
    expect(state.active).toBe(false);
  });

  it("falls back safely when Web Audio is unavailable and stays strictly muted by default", () => {
    const foley = new OrbitalAudioFoleyEngine({
      audioContextCtor: null,
      targetWindow: null,
      targetDocument: null,
    });

    expect(foley.isSupported()).toBe(false);
    expect(foley.isEnabled()).toBe(false);
    expect(foley.setEnabled(true)).toBe(false);
    expect(foley.triggerHandshakePing("phase")).toBe(false);
    expect(foley.getSnapshot()).toEqual({
      supported: false,
      enabled: false,
      mutedByLifecycle: false,
      pingCount: 0,
      disposed: false,
    });

    foley.dispose();
    expect(foley.getSnapshot().disposed).toBe(true);
  });

  it("synthesizes opt-in Web Audio telemetry hum + S-band handshake pings and auto-silences on pause/hidden/Docs", () => {
    const mockEnv = createMockAudioEnv();
    const winListeners = new Map<string, Set<EventListener>>();
    const docListeners = new Map<string, Set<EventListener>>();
    const mockDoc = {
      hidden: false,
      addEventListener: vi.fn((type: string, cb: EventListenerOrEventListenerObject) => {
        if (!docListeners.has(type)) docListeners.set(type, new Set());
        docListeners.get(type)?.add(cb as EventListener);
      }),
      removeEventListener: vi.fn((type: string, cb: EventListenerOrEventListenerObject) => {
        docListeners.get(type)?.delete(cb as EventListener);
      }),
    };
    const mockWin = {
      addEventListener: vi.fn((type: string, cb: EventListenerOrEventListenerObject) => {
        if (!winListeners.has(type)) winListeners.set(type, new Set());
        winListeners.get(type)?.add(cb as EventListener);
      }),
      removeEventListener: vi.fn((type: string, cb: EventListenerOrEventListenerObject) => {
        winListeners.get(type)?.delete(cb as EventListener);
      }),
    };

    const foley = new OrbitalAudioFoleyEngine({
      audioContextCtor: mockEnv.ctor,
      targetWindow: mockWin as unknown as Pick<Window, "addEventListener" | "removeEventListener">,
      targetDocument: mockDoc as unknown as Pick<Document, "hidden" | "addEventListener" | "removeEventListener">,
    });

    // Strictly muted by default: ZERO AudioContext instantiated before opt-in!
    expect(foley.isSupported()).toBe(true);
    expect(foley.isEnabled()).toBe(false);
    expect(mockEnv.getInstanceCount()).toBe(0);
    expect(foley.triggerHandshakePing("phase")).toBe(false);

    // Opt-in Sound: ON builds hum graph (3 persistent oscs) + 1 confirmation handshake ping
    expect(foley.toggle()).toBe(true);
    expect(foley.isEnabled()).toBe(true);
    expect(mockEnv.getInstanceCount()).toBe(1);
    const tracker = mockEnv.getLatest()!;
    expect(tracker.oscillatorCount).toBe(4); // 2 hum + 1 LFO + 1 enable ping
    expect(foley.getSnapshot().pingCount).toBe(1);

    // Phase, conjunction, burn, and tour pings synthesize cleanly
    expect(foley.triggerHandshakePing("phase")).toBe(true);
    expect(foley.triggerHandshakePing("conjunction")).toBe(true);
    expect(foley.triggerHandshakePing("burn")).toBe(true);
    expect(foley.triggerHandshakePing("tour")).toBe(true);
    expect(foley.getSnapshot().pingCount).toBe(5);

    // Auto-silence when Docs drawer dispatches tvt:pause-bg-webgl { paused: true }
    const pauseEvt = { detail: { paused: true } } as unknown as Event;
    for (const cb of winListeners.get("tvt:pause-bg-webgl") ?? []) cb(pauseEvt);
    expect(foley.isSilencedByLifecycle()).toBe(true);
    expect(tracker.suspendCalls).toBeGreaterThanOrEqual(1);
    expect(foley.triggerHandshakePing("phase")).toBe(false);

    // Resume cleanly when Docs drawer closes
    const resumeEvt = { detail: { paused: false } } as unknown as Event;
    for (const cb of winListeners.get("tvt:pause-bg-webgl") ?? []) cb(resumeEvt);
    expect(foley.isSilencedByLifecycle()).toBe(false);
    expect(tracker.resumeCalls).toBeGreaterThanOrEqual(1);
    expect(foley.triggerHandshakePing("phase")).toBe(true);

    // Auto-silence on document.hidden visibilitychange
    mockDoc.hidden = true;
    for (const cb of docListeners.get("visibilitychange") ?? []) cb({} as Event);
    expect(foley.isSilencedByLifecycle()).toBe(true);
    expect(foley.triggerHandshakePing("tour")).toBe(false);

    mockDoc.hidden = false;
    for (const cb of docListeners.get("visibilitychange") ?? []) cb({} as Event);
    expect(foley.isSilencedByLifecycle()).toBe(false);

    // Verify onended node cleanup & full dispose teardown
    tracker.triggerAllEnded();
    expect(tracker.disconnectedNodes).toBeGreaterThan(0);

    foley.dispose();
    expect(tracker.closeCalls).toBe(1);
    expect(mockWin.removeEventListener).toHaveBeenCalled();
    expect(mockDoc.removeEventListener).toHaveBeenCalled();
    expect(foley.setEnabled(true)).toBe(false);
  });
});
