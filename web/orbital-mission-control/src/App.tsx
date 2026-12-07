import React, {
  Suspense,
  lazy,
  startTransition,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  assessConjunctionAndAvoidance,
  buildMissionRiskDossier,
  computeJ2SecularRates,
  computeLinkBudget,
  computeOpticalIslLinkBudget,
  generateWalkerDeltaConstellation,
  routeIslVsFiber,
  simulateSolarDragAndKessler,
} from "./engines/orbitalEngine";
import { OrbitalAudioFoleyEngine } from "./engines/orbitalAudioFoley";
import type { TourStopId } from "./engines/orbitalGuidedTour";
import type { CameraMode, OrbitalActivityPhase, SunLightingMode } from "./components/OrbitalScene3D";
import type { DeepLabKey } from "./components/OrbitalDeepWorkbench";
import type { ThreatPreset } from "./components/ConjunctionLabPanel";
import { COPY, Locale } from "./i18n";

// Rule 5: Strictly lazy bundles (`graphics-aaa` + `workbench-deep` + `ProjectDocsDrawer`) -> lean initial bundle!
const OrbitalScene3D = lazy(() => import("./components/OrbitalScene3D"));
const OrbitalDeepWorkbench = lazy(() => import("./components/OrbitalDeepWorkbench"));
const ProjectDocsDrawer = lazy(() => import("./components/ProjectDocsDrawer"));

const QUICK_CORRIDORS: Array<{ label: string; origin: string; dest: string }> = [
  { label: "NYC-TYO", origin: "NYC", dest: "TYO" },
  { label: "FRA-SYD", origin: "FRA", dest: "SYD" },
  { label: "SGN-NYC", origin: "SGN", dest: "NYC" },
  { label: "LON-SIN", origin: "LON", dest: "SIN" },
];

const StageSkeleton: React.FC<{ label: string; minHeight?: number }> = ({
  label,
  minHeight = 600,
}) => (
  <div className="panel panel-skeleton" style={{ minHeight: `${minHeight}px` }}>
    <div className="skeleton-pulse-ring" />
    <span className="skeleton-label">{label}</span>
  </div>
);

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>("EN");
  const [activeLab, setActiveLab] = useState<DeepLabKey>("CONJUNCTION");
  const t = COPY[locale];

  // Walker-Delta Constellation Parameters (ZERO continuous setInterval setState per Rule 9!)
  const [altitudeKm, setAltitudeKm] = useState<number>(550);
  const [inclinationDeg, setInclinationDeg] = useState<number>(53);
  const [numPlanes, setNumPlanes] = useState<number>(6);
  const [satsPerPlane, setSatsPerPlane] = useState<number>(12);

  // Optical ISL Routing & Live 3D Node-Severing State
  const [originId, setOriginId] = useState<string>("NYC");
  const [destinationId, setDestinationId] = useState<string>("TYO");
  const [severedSatIds, setSeveredSatIds] = useState<string[]>([]);

  // 3D Viewport Camera & Lighting State (Hero default: Sculpted Spacecraft Rendezvous!)
  const [cameraMode, setCameraMode] = useState<CameraMode>("RENDEZVOUS");
  const [sunLightingMode, setSunLightingMode] = useState<SunLightingMode>("TERMINATOR");
  const [showIslMesh, setShowIslMesh] = useState<boolean>(true);
  const [showDebrisShell, setShowDebrisShell] = useState<boolean>(true);
  const [paused, setPaused] = useState<boolean>(false);
  const [cameraResetTick, setCameraResetTick] = useState<number>(0);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);

  // Wave 18 Living World Activity Sequence Director State (Auto-Cycle driven inside Three.js rAF, ZERO setInterval!)
  const [activityPhase, setActivityPhase] = useState<OrbitalActivityPhase>("ORBIT_WATCH");
  const [activityAutoCycle, setActivityAutoCycle] = useState<boolean>(true);

  // Wave 19 Opt-In Web Audio Mission Control Foley (muted by default!) & 4-Stop Guided Cinematic Tour
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [tourStopId, setTourStopId] = useState<TourStopId>("MEV_SERVICING");
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const audioFoleyRef = useRef<OrbitalAudioFoleyEngine | null>(null);

  // Kessler Debris Conjunction & Hohmann Burn State
  const [targetSatId, setTargetSatId] = useState<string>("HEL-01-03");
  const [debrisId, setDebrisId] = useState<string>("COSMOS-1408-DEB-01");
  const [missRadialM, setMissRadialM] = useState<number>(60);
  const [missIntrackM, setMissIntrackM] = useState<number>(60);
  const [hardBodyRadiusM, setHardBodyRadiusM] = useState<number>(15);
  const [relativeVelocityKmS, setRelativeVelocityKmS] = useState<number>(11.4);
  const [deltaAltitudeKm, setDeltaAltitudeKm] = useState<number>(2.5);
  const [leadOrbits, setLeadOrbits] = useState<number>(0.5);
  const [wetMassKg, setWetMassKg] = useState<number>(260);
  const [ispS, setIspS] = useState<number>(230);
  const [burnExecuted, setBurnExecuted] = useState<boolean>(false);

  // Geomagnetic Solar Storm & 50-Yr Kessler Cascade State
  const [f107Sfu, setF107Sfu] = useState<number>(145);
  const [kpIndex, setKpIndex] = useState<number>(3.0);
  const [ballisticCoeff, setBallisticCoeff] = useState<number>(45);
  const [pmdRate, setPmdRate] = useState<number>(0.9);
  const [initialDebrisCount, setInitialDebrisCount] = useState<number>(2400);
  const [launchCadence, setLaunchCadence] = useState<number>(120);

  // Ka-Band vs 1550 nm Optical Feeder Link Budget State
  const [elevationDeg, setElevationDeg] = useState<number>(35);
  const [carrierFreqGhz, setCarrierFreqGhz] = useState<number>(28);
  const [rainRateMmHr, setRainRateMmHr] = useState<number>(25);
  const [cloudCoverPct, setCloudCoverPct] = useState<number>(35);
  const [bandwidthMhz, setBandwidthMhz] = useState<number>(500);
  const [siteDiversityActive, setSiteDiversityActive] = useState<boolean>(false);
  const [replayCopied, setReplayCopied] = useState<boolean>(false);

  const defAltitudeKm = useDeferredValue(altitudeKm);
  const defInclinationDeg = useDeferredValue(inclinationDeg);
  const defNumPlanes = useDeferredValue(numPlanes);
  const defSatsPerPlane = useDeferredValue(satsPerPlane);
  const defOriginId = useDeferredValue(originId);
  const defDestinationId = useDeferredValue(destinationId);
  const defSeveredSatIds = useDeferredValue(severedSatIds);
  const defKpIndex = useDeferredValue(kpIndex);
  const defF107Sfu = useDeferredValue(f107Sfu);
  const defBallisticCoeff = useDeferredValue(ballisticCoeff);
  const defPmdRate = useDeferredValue(pmdRate);
  const defInitialDebrisCount = useDeferredValue(initialDebrisCount);
  const defLaunchCadence = useDeferredValue(launchCadence);
  const defMissRadialM = useDeferredValue(missRadialM);
  const defMissIntrackM = useDeferredValue(missIntrackM);
  const defDeltaAltitudeKm = useDeferredValue(deltaAltitudeKm);
  const defLeadOrbits = useDeferredValue(leadOrbits);
  const defWetMassKg = useDeferredValue(wetMassKg);
  const defIspS = useDeferredValue(ispS);
  const defRainRateMmHr = useDeferredValue(rainRateMmHr);
  const defCloudCoverPct = useDeferredValue(cloudCoverPct);
  const defElevationDeg = useDeferredValue(elevationDeg);
  const defCarrierFreqGhz = useDeferredValue(carrierFreqGhz);
  const defBandwidthMhz = useDeferredValue(bandwidthMhz);

  useEffect(() => {
    const foley = new OrbitalAudioFoleyEngine();
    audioFoleyRef.current = foley;
    return () => {
      foley.dispose();
      audioFoleyRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioFoleyRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("tvt:pause-bg-webgl", { detail: { paused: showShortcuts } }),
    );
  }, [showShortcuts]);

  useEffect(() => {
    const search = window.location.search;
    if (!search.includes("replay=")) return;
    const token = new URLSearchParams(search).get("replay");
    if (!token) return;
    let cancelled = false;
    void import("./tools/deterministicReplayCodec").then(async (mod) => {
      const res = await mod.decodeAndVerifyReplayToken(token);
      if (cancelled || !res.valid || !res.payload || res.payload.appId !== "helios-orbital-leo") {
        return;
      }
      const p = res.payload.params;
      startTransition(() => {
        if (typeof p.altitudeKm === "number") setAltitudeKm(p.altitudeKm);
        if (typeof p.inclinationDeg === "number") setInclinationDeg(p.inclinationDeg);
        if (typeof p.kpIndex === "number") setKpIndex(p.kpIndex);
        if (typeof p.missRadialM === "number") setMissRadialM(p.missRadialM);
        if (typeof p.missIntrackM === "number") setMissIntrackM(p.missIntrackM);
        if (typeof p.deltaAltitudeKm === "number") setDeltaAltitudeKm(p.deltaAltitudeKm);
        if (typeof p.burnExecuted === "boolean") setBurnExecuted(p.burnExecuted);
        if (typeof p.originId === "string") setOriginId(p.originId);
        if (typeof p.destinationId === "string") setDestinationId(p.destinationId);
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const totalSats = defNumPlanes * defSatsPerPlane;

  // VIP Pro Keyboard Shortcuts (guarded against editable inputs)
  useEffect(() => {
    const CAM_ORDER: readonly CameraMode[] = ["RENDEZVOUS", "SHELL", "BPLANE", "AURORA"];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key >= "1" && e.key <= "4") {
        const nextCam = CAM_ORDER[Number(e.key) - 1];
        if (nextCam) {
          setTourActive(false);
          setCameraMode(nextCam);
        }
      } else if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "r" || e.key === "R") {
        setTourActive(false);
        setCameraMode("RENDEZVOUS");
        setCameraResetTick((c) => c + 1);
      } else if (e.key === "t" || e.key === "T") {
        setTourActive((prev) => {
          const next = !prev;
          if (next) {
            setTourStopId("MEV_SERVICING");
            setActivityPhase("DOCKING_LOCK");
            audioFoleyRef.current?.triggerHandshakePing("tour");
          }
          return next;
        });
      } else if (e.key === "m" || e.key === "M") {
        const foley = audioFoleyRef.current;
        if (foley) {
          setSoundEnabled(foley.toggle());
        }
      } else if (e.key === "l" || e.key === "L") {
        setLocale((prev) => (prev === "EN" ? "VI" : "EN"));
      } else if (e.key === "?") {
        setShowShortcuts((s) => !s);
      } else if (e.key === "Escape") {
        setShowShortcuts(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const safeTargetSatId = useMemo(() => {
    const pMatch = targetSatId.match(/^HEL-(\d+)-(\d+)$/);
    if (pMatch) {
      const p = Number(pMatch[1]);
      const s = Number(pMatch[2]);
      if (p >= 1 && p <= defNumPlanes && s >= 1 && s <= defSatsPerPlane) {
        return targetSatId;
      }
    }
    return "HEL-01-03";
  }, [targetSatId, defNumPlanes, defSatsPerPlane]);

  const constellationConfig = useMemo(
    () => ({
      altitudeKm: defAltitudeKm,
      inclinationDeg: defInclinationDeg,
      totalSats,
      numPlanes: defNumPlanes,
      phasingFactor: 1,
      epochSeconds: 0,
      maneuveredSatId: burnExecuted ? safeTargetSatId : null,
      maneuverDeltaAltKm: burnExecuted ? defDeltaAltitudeKm : 0,
      excludedSatIds: defSeveredSatIds,
    }),
    [
      defAltitudeKm,
      defInclinationDeg,
      totalSats,
      defNumPlanes,
      burnExecuted,
      safeTargetSatId,
      defDeltaAltitudeKm,
      defSeveredSatIds,
    ],
  );

  const constellation = useMemo(
    () => generateWalkerDeltaConstellation(constellationConfig),
    [constellationConfig],
  );

  const j2Rates = useMemo(
    () => computeJ2SecularRates(defAltitudeKm, defInclinationDeg, 0.0),
    [defAltitudeKm, defInclinationDeg],
  );

  const routing = useMemo(() => {
    try {
      return routeIslVsFiber(defOriginId, defDestinationId, constellationConfig);
    } catch {
      // Fallback if user severed too many nodes isolating the graph
      return routeIslVsFiber(defOriginId, defDestinationId, {
        ...constellationConfig,
        excludedSatIds: [],
      });
    }
  }, [defOriginId, defDestinationId, constellationConfig]);

  const avgIslHopRangeKm = useMemo(() => {
    const islHops = routing.hops.filter((h) => h.linkType === "ISL_INTRA" || h.linkType === "ISL_CROSS");
    if (islHops.length === 0) return 2200;
    return islHops.reduce((sum, h) => sum + h.distanceKm, 0) / islHops.length;
  }, [routing]);

  const opticalIslBudget = useMemo(
    () => computeOpticalIslLinkBudget({ rangeKm: Math.max(400, Math.min(4800, avgIslHopRangeKm)) }),
    [avgIslHopRangeKm],
  );

  const assessment = useMemo(
    () =>
      assessConjunctionAndAvoidance({
        satId: safeTargetSatId,
        debrisId,
        altitudeKm: defAltitudeKm,
        missRadialM: defMissRadialM,
        missIntrackM: defMissIntrackM,
        hardBodyRadiusM,
        sigmaRadialM: 45.0,
        sigmaIntrackM: 120.0,
        relativeVelocityKmS,
        deltaAltitudeKm: defDeltaAltitudeKm,
        leadOrbits: defLeadOrbits,
        wetMassKg: defWetMassKg,
        ispS: defIspS,
      }),
    [
      safeTargetSatId,
      debrisId,
      defAltitudeKm,
      defMissRadialM,
      defMissIntrackM,
      hardBodyRadiusM,
      relativeVelocityKmS,
      defDeltaAltitudeKm,
      defLeadOrbits,
      defWetMassKg,
      defIspS,
    ],
  );

  const solarKessler = useMemo(
    () =>
      simulateSolarDragAndKessler({
        altitudeKm: defAltitudeKm,
        f107Sfu: defF107Sfu,
        kpIndex: defKpIndex,
        ballisticCoeffKgM2: defBallisticCoeff,
        wetMassKg: defWetMassKg,
        ispS: defIspS,
        initialDebrisCount: defInitialDebrisCount,
        activeSatellites: totalSats,
        postMissionDisposalRate: defPmdRate,
        launchCadencePerYear: defLaunchCadence,
      }),
    [
      defAltitudeKm,
      defF107Sfu,
      defKpIndex,
      defBallisticCoeff,
      defWetMassKg,
      defIspS,
      defInitialDebrisCount,
      totalSats,
      defPmdRate,
      defLaunchCadence,
    ],
  );

  const linkBudget = useMemo(
    () =>
      computeLinkBudget({
        altitudeKm: defAltitudeKm,
        elevationDeg: defElevationDeg,
        carrierFreqGhz: defCarrierFreqGhz,
        rainRateMmHr: defRainRateMmHr,
        cloudCoverPct: defCloudCoverPct,
        bandwidthMhz: defBandwidthMhz,
        siteDiversityActive,
      }),
    [
      defAltitudeKm,
      defElevationDeg,
      defCarrierFreqGhz,
      defRainRateMmHr,
      defCloudCoverPct,
      defBandwidthMhz,
      siteDiversityActive,
    ],
  );

  const missionDossier = useMemo(
    () =>
      buildMissionRiskDossier(
        constellation,
        routing,
        assessment,
        burnExecuted,
        solarKessler,
        linkBudget,
      ),
    [constellation, routing, assessment, burnExecuted, solarKessler, linkBudget],
  );

  const activeRisk = burnExecuted ? assessment.postBurnRiskLevel : assessment.preBurnRiskLevel;
  const activePc = burnExecuted ? assessment.postBurnPc : assessment.preBurnPc;

  useEffect(() => {
    audioFoleyRef.current?.setConjunctionAlert(activeRisk === "RED" && !burnExecuted);
  }, [activeRisk, burnExecuted]);

  // Non-urgent orbital slider & constellation transitions wrapped in startTransition (<16ms INP!)
  const handleAltitudeChange = (nextAlt: number) => {
    startTransition(() => setAltitudeKm(nextAlt));
  };

  const handleInclinationChange = (nextInc: number) => {
    startTransition(() => setInclinationDeg(nextInc));
  };

  const handleNumPlanesChange = (nextPlanes: number) => {
    startTransition(() => setNumPlanes(nextPlanes));
  };

  const handleSatsPerPlaneChange = (nextSats: number) => {
    startTransition(() => setSatsPerPlane(nextSats));
  };

  const handleKpChange = (nextKp: number) => {
    startTransition(() => setKpIndex(nextKp));
  };

  const handleF107Change = (nextF107: number) => {
    startTransition(() => setF107Sfu(nextF107));
  };

  const handleSelectCorridor = (nextOrigin: string, nextDest: string) => {
    startTransition(() => {
      setOriginId(nextOrigin);
      setDestinationId(nextDest);
    });
    audioFoleyRef.current?.triggerHandshakePing("phase");
  };

  const handleCameraModeChange = (mode: CameraMode) => {
    setTourActive(false);
    setCameraMode(mode);
  };

  const handleToggleTour = () => {
    setTourActive((prev) => {
      const next = !prev;
      if (next) {
        setTourStopId("MEV_SERVICING");
        setActivityPhase("DOCKING_LOCK");
        audioFoleyRef.current?.triggerHandshakePing("tour");
      }
      return next;
    });
  };

  const handleTourStopAdvance = (stopId: TourStopId) => {
    setTourStopId(stopId);
    audioFoleyRef.current?.triggerHandshakePing("tour");
  };

  const handleTourInterrupt = () => {
    setTourActive(false);
  };

  const handleToggleSound = () => {
    const foley = audioFoleyRef.current;
    if (!foley) return;
    setSoundEnabled(foley.toggle());
  };

  const handleToggleEllipsoidBurn = () => {
    setBurnExecuted((prev) => !prev);
    audioFoleyRef.current?.triggerHandshakePing("burn");
  };

  const handleSelectActivityPhase = (phase: OrbitalActivityPhase) => {
    setActivityPhase(phase);
    setActivityAutoCycle(false);
    setTourActive(false);
    setCameraMode((prev) => (prev === "SHELL" || prev === "AURORA" ? "RENDEZVOUS" : prev));
    audioFoleyRef.current?.triggerHandshakePing(phase === "DEBRIS_BURN" ? "burn" : "phase");
  };

  const handleToggleActivityAutoCycle = () => {
    setActivityAutoCycle((prev) => !prev);
  };

  const handleActivityAutoAdvance = (phase: OrbitalActivityPhase) => {
    setActivityPhase(phase);
    audioFoleyRef.current?.triggerHandshakePing(phase === "DEBRIS_BURN" ? "burn" : "phase");
  };

  const handleToggleSeverSat = (satId: string) => {
    startTransition(() => {
      setSeveredSatIds((prev) =>
        prev.includes(satId) ? prev.filter((id) => id !== satId) : [...prev.slice(-4), satId],
      );
    });
    audioFoleyRef.current?.triggerHandshakePing("conjunction");
  };

  const handleApplyThreatPreset = (preset: ThreatPreset) => {
    setTourActive(false);
    startTransition(() => {
      setTargetSatId(preset.satId);
      setDebrisId(preset.debrisId);
      setMissRadialM(preset.missRadialM);
      setMissIntrackM(preset.missIntrackM);
      setHardBodyRadiusM(preset.hardBodyRadiusM);
      setRelativeVelocityKmS(preset.relativeVelocityKmS);
      setDeltaAltitudeKm(preset.deltaAltitudeKm);
      setBurnExecuted(false);
      setCameraMode("BPLANE");
    });
    audioFoleyRef.current?.triggerHandshakePing("conjunction");
  };

  const handleJumpToLab = (lab: DeepLabKey) => {
    startTransition(() => setActiveLab(lab));
    const el = document.getElementById("deep-fds-workbench");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleOriginChange = (nextOrigin: string) => {
    startTransition(() => {
      if (nextOrigin === destinationId) setDestinationId(originId);
      setOriginId(nextOrigin);
    });
  };

  const handleDestChange = (nextDest: string) => {
    startTransition(() => {
      if (nextDest === originId) setOriginId(destinationId);
      setDestinationId(nextDest);
    });
  };

  const statusText = burnExecuted
    ? t.statusCamNominal
    : activeRisk === "RED"
      ? t.statusConjunctionRed
      : activeRisk === "AMBER"
        ? t.statusConjunctionAmber
        : t.statusOrbitNominal;

  return (
    <div className="app-shell">
      {/* Compact Single-Row <=52px Cryo-Space Masthead (No 4-KPI bloat above hero!) */}
      <header className="fds-masthead">
        <div className="masthead-brand">
          <span className="brand-mark" aria-hidden="true" />
          <div className="brand-stack">
            <div className="brand-row">
              <h1 className="brand-title">{t.brandTitle}</h1>
              <span className="twin-badge">{t.twinModeBadge}</span>
            </div>
            <span className="brand-sub">{t.brandSub}</span>
          </div>
        </div>

        {/* Inline Hairline Telemetry Pills inside <=52px Masthead */}
        <div className="masthead-telemetry" aria-label="Orbital Telemetry Summary">
          <div className="mini-kpi">
            <span className="mini-kpi-label">{t.kpiVelocity}</span>
            <span className="mini-kpi-val gold">
              {constellation.keplerian.orbitalVelocityKmS.toFixed(3)} km/s
            </span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi-label">
              {originId}-{destinationId} {t.kpiLaserRtt}
            </span>
            <span className="mini-kpi-val mint">{routing.leoRttMs.toFixed(1)} ms</span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi-label">{t.kpiConjunctionPc}</span>
            <span className={`mini-kpi-val ${activeRisk === "RED" ? "crimson" : "mint"}`}>
              {activePc < 1e-12 ? "<1e-12" : activePc.toExponential(2)}
            </span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi-label">{t.kpiSpaceWeather}</span>
            <span className={`mini-kpi-val ${kpIndex >= 7 ? "crimson" : "ice"}`}>
              {solarKessler.noaaStormScale.split("_")[0]} · Kp {kpIndex.toFixed(1)}
            </span>
          </div>
        </div>

        <div className="masthead-actions">
          <div
            className={`status-pill ${
              activeRisk === "RED" ? "red" : activeRisk === "AMBER" ? "amber" : "nominal"
            }`}
          >
            <span className="status-dot" />
            {statusText}
          </div>

          <div className="lang-toggle" role="group" aria-label="Language">
            <button
              type="button"
              className={`lang-btn ${locale === "EN" ? "active" : ""}`}
              onClick={() => setLocale("EN")}
            >
              EN
            </button>
            <button
              type="button"
              className={`lang-btn ${locale === "VI" ? "active" : ""}`}
              onClick={() => setLocale("VI")}
            >
              VI
            </button>
          </div>

          <button
            type="button"
            className="hud-btn"
            onClick={async () => {
              const mod = await import("./tools/deterministicReplayCodec");
              const { token } = await mod.encodeReplayToken({
                appId: "helios-orbital-leo",
                seed: 1408,
                stepCount: 1,
                params: {
                  altitudeKm,
                  inclinationDeg,
                  kpIndex,
                  missRadialM,
                  missIntrackM,
                  deltaAltitudeKm,
                  burnExecuted,
                  originId,
                  destinationId,
                },
              });
              const nextUrl = `${window.location.pathname}?replay=${encodeURIComponent(token)}`;
              window.history.replaceState(null, "", nextUrl);
              if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(window.location.href).catch(() => undefined);
              }
              setReplayCopied(true);
              window.setTimeout(() => setReplayCopied(false), 1600);
            }}
          >
            {replayCopied ? "CDM COPIED" : "CDM REPLAY"}
          </button>

          <button
            type="button"
            className="hud-btn"
            onClick={() => handleJumpToLab("EXPORT")}
          >
            {t.briefExportBtn}
          </button>

          <Suspense fallback={null}>
            <ProjectDocsDrawer locale={locale} />
          </Suspense>

          <button
            type="button"
            data-testid="shortcuts-toggle-btn"
            onClick={() => setShowShortcuts((s) => !s)}
            aria-expanded={showShortcuts}
            title={t.shortcutLegend}
            className={`hud-btn ${showShortcuts ? "active" : ""}`}
          >
            ?
          </button>
        </div>
      </header>

      {/* Above-the-Fold Archetype A2 Hero Spatial Mission Stage (>=70% Width x 640px Canvas + 360px Command Rail) */}
      <main className="hero-stage-grid">
        <Suspense fallback={<StageSkeleton label={t.loadingScene} minHeight={640} />}>
          <OrbitalScene3D
            t={t}
            constellation={constellation}
            routing={routing}
            originId={originId}
            destinationId={destinationId}
            targetSatId={safeTargetSatId}
            severedSatIds={severedSatIds}
            onClickEllipsoidBurn={handleToggleEllipsoidBurn}
            onClickShellSatellite={handleToggleSeverSat}
            conjunctionRisk={activeRisk}
            burnExecuted={burnExecuted}
            preBurnPc={assessment.preBurnPc}
            postBurnPc={assessment.postBurnPc}
            deltaVMS={assessment.totalDeltaVMS}
            kpIndex={kpIndex}
            cameraMode={cameraMode}
            onCameraModeChange={handleCameraModeChange}
            sunLightingMode={sunLightingMode}
            onSunLightingModeChange={setSunLightingMode}
            showIslMesh={showIslMesh}
            onToggleIslMesh={() => setShowIslMesh((v) => !v)}
            showDebrisShell={showDebrisShell}
            onToggleDebrisShell={() => setShowDebrisShell((v) => !v)}
            paused={paused}
            timeWarp={30}
            onTogglePause={() => setPaused((p) => !p)}
            cameraResetTick={cameraResetTick}
            activityPhase={activityPhase}
            activityAutoCycle={activityAutoCycle}
            onSelectActivityPhase={handleSelectActivityPhase}
            onToggleActivityAutoCycle={handleToggleActivityAutoCycle}
            onActivityAutoAdvance={handleActivityAutoAdvance}
            tourActive={tourActive}
            tourStopId={tourStopId}
            onToggleTour={handleToggleTour}
            onTourStopAdvance={handleTourStopAdvance}
            onTourInterrupt={handleTourInterrupt}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
          />
        </Suspense>

        {/* Docked Cryo-Space FDS Command Rail (Zero Ellipsis EN/VI Verified!) */}
        <aside className="fds-command-rail" aria-label={t.railTitle}>
          <div className="rail-head">
            <span className="rail-title">{t.railTitle}</span>
            <span className="rail-badge mono">{safeTargetSatId}</span>
          </div>

          {/* 1. Conjunction & Hohmann CAM Control */}
          <div className="rail-block">
            <div className="rail-section-label">
              <span>{t.railCamSection}</span>
              <span className={burnExecuted ? "val-mint" : "val-crimson"}>
                {burnExecuted ? "SAFE" : "Pc RED"}
              </span>
            </div>

            <div className="rail-kv-grid">
              <div className="rail-kv">
                <span className="rail-kv-k">Δv HOHMANN</span>
                <span className="rail-kv-v gold">{assessment.totalDeltaVMS.toFixed(3)} m/s</span>
              </div>
              <div className="rail-kv">
                <span className="rail-kv-k">Δm ({ispS}s)</span>
                <span className="rail-kv-v mint">{assessment.propellantMassG.toFixed(1)} g</span>
              </div>
            </div>

            <div className="rail-btn-pair">
              <button
                type="button"
                className={`rail-chip-btn ${ispS === 230 ? "active-gold" : ""}`}
                onClick={() => setIspS(230)}
              >
                {t.railPropChem}
              </button>
              <button
                type="button"
                className={`rail-chip-btn ${ispS === 1600 ? "active-mint" : ""}`}
                onClick={() => setIspS(1600)}
              >
                {t.railPropHall}
              </button>
            </div>

            <button
              type="button"
              data-testid="rail-cam-burn-btn"
              className={`action-btn ${!burnExecuted ? "burn-armed" : ""}`}
              onClick={handleToggleEllipsoidBurn}
            >
              {burnExecuted ? t.railResetBurn : t.railExecuteBurn}
            </button>
          </div>

          {/* 2. Optical ISL Corridor & Live Reroute */}
          <div className="rail-block">
            <div className="rail-section-label">
              <span>{t.railCorridorSection}</span>
              <span className="val-mint">-{routing.latencySavingsMs.toFixed(1)} ms</span>
            </div>

            <div className="rail-corridor-grid">
              {QUICK_CORRIDORS.map((c) => {
                const isAct = c.origin === originId && c.dest === destinationId;
                return (
                  <button
                    key={c.label}
                    type="button"
                    className={`rail-chip-btn ${isAct ? "active-mint" : ""}`}
                    onClick={() => handleSelectCorridor(c.origin, c.dest)}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            <div className="rail-kv-grid">
              <div className="rail-kv">
                <span className="rail-kv-k">{t.railIslShannon}</span>
                <span className="rail-kv-v ice">
                  {opticalIslBudget.shannonThroughputGbps.toFixed(1)} Gbps
                </span>
              </div>
              <div className="rail-kv">
                <span className="rail-kv-k">FIBER BASELINE</span>
                <span className="rail-kv-v gold">{routing.fiberRttMs.toFixed(1)} ms</span>
              </div>
            </div>

            {severedSatIds.length > 0 ? (
              <button
                type="button"
                className="action-btn secondary"
                onClick={() => startTransition(() => setSeveredSatIds([]))}
              >
                {t.railRestoreIsl} ({severedSatIds.length})
              </button>
            ) : (
              <span className="rail-hint mono">{t.railSeverHint}</span>
            )}
          </div>

          {/* 3. Shell Altitude, J2 Drift & Live Aurora Kp Storm */}
          <div className="rail-block">
            <div className="rail-section-label">
              <span>{t.railWeatherSection}</span>
              <span className="val-gold">J2 {j2Rates.raanRateDegDay.toFixed(2)}°/d</span>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="rail-alt-slider">
                <span>{t.shellAltitude}</span>
                <span className="field-value">{altitudeKm} KM</span>
              </label>
              <input
                id="rail-alt-slider"
                type="range"
                className="range-input"
                min={400}
                max={1200}
                step={25}
                value={altitudeKm}
                onChange={(e) => handleAltitudeChange(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="rail-kp-slider">
                <span>{t.geomagKp}</span>
                <span className="field-value">
                  Kp {kpIndex.toFixed(1)} · {solarKessler.noaaStormScale.split("_")[0]}
                </span>
              </label>
              <input
                id="rail-kp-slider"
                type="range"
                className="range-input"
                min={0}
                max={9}
                step={0.5}
                value={kpIndex}
                onChange={(e) => handleKpChange(Number(e.target.value))}
              />
            </div>

            <div className="rail-btn-pair">
              <button
                type="button"
                data-testid="rail-nominal-weather-btn"
                className={`rail-chip-btn ${kpIndex <= 3.5 ? "active-mint" : ""}`}
                onClick={() => {
                  startTransition(() => {
                    setKpIndex(3.0);
                    setF107Sfu(145);
                  });
                }}
              >
                {t.railNominalWeatherBtn}
              </button>
              <button
                type="button"
                data-testid="rail-g5-storm-btn"
                className={`rail-chip-btn ${kpIndex >= 8.5 ? "active-crimson" : ""}`}
                onClick={() => {
                  setTourActive(false);
                  startTransition(() => {
                    setKpIndex(9.0);
                    setF107Sfu(290);
                    setCameraMode("AURORA");
                  });
                }}
              >
                {t.railG5StormBtn}
              </button>
            </div>
          </div>

          {/* 4. Jump Directly to Coupled Deep FDS Workbench */}
          <div className="rail-block rail-block-last">
            <div className="rail-section-label">
              <span>{t.railLabsSection}</span>
              <span className="val-ice">5 MODULES</span>
            </div>
            <div className="rail-lab-grid">
              <button
                type="button"
                className={`rail-chip-btn ${activeLab === "ISL" ? "active-gold" : ""}`}
                onClick={() => handleJumpToLab("ISL")}
              >
                {t.labIsl}
              </button>
              <button
                type="button"
                className={`rail-chip-btn ${activeLab === "CONJUNCTION" ? "active-gold" : ""}`}
                onClick={() => handleJumpToLab("CONJUNCTION")}
              >
                {t.labConjunction}
              </button>
              <button
                type="button"
                className={`rail-chip-btn ${activeLab === "STORM" ? "active-gold" : ""}`}
                onClick={() => handleJumpToLab("STORM")}
              >
                {t.labStorm}
              </button>
              <button
                type="button"
                className={`rail-chip-btn ${activeLab === "LINK" ? "active-gold" : ""}`}
                onClick={() => handleJumpToLab("LINK")}
              >
                {t.labLink}
              </button>
            </div>
          </div>
        </aside>
      </main>

      {/* Single Lazy Below-the-Fold Deep Workbench Chunk (`workbench-deep`) */}
      <Suspense fallback={<StageSkeleton label={t.loadingWorkbench} minHeight={480} />}>
        <OrbitalDeepWorkbench
          t={t}
          activeLab={activeLab}
          onSelectLab={(lab) => startTransition(() => setActiveLab(lab))}
          constellationConfig={constellationConfig}
          constellation={constellation}
          j2Rates={j2Rates}
          opticalIslBudget={opticalIslBudget}
          routing={routing}
          originId={originId}
          destinationId={destinationId}
          onOriginChange={handleOriginChange}
          onDestChange={handleDestChange}
          onSelectCorridor={handleSelectCorridor}
          altitudeKm={altitudeKm}
          onAltitudeChange={handleAltitudeChange}
          inclinationDeg={inclinationDeg}
          onInclinationChange={handleInclinationChange}
          numPlanes={numPlanes}
          onNumPlanesChange={handleNumPlanesChange}
          satsPerPlane={satsPerPlane}
          onSatsPerPlaneChange={handleSatsPerPlaneChange}
          assessment={assessment}
          safeTargetSatId={safeTargetSatId}
          debrisId={debrisId}
          missRadialM={missRadialM}
          missIntrackM={missIntrackM}
          deltaAltitudeKm={deltaAltitudeKm}
          leadOrbits={leadOrbits}
          wetMassKg={wetMassKg}
          ispS={ispS}
          burnExecuted={burnExecuted}
          onApplyThreatPreset={handleApplyThreatPreset}
          onTargetSatChange={(val) => {
            startTransition(() => {
              setTargetSatId(val);
              setBurnExecuted(false);
            });
          }}
          onDebrisChange={(val) => {
            startTransition(() => {
              setDebrisId(val);
              setBurnExecuted(false);
            });
          }}
          onMissRadialChange={(val) => {
            startTransition(() => {
              setMissRadialM(val);
              setBurnExecuted(false);
            });
          }}
          onMissIntrackChange={(val) => {
            startTransition(() => {
              setMissIntrackM(val);
              setBurnExecuted(false);
            });
          }}
          onDeltaAltitudeChange={(val) => startTransition(() => setDeltaAltitudeKm(val))}
          onLeadOrbitsChange={(val) => startTransition(() => setLeadOrbits(val))}
          onWetMassChange={(val) => startTransition(() => setWetMassKg(val))}
          onIspChange={(val) => startTransition(() => setIspS(val))}
          onExecuteBurn={() => {
            setBurnExecuted(true);
            audioFoleyRef.current?.triggerHandshakePing("burn");
          }}
          onResetConjunction={() => {
            setBurnExecuted(false);
            audioFoleyRef.current?.triggerHandshakePing("conjunction");
          }}
          f107Sfu={f107Sfu}
          onF107Change={handleF107Change}
          kpIndex={kpIndex}
          onKpChange={handleKpChange}
          ballisticCoeff={ballisticCoeff}
          onBallisticCoeffChange={(val) => startTransition(() => setBallisticCoeff(val))}
          pmdRate={pmdRate}
          onPmdRateChange={(val) => startTransition(() => setPmdRate(val))}
          initialDebrisCount={initialDebrisCount}
          onInitialDebrisChange={(val) => startTransition(() => setInitialDebrisCount(val))}
          launchCadence={launchCadence}
          onLaunchCadenceChange={(val) => startTransition(() => setLaunchCadence(val))}
          solarKessler={solarKessler}
          elevationDeg={elevationDeg}
          onElevationChange={(val) => startTransition(() => setElevationDeg(val))}
          carrierFreqGhz={carrierFreqGhz}
          onCarrierFreqChange={(val) => startTransition(() => setCarrierFreqGhz(val))}
          rainRateMmHr={rainRateMmHr}
          onRainRateChange={(val) => startTransition(() => setRainRateMmHr(val))}
          cloudCoverPct={cloudCoverPct}
          onCloudCoverChange={(val) => startTransition(() => setCloudCoverPct(val))}
          bandwidthMhz={bandwidthMhz}
          onBandwidthChange={(val) => startTransition(() => setBandwidthMhz(val))}
          siteDiversityActive={siteDiversityActive}
          onToggleSiteDiversity={() => setSiteDiversityActive((v) => !v)}
          linkBudget={linkBudget}
          missionDossier={missionDossier}
        />
      </Suspense>

      <footer className="footer-bar">
        <span>{t.footerSpecs}</span>
        <span>{t.footerArchitect}</span>
      </footer>

      {/* On-Demand Keyboard Shortcut Popover (Zero per Rule 11!) */}
      {showShortcuts && (
        <aside
          data-testid="shortcut-legend-pill"
          className="shortcut-popover"
          aria-label={t.shortcutTitle}
        >
          <div className="shortcut-head">
            <span className="shortcut-title">{t.shortcutTitle}</span>
            <button
              type="button"
              onClick={() => setShowShortcuts(false)}
              className="hud-btn"
              style={{ padding: "2px 6px", fontSize: 9 }}
            >
              {t.shortcutClose}
            </button>
          </div>
          <div className="shortcut-grid">
            <div className="shortcut-row">
              <span>{t.shortcutTabs}</span>
              <kbd className="shortcut-kbd">1-4</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutPlayPause}</span>
              <kbd className="shortcut-kbd">Space</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutResetCam}</span>
              <kbd className="shortcut-kbd">R</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutLang}</span>
              <kbd className="shortcut-kbd">L</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutTour}</span>
              <kbd className="shortcut-kbd">T</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutAudio}</span>
              <kbd className="shortcut-kbd">M</kbd>
            </div>
            <div className="shortcut-row shortcut-row-full">
              <span>{t.shortcutLegend}</span>
              <kbd className="shortcut-kbd">?</kbd>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};

export default App;
