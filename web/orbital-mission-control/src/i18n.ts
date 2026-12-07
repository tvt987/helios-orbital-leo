export type Locale = "EN" | "VI";

export interface MissionCopy {
  brandKicker: string;
  brandTitle: string;
  brandSub: string;
  twinModeBadge: string;
  kpiVelocity: string;
  kpiPeriod: string;
  kpiLaserRtt: string;
  kpiConjunctionPc: string;
  kpiSpaceWeather: string;
  statusCamNominal: string;
  statusConjunctionRed: string;
  statusConjunctionAmber: string;
  statusOrbitNominal: string;
  briefExportBtn: string;
  // Camera & Lighting Controls (concise EN/VI zero-ellipsis)
  camRendezvous: string;
  camShell: string;
  camBPlane: string;
  camAurora: string;
  lightTerminator: string;
  lightDayside: string;
  lightEclipse: string;
  pause: string;
  resume: string;
  islMesh: string;
  debris: string;
  clickEllipsoidHint: string;
  clickSatSeverHint: string;
  legendGoldBus: string;
  legendIslPath: string;
  legendDebris: string;
  legendAurora: string;
  // Wave 18 Living World Sequence Director (concise EN/VI zero-emoji)
  seqBarLabel: string;
  seqAutoCycle: string;
  seqPhaseOrbitWatch: string;
  seqPhaseDockingLock: string;
  seqPhaseSolarDeploy: string;
  seqPhaseDebrisBurn: string;
  seqDescOrbitWatch: string;
  seqDescDockingLock: string;
  seqDescSolarDeploy: string;
  seqDescDebrisBurn: string;
  // Wave 19 Opt-In Web Audio Foley & 4-Stop Guided Cinematic Tour (EN/VI zero-emoji)
  soundOff: string;
  soundOn: string;
  tourLabel: string;
  tourStopMevServicing: string;
  tourStopWalkerShell: string;
  tourStopOpticalIsl: string;
  tourStopGroundPass: string;
  shortcutTour: string;
  shortcutAudio: string;
  // Docked Command Rail (concise EN/VI zero-ellipsis)
  railTitle: string;
  railCamSection: string;
  railCorridorSection: string;
  railWeatherSection: string;
  railLabsSection: string;
  railExecuteBurn: string;
  railResetBurn: string;
  railRestoreIsl: string;
  railSeverHint: string;
  railG5StormBtn: string;
  railNominalWeatherBtn: string;
  railPropChem: string;
  railPropHall: string;
  railJ2Raan: string;
  railIslShannon: string;
  // Deep Workbench Tabs (concise EN/VI zero-ellipsis)
  labIsl: string;
  labConjunction: string;
  labStorm: string;
  labLink: string;
  labExport: string;
  // Legacy & Deep Workbench Strings
  loadingScene: string;
  loadingWorkbench: string;
  loadingAnalytics: string;
  tab01Header: string;
  activeLaserLinks: string;
  corridorPresets: string;
  originGateway: string;
  destGateway: string;
  shellAltitude: string;
  inclination: string;
  orbitalPlanes: string;
  satsPerPlane: string;
  planesUnit: string;
  perPlaneUnit: string;
  totalSatsUnit: string;
  leoIslRtt: string;
  subseaFiberRtt: string;
  netLatencyAdvantage: string;
  meshTopologyLos: string;
  leoFasterBy: string;
  shortHaulFiber: string;
  connectedSingleMesh: string;
  partitionsUnit: string;
  dijkstraTelemetryTitle: string;
  oneWayPrefix: string;
  colSegment: string;
  colMode: string;
  colRange: string;
  colOneWay: string;
  tab02Header: string;
  tab02Sub: string;
  injectScenario: string;
  protectedSat: string;
  kesslerDebrisObj: string;
  activeTag: string;
  radialMiss: string;
  intrackMiss: string;
  hohmannRaise: string;
  burnLeadTime: string;
  orbitsUnit: string;
  wetMass: string;
  thrusterIsp: string;
  executeBurn: string;
  avoidanceActivePrefix: string;
  resetThreat: string;
  activeMissDist: string;
  hohmannTotalDv: string;
  tsiolkovskyMass: string;
  radialPhasingClearance: string;
  newOrbitPrefix: string;
  prePostFosterPc: string;
  statusLabel: string;
  cdmCardTitle: string;
  copyCdmJson: string;
  downloadCdm: string;
  downloadCdmXml: string;
  printBriefPdf: string;
  tleCardTitle: string;
  tleCardSub: string;
  planeFilterLabel: string;
  allPlanes: string;
  planePrefix: string;
  copyTle: string;
  downloadTle: string;
  dossierQuickExportTitle: string;
  dossierQuickExportSub: string;
  copyDossier: string;
  exportDossierBtn: string;
  copiedSuffix: string;
  readyDownloadSuffix: string;
  tab04Header: string;
  tab04Sub: string;
  weatherPresetsLabel: string;
  presetSolarMin: string;
  presetCycle25: string;
  presetG3Strong: string;
  presetG5Extreme: string;
  presetCascade850: string;
  solarFluxF107: string;
  geomagKp: string;
  ballisticCoeff: string;
  pmdCompliance: string;
  initialDebrisLabel: string;
  launchCadenceLabel: string;
  thermoDensityLabel: string;
  orbitalDecayLabel: string;
  stationKeepingLabel: string;
  fccRuleLabel: string;
  fccCompliantBadge: string;
  fccNonCompliantBadge: string;
  activeDeorbitPrefix: string;
  kesslerChartTitle: string;
  kesslerLegendActive: string;
  kesslerLegendMitigated: string;
  kesslerBreakupsLabel: string;
  kesslerGrowthLabel: string;
  regimeSelfCleaning: string;
  regimeElevated: string;
  regimeSupercritical: string;
  tab05Header: string;
  tab05Sub: string;
  linkPresetsLabel: string;
  presetClearSky: string;
  presetModerateRain: string;
  presetTropicalStorm: string;
  presetMonsoon65: string;
  presetQv40Ghz: string;
  elevationAngleLabel: string;
  carrierFreqLabel: string;
  rainRateLabel: string;
  cloudCoverLabel: string;
  bandwidthLabel: string;
  diversityActivateBtn: string;
  diversityActiveBtn: string;
  diversityRecoveryNote: string;
  slantFsplLabel: string;
  rainFadeLabel: string;
  cn0ModcodLabel: string;
  feederThroughputLabel: string;
  opticalCompareLabel: string;
  recommendedBearerLabel: string;
  linkCurveTitle: string;
  linkCurveLegendPrimary: string;
  linkCurveLegendDiversity: string;
  linkCurveLegendMargin: string;
  linkStatusNominal: string;
  linkStatusDegraded: string;
  linkStatusOutage: string;
  bearerOptical: string;
  bearerKaRf: string;
  bearerDiversityReq: string;
  rttChartTitle: string;
  rttChartSub: string;
  rttLegendLeo: string;
  rttLegendFiber: string;
  bplaneTitle: string;
  bplaneAuditHeader: string;
  preBurnMiss: string;
  preBurnPc: string;
  postBurnMiss: string;
  postBurnPc: string;
  executionState: string;
  camExecutedNominal: string;
  camArmedStandby: string;
  radialAxisLabel: string;
  intrackAxisLabel: string;
  outside3Sigma: string;
  footerSpecs: string;
  footerArchitect: string;
  shortcutTitle: string;
  shortcutTabs: string;
  shortcutPlayPause: string;
  shortcutResetCam: string;
  shortcutLang: string;
  shortcutLegend: string;
  shortcutClose: string;
}

export const COPY: Record<Locale, MissionCopy> = {
  EN: {
    brandKicker: "HELIOS ORBITAL FDS",
    brandTitle: "HELIOS-ORBITAL-LEO",
    brandSub: "LEO OPTICAL-ISL · FOSTER B-PLANE · J2 ASTRODYNAMICS",
    twinModeBadge: "DETERMINISTIC TWIN",
    kpiVelocity: "VELOCITY",
    kpiPeriod: "PERIOD",
    kpiLaserRtt: "ISL RTT",
    kpiConjunctionPc: "FOSTER Pc",
    kpiSpaceWeather: "NOAA / KA",
    statusCamNominal: "CAM NOMINAL",
    statusConjunctionRed: "CONJUNCTION RED",
    statusConjunctionAmber: "CONJUNCTION AMBER",
    statusOrbitNominal: "ORBIT NOMINAL",
    briefExportBtn: "A4 BRIEF",
    camRendezvous: "Rendezvous Hero",
    camShell: "72/6/1 Orbit",
    camBPlane: "B-Plane View",
    camAurora: "Polar Aurora",
    lightTerminator: "Terminator",
    lightDayside: "Solar Noon",
    lightEclipse: "Eclipse Night",
    pause: "Pause",
    resume: "Resume",
    islMesh: "ISL Mesh",
    debris: "Debris",
    clickEllipsoidHint: "CLICK 3σ ELLIPSOID TO FIRE HOHMANN CAM · DRAG TO ORBIT",
    clickSatSeverHint: "CLICK ANY SATELLITE TO SEVER ISL & REROUTE DIJKSTRA",
    legendGoldBus: "GOLD-MLI BUS",
    legendIslPath: "OPTICAL ISL",
    legendDebris: "3σ DEBRIS",
    legendAurora: "Kp AURORA",
    seqBarLabel: "MISSION SEQUENCE",
    seqAutoCycle: "Auto-Cycle",
    seqPhaseOrbitWatch: "Rendezvous Scan",
    seqPhaseDockingLock: "Arm Grapple",
    seqPhaseSolarDeploy: "Array & ISL",
    seqPhaseDebrisBurn: "Laser & CAM",
    seqDescOrbitWatch: "MEV-3 LIDAR SCAN // INTERCEPTOR TRACKING COSMOS-1408",
    seqDescDockingLock: "CANADARM GRAPPLE LOCKED // CRYO PROPELLANT TRANSFER",
    seqDescSolarDeploy: "MEV-3 ARRAYS DEPLOYED // 1550NM OPTICAL ISL AT PEAK",
    seqDescDebrisBurn: "INTERCEPTOR ABLATION LASER // HOHMANN CAM CLEARANCE",
    soundOff: "Sound: OFF",
    soundOn: "Sound: ON",
    tourLabel: "Tour",
    tourStopMevServicing: "MEV-3 Arm",
    tourStopWalkerShell: "Walker Shell",
    tourStopOpticalIsl: "Optical ISL",
    tourStopGroundPass: "Ground Pass",
    shortcutTour: "Guided Tour",
    shortcutAudio: "Foley Sound",
    railTitle: "FLIGHT DYNAMICS COMMAND",
    railCamSection: "CONJUNCTION & HOHMANN CAM",
    railCorridorSection: "OPTICAL ISL CORRIDOR",
    railWeatherSection: "SHELL & SPACE WEATHER",
    railLabsSection: "DEEP FDS WORKBENCH",
    railExecuteBurn: "FIRE HOHMANN CAM BURN",
    railResetBurn: "RESET CONJUNCTION",
    railRestoreIsl: "RESTORE SEVERED ISL",
    railSeverHint: "Click satellite in 72/6/1 Orbit to cut ISL",
    railG5StormBtn: "G5 Storm",
    railNominalWeatherBtn: "Nominal",
    railPropChem: "Chem 230s",
    railPropHall: "Hall 1600s",
    railJ2Raan: "J2 RAAN Drift",
    railIslShannon: "1550nm ISL Cap",
    labIsl: "ISL Router",
    labConjunction: "B-Plane CAM",
    labStorm: "Solar Storm",
    labLink: "Ka / Optical",
    labExport: "CDM & TLE",
    loadingScene: "INITIALIZING 3D ORBITAL STAGE...",
    loadingWorkbench: "LOADING FDS WORKBENCH...",
    loadingAnalytics: "MOUNTING TELEMETRY CHARTS...",
    tab01Header: "01 // OPTICAL ISL LASER ROUTER & SHELL CONTROLS",
    activeLaserLinks: "ACTIVE LINKS",
    corridorPresets: "INTERCONTINENTAL CORRIDORS",
    originGateway: "ORIGIN GATEWAY",
    destGateway: "DEST GATEWAY",
    shellAltitude: "SHELL ALTITUDE",
    inclination: "INCLINATION",
    orbitalPlanes: "ORBITAL PLANES",
    satsPerPlane: "SATS / PLANE",
    planesUnit: "PLANES",
    perPlaneUnit: "/ PLANE",
    totalSatsUnit: "SATS",
    leoIslRtt: "LEO OPTICAL ISL RTT",
    subseaFiberRtt: "SUBSEA FIBER RTT",
    netLatencyAdvantage: "LATENCY ADVANTAGE",
    meshTopologyLos: "MAX ISL LOS",
    leoFasterBy: "LEO FASTER BY",
    shortHaulFiber: "SHORT-HAUL FIBER",
    connectedSingleMesh: "100% CONNECTED MESH",
    partitionsUnit: "PARTITIONS",
    dijkstraTelemetryTitle: "DIJKSTRA HOP-BY-HOP OPTICAL PATH",
    oneWayPrefix: "ONE-WAY",
    colSegment: "SEGMENT",
    colMode: "MODE",
    colRange: "RANGE (KM)",
    colOneWay: "1-WAY (MS)",
    tab02Header: "02 // KESSLER CONJUNCTION & HOHMANN CAM LAB",
    tab02Sub: "RED THRESHOLD: Pc >= 1.0E-4",
    injectScenario: "KESSLER SCENARIO PRESETS",
    protectedSat: "PROTECTED SAT",
    kesslerDebrisObj: "DEBRIS OBJECT",
    activeTag: "ACTIVE",
    radialMiss: "RADIAL MISS ΔR",
    intrackMiss: "IN-TRACK MISS ΔT",
    hohmannRaise: "HOHMANN RAISE Δh",
    burnLeadTime: "BURN LEAD TIME",
    orbitsUnit: "ORBITS",
    wetMass: "WET MASS m0",
    thrusterIsp: "THRUSTER Isp",
    executeBurn: "EXECUTE HOHMANN AVOIDANCE BURN",
    avoidanceActivePrefix: "CAM ORBIT ACTIVE",
    resetThreat: "RESET THREAT",
    activeMissDist: "ACTIVE MISS",
    hohmannTotalDv: "HOHMANN Δv",
    tsiolkovskyMass: "PROPELLANT Δm",
    radialPhasingClearance: "RADIAL / PHASING SHIFT",
    newOrbitPrefix: "NEW ORBIT",
    prePostFosterPc: "PRE -> POST Pc",
    statusLabel: "STATUS",
    cdmCardTitle: "CCSDS 508.0-B-1 CDM (XML / JSON)",
    copyCdmJson: "COPY CDM",
    downloadCdm: "DOWNLOAD .JSON",
    downloadCdmXml: "DOWNLOAD .XML",
    printBriefPdf: "PRINT A4 BRIEF PDF",
    tleCardTitle: "NORAD TWO-LINE ELEMENT (TLE)",
    tleCardSub: "MOD-10 CHECKSUM · 69-CHAR",
    planeFilterLabel: "PLANE FILTER",
    allPlanes: "ALL PLANES",
    planePrefix: "PLANE",
    copyTle: "COPY TLE",
    downloadTle: "DOWNLOAD .TLE",
    dossierQuickExportTitle: "FLIGHT DYNAMICS AUDIT DOSSIER",
    dossierQuickExportSub: "SHELL + ISL + J2 + CDM + KESSLER",
    copyDossier: "COPY JSON",
    exportDossierBtn: "EXPORT DOSSIER .JSON",
    copiedSuffix: "COPIED",
    readyDownloadSuffix: "READY FOR DOWNLOAD",
    tab04Header: "04 // GEOMAGNETIC SOLAR STORM & KESSLER LAB",
    tab04Sub: "HARRIS-PRIESTER · FCC 5-YR · 50-YR ODE",
    weatherPresetsLabel: "SPACE WEATHER PRESETS",
    presetSolarMin: "SOLAR MIN",
    presetCycle25: "CYCLE 25",
    presetG3Strong: "G3 STRONG",
    presetG5Extreme: "G5 EXTREME",
    presetCascade850: "850 KM CASCADE",
    solarFluxF107: "SOLAR FLUX F10.7",
    geomagKp: "GEOMAGNETIC Kp",
    ballisticCoeff: "BALLISTIC COEFF B",
    pmdCompliance: "PMD DISPOSAL",
    initialDebrisLabel: "INITIAL DEBRIS",
    launchCadenceLabel: "LAUNCH CADENCE",
    thermoDensityLabel: "THERMO DENSITY ρ",
    orbitalDecayLabel: "ALTITUDE DECAY",
    stationKeepingLabel: "STATION-KEEPING Δv",
    fccRuleLabel: "FCC 5-YR DEORBIT",
    fccCompliantBadge: "COMPLIANT <= 5 YR",
    fccNonCompliantBadge: "EXCEEDS 5 YR",
    activeDeorbitPrefix: "DEORBIT Δv",
    kesslerChartTitle: "50-YEAR KESSLER CASCADE (N >= 10 CM)",
    kesslerLegendActive: "ACTIVE POLICY",
    kesslerLegendMitigated: "FCC 99% PMD",
    kesslerBreakupsLabel: "50-YR BREAKUPS",
    kesslerGrowthLabel: "50-YR RATIO",
    regimeSelfCleaning: "SELF-CLEANING",
    regimeElevated: "ELEVATED",
    regimeSupercritical: "SUPERCRITICAL",
    tab05Header: "05 // KA-BAND VS 1550 NM OPTICAL FEEDER LINK",
    tab05Sub: "FRIIS · ITU-R P.838 · DVB-S2X ACM",
    linkPresetsLabel: "PROPAGATION PRESETS",
    presetClearSky: "CLEAR SKY",
    presetModerateRain: "RAIN 12 MM/H",
    presetTropicalStorm: "STORM 25 MM/H",
    presetMonsoon65: "MONSOON 65",
    presetQv40Ghz: "Q/V 40 GHZ",
    elevationAngleLabel: "ELEVATION ε",
    carrierFreqLabel: "RF FREQUENCY",
    rainRateLabel: "RAIN RATE R",
    cloudCoverLabel: "CLOUD OPACITY",
    bandwidthLabel: "BANDWIDTH",
    diversityActivateBtn: "ENGAGE SITE DIVERSITY BACKUP",
    diversityActiveBtn: "SITE DIVERSITY ACTIVE",
    diversityRecoveryNote: "BACKUP DRY GATEWAY (1.5 MM/H)",
    slantFsplLabel: "SLANT RANGE & FSPL",
    rainFadeLabel: "RAIN / CLOUD FADE",
    cn0ModcodLabel: "C/N0 · DVB-S2X ACM",
    feederThroughputLabel: "KA THROUGHPUT",
    opticalCompareLabel: "1550 NM FSO",
    recommendedBearerLabel: "OPTIMAL BEARER",
    linkCurveTitle: "ELEVATION (10°-90°) VS THROUGHPUT & MARGIN",
    linkCurveLegendPrimary: "PRIMARY KA",
    linkCurveLegendDiversity: "DIVERSITY KA",
    linkCurveLegendMargin: "MARGIN (dB)",
    linkStatusNominal: "NOMINAL HIGH CAP",
    linkStatusDegraded: "ACM STEP-DOWN",
    linkStatusOutage: "RAIN OUTAGE",
    bearerOptical: "1550 NM OPTICAL",
    bearerKaRf: "KA-BAND RF",
    bearerDiversityReq: "DIVERSITY REQ",
    rttChartTitle: "RTT BENCHMARK // LEO OPTICAL ISL VS SUBSEA FIBER",
    rttChartSub: "C VACUUM VS C/1.47 (1.25X)",
    rttLegendLeo: "LEO ISL RTT",
    rttLegendFiber: "FIBER RTT",
    bplaneTitle: "2D B-PLANE COVARIANCE // FOSTER-1992",
    bplaneAuditHeader: "B-PLANE AUDIT",
    preBurnMiss: "PRE-BURN MISS",
    preBurnPc: "PRE-BURN Pc",
    postBurnMiss: "POST-BURN MISS",
    postBurnPc: "POST-BURN Pc",
    executionState: "CAM STATE",
    camExecutedNominal: "EXECUTED // SAFE",
    camArmedStandby: "ARMED // STANDBY",
    radialAxisLabel: "RADIAL ΔR",
    intrackAxisLabel: "IN-TRACK ΔT",
    outside3Sigma: "OUTSIDE 3σ",
    footerSpecs:
      "HELIOS-ORBITAL-LEO v4.0 · WGS84 J2 · FOSTER-1992 · ITU-R P.838 · GOLDEN-VECTOR PARITY (PYTHON / TYPESCRIPT)",
    footerArchitect: "ARCHITECTED BY TRUONG VAN TINH (GITHUB.COM/TVT987)",
    shortcutTitle: "FDS KEYBOARD SHORTCUTS",
    shortcutTabs: "Switch Cameras",
    shortcutPlayPause: "Play / Pause",
    shortcutResetCam: "Reset Orbit",
    shortcutLang: "Toggle EN / VI",
    shortcutLegend: "Shortcut Help",
    shortcutClose: "ESC",
  },
  VI: {
    brandKicker: "HELIOS ORBITAL FDS",
    brandTitle: "HELIOS-ORBITAL-LEO",
    brandSub: "LASER ISL · FOSTER B-PLANE · CƠ HỌC QUỸ ĐẠO J2",
    twinModeBadge: "BẢN SAO SỐ CHUẨN",
    kpiVelocity: "VẬN TỐC",
    kpiPeriod: "CHU KỲ",
    kpiLaserRtt: "TRỄ ISL",
    kpiConjunctionPc: "FOSTER Pc",
    kpiSpaceWeather: "NOAA / KA",
    statusCamNominal: "NÉ AN TOÀN",
    statusConjunctionRed: "BÁO ĐỘNG ĐỎ",
    statusConjunctionAmber: "CẢNH BÁO VÀNG",
    statusOrbitNominal: "ỔN ĐỊNH",
    briefExportBtn: "BÁO CÁO A4",
    camRendezvous: "Cận Vệ Tinh",
    camShell: "Chòm 72/6/1",
    camBPlane: "Góc B-Plane",
    camAurora: "Cực Quang",
    lightTerminator: "Ranh Ngày Đêm",
    lightDayside: "Trưa Nắng",
    lightEclipse: "Pha Nhật Thực",
    pause: "Dừng",
    resume: "Chạy",
    islMesh: "Lưới ISL",
    debris: "Rác",
    clickEllipsoidHint: "NHẤP KHỐI 3σ ĐỂ ĐỐT HOHMANN · KÉO XOAY QUỸ ĐẠO",
    clickSatSeverHint: "NHẤP VỆ TINH TRONG CHÒM 72/6/1 ĐỂ NGẮT LASER ISL",
    legendGoldBus: "VỎ KAPTON VÀNG",
    legendIslPath: "LASER ISL",
    legendDebris: "RÁC 3σ",
    legendAurora: "CỰC QUANG Kp",
    seqBarLabel: "CHUỖI NHIỆM VỤ",
    seqAutoCycle: "Tự Động",
    seqPhaseOrbitWatch: "Quét Tiếp Cận",
    seqPhaseDockingLock: "Ghép Cánh Tay",
    seqPhaseSolarDeploy: "Pin & Laser ISL",
    seqPhaseDebrisBurn: "Laser & Né Rác",
    seqDescOrbitWatch: "TÀU MEV-3 QUÉT LIDAR // ĐÁNH CHẶN KHÓA RÁC COSMOS-1408",
    seqDescDockingLock: "KHÓA CÁNH TAY ROBOT // BƠM NHIÊN LIỆU LẠNH SANG VỆ TINH",
    seqDescSolarDeploy: "MỞ CÁNH PIN MEV-3 // TRUYỀN LASER QUANG ISL CỰC ĐẠI",
    seqDescDebrisBurn: "LASER ĐÁNH CHẶN RÁC // ĐỐT HOHMANN NÂNG BIÊN AN TOÀN",
    soundOff: "Âm Thanh: TẮT",
    soundOn: "Âm Thanh: BẬT",
    tourLabel: "Tham Quan",
    tourStopMevServicing: "Robot MEV-3",
    tourStopWalkerShell: "Chòm Vệ Tinh",
    tourStopOpticalIsl: "Laser ISL",
    tourStopGroundPass: "Trạm Mặt Đất",
    shortcutTour: "Chế Độ Tour",
    shortcutAudio: "Âm Thanh Foley",
    railTitle: "ĐIỀU KHIỂN ĐỘNG LỰC BAY",
    railCamSection: "VA CHẠM & ĐỐT HOHMANN",
    railCorridorSection: "TUYẾN LASER ISL",
    railWeatherSection: "QUỸ ĐẠO & BÃO ĐỊA TỪ",
    railLabsSection: "PHÒNG LAB CHUYÊN SÂU",
    railExecuteBurn: "ĐỐT ĐỘNG CƠ NÉ HOHMANN",
    railResetBurn: "ĐẶT LẠI VA CHẠM",
    railRestoreIsl: "KHÔI PHỤC TUYẾN ISL",
    railSeverHint: "Nhấp vệ tinh ở Chòm 72/6/1 để ngắt ISL",
    railG5StormBtn: "Bão G5",
    railNominalWeatherBtn: "Ổn Định",
    railPropChem: "Hóa 230s",
    railPropHall: "Ion 1600s",
    railJ2Raan: "Tiến Động J2",
    railIslShannon: "Dung Lượng ISL",
    labIsl: "Tuyến ISL",
    labConjunction: "Né B-Plane",
    labStorm: "Bão Từ",
    labLink: "Ka / Quang",
    labExport: "CDM & TLE",
    loadingScene: "ĐANG KHỞI TẠO KHUNG 3D QUỸ ĐẠO...",
    loadingWorkbench: "ĐANG TẢI PHÒNG LAB FDS...",
    loadingAnalytics: "ĐANG NẠP BIỂU ĐỒ...",
    tab01Header: "01 // BỘ ĐỊNH TUYẾN LASER ISL & THAM SỐ CHÒM",
    activeLaserLinks: "LIÊN KẾT",
    corridorPresets: "TUYẾN LIÊN LỤC ĐỊA",
    originGateway: "TRẠM NGUỒN",
    destGateway: "TRẠM ĐÍCH",
    shellAltitude: "ĐỘ CAO QUỸ ĐẠO",
    inclination: "GÓC NGHIÊNG",
    orbitalPlanes: "SỐ MẶT PHẲNG",
    satsPerPlane: "VỆ TINH / MP",
    planesUnit: "MP",
    perPlaneUnit: "/ MP",
    totalSatsUnit: "VT",
    leoIslRtt: "TRỄ LASER LEO RTT",
    subseaFiberRtt: "CÁP QUANG BIỂN",
    netLatencyAdvantage: "TIẾT KIỆM TRỄ",
    meshTopologyLos: "TẦM NHÌN LOS",
    leoFasterBy: "LEO NHANH HƠN",
    shortHaulFiber: "CỰ LY NGẮN",
    connectedSingleMesh: "LIÊN THÔNG 100%",
    partitionsUnit: "PHÂN MẢNH",
    dijkstraTelemetryTitle: "CHI TIẾT CHẶNG LASER DIJKSTRA",
    oneWayPrefix: "1 CHIỀU",
    colSegment: "CHẶNG",
    colMode: "LOẠI",
    colRange: "CỰ LY (KM)",
    colOneWay: "1 CHIỀU (MS)",
    tab02Header: "02 // PHÂN TÍCH KESSLER & ĐỐT HOHMANN",
    tab02Sub: "NGƯỠNG ĐỎ: Pc >= 1.0E-4",
    injectScenario: "KỊCH BẢN MẢNH VỠ",
    protectedSat: "VỆ TINH BẢO VỆ",
    kesslerDebrisObj: "MẢNH RÁC",
    activeTag: "THEO DÕI",
    radialMiss: "LỆCH XUYÊN TÂM ΔR",
    intrackMiss: "LỆCH DỌC ĐƯỜNG ΔT",
    hohmannRaise: "NÂNG ĐỘ CAO Δh",
    burnLeadTime: "ĐỐT TRƯỚC",
    orbitsUnit: "VÒNG",
    wetMass: "KHỐI LƯỢNG m0",
    thrusterIsp: "XUNG RIÊNG Isp",
    executeBurn: "ĐỐT ĐỘNG CƠ NÉ VA CHẠM Δv",
    avoidanceActivePrefix: "ĐÃ KÍCH HOẠT NÉ",
    resetThreat: "ĐẶT LẠI",
    activeMissDist: "CỰ LY HIỆN TẠI",
    hohmannTotalDv: "TỔNG Δv",
    tsiolkovskyMass: "NHIÊN LIỆU Δm",
    radialPhasingClearance: "DỊCH CHUYỂN PHA",
    newOrbitPrefix: "QUỸ ĐẠO MỚI",
    prePostFosterPc: "TRƯỚC -> SAU Pc",
    statusLabel: "TRẠNG THÁI",
    cdmCardTitle: "BẢN TIN CCSDS 508.0-B-1 CDM",
    copyCdmJson: "SAO CHÉP CDM",
    downloadCdm: "TẢI .JSON",
    downloadCdmXml: "TẢI .XML",
    printBriefPdf: "IN BÁO CÁO A4 PDF",
    tleCardTitle: "LỊCH THIÊN VĂN NORAD TLE",
    tleCardSub: "CHECKSUM MOD-10 · 69 KÝ TỰ",
    planeFilterLabel: "LỌC MẶT PHẲNG",
    allPlanes: "TẤT CẢ",
    planePrefix: "MẶT PHẲNG",
    copyTle: "SAO CHÉP TLE",
    downloadTle: "TẢI .TLE",
    dossierQuickExportTitle: "HỒ SƠ KIỂM TOÁN ĐỘNG LỰC BAY",
    dossierQuickExportSub: "QUỸ ĐẠO + ISL + J2 + CDM + KESSLER",
    copyDossier: "SAO CHÉP JSON",
    exportDossierBtn: "XUẤT HỒ SƠ .JSON",
    copiedSuffix: "ĐÃ SAO CHÉP",
    readyDownloadSuffix: "SẴN SÀNG TẢI",
    tab04Header: "04 // BÃO ĐỊA TỪ & LAN TRUYỀN KESSLER 50 NĂM",
    tab04Sub: "HARRIS-PRIESTER · FCC 5 NĂM · ODE",
    weatherPresetsLabel: "KỊCH BẢN BÃO TỪ",
    presetSolarMin: "CỰC TIỂU",
    presetCycle25: "CHU KỲ 25",
    presetG3Strong: "BÃO G3",
    presetG5Extreme: "CỰC ĐOAN G5",
    presetCascade850: "KESSLER 850 KM",
    solarFluxF107: "THÔNG LƯỢNG F10.7",
    geomagKp: "CHỈ SỐ Kp",
    ballisticCoeff: "HỆ SỐ ĐẠN ĐẠO B",
    pmdCompliance: "HỦY QUỸ ĐẠO PMD",
    initialDebrisLabel: "RÁC BAN ĐẦU",
    launchCadenceLabel: "TẦN SUẤT PHÓNG",
    thermoDensityLabel: "MẬT ĐỘ KHÍ ρ",
    orbitalDecayLabel: "SUY GIẢM ĐỘ CAO",
    stationKeepingLabel: "GIỮ QUỸ ĐẠO Δv",
    fccRuleLabel: "LUẬT FCC 5 NĂM",
    fccCompliantBadge: "ĐẠT <= 5 NĂM",
    fccNonCompliantBadge: "VƯỢT 5 NĂM",
    activeDeorbitPrefix: "HỦY QUỸ ĐẠO Δv",
    kesslerChartTitle: "DỰ BÁO RÁC KESSLER 50 NĂM",
    kesslerLegendActive: "HIỆN TẠI",
    kesslerLegendMitigated: "FCC 99% PMD",
    kesslerBreakupsLabel: "VA CHẠM 50 NĂM",
    kesslerGrowthLabel: "TĂNG TRƯỞNG",
    regimeSelfCleaning: "TỰ LÀM SẠCH",
    regimeElevated: "CẢNH BÁO",
    regimeSupercritical: "SIÊU TỚI HẠN",
    tab05Header: "05 // LIÊN KẾT KA-BAND VS QUANG 1550 NM",
    tab05Sub: "FRIIS · ITU-R P.838 · DVB-S2X",
    linkPresetsLabel: "KỊCH BẢN MƯA & MÂY",
    presetClearSky: "TRỜI QUANG",
    presetModerateRain: "MƯA 12 MM/H",
    presetTropicalStorm: "MƯA 25 MM/H",
    presetMonsoon65: "BÃO 65 MM/H",
    presetQv40Ghz: "Q/V 40 GHZ",
    elevationAngleLabel: "GÓC NGẨNG ε",
    carrierFreqLabel: "TẦN SỐ RF",
    rainRateLabel: "MƯA R",
    cloudCoverLabel: "ĐỘ MÂY",
    bandwidthLabel: "BĂNG THÔNG",
    diversityActivateBtn: "BẬT CHUYỂN TRẠM PHÂN TẬP",
    diversityActiveBtn: "PHÂN TẬP TRẠM ĐANG BẬT",
    diversityRecoveryNote: "TRẠM DỰ PHÒNG KHÔ (1.5 MM/H)",
    slantFsplLabel: "CỰ LY & FRIIS FSPL",
    rainFadeLabel: "SUY HAO MƯA / MÂY",
    cn0ModcodLabel: "C/N0 · DVB-S2X",
    feederThroughputLabel: "LƯU LƯỢNG KA",
    opticalCompareLabel: "QUANG 1550 NM",
    recommendedBearerLabel: "KÊNH TỐI ƯU",
    linkCurveTitle: "GÓC NGẨNG (10°-90°) VS LƯU LƯỢNG & BIÊN",
    linkCurveLegendPrimary: "TRẠM CHÍNH",
    linkCurveLegendDiversity: "PHÂN TẬP",
    linkCurveLegendMargin: "BIÊN (dB)",
    linkStatusNominal: "ỔN ĐỊNH CAO",
    linkStatusDegraded: "GIẢM BẬC ACM",
    linkStatusOutage: "MẤT SÓNG MƯA",
    bearerOptical: "QUANG 1550 NM",
    bearerKaRf: "KA-BAND RF",
    bearerDiversityReq: "CẦN PHÂN TẬP",
    rttChartTitle: "SO SÁNH TRỄ RTT // LASER LEO VS CÁP BIỂN",
    rttChartSub: "C CHÂN KHÔNG VS C/1.47",
    rttLegendLeo: "LASER LEO",
    rttLegendFiber: "CÁP BIỂN",
    bplaneTitle: "MẶT PHẲNG B-PLANE // FOSTER-1992",
    bplaneAuditHeader: "KIỂM TOÁN B-PLANE",
    preBurnMiss: "CỰ LY TRƯỚC",
    preBurnPc: "Pc TRƯỚC ĐỐT",
    postBurnMiss: "CỰ LY SAU",
    postBurnPc: "Pc SAU ĐỐT",
    executionState: "TRẠNG THÁI CAM",
    camExecutedNominal: "ĐÃ ĐỐT // AN TOÀN",
    camArmedStandby: "CHỜ LỆNH ĐỐT",
    radialAxisLabel: "XUYÊN TÂM ΔR",
    intrackAxisLabel: "DỌC QUỸ ĐẠO ΔT",
    outside3Sigma: "NGOÀI 3σ",
    footerSpecs:
      "HELIOS-ORBITAL-LEO v4.0 · WGS84 J2 · FOSTER-1992 · ITU-R P.838 · TƯƠNG ĐƯƠNG SỐ HỌC PYTHON / TYPESCRIPT",
    footerArchitect: "KIẾN TRÚC BỞI TRƯƠNG VĂN TÌNH (GITHUB.COM/TVT987)",
    shortcutTitle: "PHÍM TẮT ĐIỀU KHIỂN",
    shortcutTabs: "Đổi Camera",
    shortcutPlayPause: "Chạy / Dừng",
    shortcutResetCam: "Đặt Lại Góc",
    shortcutLang: "Đổi EN / VI",
    shortcutLegend: "Bảng Phím Tắt",
    shortcutClose: "ESC",
  },
};
