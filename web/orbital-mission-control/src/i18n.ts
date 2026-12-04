export type Locale = "EN" | "VI";

export interface MissionCopy {
  brandKicker: string;
  brandTitle: string;
  brandSub: string;
  kpiVelocity: string;
  kpiPeriod: string;
  kpiLaserRtt: string;
  kpiConjunctionPc: string;
  kpiSpaceWeather: string;
  statusCamNominal: string;
  statusConjunctionRed: string;
  statusConjunctionAmber: string;
  statusOrbitNominal: string;
  tab01: string;
  tab02: string;
  tab03: string;
  tab04: string;
  tab05: string;
  loadingScene: string;
  loadingWorkbench: string;
  loadingAnalytics: string;
  viewportTitlePrefix: string;
  viewportHint: string;
  camOrbit: string;
  camPolar: string;
  camEquatorial: string;
  camConjunction: string;
  pause: string;
  islMesh: string;
  debris: string;
  legendLeoSats: string;
  legendIslPath: string;
  legendFiberArc: string;
  legendDebris: string;
  trackedLabel: string;
  selectedLabel: string;
  altLabel: string;
  statusLabel: string;
  raisedSafeOrbit: string;
  conjunctionPrefix: string;
  setAsCamTarget: string;
  clickSatHint: string;
  // Tab 01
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
  // Tab 02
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
  // Tab 03
  cdmCardTitle: string;
  copyCdmJson: string;
  downloadCdm: string;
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
  // Tab 04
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
  // Tab 05: Ka-Band vs 1550 nm Optical Feeder-Link Budget & Site Diversity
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
  // Analytics Charts & Footer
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
    brandKicker: "HELIOS ORBITAL FDS // DETERMINISTIC LEO ASTRODYNAMICS TWIN v3.0",
    brandTitle: "HELIOS-ORBITAL-LEO // OPTICAL ISL, KESSLER, SOLAR DRAG & KA-BAND LINK",
    brandSub:
      "WALKER-DELTA KEPLERIAN · LASER DIJKSTRA · FOSTER-1992 B-PLANE · HARRIS-PRIESTER DRAG · ITU-R P.838 KA/OPTICAL FEEDER",
    kpiVelocity: "ORBITAL VELOCITY",
    kpiPeriod: "ORBITAL PERIOD",
    kpiLaserRtt: "LASER RTT",
    kpiConjunctionPc: "CONJUNCTION Pc",
    kpiSpaceWeather: "NOAA / KA FEEDER",
    statusCamNominal: "CAM NOMINAL",
    statusConjunctionRed: "CONJUNCTION RED",
    statusConjunctionAmber: "CONJUNCTION AMBER",
    statusOrbitNominal: "ORBIT NOMINAL",
    tab01: "01 // 3D ISL ROUTING",
    tab02: "02 // KESSLER CAM LAB",
    tab03: "03 // CDM & TLE EXPORT",
    tab04: "04 // SOLAR STORM LAB",
    tab05: "05 // KA / OPTICAL LINK",
    loadingScene: "INITIALIZING 3D WEBGL ORBITAL VIEWPORT...",
    loadingWorkbench: "LOADING MISSION WORKBENCH MODULE...",
    loadingAnalytics: "MOUNTING ANALYTICAL TELEMETRY STAGE...",
    viewportTitlePrefix: "3D ORBITAL TELEMETRY // WALKER-DELTA",
    viewportHint: "DRAG ORBIT · SCROLL ZOOM · CLICK SAT TO INSPECT",
    camOrbit: "ORBIT",
    camPolar: "POLAR",
    camEquatorial: "EQUATORIAL",
    camConjunction: "CAM FOCUS",
    pause: "PAUSE",
    islMesh: "ISL MESH",
    debris: "DEBRIS",
    legendLeoSats: "LEO SATS",
    legendIslPath: "OPTICAL ISL",
    legendFiberArc: "SUBSEA FIBER",
    legendDebris: "DEBRIS",
    trackedLabel: "CAM TARGET",
    selectedLabel: "INSPECTED",
    altLabel: "ALT",
    statusLabel: "STATUS",
    raisedSafeOrbit: "RAISED SAFE ORBIT",
    conjunctionPrefix: "CONJUNCTION",
    setAsCamTarget: "SET CAM TARGET",
    clickSatHint: "CLICK ANY SATELLITE IN 3D FOR LIVE TELEMETRY",
    tab01Header: "01 // OPTICAL ISL LASER ROUTER & SHELL CONTROLS",
    activeLaserLinks: "ACTIVE LASER LINKS",
    corridorPresets: "INTERCONTINENTAL CORRIDOR PRESETS",
    originGateway: "ORIGIN GATEWAY",
    destGateway: "DESTINATION GATEWAY",
    shellAltitude: "SHELL ALTITUDE",
    inclination: "INCLINATION",
    orbitalPlanes: "ORBITAL PLANES (P)",
    satsPerPlane: "SATS / PLANE",
    planesUnit: "PLANES",
    perPlaneUnit: "/ PLANE",
    totalSatsUnit: "TOTAL SATS",
    leoIslRtt: "LEO OPTICAL ISL RTT",
    subseaFiberRtt: "SUBSEA SMF-28 FIBER RTT",
    netLatencyAdvantage: "NET LATENCY ADVANTAGE",
    meshTopologyLos: "MESH TOPOLOGY & MAX LOS",
    leoFasterBy: "LEO FASTER BY",
    shortHaulFiber: "SHORT-HAUL FIBER ADVANTAGE",
    connectedSingleMesh: "100% CONNECTED SINGLE MESH",
    partitionsUnit: "PARTITIONS",
    dijkstraTelemetryTitle: "DIJKSTRA HOP-BY-HOP OPTICAL PATH TELEMETRY",
    oneWayPrefix: "ONE-WAY",
    colSegment: "LINK SEGMENT",
    colMode: "MODE",
    colRange: "RANGE (KM)",
    colOneWay: "1-WAY (MS)",
    tab02Header: "02 // KESSLER CONJUNCTION & HOHMANN CAM LAB",
    tab02Sub: "THRESHOLD: Pc >= 1.0E-4 RED",
    injectScenario: "INJECT KESSLER CONJUNCTION SCENARIO",
    protectedSat: "PROTECTED SATELLITE",
    kesslerDebrisObj: "KESSLER DEBRIS OBJECT",
    activeTag: "ACTIVE",
    radialMiss: "RADIAL MISS ΔR",
    intrackMiss: "IN-TRACK MISS ΔT",
    hohmannRaise: "HOHMANN RAISE Δh",
    burnLeadTime: "BURN LEAD TIME",
    orbitsUnit: "ORBITS",
    wetMass: "SPACECRAFT WET MASS m0",
    thrusterIsp: "PROPULSION THRUSTER Isp",
    executeBurn: "EXECUTE DELTA-V AVOIDANCE BURN",
    avoidanceActivePrefix: "AVOIDANCE ORBIT ACTIVE",
    resetThreat: "RESET THREAT",
    activeMissDist: "ACTIVE MISS DIST",
    hohmannTotalDv: "HOHMANN TOTAL Δv",
    tsiolkovskyMass: "TSIOLKOVSKY Δm",
    radialPhasingClearance: "RADIAL / PHASING CLEARANCE",
    newOrbitPrefix: "NEW ORBIT",
    prePostFosterPc: "PRE -> POST FOSTER Pc",
    cdmCardTitle: "CCSDS 508.0-B-1 CONJUNCTION DATA MESSAGE (CDM JSON)",
    copyCdmJson: "COPY CDM JSON",
    downloadCdm: "DOWNLOAD .CDM.JSON",
    tleCardTitle: "NORAD TWO-LINE ELEMENT (TLE) EPHEMERIS CATALOG",
    tleCardSub: "MODULO-10 CHECKSUM VERIFIED · 69-CHAR SPEC",
    planeFilterLabel: "ORBITAL PLANE FILTER",
    allPlanes: "ALL PLANES",
    planePrefix: "PLANE",
    copyTle: "COPY TLE",
    downloadTle: "DOWNLOAD .TLE",
    dossierQuickExportTitle: "FULL MISSION RISK DOSSIER (v2.0 UNIFIED AUDIT JSON)",
    dossierQuickExportSub: "SHELL + ISL + CDM + SOLAR DRAG + 50-YR KESSLER",
    copyDossier: "COPY DOSSIER JSON",
    exportDossierBtn: "EXPORT MISSION RISK DOSSIER (.JSON)",
    copiedSuffix: "COPIED TO CLIPBOARD",
    readyDownloadSuffix: "READY — USE DOWNLOAD BUTTON",
    tab04Header: "04 // GEOMAGNETIC SOLAR STORM & KESSLER CASCADE LAB",
    tab04Sub: "HARRIS-PRIESTER DRAG · FCC 5-YR RULE · 50-YR ODE",
    weatherPresetsLabel: "SPACE WEATHER & SHELL STRESS PRESETS",
    presetSolarMin: "SOLAR MIN QUIET",
    presetCycle25: "CYCLE 25 NOMINAL",
    presetG3Strong: "G3 STRONG STORM",
    presetG5Extreme: "G5 EXTREME (MAY 2024)",
    presetCascade850: "850 KM CASCADE STRESS",
    solarFluxF107: "SOLAR RADIO FLUX F10.7",
    geomagKp: "GEOMAGNETIC INDEX Kp",
    ballisticCoeff: "BALLISTIC COEFF B = m/(Cd·A)",
    pmdCompliance: "POST-MISSION DISPOSAL (PMD)",
    initialDebrisLabel: "INITIAL SHELL DEBRIS (>=10CM)",
    launchCadenceLabel: "ANNUAL LAUNCH CADENCE",
    thermoDensityLabel: "THERMOSPHERIC DENSITY ρ",
    orbitalDecayLabel: "ORBITAL ALTITUDE DECAY",
    stationKeepingLabel: "STATION-KEEPING Δv / PROPELLANT",
    fccRuleLabel: "FCC 5-YEAR DE-ORBIT RULE",
    fccCompliantBadge: "COMPLIANT (<= 5.0 YR)",
    fccNonCompliantBadge: "NON-COMPLIANT (> 5.0 YR)",
    activeDeorbitPrefix: "ACTIVE DEORBIT Δv",
    kesslerChartTitle: "50-YEAR KESSLER DEBRIS CASCADE TRAJECTORY (N >= 10 CM)",
    kesslerLegendActive: "ACTIVE POLICY",
    kesslerLegendMitigated: "FCC 99% PMD + CAM",
    kesslerBreakupsLabel: "50-YR BREAKUPS",
    kesslerGrowthLabel: "50-YR RATIO",
    regimeSelfCleaning: "SELF-CLEANING SHELL",
    regimeElevated: "ELEVATED GROWTH",
    regimeSupercritical: "SUPERCRITICAL CASCADE",
    tab05Header: "05 // KA-BAND VS 1550 NM OPTICAL FEEDER LINK & SITE DIVERSITY",
    tab05Sub: "FRIIS FSPL · ITU-R P.838 RAIN FADE · DVB-S2X ACM",
    linkPresetsLabel: "GATEWAY PROPAGATION & RAIN-FADE SCENARIOS",
    presetClearSky: "CLEAR SKY (0 MM/HR)",
    presetModerateRain: "MODERATE RAIN (12)",
    presetTropicalStorm: "HEAVY STORM (25)",
    presetMonsoon65: "SGN/SIN MONSOON (65)",
    presetQv40Ghz: "Q/V-BAND 40 GHZ",
    elevationAngleLabel: "ANTENNA ELEVATION ε",
    carrierFreqLabel: "RF CARRIER FREQUENCY",
    rainRateLabel: "ITU-R RAIN RATE R",
    cloudCoverLabel: "OPTICAL CLOUD OPACITY",
    bandwidthLabel: "CHANNEL BANDWIDTH",
    diversityActivateBtn: "ENGAGE SITE DIVERSITY GATEWAY HANDOVER (DRY BACKUP)",
    diversityActiveBtn: "SITE DIVERSITY ACTIVE — DRY BACKUP GATEWAY LOCKED",
    diversityRecoveryNote: "BACKUP DRY GATEWAY (1.5 MM/HR, 10% CLOUD)",
    slantFsplLabel: "SLANT RANGE & FRIIS FSPL",
    rainFadeLabel: "ITU-R P.838 RAIN / CLOUD ATTEN",
    cn0ModcodLabel: "RECEIVER C/N0 · DVB-S2X ACM",
    feederThroughputLabel: "KA-BAND FEEDER THROUGHPUT",
    opticalCompareLabel: "1550 NM OPTICAL FSO FEEDER",
    recommendedBearerLabel: "OPTIMAL BEARER SELECTION",
    linkCurveTitle: "ELEVATION (10°-90°) VS THROUGHPUT & RAIN-FADE MARGIN",
    linkCurveLegendPrimary: "PRIMARY KA (MBPS)",
    linkCurveLegendDiversity: "SITE DIVERSITY KA",
    linkCurveLegendMargin: "PRIMARY MARGIN (dB)",
    linkStatusNominal: "NOMINAL HIGH CAPACITY",
    linkStatusDegraded: "ACM STEP-DOWN",
    linkStatusOutage: "RAIN FADE OUTAGE",
    bearerOptical: "1550 NM OPTICAL FSO",
    bearerKaRf: "KA-BAND RF FEEDER",
    bearerDiversityReq: "DIVERSITY HANDOVER REQ",
    rttChartTitle: "RTT BENCHMARK // LEO VACUUM OPTICAL ISL VS SUBSEA SMF-28 FIBER",
    rttChartSub: "C = 299,792 KM/S VS C/1.47 (1.25X TORTUOSITY)",
    rttLegendLeo: "LEO OPTICAL ISL RTT",
    rttLegendFiber: "SUBSEA FIBER RTT",
    bplaneTitle: "2D ENCOUNTER B-PLANE COVARIANCE PLOT // FOSTER-1992 INTEGRAL",
    bplaneAuditHeader: "B-PLANE CONJUNCTION AUDIT",
    preBurnMiss: "PRE-BURN MISS",
    preBurnPc: "PRE-BURN FOSTER Pc",
    postBurnMiss: "POST-BURN MISS",
    postBurnPc: "POST-BURN FOSTER Pc",
    executionState: "EXECUTION STATE",
    camExecutedNominal: "CAM EXECUTED // NOMINAL",
    camArmedStandby: "CAM ARMED // STANDBY",
    radialAxisLabel: "RADIAL MISS ΔR",
    intrackAxisLabel: "IN-TRACK ΔT",
    outside3Sigma: "OUTSIDE 3σ",
    footerSpecs:
      "HELIOS-ORBITAL-LEO v3.0.0 · WGS84 GM=398600.4418 KM^3/S^2 · ITU-R P.838 & DVB-S2X · 100% DETERMINISTIC PARITY (PYTHON 3.12 / TYPESCRIPT)",
    footerArchitect: "ARCHITECTED BY TRUONG VAN TINH (GITHUB.COM/TVT987)",
    shortcutTitle: "MISSION CONTROL SHORTCUTS",
    shortcutTabs: "Switch Tabs",
    shortcutPlayPause: "Play / Pause 3D",
    shortcutResetCam: "Reset Camera",
    shortcutLang: "Toggle EN / VI",
    shortcutLegend: "Shortcut Legend",
    shortcutClose: "ESC",
  },
  VI: {
    brandKicker: "HELIOS ORBITAL FDS // BẢN SAO SỐ CƠ HỌC QUỸ ĐẠO LEO v3.0",
    brandTitle: "HELIOS-ORBITAL-LEO // LASER ISL, KESSLER, BÃO TỪ & LIÊN KẾT KA-BAND",
    brandSub:
      "WALKER-DELTA · DIJKSTRA LASER · FOSTER-1992 B-PLANE · LỰC CẢN HARRIS-PRIESTER · NGÂN SÁCH LIÊN KẾT KA/QUANG ITU-R P.838",
    kpiVelocity: "VẬN TỐC QUỸ ĐẠO",
    kpiPeriod: "CHU KỲ QUỸ ĐẠO",
    kpiLaserRtt: "ĐỘ TRỄ LASER RTT",
    kpiConjunctionPc: "XÁC SUẤT VA CHẠM Pc",
    kpiSpaceWeather: "NOAA / TRẠM KA",
    statusCamNominal: "NÉ VA CHẠM AN TOÀN",
    statusConjunctionRed: "BÁO ĐỘNG ĐỎ Pc",
    statusConjunctionAmber: "CẢNH BÁO VÀNG Pc",
    statusOrbitNominal: "QUỸ ĐẠO ỔN ĐỊNH",
    tab01: "01 // ĐỊNH TUYẾN ISL",
    tab02: "02 // NÉ RÁC KESSLER",
    tab03: "03 // XUẤT CDM & TLE",
    tab04: "04 // BÃO TỪ & KESSLER",
    tab05: "05 // LIÊN KẾT KA / QUANG",
    loadingScene: "ĐANG KHỞI TẠO KHUNG HÌNH QUỸ ĐẠO 3D WEBGL...",
    loadingWorkbench: "ĐANG TẢI PHÂN HỆ ĐIỀU KHIỂN SỨ MỆNH...",
    loadingAnalytics: "ĐANG NẠP BIỂU ĐỒ PHÂN TÍCH TELEMETRY...",
    viewportTitlePrefix: "KHUNG HÌNH 3D QUỸ ĐẠO // WALKER-DELTA",
    viewportHint: "KÉO XOAY · CUỘN THU PHÓNG · NHẤP VỆ TINH ĐỂ SOI",
    camOrbit: "QUỸ ĐẠO",
    camPolar: "CỰC BẮC",
    camEquatorial: "XÍCH ĐẠO",
    camConjunction: "TIÊU ĐIỂM CAM",
    pause: "TẠM DỪNG",
    islMesh: "LƯỚI ISL",
    debris: "RÁC VŨ TRỤ",
    legendLeoSats: "VỆ TINH LEO",
    legendIslPath: "TUYẾN LASER ISL",
    legendFiberArc: "CÁP QUANG BIỂN",
    legendDebris: "RÁC KESSLER",
    trackedLabel: "MỤC TIÊU CAM",
    selectedLabel: "ĐANG SOI",
    altLabel: "ĐỘ CAO",
    statusLabel: "TRẠNG THÁI",
    raisedSafeOrbit: "ĐÃ NÂNG QUỸ ĐẠO AN TOÀN",
    conjunctionPrefix: "NGUY CƠ",
    setAsCamTarget: "CHỌN LÀM MỤC TIÊU CAM",
    clickSatHint: "NHẤP VÀO BẤT KỲ VỆ TINH 3D NÀO ĐỂ XEM THÔNG SỐ",
    tab01Header: "01 // BỘ ĐỊNH TUYẾN LASER ISL & THAM SỐ CHÒM VỆ TINH",
    activeLaserLinks: "LIÊN KẾT LASER HOẠT ĐỘNG",
    corridorPresets: "TUYẾN LIÊN LỤC ĐỊA MẪU",
    originGateway: "TRẠM MẶT ĐẤT NGUỒN",
    destGateway: "TRẠM MẶT ĐẤT ĐÍCH",
    shellAltitude: "ĐỘ CAO TẦNG QUỸ ĐẠO",
    inclination: "GÓC NGHIÊNG QUỸ ĐẠO",
    orbitalPlanes: "SỐ MẶT PHẲNG (P)",
    satsPerPlane: "VỆ TINH / MẶT PHẲNG",
    planesUnit: "MẶT PHẲNG",
    perPlaneUnit: "/ MẶT PHẲNG",
    totalSatsUnit: "TỔNG VỆ TINH",
    leoIslRtt: "ĐỘ TRỄ LASER LEO RTT",
    subseaFiberRtt: "CÁP QUANG BIỂN SMF-28",
    netLatencyAdvantage: "CHÊNH LỆCH ĐỘ TRỄ",
    meshTopologyLos: "TẦM NHÌN LASER CỰC ĐẠI",
    leoFasterBy: "LEO NHANH HƠN",
    shortHaulFiber: "CỰ LY NGẮN ƯU THẾ CÁP",
    connectedSingleMesh: "LIÊN THÔNG 100% ĐƠN LƯỚI",
    partitionsUnit: "PHÂN MẢNH",
    dijkstraTelemetryTitle: "CHI TIẾT TỪNG CHẶNG LASER DIJKSTRA",
    oneWayPrefix: "MỘT CHIỀU",
    colSegment: "CHẶNG KẾT NỐI",
    colMode: "CHẾ ĐỘ",
    colRange: "CỰ LY (KM)",
    colOneWay: "1 CHIỀU (MS)",
    tab02Header: "02 // PHÂN TÍCH VA CHẠM KESSLER & ĐỐT ĐỘNG CƠ HOHMANN",
    tab02Sub: "NGƯỠNG ĐỎ: Pc >= 1.0E-4",
    injectScenario: "KỊCH BẢN MẢNH VỠ KESSLER",
    protectedSat: "VỆ TINH CẦN BẢO VỆ",
    kesslerDebrisObj: "MẢNH RÁC VŨ TRỤ",
    activeTag: "ĐANG THEO DÕI",
    radialMiss: "KHOẢNG CÁCH XUYÊN TÂM ΔR",
    intrackMiss: "KHOẢNG CÁCH DỌC QUỸ ĐẠO ΔT",
    hohmannRaise: "NÂNG ĐỘ CAO HOHMANN Δh",
    burnLeadTime: "THỜI GIAN ĐỐT SỚM",
    orbitsUnit: "VÒNG QUỸ ĐẠO",
    wetMass: "KHỐI LƯỢNG ƯỚT m0",
    thrusterIsp: "XUNG RIÊNG ĐỘNG CƠ Isp",
    executeBurn: "KÍCH HOẠT ĐỐT ĐỘNG CƠ NÉ VA CHẠM Δv",
    avoidanceActivePrefix: "QUỸ ĐẠO NÉ ĐÃ KÍCH HOẠT",
    resetThreat: "ĐẶT LẠI TÌNH HUỐNG",
    activeMissDist: "CỰ LY TIẾP CẬN HIỆN TẠI",
    hohmannTotalDv: "TỔNG Δv HOHMANN",
    tsiolkovskyMass: "NHIÊN LIỆU TSIOLKOVSKY Δm",
    radialPhasingClearance: "DỊCH CHUYỂN XUYÊN TÂM / PHA",
    newOrbitPrefix: "QUỸ ĐẠO MỚI",
    prePostFosterPc: "TRƯỚC -> SAU ĐỐT (FOSTER Pc)",
    cdmCardTitle: "BẢN TIN VA CHẠM CHUẨN CCSDS 508.0-B-1 (CDM JSON)",
    copyCdmJson: "SAO CHÉP CDM JSON",
    downloadCdm: "TẢI .CDM.JSON",
    tleCardTitle: "DANH MỤC LỊCH THIÊN VĂN NORAD TLE",
    tleCardSub: "ĐÃ XÁC THỰC CHECKSUM MOD-10 · CHUẨN 69 KÝ TỰ",
    planeFilterLabel: "LỌC MẶT PHẲNG QUỸ ĐẠO",
    allPlanes: "TẤT CẢ MẶT PHẲNG",
    planePrefix: "MẶT PHẲNG",
    copyTle: "SAO CHÉP TLE",
    downloadTle: "TẢI FILE .TLE",
    dossierQuickExportTitle: "HỒ SƠ RỦI RO SỨ MỆNH TOÀN DIỆN (JSON v2.0)",
    dossierQuickExportSub: "QUỸ ĐẠO + ISL + CDM + BÃO TỪ + KESSLER 50 NĂM",
    copyDossier: "SAO CHÉP HỒ SƠ JSON",
    exportDossierBtn: "XUẤT HỒ SƠ RỦI RO SỨ MỆNH (.JSON)",
    copiedSuffix: "ĐÃ SAO CHÉP VÀO CLIPBOARD",
    readyDownloadSuffix: "SẴN SÀNG — DÙNG NÚT TẢI XUỐNG",
    tab04Header: "04 // BÃO ĐỊA TỪ MẶT TRỜI & LAN TRUYỀN KESSLER 50 NĂM",
    tab04Sub: "LỰC CẢN HARRIS-PRIESTER · LUẬT FCC 5 NĂM · HỆ ODE",
    weatherPresetsLabel: "KỊCH BẢN THỜI TIẾT KHÔNG GIAN & TẦNG QUỸ ĐẠO",
    presetSolarMin: "CỰC TIỂU MẶT TRỜI",
    presetCycle25: "CHU KỲ 25 TIÊU CHUẨN",
    presetG3Strong: "BÃO ĐỊA TỪ MẠNH G3",
    presetG5Extreme: "CỰC ĐOAN G5 (05/2024)",
    presetCascade850: "RỦI RO KESSLER 850 KM",
    solarFluxF107: "THÔNG LƯỢNG MẶT TRỜI F10.7",
    geomagKp: "CHỈ SỐ ĐỊA TỪ Kp",
    ballisticCoeff: "HỆ SỐ ĐẠN ĐẠO B = m/(Cd·A)",
    pmdCompliance: "TỶ LỆ HỦY QUỸ ĐẠO SAU SỨ MỆNH (PMD)",
    initialDebrisLabel: "SỐ MẢNH RÁC BAN ĐẦU (>=10CM)",
    launchCadenceLabel: "TẦN SUẤT PHÓNG HÀNG NĂM",
    thermoDensityLabel: "MẬT ĐỘ TẦNG NHIỆT ρ",
    orbitalDecayLabel: "TỐC ĐỘ SUY GIẢM ĐỘ CAO",
    stationKeepingLabel: "NGÂN SÁCH Δv / NHIÊN LIỆU GIỮ QUỸ ĐẠO",
    fccRuleLabel: "KIỂM ĐỊNH LUẬT HỦY QUỸ ĐẠO FCC 5 NĂM",
    fccCompliantBadge: "ĐẠT CHUẨN FCC (<= 5.0 NĂM)",
    fccNonCompliantBadge: "KHÔNG ĐẠT (> 5.0 NĂM)",
    activeDeorbitPrefix: "Δv HẠ CẬN ĐIỂM CHỦ ĐỘNG",
    kesslerChartTitle: "DỰ BÁO LAN TRUYỀN RÁC KESSLER 50 NĂM (N >= 10 CM)",
    kesslerLegendActive: "CHÍNH SÁCH HIỆN TẠI",
    kesslerLegendMitigated: "CHUẨN FCC 99% PMD + CAM",
    kesslerBreakupsLabel: "SỐ VỤ VA CHẠM 50 NĂM",
    kesslerGrowthLabel: "HỆ SỐ TĂNG TRƯỞNG",
    regimeSelfCleaning: "TẦNG TỰ LÀM SẠCH",
    regimeElevated: "TĂNG TRƯỞNG CẢNH BÁO",
    regimeSupercritical: "DÂY CHUYỀN SIÊU TỚI HẠN",
    tab05Header: "05 // NGÂN SÁCH LIÊN KẾT KA-BAND VS QUANG 1550 NM & PHÂN TẬP TRẠM",
    tab05Sub: "SUY HAO FRIIS · SUY HAO MƯA ITU-R P.838 · DVB-S2X ACM",
    linkPresetsLabel: "KỊCH BẢN TRUYỀN SÓNG & SUY HAO MƯA NHIỆT ĐỚI",
    presetClearSky: "TRỜI QUANG (0 MM/H)",
    presetModerateRain: "MƯA VỪA (12 MM/H)",
    presetTropicalStorm: "MƯA LỚN (25 MM/H)",
    presetMonsoon65: "MƯA BÃO SGN/SIN (65)",
    presetQv40Ghz: "BĂNG TẦN Q/V 40 GHZ",
    elevationAngleLabel: "GÓC NGẨNG ANTEN ε",
    carrierFreqLabel: "TẦN SỐ SÓNG MANG RF",
    rainRateLabel: "CƯỜNG ĐỘ MƯA ITU-R",
    cloudCoverLabel: "ĐỘ CHE PHỦ MÂY QUANG",
    bandwidthLabel: "BĂNG THÔNG KÊNH",
    diversityActivateBtn: "KÍCH HOẠT CHUYỂN TRẠM PHÂN TẬP (TRẠM DỰ PHÒNG KHÔ)",
    diversityActiveBtn: "PHÂN TẬP TRẠM ĐANG BẬT — KHÓA TRẠM DỰ PHÒNG KHÔ",
    diversityRecoveryNote: "TRẠM DỰ PHÒNG KHÔ (1.5 MM/H, 10% MÂY)",
    slantFsplLabel: "CỰ LY NGHIÊNG & SUY HAO FRIIS",
    rainFadeLabel: "SUY HAO MƯA ITU-R / MÂY QUANG",
    cn0ModcodLabel: "TỶ SỐ C/N0 · ĐIỀU CHẾ DVB-S2X",
    feederThroughputLabel: "LƯU LƯỢNG TRẠM KA-BAND",
    opticalCompareLabel: "LIÊN KẾT QUANG FSO 1550 NM",
    recommendedBearerLabel: "KÊNH TRUYỀN TỐI ƯU",
    linkCurveTitle: "GÓC NGẨNG (10°-90°) VS LƯU LƯỢNG & BIÊN DỰ TRỮ MƯA",
    linkCurveLegendPrimary: "TRẠM CHÍNH KA (MBPS)",
    linkCurveLegendDiversity: "PHÂN TẬP TRẠM KA",
    linkCurveLegendMargin: "BIÊN DỰ TRỮ (dB)",
    linkStatusNominal: "THÔNG LƯỢNG CAO ỔN ĐỊNH",
    linkStatusDegraded: "GIẢM BẬC ĐIỀU CHẾ ACM",
    linkStatusOutage: "MẤT TÍN HIỆU DO MƯA",
    bearerOptical: "QUANG FSO 1550 NM",
    bearerKaRf: "SÓNG VÔ TUYẾN KA-BAND",
    bearerDiversityReq: "CẦN CHUYỂN TRẠM PHÂN TẬP",
    rttChartTitle: "SO SÁNH ĐỘ TRỄ RTT // LASER LEO CHÂN KHÔNG VS CÁP QUANG BIỂN",
    rttChartSub: "C = 299,792 KM/S VS C/1.47 (HỆ SỐ UỐN LƯỢN 1.25X)",
    rttLegendLeo: "LASER LEO RTT",
    rttLegendFiber: "CÁP QUANG BIỂN RTT",
    bplaneTitle: "BIỂU ĐỒ HIỆP PHƯƠNG SAI MẶT PHẲNG B-PLANE // TÍCH PHÂN FOSTER-1992",
    bplaneAuditHeader: "KIỂM TOÁN TIẾP CẬN B-PLANE",
    preBurnMiss: "CỰ LY TRƯỚC ĐỐT",
    preBurnPc: "FOSTER Pc TRƯỚC ĐỐT",
    postBurnMiss: "CỰ LY SAU ĐỐT",
    postBurnPc: "FOSTER Pc SAU ĐỐT",
    executionState: "TRẠNG THÁI THỰC THI",
    camExecutedNominal: "ĐÃ ĐỐT CAM // AN TOÀN",
    camArmedStandby: "CAM SẴN SÀNG // CHỜ LỆNH",
    radialAxisLabel: "LỆCH XUYÊN TÂM ΔR",
    intrackAxisLabel: "LỆCH DỌC QUỸ ĐẠO ΔT",
    outside3Sigma: "NGOÀI 3σ",
    footerSpecs:
      "HELIOS-ORBITAL-LEO v3.0.0 · WGS84 GM=398600.4418 KM^3/S^2 · ITU-R P.838 & DVB-S2X · TƯƠNG ĐƯƠNG SỐ HỌC 100% (PYTHON 3.12 / TYPESCRIPT)",
    footerArchitect: "KIẾN TRÚC BỞI TRƯƠNG VĂN TÌNH (GITHUB.COM/TVT987)",
    shortcutTitle: "PHÍM TẮT ĐIỀU KHIỂN QUỸ ĐẠO",
    shortcutTabs: "Chuyển Tab",
    shortcutPlayPause: "Chạy / Dừng 3D",
    shortcutResetCam: "Đặt lại Camera",
    shortcutLang: "Đổi EN / VI",
    shortcutLegend: "Bảng phím tắt",
    shortcutClose: "ESC",
  },
};
