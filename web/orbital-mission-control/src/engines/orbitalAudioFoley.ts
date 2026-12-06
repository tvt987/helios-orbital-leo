export type FoleyPingKind = "enable" | "phase" | "conjunction" | "burn" | "tour";

export interface OrbitalAudioFoleySnapshot {
  readonly supported: boolean;
  readonly enabled: boolean;
  readonly mutedByLifecycle: boolean;
  readonly pingCount: number;
  readonly disposed: boolean;
}

interface MinimalAudioParam {
  value: number;
  setValueAtTime(value: number, startTime: number): unknown;
  linearRampToValueAtTime(value: number, endTime: number): unknown;
  exponentialRampToValueAtTime(value: number, endTime: number): unknown;
  setTargetAtTime(target: number, startTime: number, timeConstant: number): unknown;
  cancelScheduledValues?(cancelTime: number): unknown;
}

interface MinimalAudioNode {
  connect(destination: MinimalAudioNode | MinimalAudioParam): unknown;
  disconnect(): void;
}

interface MinimalGainNode extends MinimalAudioNode {
  readonly gain: MinimalAudioParam;
}

interface MinimalBiquadFilterNode extends MinimalAudioNode {
  type: BiquadFilterType;
  readonly frequency: MinimalAudioParam;
  readonly Q: MinimalAudioParam;
}

interface MinimalOscillatorNode extends MinimalAudioNode {
  type: OscillatorType;
  readonly frequency: MinimalAudioParam;
  onended: (() => void) | null;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface MinimalAudioContext {
  readonly currentTime: number;
  readonly state: AudioContextState | string;
  readonly destination: MinimalAudioNode;
  createGain(): MinimalGainNode;
  createBiquadFilter(): MinimalBiquadFilterNode;
  createOscillator(): MinimalOscillatorNode;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
}

export type AudioContextCtor = new () => MinimalAudioContext;

export interface OrbitalAudioFoleyOptions {
  readonly audioContextCtor?: AudioContextCtor | null;
  readonly targetWindow?: Pick<Window, "addEventListener" | "removeEventListener"> | null;
  readonly targetDocument?: Pick<Document, "hidden" | "addEventListener" | "removeEventListener"> | null;
}

function resolveDefaultAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * Opt-in procedural Web Audio synthesizer for Helios Orbital Mission Control.
 * - Strictly muted by default (zero AudioContext created until user clicks Sound: ON).
 * - Synthesizes warm deep-space orbital telemetry hum + crisp S-band optical handshake pings.
 * - Auto-silences and suspends AudioContext on `tvt:pause-bg-webgl`, `document.hidden`, or manual pause.
 * - Graceful no-op fallback whenever Web Audio is unavailable.
 */
export class OrbitalAudioFoleyEngine {
  private readonly audioCtor: AudioContextCtor | null;
  private readonly winRef: Pick<Window, "addEventListener" | "removeEventListener"> | null;
  private readonly docRef: Pick<Document, "hidden" | "addEventListener" | "removeEventListener"> | null;

  private ctx: MinimalAudioContext | null = null;
  private masterGain: MinimalGainNode | null = null;
  private humGain: MinimalGainNode | null = null;
  private humFilter: MinimalBiquadFilterNode | null = null;
  private humOscA: MinimalOscillatorNode | null = null;
  private humOscB: MinimalOscillatorNode | null = null;
  private lfoOsc: MinimalOscillatorNode | null = null;
  private lfoDepth: MinimalGainNode | null = null;

  private enabled = false;
  private isDocumentHidden = false;
  private isModalPaused = false;
  private isSimPaused = false;
  private alertActive = false;
  private pingCount = 0;
  private disposed = false;

  private readonly onVisibilityChangeBound: () => void;
  private readonly onModalPauseBound: (ev: Event) => void;

  public constructor(options: OrbitalAudioFoleyOptions = {}) {
    this.audioCtor =
      options.audioContextCtor !== undefined
        ? options.audioContextCtor
        : resolveDefaultAudioContextCtor();
    this.winRef =
      options.targetWindow !== undefined
        ? options.targetWindow
        : typeof window !== "undefined"
          ? window
          : null;
    this.docRef =
      options.targetDocument !== undefined
        ? options.targetDocument
        : typeof document !== "undefined"
          ? document
          : null;

    this.isDocumentHidden = Boolean(this.docRef?.hidden);

    this.onVisibilityChangeBound = () => {
      if (this.disposed) return;
      this.isDocumentHidden = Boolean(this.docRef?.hidden);
      this.syncOutputState();
    };

    this.onModalPauseBound = (ev: Event) => {
      if (this.disposed) return;
      const detail = (ev as CustomEvent<{ paused?: boolean } | boolean>).detail;
      this.isModalPaused =
        typeof detail === "boolean" ? detail : Boolean(detail && detail.paused);
      this.syncOutputState();
    };

    this.docRef?.addEventListener("visibilitychange", this.onVisibilityChangeBound);
    this.winRef?.addEventListener("tvt:pause-bg-webgl", this.onModalPauseBound as EventListener);
  }

  public isSupported(): boolean {
    return this.audioCtor !== null;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isSilencedByLifecycle(): boolean {
    return this.isDocumentHidden || this.isModalPaused || this.isSimPaused;
  }

  public getSnapshot(): OrbitalAudioFoleySnapshot {
    return {
      supported: this.isSupported(),
      enabled: this.enabled,
      mutedByLifecycle: this.isSilencedByLifecycle(),
      pingCount: this.pingCount,
      disposed: this.disposed,
    };
  }

  private ensureGraph(): boolean {
    if (this.disposed || !this.audioCtor) return false;
    if (this.ctx) return true;

    try {
      const ctx = new this.audioCtor();
      const now = ctx.currentTime;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.connect(ctx.destination);

      // Warm deep-space orbital telemetry bed: 54 Hz sine + 81 Hz soft triangle fifth
      const humFilter = ctx.createBiquadFilter();
      humFilter.type = "lowpass";
      humFilter.frequency.setValueAtTime(215, now);
      humFilter.Q.setValueAtTime(1.1, now);

      const humGain = ctx.createGain();
      humGain.gain.setValueAtTime(0.042, now);

      const humOscA = ctx.createOscillator();
      humOscA.type = "sine";
      humOscA.frequency.setValueAtTime(54, now);

      const humOscB = ctx.createOscillator();
      humOscB.type = "triangle";
      humOscB.frequency.setValueAtTime(81.2, now);

      // Subtle slow orbital breathing modulation on the low-pass filter
      const lfoOsc = ctx.createOscillator();
      lfoOsc.type = "sine";
      lfoOsc.frequency.setValueAtTime(0.18, now);

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(34, now);

      humOscA.connect(humFilter);
      humOscB.connect(humFilter);
      humFilter.connect(humGain);
      humGain.connect(masterGain);

      lfoOsc.connect(lfoDepth);
      lfoDepth.connect(humFilter.frequency);

      humOscA.start(now);
      humOscB.start(now);
      lfoOsc.start(now);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.humGain = humGain;
      this.humFilter = humFilter;
      this.humOscA = humOscA;
      this.humOscB = humOscB;
      this.lfoOsc = lfoOsc;
      this.lfoDepth = lfoDepth;
      return true;
    } catch {
      return false;
    }
  }

  private syncOutputState(): void {
    if (this.disposed || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const shouldSound = this.enabled && !this.isSilencedByLifecycle();

    this.masterGain.gain.cancelScheduledValues?.(now);
    if (shouldSound) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => undefined);
      }
      this.masterGain.gain.setTargetAtTime(0.85, now, 0.08);
      if (this.humFilter) {
        this.humFilter.frequency.setTargetAtTime(this.alertActive ? 260 : 215, now, 0.16);
      }
    } else {
      this.masterGain.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.ctx.state === "running") {
        void this.ctx.suspend().catch(() => undefined);
      }
    }
  }

  public setEnabled(nextEnabled: boolean): boolean {
    if (this.disposed) return false;
    if (!nextEnabled) {
      this.enabled = false;
      this.syncOutputState();
      return false;
    }

    if (!this.ensureGraph()) {
      this.enabled = false;
      return false;
    }

    this.enabled = true;
    this.syncOutputState();
    this.triggerHandshakePing("enable");
    return true;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  public setPaused(paused: boolean): void {
    if (this.isSimPaused === paused) return;
    this.isSimPaused = paused;
    this.syncOutputState();
  }

  public setConjunctionAlert(alertActive: boolean): void {
    if (this.alertActive === alertActive) return;
    this.alertActive = alertActive;
    if (this.ctx && this.humFilter && this.enabled && !this.isSilencedByLifecycle()) {
      this.humFilter.frequency.setTargetAtTime(alertActive ? 260 : 215, this.ctx.currentTime, 0.18);
    }
  }

  /**
   * Synthesizes a crisp S-band optical link handshake ping without allocating persistent nodes.
   * No-op when muted, paused, hidden, or unsupported.
   */
  public triggerHandshakePing(kind: FoleyPingKind = "phase"): boolean {
    if (this.disposed || !this.enabled || this.isSilencedByLifecycle()) {
      return false;
    }
    if (!this.ctx || !this.masterGain) {
      return false;
    }

    const ctx = this.ctx;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = "bandpass";
    filter.Q.setValueAtTime(3.2, now);

    let fStart = 1040;
    let fMid = 1560;
    let fEnd = 1560;
    let duration = 0.16;
    let peak = 0.085;

    if (kind === "enable") {
      fStart = 880;
      fMid = 1320;
      fEnd = 1760;
      duration = 0.19;
      peak = 0.075;
    } else if (kind === "burn") {
      fStart = 760;
      fMid = 1140;
      fEnd = 1520;
      duration = 0.21;
      peak = 0.095;
    } else if (kind === "conjunction") {
      fStart = 920;
      fMid = 690;
      fEnd = 1180;
      duration = 0.2;
      peak = 0.09;
    } else if (kind === "tour") {
      fStart = 960;
      fMid = 1440;
      fEnd = 1440;
      duration = 0.15;
      peak = 0.07;
    } else {
      // phase: crisp S-band optical lock chirp
      fStart = 1180;
      fMid = 1760;
      fEnd = 1760;
      duration = 0.15;
      peak = 0.08;
    }

    osc.type = kind === "conjunction" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(fMid, now + duration * 0.45);
    osc.frequency.exponentialRampToValueAtTime(fEnd, now + duration * 0.9);
    filter.frequency.setValueAtTime(fMid, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore already-disconnected teardown errors
      }
    };

    osc.start(now);
    osc.stop(now + duration + 0.02);
    this.pingCount += 1;
    return true;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;

    this.docRef?.removeEventListener("visibilitychange", this.onVisibilityChangeBound);
    this.winRef?.removeEventListener("tvt:pause-bg-webgl", this.onModalPauseBound as EventListener);

    for (const osc of [this.humOscA, this.humOscB, this.lfoOsc]) {
      if (!osc) continue;
      try {
        osc.stop();
      } catch {
        // Already stopped
      }
      try {
        osc.disconnect();
      } catch {
        // Ignore
      }
    }
    for (const node of [this.lfoDepth, this.humFilter, this.humGain, this.masterGain]) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    }

    this.humOscA = null;
    this.humOscB = null;
    this.lfoOsc = null;
    this.lfoDepth = null;
    this.humFilter = null;
    this.humGain = null;
    this.masterGain = null;

    if (this.ctx) {
      const ctxToClose = this.ctx;
      this.ctx = null;
      void ctxToClose.close().catch(() => undefined);
    }
  }
}
