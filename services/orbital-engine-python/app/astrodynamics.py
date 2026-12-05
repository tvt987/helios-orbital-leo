"""Deterministic LEO astrodynamics, Walker-Delta constellation geometry,
Optical ISL Dijkstra routing, Foster 2D conjunction assessment,
and Hohmann / Tsiolkovsky avoidance maneuver physics.
"""

from __future__ import annotations

import heapq
import math
from dataclasses import dataclass, asdict
from typing import Any, Dict, List, Optional, Tuple

# Fundamental WGS84 & Physical Constants
GM_EARTH: float = 398600.4418          # km^3 / s^2
R_EARTH: float = 6371.0                # km (mean volumetric Earth radius)
R_EARTH_EQUATORIAL: float = 6378.137   # km (WGS84 equatorial radius for J2)
J2_EARTH: float = 1.08262668e-3        # WGS84 zonal harmonic J2
PLANCK_H_J_S: float = 6.62607015e-34   # J * s (exact SI Planck constant)
BOLTZMANN_K_J_K: float = 1.380649e-23  # J / K (exact SI Boltzmann constant)
C_VACUUM_KM_S: float = 299792.458      # km / s
FIBER_REFRACTIVE_INDEX: float = 1.47   # SMF-28 silica optical fiber
FIBER_ROUTING_FACTOR: float = 1.25     # Subsea cable path tortuosity vs great circle
FIBER_TERMINAL_RTT_MS: float = 2.0     # Optical landing station & repeater RTT overhead
LASER_HOP_PROCESSING_MS: float = 0.35  # One-way optical router / OEO switching delay per hop
EARTH_OMEGA_RAD_S: float = 7.2921159e-5  # rad / s (Earth sidereal rotation)
G0_M_S2: float = 9.80665               # m / s^2 (standard gravity)
ATMOSPHERE_LIMB_KM: float = 50.0       # Minimum tangent altitude for optical ISL beam
MAX_ISL_RANGE_KM: float = 4800.0       # Optical laser terminal link budget range (km)

# NASA CARA / SpaceX Conjunction Risk Thresholds
RED_PC_THRESHOLD: float = 1.0e-4
AMBER_PC_THRESHOLD: float = 1.0e-5

# Harris-Priester / CIRA-72 Reference Thermospheric Profile (mean solar T_ref = 900 K)
# Tuple: (base_altitude_km, base_density_kg_m3, scale_height_km)
THERMOSPHERE_LAYERS: List[Tuple[float, float, float]] = [
    (120.0, 2.222e-8, 11.6),
    (150.0, 2.076e-9, 22.523),
    (200.0, 2.789e-10, 37.105),
    (250.0, 7.248e-11, 45.546),
    (300.0, 2.418e-11, 53.628),
    (350.0, 9.518e-12, 53.298),
    (400.0, 3.725e-12, 58.515),
    (450.0, 1.585e-12, 60.828),
    (500.0, 6.967e-13, 63.822),
    (550.0, 3.195e-13, 67.500),
    (600.0, 1.454e-13, 71.835),
    (700.0, 3.614e-14, 88.667),
    (800.0, 1.170e-14, 124.640),
    (900.0, 5.245e-15, 181.050),
    (1000.0, 3.019e-15, 268.000),
]

FCC_DEORBIT_MAX_YEARS: float = 5.0
SECONDS_PER_DAY: float = 86400.0
SECONDS_PER_MONTH: float = 30.4375 * 86400.0
SECONDS_PER_YEAR: float = 365.25 * 86400.0
REENTRY_ALTITUDE_KM: float = 120.0
DEORBIT_PERIGEE_TARGET_KM: float = 200.0
KESSLER_FRAGMENTS_PER_BREAKUP: float = 160.0
KESSLER_COLLISION_CROSS_SECTION_KM2: float = 1.6e-5
KESSLER_MEAN_REL_VELOCITY_KM_S: float = 10.5
KESSLER_SHELL_THICKNESS_KM: float = 100.0

# v3.0 Ka-Band / ITU-R P.838-3 Rain Attenuation & ETSI EN 302 307-2 DVB-S2X Constants
BOLTZMANN_DBW_K_HZ: float = -228.6
C_VACUUM_M_S: float = 299792458.0
RAIN_CEILING_HEIGHT_KM: float = 4.2
RF_ROLLOFF_FACTOR: float = 0.10
RF_MISC_LOSS_DB: float = 2.0

# ITU-R P.838-3 Table 1 circular-polarization (freq_ghz, k, alpha)
ITU_R_P838_TABLE: List[Tuple[float, float, float]] = [
    (10.0, 0.0111, 1.245),
    (14.0, 0.0338, 1.132),
    (20.0, 0.0916, 1.057),
    (28.0, 0.1964, 0.968),
    (35.0, 0.3041, 0.916),
    (45.0, 0.4675, 0.858),
]

# ETSI EN 302 307-2 DVB-S2X ACM MODCOD ladder: (name, req_es_n0_db, spectral_eff_bps_hz)
DVBS2X_MODCOD_TABLE: List[Tuple[str, float, float]] = [
    ("256APSK 3/4", 19.60, 5.90),
    ("128APSK 3/4", 17.70, 5.16),
    ("64APSK 4/5", 15.90, 4.70),
    ("32APSK 3/4", 12.70, 3.70),
    ("16APSK 3/4", 10.20, 2.96),
    ("8PSK 3/4", 7.90, 2.22),
    ("8PSK 3/5", 5.50, 1.78),
    ("QPSK 3/4", 4.00, 1.48),
    ("QPSK 1/2", 1.00, 0.99),
    ("QPSK 1/4 VL-SNR", -2.35, 0.49),
]

LINK_ELEVATION_SWEEP_DEG: List[float] = [10.0, 15.0, 20.0, 25.0, 30.0, 35.0, 45.0, 55.0, 65.0, 75.0, 90.0]


@dataclass(frozen=True)
class GroundStation:
    id: str
    name: str
    country: str
    lat_deg: float
    lon_deg: float


GROUND_STATIONS: Dict[str, GroundStation] = {
    "NYC": GroundStation("NYC", "New York", "USA", 40.7128, -74.0060),
    "LON": GroundStation("LON", "London", "GBR", 51.5074, -0.1278),
    "FRA": GroundStation("FRA", "Frankfurt", "DEU", 50.1109, 8.6821),
    "SIN": GroundStation("SIN", "Singapore", "SGP", 1.3521, 103.8198),
    "SGN": GroundStation("SGN", "Ho Chi Minh City", "VNM", 10.8231, 106.6297),
    "TYO": GroundStation("TYO", "Tokyo", "JPN", 35.6762, 139.6503),
    "SYD": GroundStation("SYD", "Sydney", "AUS", -33.8688, 151.2093),
}

# Deterministic Kessler Debris Catalog in crossing LEO shells (retrograde / polar / high-inc)
DEBRIS_CATALOG: List[Dict[str, Any]] = [
    {"id": "COSMOS-1408-DEB-01", "norad_id": 49863, "source": "COSMOS 1408 ASAT", "altitude_km": 550.0, "inc_deg": 82.5, "raan_deg": 18.0, "u0_deg": 42.0, "rcs_m2": 0.42},
    {"id": "COSMOS-1408-DEB-02", "norad_id": 49879, "source": "COSMOS 1408 ASAT", "altitude_km": 553.0, "inc_deg": 82.6, "raan_deg": 64.0, "u0_deg": 118.0, "rcs_m2": 0.19},
    {"id": "FENGYUN-1C-DEB-07", "norad_id": 31120, "source": "FENGYUN 1C ASAT", "altitude_km": 558.0, "inc_deg": 98.8, "raan_deg": 112.0, "u0_deg": 205.0, "rcs_m2": 0.31},
    {"id": "IRIDIUM-33-DEB-14", "norad_id": 33771, "source": "IRIDIUM 33 COLLISION", "altitude_km": 546.0, "inc_deg": 86.4, "raan_deg": 158.0, "u0_deg": 310.0, "rcs_m2": 0.27},
    {"id": "COSMOS-2251-DEB-09", "norad_id": 34454, "source": "COSMOS 2251 COLLISION", "altitude_km": 551.5, "inc_deg": 74.0, "raan_deg": 210.0, "u0_deg": 75.0, "rcs_m2": 0.35},
    {"id": "SL-16-RB-FRAG-03", "norad_id": 41205, "source": "ZENIT-2 R/B BREAKUP", "altitude_km": 548.5, "inc_deg": 71.0, "raan_deg": 255.0, "u0_deg": 162.0, "rcs_m2": 0.64},
    {"id": "COSMOS-1408-DEB-19", "norad_id": 50012, "source": "COSMOS 1408 ASAT", "altitude_km": 552.0, "inc_deg": 82.4, "raan_deg": 298.0, "u0_deg": 248.0, "rcs_m2": 0.14},
    {"id": "FENGYUN-1C-DEB-22", "norad_id": 31458, "source": "FENGYUN 1C ASAT", "altitude_km": 547.0, "inc_deg": 99.1, "raan_deg": 340.0, "u0_deg": 15.0, "rcs_m2": 0.22},
    {"id": "ARIANE-5-DEB-04", "norad_id": 39110, "source": "ARIANE 5 ESC-A FRAG", "altitude_km": 555.5, "inc_deg": 97.4, "raan_deg": 42.0, "u0_deg": 288.0, "rcs_m2": 0.18},
    {"id": "BREEZE-M-DEB-11", "norad_id": 38992, "source": "BREEZE-M TANK BREAKUP", "altitude_km": 549.0, "inc_deg": 64.8, "raan_deg": 135.0, "u0_deg": 134.0, "rcs_m2": 0.51},
    {"id": "COSMOS-2251-DEB-18", "norad_id": 34612, "source": "COSMOS 2251 COLLISION", "altitude_km": 554.0, "inc_deg": 74.1, "raan_deg": 182.0, "u0_deg": 26.0, "rcs_m2": 0.29},
    {"id": "IRIDIUM-33-DEB-29", "norad_id": 33945, "source": "IRIDIUM 33 COLLISION", "altitude_km": 551.0, "inc_deg": 86.3, "raan_deg": 318.0, "u0_deg": 190.0, "rcs_m2": 0.24},
]


@dataclass(frozen=True)
class KeplerianMetrics:
    altitude_km: float
    semi_major_axis_km: float
    orbital_velocity_km_s: float
    orbital_period_s: float
    orbital_period_min: float
    mean_motion_rad_s: float
    revs_per_day: float
    max_isl_los_km: float


@dataclass(frozen=True)
class SatelliteState:
    sat_id: str
    norad_id: int
    plane_index: int
    slot_index: int
    altitude_km: float
    inclination_deg: float
    raan_deg: float
    arg_lat_deg: float
    eci_km: Tuple[float, float, float]
    velocity_km_s: Tuple[float, float, float]
    speed_km_s: float
    lat_deg: float
    lon_deg: float
    is_maneuvered: bool


@dataclass(frozen=True)
class DebrisState:
    debris_id: str
    norad_id: int
    source: str
    altitude_km: float
    inclination_deg: float
    raan_deg: float
    arg_lat_deg: float
    eci_km: Tuple[float, float, float]
    speed_km_s: float
    rcs_m2: float


@dataclass(frozen=True)
class ISLLink:
    from_sat: str
    to_sat: str
    distance_km: float
    link_type: str  # "INTRA_PLANE" or "CROSS_PLANE"


@dataclass(frozen=True)
class ConstellationState:
    altitude_km: float
    inclination_deg: float
    total_sats: int
    num_planes: int
    phasing_factor: int
    epoch_seconds: float
    keplerian: KeplerianMetrics
    satellites: List[SatelliteState]
    isl_links: List[ISLLink]
    debris: List[DebrisState]
    connected_components: int


@dataclass(frozen=True)
class RouteHop:
    from_node: str
    to_node: str
    link_type: str  # "UPLINK", "ISL_INTRA", "ISL_CROSS", "DOWNLINK"
    distance_km: float
    one_way_ms: float


@dataclass(frozen=True)
class RoutingComparison:
    origin: GroundStation
    destination: GroundStation
    great_circle_km: float
    subsea_fiber_km: float
    fiber_speed_km_s: float
    fiber_rtt_ms: float
    leo_total_path_km: float
    leo_rtt_ms: float
    leo_one_way_ms: float
    latency_savings_ms: float
    speedup_pct: float
    leo_beats_fiber: bool
    hop_count: int
    satellite_path: List[str]
    hops: List[RouteHop]


@dataclass(frozen=True)
class ConjunctionAvoidanceResult:
    sat_id: str
    debris_id: str
    initial_altitude_km: float
    post_burn_altitude_km: float
    relative_velocity_km_s: float
    hard_body_radius_m: float
    sigma_radial_m: float
    sigma_intrack_m: float
    pre_burn_miss_radial_m: float
    pre_burn_miss_intrack_m: float
    pre_burn_miss_km: float
    pre_burn_pc: float
    pre_burn_risk_level: str
    delta_altitude_km: float
    lead_orbits: float
    delta_v1_m_s: float
    delta_v2_m_s: float
    total_delta_v_m_s: float
    radial_shift_km: float
    along_track_shift_km: float
    post_burn_miss_radial_m: float
    post_burn_miss_intrack_m: float
    post_burn_miss_km: float
    post_burn_pc: float
    post_burn_risk_level: str
    wet_mass_kg: float
    isp_s: float
    propellant_mass_kg: float
    propellant_mass_g: float
    ccsds_cdm: Dict[str, Any]


def wrap_lon_deg(deg: float) -> float:
    """Wrap longitude into [-180, 180) deterministically."""
    return ((deg + 180.0) % 360.0 + 360.0) % 360.0 - 180.0


def wrap_deg_360(deg: float) -> float:
    """Wrap angle into [0, 360)."""
    return (deg % 360.0 + 360.0) % 360.0


def euclidean_distance(a: Tuple[float, float, float], b: Tuple[float, float, float]) -> float:
    return math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)


def compute_keplerian_metrics(altitude_km: float) -> KeplerianMetrics:
    """Compute exact two-body circular Keplerian orbital mechanics."""
    if altitude_km < 200.0 or altitude_km > 2000.0:
        raise ValueError("altitude_km must be within LEO regime [200, 2000] km")
    r = R_EARTH + altitude_km
    v = math.sqrt(GM_EARTH / r)
    n = math.sqrt(GM_EARTH / (r ** 3))
    period_s = 2.0 * math.pi / n
    revs_per_day = 86400.0 / period_s
    limb_r = R_EARTH + ATMOSPHERE_LIMB_KM
    max_los = 2.0 * math.sqrt(max(0.0, r * r - limb_r * limb_r))
    return KeplerianMetrics(
        altitude_km=altitude_km,
        semi_major_axis_km=r,
        orbital_velocity_km_s=v,
        orbital_period_s=period_s,
        orbital_period_min=period_s / 60.0,
        mean_motion_rad_s=n,
        revs_per_day=revs_per_day,
        max_isl_los_km=max_los,
    )


def latlon_to_eci(
    lat_deg: float,
    lon_deg: float,
    altitude_km: float = 0.0,
    epoch_seconds: float = 0.0,
) -> Tuple[float, float, float]:
    """Convert geocentric latitude/longitude to ECI coordinates at epoch_seconds."""
    r = R_EARTH + altitude_km
    lat_r = math.radians(lat_deg)
    theta_gst = EARTH_OMEGA_RAD_S * epoch_seconds
    lon_eci = math.radians(lon_deg) + theta_gst
    x = r * math.cos(lat_r) * math.cos(lon_eci)
    y = r * math.cos(lat_r) * math.sin(lon_eci)
    z = r * math.sin(lat_r)
    return (x, y, z)


def eci_to_latlon(
    x: float, y: float, z: float, epoch_seconds: float = 0.0
) -> Tuple[float, float]:
    """Convert ECI coordinates to geocentric (lat_deg, lon_deg) accounting for Earth rotation."""
    r = math.sqrt(x * x + y * y + z * z)
    lat_deg = math.degrees(math.asin(max(-1.0, min(1.0, z / r))))
    theta_gst = EARTH_OMEGA_RAD_S * epoch_seconds
    lon_deg = wrap_lon_deg(math.degrees(math.atan2(y, x) - theta_gst))
    return (lat_deg, lon_deg)


def great_circle_distance_km(
    lat1_deg: float, lon1_deg: float, lat2_deg: float, lon2_deg: float
) -> float:
    """Compute Haversine great-circle distance on mean Earth sphere (km)."""
    p1 = math.radians(lat1_deg)
    p2 = math.radians(lat2_deg)
    dp = math.radians(lat2_deg - lat1_deg)
    dl = math.radians(lon2_deg - lon1_deg)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return R_EARTH * c


def has_unobstructed_los(
    a: Tuple[float, float, float],
    b: Tuple[float, float, float],
    limb_radius_km: float = R_EARTH + ATMOSPHERE_LIMB_KM,
) -> bool:
    """Verify whether the straight line segment a->b clears Earth's atmospheric limb."""
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    dz = b[2] - a[2]
    ab_sq = dx * dx + dy * dy + dz * dz
    if ab_sq == 0.0:
        return True
    t = -(a[0] * dx + a[1] * dy + a[2] * dz) / ab_sq
    t_clamped = max(0.0, min(1.0, t))
    cx = a[0] + t_clamped * dx
    cy = a[1] + t_clamped * dy
    cz = a[2] + t_clamped * dz
    closest_r_sq = cx * cx + cy * cy + cz * cz
    return closest_r_sq >= limb_radius_km * limb_radius_km


def _orbital_elements_to_eci_rv(
    altitude_km: float,
    inclination_deg: float,
    raan_rad: float,
    arg_lat_rad: float,
) -> Tuple[Tuple[float, float, float], Tuple[float, float, float], float]:
    """Convert circular orbital elements to ECI position (km) and velocity (km/s)."""
    r = R_EARTH + altitude_km
    v = math.sqrt(GM_EARTH / r)
    inc = math.radians(inclination_deg)

    cos_o = math.cos(raan_rad)
    sin_o = math.sin(raan_rad)
    cos_u = math.cos(arg_lat_rad)
    sin_u = math.sin(arg_lat_rad)
    cos_i = math.cos(inc)
    sin_i = math.sin(inc)

    x = r * (cos_o * cos_u - sin_o * sin_u * cos_i)
    y = r * (sin_o * cos_u + cos_o * sin_u * cos_i)
    z = r * (sin_u * sin_i)

    vx = v * (-cos_o * sin_u - sin_o * cos_u * cos_i)
    vy = v * (-sin_o * sin_u + cos_o * cos_u * cos_i)
    vz = v * (cos_u * sin_i)
    return (x, y, z), (vx, vy, vz), v


def build_isl_graph(
    satellites: List[SatelliteState],
    num_planes: int,
    max_range_km: float = MAX_ISL_RANGE_KM,
) -> Tuple[Dict[int, Dict[int, Tuple[float, str]]], List[ISLLink], int]:
    """Construct 4-terminal Optical ISL mesh: 2 intra-plane + up to 2 nearest cross-plane links."""
    n = len(satellites)
    per_plane = n // num_planes
    adj: Dict[int, Dict[int, Tuple[float, str]]] = {i: {} for i in range(n)}
    edge_records: Dict[Tuple[int, int], ISLLink] = {}

    for i, sat in enumerate(satellites):
        p = sat.plane_index
        s = sat.slot_index
        # 2 intra-plane laser terminals (fore & aft in same orbital plane)
        for ds in (-1, 1):
            j = p * per_plane + (s + ds) % per_plane
            if j == i:
                continue
            d = euclidean_distance(sat.eci_km, satellites[j].eci_km)
            if has_unobstructed_los(sat.eci_km, satellites[j].eci_km):
                adj[i][j] = (d, "ISL_INTRA")
                adj[j][i] = (d, "ISL_INTRA")
                key = (min(i, j), max(i, j))
                edge_records[key] = ISLLink(
                    from_sat=satellites[key[0]].sat_id,
                    to_sat=satellites[key[1]].sat_id,
                    distance_km=round(d, 3),
                    link_type="INTRA_PLANE",
                )

        # Cross-plane laser terminals: up to 2 nearest unobstructed satellites in other planes
        candidates: List[Tuple[float, int]] = []
        for j, other in enumerate(satellites):
            if other.plane_index == p:
                continue
            d = euclidean_distance(sat.eci_km, other.eci_km)
            if d <= max_range_km and has_unobstructed_los(sat.eci_km, other.eci_km):
                candidates.append((d, j))
        candidates.sort(key=lambda item: (item[0], item[1]))
        for d, j in candidates[:2]:
            if j not in adj[i]:
                adj[i][j] = (d, "ISL_CROSS")
                adj[j][i] = (d, "ISL_CROSS")
                key = (min(i, j), max(i, j))
                if key not in edge_records:
                    edge_records[key] = ISLLink(
                        from_sat=satellites[key[0]].sat_id,
                        to_sat=satellites[key[1]].sat_id,
                        distance_km=round(d, 3),
                        link_type="CROSS_PLANE",
                    )

    # Count connected components
    visited = set()
    components = 0
    for idx in range(n):
        if idx in visited:
            continue
        components += 1
        stack = [idx]
        while stack:
            cur = stack.pop()
            if cur in visited:
                continue
            visited.add(cur)
            for nxt in adj[cur]:
                if nxt not in visited:
                    stack.append(nxt)

    links = [edge_records[k] for k in sorted(edge_records.keys())]
    return adj, links, components


def generate_walker_delta_constellation(
    altitude_km: float = 550.0,
    inclination_deg: float = 53.0,
    total_sats: int = 72,
    num_planes: int = 6,
    phasing_factor: int = 1,
    epoch_seconds: float = 0.0,
    maneuvered_sat_id: Optional[str] = None,
    maneuver_delta_alt_km: float = 0.0,
) -> ConstellationState:
    """Generate a deterministic Walker-Delta i: T/P/F LEO satellite constellation."""
    if num_planes < 2 or num_planes > 24:
        raise ValueError("num_planes must be in [2, 24]")
    if total_sats < num_planes * 3 or total_sats > 240:
        raise ValueError("total_sats must be at least 3 per plane and at most 240")
    if total_sats % num_planes != 0:
        raise ValueError("total_sats must be evenly divisible by num_planes")
    if inclination_deg < 10.0 or inclination_deg > 110.0:
        raise ValueError("inclination_deg must be in [10, 110] degrees")

    keplerian = compute_keplerian_metrics(altitude_km)
    per_plane = total_sats // num_planes
    satellites: List[SatelliteState] = []

    for p in range(num_planes):
        raan_rad = (2.0 * math.pi * p) / num_planes
        raan_deg = wrap_deg_360(math.degrees(raan_rad))
        for s in range(per_plane):
            sat_id = f"HEL-{p + 1:02d}-{s + 1:02d}"
            norad_id = 61000 + p * 100 + (s + 1)
            is_maneuvered = maneuvered_sat_id is not None and sat_id == maneuvered_sat_id and maneuver_delta_alt_km > 0.0
            sat_alt = altitude_km + (maneuver_delta_alt_km if is_maneuvered else 0.0)
            sat_r = R_EARTH + sat_alt
            sat_n = math.sqrt(GM_EARTH / (sat_r ** 3))

            u0_rad = 2.0 * math.pi * (s / per_plane + (phasing_factor * p) / total_sats)
            u_rad = u0_rad + sat_n * epoch_seconds
            pos, vel, speed = _orbital_elements_to_eci_rv(sat_alt, inclination_deg, raan_rad, u_rad)
            lat_deg, lon_deg = eci_to_latlon(pos[0], pos[1], pos[2], epoch_seconds)

            satellites.append(
                SatelliteState(
                    sat_id=sat_id,
                    norad_id=norad_id,
                    plane_index=p,
                    slot_index=s,
                    altitude_km=sat_alt,
                    inclination_deg=inclination_deg,
                    raan_deg=raan_deg,
                    arg_lat_deg=wrap_deg_360(math.degrees(u_rad)),
                    eci_km=pos,
                    velocity_km_s=vel,
                    speed_km_s=speed,
                    lat_deg=lat_deg,
                    lon_deg=lon_deg,
                    is_maneuvered=is_maneuvered,
                )
            )

    _, isl_links, connected_components = build_isl_graph(satellites, num_planes)

    debris_list: List[DebrisState] = []
    for entry in DEBRIS_CATALOG:
        d_alt = float(entry["altitude_km"]) + (altitude_km - 550.0)
        d_r = R_EARTH + d_alt
        d_n = math.sqrt(GM_EARTH / (d_r ** 3))
        raan_r = math.radians(float(entry["raan_deg"]))
        u_r = math.radians(float(entry["u0_deg"])) + d_n * epoch_seconds
        d_pos, _, d_speed = _orbital_elements_to_eci_rv(d_alt, float(entry["inc_deg"]), raan_r, u_r)
        debris_list.append(
            DebrisState(
                debris_id=str(entry["id"]),
                norad_id=int(entry["norad_id"]),
                source=str(entry["source"]),
                altitude_km=d_alt,
                inclination_deg=float(entry["inc_deg"]),
                raan_deg=float(entry["raan_deg"]),
                arg_lat_deg=wrap_deg_360(math.degrees(u_r)),
                eci_km=d_pos,
                speed_km_s=d_speed,
                rcs_m2=float(entry["rcs_m2"]),
            )
        )

    return ConstellationState(
        altitude_km=altitude_km,
        inclination_deg=inclination_deg,
        total_sats=total_sats,
        num_planes=num_planes,
        phasing_factor=phasing_factor,
        epoch_seconds=epoch_seconds,
        keplerian=keplerian,
        satellites=satellites,
        isl_links=isl_links,
        debris=debris_list,
        connected_components=connected_components,
    )


def route_isl_vs_fiber(
    origin_id: str,
    destination_id: str,
    altitude_km: float = 550.0,
    inclination_deg: float = 53.0,
    total_sats: int = 72,
    num_planes: int = 6,
    phasing_factor: int = 1,
    epoch_seconds: float = 0.0,
    excluded_sat_ids: Optional[List[str]] = None,
) -> RoutingComparison:
    """Compute optimal Optical ISL Dijkstra path vs Subsea Optical Fiber baseline."""
    origin_key = origin_id.upper()
    dest_key = destination_id.upper()
    if origin_key not in GROUND_STATIONS:
        raise ValueError(f"Unknown origin station: {origin_id}")
    if dest_key not in GROUND_STATIONS:
        raise ValueError(f"Unknown destination station: {destination_id}")
    if origin_key == dest_key:
        raise ValueError("origin_id and destination_id must be distinct")

    origin = GROUND_STATIONS[origin_key]
    dest = GROUND_STATIONS[dest_key]

    constellation = generate_walker_delta_constellation(
        altitude_km=altitude_km,
        inclination_deg=inclination_deg,
        total_sats=total_sats,
        num_planes=num_planes,
        phasing_factor=phasing_factor,
        epoch_seconds=epoch_seconds,
    )
    satellites = constellation.satellites
    adj, _, _ = build_isl_graph(satellites, num_planes)
    excluded_set = set(excluded_sat_ids or [])
    excluded_indices = {idx for idx, s in enumerate(satellites) if s.sat_id in excluded_set}

    origin_eci = latlon_to_eci(origin.lat_deg, origin.lon_deg, 0.0, epoch_seconds)
    dest_eci = latlon_to_eci(dest.lat_deg, dest.lon_deg, 0.0, epoch_seconds)

    gc_km = great_circle_distance_km(origin.lat_deg, origin.lon_deg, dest.lat_deg, dest.lon_deg)
    subsea_fiber_km = gc_km * FIBER_ROUTING_FACTOR
    fiber_speed_km_s = C_VACUUM_KM_S / FIBER_REFRACTIVE_INDEX
    fiber_rtt_ms = 2.0 * (subsea_fiber_km / fiber_speed_km_s) * 1000.0 + FIBER_TERMINAL_RTT_MS

    # Multi-gateway access: connect ground station to top 3 nearest healthy overhead satellites
    origin_sats = sorted(
        [
            (euclidean_distance(origin_eci, s.eci_km), idx)
            for idx, s in enumerate(satellites)
            if idx not in excluded_indices
        ],
        key=lambda x: (x[0], x[1]),
    )[:3]
    dest_sats = sorted(
        [
            (euclidean_distance(dest_eci, s.eci_km), idx)
            for idx, s in enumerate(satellites)
            if idx not in excluded_indices
        ],
        key=lambda x: (x[0], x[1]),
    )[:3]
    dest_map = {idx: d for d, idx in dest_sats}

    # Dijkstra minimizing one-way latency (ms)
    # Priority queue items: (one_way_ms, node_id, path_indices) where -2 is virtual destination
    pq: List[Tuple[float, int, List[int]]] = []
    for d_up, s_idx in origin_sats:
        up_ms = (d_up / C_VACUUM_KM_S) * 1000.0 + LASER_HOP_PROCESSING_MS
        heapq.heappush(pq, (up_ms, s_idx, [s_idx]))

    best_cost: Dict[int, float] = {}
    chosen_path: Optional[List[int]] = None

    while pq:
        cost_ms, u, path = heapq.heappop(pq)
        if u == -2:
            chosen_path = path
            break
        if u in best_cost or u in excluded_indices:
            continue
        best_cost[u] = cost_ms

        if u in dest_map:
            d_down = dest_map[u]
            down_ms = (d_down / C_VACUUM_KM_S) * 1000.0
            heapq.heappush(pq, (cost_ms + down_ms, -2, path))

        for v, (edge_km, _) in adj[u].items():
            if v not in best_cost and v not in excluded_indices:
                hop_ms = (edge_km / C_VACUUM_KM_S) * 1000.0 + LASER_HOP_PROCESSING_MS
                heapq.heappush(pq, (cost_ms + hop_ms, v, path + [v]))

    if chosen_path is None:
        raise RuntimeError("No optical ISL path available between stations for current geometry")

    hops: List[RouteHop] = []
    first_sat = satellites[chosen_path[0]]
    up_km = euclidean_distance(origin_eci, first_sat.eci_km)
    hops.append(
        RouteHop(
            from_node=origin.id,
            to_node=first_sat.sat_id,
            link_type="UPLINK",
            distance_km=up_km,
            one_way_ms=(up_km / C_VACUUM_KM_S) * 1000.0 + LASER_HOP_PROCESSING_MS,
        )
    )

    for k in range(len(chosen_path) - 1):
        u_idx = chosen_path[k]
        v_idx = chosen_path[k + 1]
        d_km, l_type = adj[u_idx][v_idx]
        hops.append(
            RouteHop(
                from_node=satellites[u_idx].sat_id,
                to_node=satellites[v_idx].sat_id,
                link_type=l_type,
                distance_km=d_km,
                one_way_ms=(d_km / C_VACUUM_KM_S) * 1000.0 + LASER_HOP_PROCESSING_MS,
            )
        )

    last_sat = satellites[chosen_path[-1]]
    down_km = euclidean_distance(last_sat.eci_km, dest_eci)
    hops.append(
        RouteHop(
            from_node=last_sat.sat_id,
            to_node=dest.id,
            link_type="DOWNLINK",
            distance_km=down_km,
            one_way_ms=(down_km / C_VACUUM_KM_S) * 1000.0,
        )
    )

    leo_total_path_km = sum(h.distance_km for h in hops)
    leo_one_way_ms = sum(h.one_way_ms for h in hops)
    leo_rtt_ms = 2.0 * leo_one_way_ms
    savings_ms = fiber_rtt_ms - leo_rtt_ms
    speedup_pct = (savings_ms / fiber_rtt_ms) * 100.0

    return RoutingComparison(
        origin=origin,
        destination=dest,
        great_circle_km=gc_km,
        subsea_fiber_km=subsea_fiber_km,
        fiber_speed_km_s=fiber_speed_km_s,
        fiber_rtt_ms=fiber_rtt_ms,
        leo_total_path_km=leo_total_path_km,
        leo_rtt_ms=leo_rtt_ms,
        leo_one_way_ms=leo_one_way_ms,
        latency_savings_ms=savings_ms,
        speedup_pct=speedup_pct,
        leo_beats_fiber=leo_rtt_ms < fiber_rtt_ms,
        hop_count=len(chosen_path),
        satellite_path=[satellites[idx].sat_id for idx in chosen_path],
        hops=hops,
    )


def compute_foster_2d_pc(
    miss_radial_m: float,
    miss_intrack_m: float,
    hard_body_radius_m: float,
    sigma_radial_m: float,
    sigma_intrack_m: float,
    nr: int = 16,
    ntheta: int = 32,
) -> float:
    """Evaluate Foster 2D B-plane Collision Probability via deterministic polar quadrature."""
    if hard_body_radius_m <= 0.0:
        raise ValueError("hard_body_radius_m must be > 0")
    if sigma_radial_m <= 0.0 or sigma_intrack_m <= 0.0:
        raise ValueError("covariance sigmas must be > 0")

    dr = hard_body_radius_m / nr
    dtheta = (2.0 * math.pi) / ntheta
    norm = 1.0 / (2.0 * math.pi * sigma_radial_m * sigma_intrack_m)
    integral = 0.0

    for ir in range(nr):
        r = (ir + 0.5) * dr
        cell_area = r * dr * dtheta
        for it in range(ntheta):
            theta = (it + 0.5) * dtheta
            x = r * math.cos(theta)
            y = r * math.sin(theta)
            zx = (x - miss_radial_m) / sigma_radial_m
            zy = (y - miss_intrack_m) / sigma_intrack_m
            exponent = -0.5 * (zx * zx + zy * zy)
            if exponent > -700.0:
                integral += math.exp(exponent) * cell_area

    return min(1.0, max(0.0, norm * integral))


def classify_conjunction_risk(pc: float) -> str:
    if pc >= RED_PC_THRESHOLD:
        return "RED"
    if pc >= AMBER_PC_THRESHOLD:
        return "AMBER"
    return "NOMINAL"


def assess_conjunction_and_avoidance(
    sat_id: str = "HEL-01-03",
    debris_id: str = "COSMOS-1408-DEB-01",
    altitude_km: float = 550.0,
    miss_radial_m: float = 60.0,
    miss_intrack_m: float = 60.0,
    hard_body_radius_m: float = 15.0,
    sigma_radial_m: float = 45.0,
    sigma_intrack_m: float = 120.0,
    relative_velocity_km_s: float = 11.4,
    delta_altitude_km: float = 2.5,
    lead_orbits: float = 0.5,
    wet_mass_kg: float = 260.0,
    isp_s: float = 230.0,
    tca_iso: str = "2026-12-04T06:42:18.400Z",
) -> ConjunctionAvoidanceResult:
    """Assess Kessler debris conjunction Pc and compute Hohmann/Phasing CAM Delta-V & Tsiolkovsky propellant."""
    if altitude_km < 200.0 or altitude_km > 2000.0:
        raise ValueError("altitude_km must be within [200, 2000] km")
    if delta_altitude_km <= 0.0 or delta_altitude_km > 50.0:
        raise ValueError("delta_altitude_km must be in (0, 50] km")
    if lead_orbits < 0.5 or lead_orbits > 5.0:
        raise ValueError("lead_orbits must be in [0.5, 5.0]")
    if wet_mass_kg <= 0.0 or isp_s <= 0.0:
        raise ValueError("wet_mass_kg and isp_s must be positive")

    pre_miss_km = math.hypot(miss_radial_m, miss_intrack_m) / 1000.0
    pre_pc = compute_foster_2d_pc(
        miss_radial_m, miss_intrack_m, hard_body_radius_m, sigma_radial_m, sigma_intrack_m
    )
    pre_risk = classify_conjunction_risk(pre_pc)

    # Exact Vis-Viva Hohmann Transfer Orbit Equations
    r1 = R_EARTH + altitude_km
    r2 = r1 + delta_altitude_km
    a_transfer = 0.5 * (r1 + r2)

    v1 = math.sqrt(GM_EARTH / r1)
    v_p_transfer = math.sqrt(GM_EARTH * (2.0 / r1 - 1.0 / a_transfer))
    v_a_transfer = math.sqrt(GM_EARTH * (2.0 / r2 - 1.0 / a_transfer))
    v2 = math.sqrt(GM_EARTH / r2)

    delta_v1_m_s = (v_p_transfer - v1) * 1000.0
    delta_v2_m_s = (v2 - v_a_transfer) * 1000.0
    total_delta_v_m_s = delta_v1_m_s + delta_v2_m_s

    # Orbital phasing along-track displacement at TCA after lead_orbits on transfer orbit
    period_initial_s = 2.0 * math.pi * math.sqrt((r1 ** 3) / GM_EARTH)
    period_transfer_s = 2.0 * math.pi * math.sqrt((a_transfer ** 3) / GM_EARTH)
    along_track_shift_km = v1 * lead_orbits * (period_transfer_s - period_initial_s)

    # Radial separation follows cosine phasing of transfer ellipse (maximum at half-integer orbits)
    phase_angle = 2.0 * math.pi * lead_orbits
    radial_shift_km = 0.5 * delta_altitude_km * (1.0 - math.cos(phase_angle))

    post_radial_m = miss_radial_m + radial_shift_km * 1000.0
    post_intrack_m = miss_intrack_m + along_track_shift_km * 1000.0
    post_miss_km = math.hypot(post_radial_m, post_intrack_m) / 1000.0
    post_pc = compute_foster_2d_pc(
        post_radial_m, post_intrack_m, hard_body_radius_m, sigma_radial_m, sigma_intrack_m
    )
    post_risk = classify_conjunction_risk(post_pc)

    # Tsiolkovsky Rocket Equation: delta_m = m0 * (1 - exp(-dv / (Isp * g0)))
    propellant_mass_kg = wet_mass_kg * (1.0 - math.exp(-total_delta_v_m_s / (isp_s * G0_M_S2)))
    propellant_mass_g = propellant_mass_kg * 1000.0

    ccsds_cdm: Dict[str, Any] = {
        "CCSDS_CDM_VERS": "1.0",
        "CREATION_DATE": "2026-12-04T04:00:00.000Z",
        "ORIGINATOR": "HELIOS_ORBITAL_FDS",
        "MESSAGE_ID": f"CDM-{sat_id}-{debris_id}-20261204",
        "TCA": tca_iso,
        "MISS_DISTANCE_M": round(pre_miss_km * 1000.0, 2),
        "RELATIVE_SPEED_M_S": round(relative_velocity_km_s * 1000.0, 2),
        "COLLISION_PROBABILITY": float(f"{pre_pc:.6e}"),
        "COLLISION_PROBABILITY_METHOD": "FOSTER-1992-2D-BPLANE",
        "SCREENING_VOLUME_SHAPE": "ELLIPSOID",
        "OBJECT1": {
            "OBJECT": "OBJECT1",
            "OBJECT_DESIGNATOR": sat_id,
            "OBJECT_NAME": f"HELIOS LEO {sat_id}",
            "OBJECT_TYPE": "PAYLOAD",
            "MANEUVERABLE": "YES",
            "ALTITUDE_KM": round(altitude_km, 3),
            "WET_MASS_KG": round(wet_mass_kg, 2),
            "COVARIANCE_METHOD": "CALCULATED",
        },
        "OBJECT2": {
            "OBJECT": "OBJECT2",
            "OBJECT_DESIGNATOR": debris_id,
            "OBJECT_NAME": debris_id,
            "OBJECT_TYPE": "DEBRIS",
            "MANEUVERABLE": "NO",
            "HARD_BODY_RADIUS_M": round(hard_body_radius_m, 2),
        },
        "MITIGATION_PLAN": {
            "MANEUVER_TYPE": "HOHMANN_PHASING_CAM",
            "DELTA_ALTITUDE_KM": round(delta_altitude_km, 3),
            "LEAD_ORBITS": round(lead_orbits, 2),
            "DELTA_V1_M_S": round(delta_v1_m_s, 4),
            "DELTA_V2_M_S": round(delta_v2_m_s, 4),
            "TOTAL_DELTA_V_M_S": round(total_delta_v_m_s, 4),
            "PROPELLANT_MASS_G": round(propellant_mass_g, 2),
            "POST_BURN_MISS_DISTANCE_M": round(post_miss_km * 1000.0, 2),
            "POST_BURN_PC": float(f"{post_pc:.6e}"),
            "POST_BURN_STATUS": post_risk,
        },
    }

    return ConjunctionAvoidanceResult(
        sat_id=sat_id,
        debris_id=debris_id,
        initial_altitude_km=altitude_km,
        post_burn_altitude_km=altitude_km + delta_altitude_km,
        relative_velocity_km_s=relative_velocity_km_s,
        hard_body_radius_m=hard_body_radius_m,
        sigma_radial_m=sigma_radial_m,
        sigma_intrack_m=sigma_intrack_m,
        pre_burn_miss_radial_m=miss_radial_m,
        pre_burn_miss_intrack_m=miss_intrack_m,
        pre_burn_miss_km=pre_miss_km,
        pre_burn_pc=pre_pc,
        pre_burn_risk_level=pre_risk,
        delta_altitude_km=delta_altitude_km,
        lead_orbits=lead_orbits,
        delta_v1_m_s=delta_v1_m_s,
        delta_v2_m_s=delta_v2_m_s,
        total_delta_v_m_s=total_delta_v_m_s,
        radial_shift_km=radial_shift_km,
        along_track_shift_km=along_track_shift_km,
        post_burn_miss_radial_m=post_radial_m,
        post_burn_miss_intrack_m=post_intrack_m,
        post_burn_miss_km=post_miss_km,
        post_burn_pc=post_pc,
        post_burn_risk_level=post_risk,
        wet_mass_kg=wet_mass_kg,
        isp_s=isp_s,
        propellant_mass_kg=propellant_mass_kg,
        propellant_mass_g=propellant_mass_g,
        ccsds_cdm=ccsds_cdm,
    )


def compute_tle_checksum(line_68: str) -> int:
    """Compute official NORAD TLE Modulo-10 line checksum over first 68 characters."""
    total = 0
    for ch in line_68[:68]:
        if ch.isdigit():
            total += int(ch)
        elif ch == "-":
            total += 1
    return total % 10


def generate_tle_catalog(
    state: ConstellationState,
    epoch_year: int = 26,
    epoch_day: float = 338.16666667,
) -> List[Dict[str, str]]:
    """Generate valid 69-char NORAD Two-Line Element sets for all constellation satellites."""
    catalog: List[Dict[str, str]] = []
    epoch_str = f"{epoch_year:02d}{epoch_day:012.8f}"

    for sat in state.satellites:
        r = R_EARTH + sat.altitude_km
        period_s = 2.0 * math.pi * math.sqrt((r ** 3) / GM_EARTH)
        revs_per_day = 86400.0 / period_s

        # Line 1 (68 chars + 1 checksum = 69 chars)
        # Cols: 1(1) 3-7(norad) 8(U) 10-17(intl) 19-32(epoch) 34-43(ndot) 45-52(nddot) 54-61(bstar) 63(0) 65-68(elset)
        l1_body = (
            f"1 {sat.norad_id:05d}U 26042A   {epoch_str}  .00001240  00000-0  84210-4 0  999"
        )
        # Ensure exact 68 chars before checksum
        l1_68 = l1_body[:68].ljust(68)
        l1 = f"{l1_68}{compute_tle_checksum(l1_68)}"

        # Line 2 (68 chars + 1 checksum = 69 chars)
        # Cols: 1(2) 3-7(norad) 9-16(inc) 18-25(raan) 27-33(ecc) 35-42(argp) 44-51(ma) 53-63(mm) 64-68(rev)
        l2_body = (
            f"2 {sat.norad_id:05d} "
            f"{sat.inclination_deg:8.4f} "
            f"{sat.raan_deg:8.4f} "
            f"0001200 "
            f"{0.0:8.4f} "
            f"{sat.arg_lat_deg:8.4f} "
            f"{revs_per_day:11.8f}"
            f"{1420:5d}"
        )
        l2_68 = l2_body[:68].ljust(68)
        l2 = f"{l2_68}{compute_tle_checksum(l2_68)}"

        catalog.append(
            {
                "sat_id": sat.sat_id,
                "norad_id": str(sat.norad_id),
                "line0": f"HELIOS {sat.sat_id}",
                "line1": l1,
                "line2": l2,
            }
        )

    return catalog


def constellation_to_dict(state: ConstellationState) -> Dict[str, Any]:
    return asdict(state)


def routing_to_dict(result: RoutingComparison) -> Dict[str, Any]:
    return asdict(result)


def conjunction_to_dict(result: ConjunctionAvoidanceResult) -> Dict[str, Any]:
    return asdict(result)


@dataclass(frozen=True)
class KesslerYearPoint:
    year: int
    debris_active_policy: float
    debris_mitigated_fcc: float
    cumulative_collisions_active: float
    cumulative_collisions_mitigated: float


@dataclass(frozen=True)
class SolarDragKesslerResult:
    altitude_km: float
    f107_sfu: float
    kp_index: float
    noaa_storm_scale: str
    ballistic_coeff_kg_m2: float
    wet_mass_kg: float
    isp_s: float
    exospheric_temp_k: float
    thermospheric_density_kg_m3: float
    effective_scale_height_km: float
    drag_acceleration_m_s2: float
    altitude_decay_m_per_day: float
    altitude_decay_km_per_month: float
    station_keeping_dv_m_s_month: float
    station_keeping_dv_m_s_year: float
    annual_sk_propellant_kg: float
    natural_deorbit_lifetime_yr: float
    deorbit_lifetime_capped: bool
    fcc_5yr_compliant: bool
    active_deorbit_dv_m_s: float
    active_deorbit_propellant_kg: float
    initial_debris_count: int
    active_satellites: int
    post_mission_disposal_rate: float
    launch_cadence_per_year: int
    debris_year_50_active: float
    debris_year_50_mitigated: float
    cumulative_breakups_50yr_active: float
    cumulative_breakups_50yr_mitigated: float
    kessler_growth_ratio: float
    kessler_regime: str
    trajectory: List[KesslerYearPoint]


def compute_exospheric_temp_k(f107_sfu: float, kp_index: float) -> float:
    """Jacchia-70 / NOAA empirical exospheric temperature driven by F10.7 solar flux & Kp index."""
    if f107_sfu < 70.0 or f107_sfu > 300.0:
        raise ValueError("f107_sfu must be within [70, 300] sfu")
    if kp_index < 0.0 or kp_index > 9.0:
        raise ValueError("kp_index must be within [0, 9]")
    t_solar = 379.0 + 3.24 * f107_sfu
    dt_mag = 28.0 * kp_index + 0.03 * math.exp(kp_index)
    return t_solar + dt_mag


def classify_noaa_storm(kp_index: float) -> str:
    """Map geomagnetic Kp index to official NOAA Space Weather G-scale."""
    if kp_index >= 9.0:
        return "G5_EXTREME"
    if kp_index >= 8.0:
        return "G4_SEVERE"
    if kp_index >= 7.0:
        return "G3_STRONG"
    if kp_index >= 6.0:
        return "G2_MODERATE"
    if kp_index >= 5.0:
        return "G1_MINOR"
    return "G0_QUIET"


def compute_thermospheric_density(
    altitude_km: float,
    f107_sfu: float = 145.0,
    kp_index: float = 3.0,
) -> Tuple[float, float, float]:
    """Compute thermospheric mass density (kg/m^3), effective scale height (km), and T_exo (K)."""
    if altitude_km < REENTRY_ALTITUDE_KM or altitude_km > 2000.0:
        raise ValueError("altitude_km must be within [120, 2000] km")
    t_exo = compute_exospheric_temp_k(f107_sfu, kp_index)

    h0, rho0, h_scale = THERMOSPHERE_LAYERS[0]
    for lh, lrho, lscale in THERMOSPHERE_LAYERS:
        if altitude_km >= lh:
            h0, rho0, h_scale = lh, lrho, lscale
        else:
            break

    base_rho = rho0 * math.exp(-(altitude_km - h0) / h_scale)
    alt_above_turbo = max(0.0, altitude_km - REENTRY_ALTITUDE_KM)
    thermal_exp = max(
        -4.5,
        min(3.6, (alt_above_turbo / h_scale) * (1.0 - 900.0 / t_exo) * 0.42),
    )
    kp_excess = max(0.0, kp_index - 4.0)
    storm_surge = 1.0 + 0.14 * (kp_excess ** 2)
    density = base_rho * math.exp(thermal_exp) * storm_surge
    effective_scale_km = h_scale * ((t_exo / 900.0) ** 0.45)
    return density, effective_scale_km, t_exo


def _drag_dh_dt_km_per_day(
    altitude_km: float,
    f107_sfu: float,
    kp_index: float,
    ballistic_coeff_kg_m2: float,
) -> float:
    rho, _, _ = compute_thermospheric_density(altitude_km, f107_sfu, kp_index)
    r_km = R_EARTH + altitude_km
    v_m_s = math.sqrt(GM_EARTH / r_km) * 1000.0
    r_m = r_km * 1000.0
    da_dt_m_s = -(rho * v_m_s * r_m) / ballistic_coeff_kg_m2
    return (da_dt_m_s * SECONDS_PER_DAY) / 1000.0


def compute_natural_deorbit_lifetime_yr(
    altitude_km: float,
    f107_sfu: float = 145.0,
    kp_index: float = 3.0,
    ballistic_coeff_kg_m2: float = 45.0,
    max_years: float = 100.0,
) -> Tuple[float, bool]:
    """Deterministic RK2 integration of King-Hele circular orbital decay to 120 km re-entry."""
    if ballistic_coeff_kg_m2 <= 0.0:
        raise ValueError("ballistic_coeff_kg_m2 must be positive")
    if altitude_km <= REENTRY_ALTITUDE_KM:
        return 0.0, False

    h = altitude_km
    days_elapsed = 0.0
    max_days = max_years * 365.25

    for _ in range(4000):
        if h <= REENTRY_ALTITUDE_KM:
            return days_elapsed / 365.25, False
        if days_elapsed >= max_days:
            return max_years, True
        k1 = _drag_dh_dt_km_per_day(h, f107_sfu, kp_index, ballistic_coeff_kg_m2)
        rate = abs(k1)
        if rate < 1e-12:
            return max_years, True
        dt_days = min(30.0, max(0.25, 2.0 / rate))
        if days_elapsed + dt_days > max_days:
            dt_days = max_days - days_elapsed
        h_mid = max(REENTRY_ALTITUDE_KM, h + 0.5 * k1 * dt_days)
        k2 = _drag_dh_dt_km_per_day(h_mid, f107_sfu, kp_index, ballistic_coeff_kg_m2)
        next_h = h + k2 * dt_days
        if next_h <= REENTRY_ALTITUDE_KM:
            frac = (h - REENTRY_ALTITUDE_KM) / max(1e-9, h - next_h)
            days_elapsed += dt_days * frac
            return min(max_years, days_elapsed / 365.25), False
        h = next_h
        days_elapsed += dt_days

    return min(max_years, days_elapsed / 365.25), days_elapsed >= max_days


def compute_active_deorbit_burn(
    altitude_km: float,
    wet_mass_kg: float,
    isp_s: float,
) -> Tuple[float, float]:
    """Single retrograde Hohmann burn to lower perigee to 200 km guaranteed re-entry."""
    if altitude_km <= DEORBIT_PERIGEE_TARGET_KM:
        return 0.0, 0.0
    r1 = R_EARTH + altitude_km
    r_perigee = R_EARTH + DEORBIT_PERIGEE_TARGET_KM
    a_deorbit = 0.5 * (r1 + r_perigee)
    v_circ = math.sqrt(GM_EARTH / r1)
    v_apo = math.sqrt(GM_EARTH * (2.0 / r1 - 1.0 / a_deorbit))
    dv_m_s = (v_circ - v_apo) * 1000.0
    prop_kg = wet_mass_kg * (1.0 - math.exp(-dv_m_s / (isp_s * G0_M_S2)))
    return dv_m_s, prop_kg


def simulate_solar_drag_and_kessler(
    altitude_km: float = 550.0,
    f107_sfu: float = 145.0,
    kp_index: float = 3.0,
    ballistic_coeff_kg_m2: float = 45.0,
    wet_mass_kg: float = 260.0,
    isp_s: float = 230.0,
    initial_debris_count: int = 2400,
    active_satellites: int = 72,
    post_mission_disposal_rate: float = 0.90,
    launch_cadence_per_year: int = 120,
) -> SolarDragKesslerResult:
    """Simulate Harris-Priester geomagnetic drag decay, FCC 5-yr compliance, and 50-yr Kessler cascade."""
    if altitude_km < 200.0 or altitude_km > 2000.0:
        raise ValueError("altitude_km must be within [200, 2000] km")
    if ballistic_coeff_kg_m2 < 10.0 or ballistic_coeff_kg_m2 > 500.0:
        raise ValueError("ballistic_coeff_kg_m2 must be within [10, 500] kg/m^2")
    if wet_mass_kg <= 0.0 or isp_s <= 0.0:
        raise ValueError("wet_mass_kg and isp_s must be positive")
    if initial_debris_count < 100 or initial_debris_count > 25000:
        raise ValueError("initial_debris_count must be within [100, 25000]")
    if active_satellites < 12 or active_satellites > 10000:
        raise ValueError("active_satellites must be within [12, 10000]")
    if post_mission_disposal_rate < 0.0 or post_mission_disposal_rate > 1.0:
        raise ValueError("post_mission_disposal_rate must be within [0, 1]")
    if launch_cadence_per_year < 0 or launch_cadence_per_year > 2000:
        raise ValueError("launch_cadence_per_year must be within [0, 2000]")

    rho, eff_scale_km, t_exo = compute_thermospheric_density(altitude_km, f107_sfu, kp_index)
    noaa_scale = classify_noaa_storm(kp_index)

    r_km = R_EARTH + altitude_km
    v_m_s = math.sqrt(GM_EARTH / r_km) * 1000.0
    r_m = r_km * 1000.0

    # Drag acceleration & King-Hele altitude decay
    drag_accel = (rho * v_m_s * v_m_s) / (2.0 * ballistic_coeff_kg_m2)
    da_dt_m_s = (rho * v_m_s * r_m) / ballistic_coeff_kg_m2
    decay_m_day = da_dt_m_s * SECONDS_PER_DAY
    decay_km_month = (da_dt_m_s * SECONDS_PER_MONTH) / 1000.0

    # Continuous station-keeping Delta-V budget & Tsiolkovsky propellant
    sk_dv_month = drag_accel * SECONDS_PER_MONTH
    sk_dv_year = drag_accel * SECONDS_PER_YEAR
    annual_sk_prop_kg = wet_mass_kg * (1.0 - math.exp(-sk_dv_year / (isp_s * G0_M_S2)))

    # FCC 5-Year Post-Mission Natural Ballistic De-Orbit Audit
    nat_lifetime_yr, capped = compute_natural_deorbit_lifetime_yr(
        altitude_km, f107_sfu, kp_index, ballistic_coeff_kg_m2, max_years=100.0
    )
    fcc_compliant = (not capped) and (nat_lifetime_yr <= FCC_DEORBIT_MAX_YEARS)
    deorbit_dv_m_s, deorbit_prop_kg = compute_active_deorbit_burn(altitude_km, wet_mass_kg, isp_s)

    # 50-Year Kessler Debris Cascade Coupled Shell Projection (Euler-Midpoint 4 substeps/yr)
    debris_lifetime_yr, _ = compute_natural_deorbit_lifetime_yr(
        altitude_km, f107_sfu, kp_index, ballistic_coeff_kg_m2=28.0, max_years=200.0
    )
    lambda_drag = min(0.42, 1.0 / max(1.5, debris_lifetime_yr))
    lambda_sat_drag = min(0.30, 1.0 / max(2.0, nat_lifetime_yr))

    shell_vol_km3 = 4.0 * math.pi * (r_km ** 2) * KESSLER_SHELL_THICKNESS_KM
    v_rel_km_yr = KESSLER_MEAN_REL_VELOCITY_KM_S * SECONDS_PER_YEAR
    kappa = (KESSLER_COLLISION_CROSS_SECTION_KM2 * v_rel_km_yr) / shell_vol_km3

    # Upper-shell debris rain-down flux entering the target LEO bin (ESA MASTER / NASA ORDEM baseline)
    upper_shell_raindown = initial_debris_count * 0.065 * math.exp(-abs(altitude_km - 550.0) / 420.0)
    raindown_mitigated = upper_shell_raindown * 0.48

    nd_act = float(initial_debris_count)
    nd_mit = float(initial_debris_count)
    derelict_act = 0.0
    derelict_mit = 0.0
    cum_col_act = 0.0
    cum_col_mit = 0.0

    pmd_mit = max(post_mission_disposal_rate, 0.99)
    lambda_drag_mit = max(lambda_drag * 1.18, 0.032)

    trajectory: List[KesslerYearPoint] = [
        KesslerYearPoint(
            year=0,
            debris_active_policy=round(nd_act, 1),
            debris_mitigated_fcc=round(nd_mit, 1),
            cumulative_collisions_active=0.0,
            cumulative_collisions_mitigated=0.0,
        )
    ]

    substeps = 4
    dt = 1.0 / substeps
    max_debris_cap = 250000.0

    for yr in range(1, 51):
        for _ in range(substeps):
            # Active Policy Shell Dynamics
            derelict_in_act = launch_cadence_per_year * (1.0 - post_mission_disposal_rate)
            derelict_act = max(0.0, derelict_act + dt * (derelict_in_act - lambda_sat_drag * derelict_act))
            col_rate_act = kappa * (
                0.30 * active_satellites * nd_act
                + 1.0 * derelict_act * nd_act
                + 0.12 * nd_act * nd_act
            )
            ops_debris_act = 0.45 * launch_cadence_per_year * (1.0 - post_mission_disposal_rate)
            dnd_act = (
                col_rate_act * KESSLER_FRAGMENTS_PER_BREAKUP
                + ops_debris_act
                + upper_shell_raindown
                - lambda_drag * nd_act
            )
            nd_act = min(max_debris_cap, max(50.0, nd_act + dt * dnd_act))
            cum_col_act += dt * col_rate_act

            # Mitigated FCC 99% PMD + Active CAM + Active Debris Remediation Baseline
            derelict_in_mit = launch_cadence_per_year * (1.0 - pmd_mit)
            derelict_mit = max(0.0, derelict_mit + dt * (derelict_in_mit - max(lambda_sat_drag, 0.05) * derelict_mit))
            col_rate_mit = kappa * (
                0.08 * active_satellites * nd_mit
                + 1.0 * derelict_mit * nd_mit
                + 0.07 * nd_mit * nd_mit
            )
            ops_debris_mit = 0.45 * launch_cadence_per_year * (1.0 - pmd_mit)
            dnd_mit = (
                col_rate_mit * KESSLER_FRAGMENTS_PER_BREAKUP
                + ops_debris_mit
                + raindown_mitigated
                - lambda_drag_mit * nd_mit
            )
            nd_mit = min(nd_act, max(50.0, nd_mit + dt * dnd_mit))
            cum_col_mit += dt * col_rate_mit

        trajectory.append(
            KesslerYearPoint(
                year=yr,
                debris_active_policy=round(nd_act, 1),
                debris_mitigated_fcc=round(nd_mit, 1),
                cumulative_collisions_active=round(cum_col_act, 3),
                cumulative_collisions_mitigated=round(cum_col_mit, 3),
            )
        )

    growth_ratio = nd_act / float(initial_debris_count)
    if growth_ratio <= 1.05:
        kessler_regime = "SELF_CLEANING"
    elif growth_ratio <= 1.75:
        kessler_regime = "ELEVATED_GROWTH"
    else:
        kessler_regime = "SUPERCRITICAL_CASCADE"

    return SolarDragKesslerResult(
        altitude_km=altitude_km,
        f107_sfu=f107_sfu,
        kp_index=kp_index,
        noaa_storm_scale=noaa_scale,
        ballistic_coeff_kg_m2=ballistic_coeff_kg_m2,
        wet_mass_kg=wet_mass_kg,
        isp_s=isp_s,
        exospheric_temp_k=t_exo,
        thermospheric_density_kg_m3=rho,
        effective_scale_height_km=eff_scale_km,
        drag_acceleration_m_s2=drag_accel,
        altitude_decay_m_per_day=decay_m_day,
        altitude_decay_km_per_month=decay_km_month,
        station_keeping_dv_m_s_month=sk_dv_month,
        station_keeping_dv_m_s_year=sk_dv_year,
        annual_sk_propellant_kg=annual_sk_prop_kg,
        natural_deorbit_lifetime_yr=nat_lifetime_yr,
        deorbit_lifetime_capped=capped,
        fcc_5yr_compliant=fcc_compliant,
        active_deorbit_dv_m_s=deorbit_dv_m_s,
        active_deorbit_propellant_kg=deorbit_prop_kg,
        initial_debris_count=initial_debris_count,
        active_satellites=active_satellites,
        post_mission_disposal_rate=post_mission_disposal_rate,
        launch_cadence_per_year=launch_cadence_per_year,
        debris_year_50_active=round(nd_act, 1),
        debris_year_50_mitigated=round(nd_mit, 1),
        cumulative_breakups_50yr_active=round(cum_col_act, 3),
        cumulative_breakups_50yr_mitigated=round(cum_col_mit, 3),
        kessler_growth_ratio=round(growth_ratio, 4),
        kessler_regime=kessler_regime,
        trajectory=trajectory,
    )


def solar_drag_to_dict(result: SolarDragKesslerResult) -> Dict[str, Any]:
    return asdict(result)


# --- v3.0 Ka-Band vs 1550 nm Optical Feeder-Link Budget & ITU-R P.838 Site Diversity ---


@dataclass(frozen=True)
class LinkElevationPoint:
    elevation_deg: float
    slant_range_km: float
    fspl_db: float
    rain_fade_db: float
    es_n0_margin_db: float
    ka_throughput_mbps: float
    ka_diversity_throughput_mbps: float
    optical_throughput_mbps: float


@dataclass(frozen=True)
class LinkBudgetResult:
    altitude_km: float
    elevation_deg: float
    carrier_freq_ghz: float
    rain_rate_mm_hr: float
    cloud_cover_pct: float
    bandwidth_mhz: float
    tx_eirp_dbw: float
    rx_g_over_t_db_k: float
    site_diversity_active: bool
    diversity_backup_rain_mm_hr: float
    diversity_backup_cloud_pct: float
    effective_rain_mm_hr: float
    effective_cloud_pct: float
    slant_range_km: float
    fspl_db: float
    gaseous_loss_db: float
    rain_specific_atten_db_km: float
    rain_fade_db: float
    total_rf_path_loss_db: float
    c_n0_db_hz: float
    es_n0_db: float
    eb_n0_db: float
    eb_n0_margin_db: float
    active_modcod: str
    spectral_efficiency_bps_hz: float
    ka_throughput_mbps: float
    primary_ka_throughput_mbps: float
    diversity_ka_throughput_mbps: float
    diversity_gain_mbps: float
    optical_cloud_atten_db: float
    optical_margin_db: float
    optical_throughput_mbps: float
    primary_optical_throughput_mbps: float
    diversity_optical_throughput_mbps: float
    recommended_bearer: str
    link_status: str
    elevation_curve: List[LinkElevationPoint]


def compute_slant_range_km(altitude_km: float, elevation_deg: float) -> float:
    """Exact spherical-Earth slant range from ground elevation angle [10, 90] deg."""
    if altitude_km < 200.0 or altitude_km > 2000.0:
        raise ValueError("altitude_km must be within [200, 2000] km")
    if elevation_deg < 5.0 or elevation_deg > 90.0:
        raise ValueError("elevation_deg must be within [5, 90] degrees")
    el_rad = math.radians(elevation_deg)
    sin_el = math.sin(el_rad)
    return math.sqrt((R_EARTH * sin_el) ** 2 + 2.0 * R_EARTH * altitude_km + altitude_km ** 2) - R_EARTH * sin_el


def compute_fspl_db(slant_range_km: float, carrier_freq_ghz: float) -> float:
    """Exact Friis Free-Space Path Loss: 20*log10(4*pi*d*f / c)."""
    if slant_range_km <= 0.0:
        raise ValueError("slant_range_km must be positive")
    if carrier_freq_ghz <= 0.0:
        raise ValueError("carrier_freq_ghz must be positive")
    d_m = slant_range_km * 1000.0
    f_hz = carrier_freq_ghz * 1.0e9
    return 20.0 * math.log10((4.0 * math.pi * d_m * f_hz) / C_VACUUM_M_S)


def _interpolate_itur_p838_coeffs(carrier_freq_ghz: float) -> Tuple[float, float]:
    """Interpolate ITU-R P.838-3 circular-polarization (k, alpha) across [10, 45] GHz."""
    if carrier_freq_ghz <= ITU_R_P838_TABLE[0][0]:
        return ITU_R_P838_TABLE[0][1], ITU_R_P838_TABLE[0][2]
    if carrier_freq_ghz >= ITU_R_P838_TABLE[-1][0]:
        return ITU_R_P838_TABLE[-1][1], ITU_R_P838_TABLE[-1][2]
    for i in range(len(ITU_R_P838_TABLE) - 1):
        f0, k0, a0 = ITU_R_P838_TABLE[i]
        f1, k1, a1 = ITU_R_P838_TABLE[i + 1]
        if f0 <= carrier_freq_ghz <= f1:
            t = (carrier_freq_ghz - f0) / (f1 - f0)
            # Log-linear interpolation for k, linear for alpha per ITU-R P.838 guidance
            k = math.exp(math.log(k0) + t * (math.log(k1) - math.log(k0)))
            alpha = a0 + t * (a1 - a0)
            return k, alpha
    return ITU_R_P838_TABLE[3][1], ITU_R_P838_TABLE[3][2]


def compute_itur_rain_fade_db(
    carrier_freq_ghz: float,
    elevation_deg: float,
    rain_rate_mm_hr: float,
) -> Tuple[float, float]:
    """Compute ITU-R P.838 specific rain attenuation (dB/km) and P.618 slant rain fade (dB)."""
    if rain_rate_mm_hr < 0.0 or rain_rate_mm_hr > 150.0:
        raise ValueError("rain_rate_mm_hr must be within [0, 150] mm/hr")
    k, alpha = _interpolate_itur_p838_coeffs(carrier_freq_ghz)
    if rain_rate_mm_hr <= 0.0:
        return 0.0, 0.0
    gamma_r = k * (rain_rate_mm_hr ** alpha)
    el_rad = math.radians(elevation_deg)
    sin_el = max(0.087, math.sin(el_rad))
    cos_el = math.cos(el_rad)
    l_slant = RAIN_CEILING_HEIGHT_KM / sin_el
    # Convective storm cell horizontal reduction factor (higher R -> narrower convective core)
    l_eff = l_slant / (1.0 + l_slant * cos_el * (0.035 + 0.0028 * rain_rate_mm_hr))
    return gamma_r, gamma_r * l_eff


def select_dvbs2x_modcod(es_n0_db: float) -> Tuple[str, float, float]:
    """Select highest sustainable ETSI EN 302 307-2 DVB-S2X MODCOD.
    Returns (modcod_name, spectral_efficiency_bps_hz, margin_db).
    """
    for name, req_db, eff in DVBS2X_MODCOD_TABLE:
        if es_n0_db >= req_db:
            return name, eff, es_n0_db - req_db
    min_req = DVBS2X_MODCOD_TABLE[-1][1]
    return "LINK_OUTAGE", 0.0, es_n0_db - min_req


def _evaluate_single_site_rf_and_optical(
    altitude_km: float,
    elevation_deg: float,
    carrier_freq_ghz: float,
    rain_rate_mm_hr: float,
    cloud_cover_pct: float,
    bandwidth_mhz: float,
    tx_eirp_dbw: float,
    rx_g_over_t_db_k: float,
) -> Dict[str, Any]:
    slant_km = compute_slant_range_km(altitude_km, elevation_deg)
    fspl = compute_fspl_db(slant_km, carrier_freq_ghz)
    el_rad = math.radians(elevation_deg)
    sin_el = max(0.087, math.sin(el_rad))
    gas_loss = (0.18 + 0.009 * max(0.0, carrier_freq_ghz - 10.0)) / sin_el
    gamma_r, rain_fade = compute_itur_rain_fade_db(carrier_freq_ghz, elevation_deg, rain_rate_mm_hr)
    total_loss = fspl + gas_loss + rain_fade + RF_MISC_LOSS_DB

    c_n0 = tx_eirp_dbw - total_loss + rx_g_over_t_db_k - BOLTZMANN_DBW_K_HZ
    symbol_rate_msym_s = bandwidth_mhz / (1.0 + RF_ROLLOFF_FACTOR)
    es_n0 = c_n0 - 10.0 * math.log10(symbol_rate_msym_s * 1.0e6)

    modcod, eff, margin_db = select_dvbs2x_modcod(es_n0)
    ka_mbps = symbol_rate_msym_s * eff
    eb_n0 = es_n0 - 10.0 * math.log10(eff) if eff > 0.0 else es_n0

    # Parallel 1550 nm Optical FSO Feeder Model (10 Gbps clear-sky DWDM vs cloud opacity)
    cloud_atten_db = (0.025 * (cloud_cover_pct ** 1.65)) / sin_el if cloud_cover_pct > 0.0 else 0.0
    range_penalty_db = 20.0 * math.log10(slant_km / 550.0)
    opt_margin_db = 24.0 - range_penalty_db - cloud_atten_db - 0.12 * rain_rate_mm_hr
    if opt_margin_db >= 12.0:
        opt_mbps = 10000.0
    elif opt_margin_db >= 7.0:
        opt_mbps = 5000.0
    elif opt_margin_db >= 3.0:
        opt_mbps = 2500.0
    elif opt_margin_db >= 0.0:
        opt_mbps = 1000.0
    else:
        opt_mbps = 0.0

    return {
        "slant_km": slant_km,
        "fspl": fspl,
        "gas_loss": gas_loss,
        "gamma_r": gamma_r,
        "rain_fade": rain_fade,
        "total_loss": total_loss,
        "c_n0": c_n0,
        "es_n0": es_n0,
        "eb_n0": eb_n0,
        "margin_db": margin_db,
        "modcod": modcod,
        "eff": eff,
        "ka_mbps": ka_mbps,
        "cloud_atten_db": cloud_atten_db,
        "opt_margin_db": opt_margin_db,
        "opt_mbps": opt_mbps,
    }


def compute_link_budget(
    altitude_km: float = 550.0,
    elevation_deg: float = 35.0,
    carrier_freq_ghz: float = 28.0,
    rain_rate_mm_hr: float = 25.0,
    cloud_cover_pct: float = 35.0,
    bandwidth_mhz: float = 500.0,
    tx_eirp_dbw: float = 44.0,
    rx_g_over_t_db_k: float = 24.0,
    site_diversity_active: bool = False,
    diversity_backup_rain_mm_hr: float = 1.5,
    diversity_backup_cloud_pct: float = 10.0,
) -> LinkBudgetResult:
    """Compute Ka-Band vs 1550 nm Optical Feeder-Link Budget, ITU-R P.838 rain fade & Site Diversity."""
    if altitude_km < 200.0 or altitude_km > 2000.0:
        raise ValueError("altitude_km must be within [200, 2000] km")
    if elevation_deg < 10.0 or elevation_deg > 90.0:
        raise ValueError("elevation_deg must be within [10, 90] degrees")
    if carrier_freq_ghz < 10.0 or carrier_freq_ghz > 45.0:
        raise ValueError("carrier_freq_ghz must be within [10, 45] GHz")
    if rain_rate_mm_hr < 0.0 or rain_rate_mm_hr > 80.0:
        raise ValueError("rain_rate_mm_hr must be within [0, 80] mm/hr")
    if cloud_cover_pct < 0.0 or cloud_cover_pct > 100.0:
        raise ValueError("cloud_cover_pct must be within [0, 100] %")
    if bandwidth_mhz < 50.0 or bandwidth_mhz > 2000.0:
        raise ValueError("bandwidth_mhz must be within [50, 2000] MHz")
    if diversity_backup_rain_mm_hr < 0.0 or diversity_backup_rain_mm_hr > 80.0:
        raise ValueError("diversity_backup_rain_mm_hr must be within [0, 80] mm/hr")
    if diversity_backup_cloud_pct < 0.0 or diversity_backup_cloud_pct > 100.0:
        raise ValueError("diversity_backup_cloud_pct must be within [0, 100] %")

    primary = _evaluate_single_site_rf_and_optical(
        altitude_km,
        elevation_deg,
        carrier_freq_ghz,
        rain_rate_mm_hr,
        cloud_cover_pct,
        bandwidth_mhz,
        tx_eirp_dbw,
        rx_g_over_t_db_k,
    )
    backup = _evaluate_single_site_rf_and_optical(
        altitude_km,
        elevation_deg,
        carrier_freq_ghz,
        diversity_backup_rain_mm_hr,
        diversity_backup_cloud_pct,
        bandwidth_mhz,
        tx_eirp_dbw,
        rx_g_over_t_db_k,
    )

    active = backup if site_diversity_active else primary
    eff_rain = diversity_backup_rain_mm_hr if site_diversity_active else rain_rate_mm_hr
    eff_cloud = diversity_backup_cloud_pct if site_diversity_active else cloud_cover_pct

    if active["opt_mbps"] > active["ka_mbps"] and active["opt_margin_db"] >= 3.0:
        recommended_bearer = "OPTICAL_1550NM"
    elif active["ka_mbps"] > 0.0:
        recommended_bearer = "KA_BAND_RF"
    else:
        recommended_bearer = "SITE_DIVERSITY_REQUIRED"

    if active["ka_mbps"] >= 1400.0:
        link_status = "NOMINAL_HIGH_CAPACITY"
    elif active["ka_mbps"] > 0.0:
        link_status = "DEGRADED_ACM_STEPDOWN"
    else:
        link_status = "RAIN_FADE_OUTAGE"

    curve: List[LinkElevationPoint] = []
    for el in LINK_ELEVATION_SWEEP_DEG:
        p_el = _evaluate_single_site_rf_and_optical(
            altitude_km, el, carrier_freq_ghz, rain_rate_mm_hr, cloud_cover_pct, bandwidth_mhz, tx_eirp_dbw, rx_g_over_t_db_k
        )
        b_el = _evaluate_single_site_rf_and_optical(
            altitude_km, el, carrier_freq_ghz, diversity_backup_rain_mm_hr, diversity_backup_cloud_pct, bandwidth_mhz, tx_eirp_dbw, rx_g_over_t_db_k
        )
        curve.append(
            LinkElevationPoint(
                elevation_deg=el,
                slant_range_km=round(p_el["slant_km"], 2),
                fspl_db=round(p_el["fspl"], 2),
                rain_fade_db=round(p_el["rain_fade"], 2),
                es_n0_margin_db=round(p_el["margin_db"], 2),
                ka_throughput_mbps=round(p_el["ka_mbps"], 1),
                ka_diversity_throughput_mbps=round(b_el["ka_mbps"], 1),
                optical_throughput_mbps=round(p_el["opt_mbps"], 1),
            )
        )

    return LinkBudgetResult(
        altitude_km=altitude_km,
        elevation_deg=elevation_deg,
        carrier_freq_ghz=carrier_freq_ghz,
        rain_rate_mm_hr=rain_rate_mm_hr,
        cloud_cover_pct=cloud_cover_pct,
        bandwidth_mhz=bandwidth_mhz,
        tx_eirp_dbw=tx_eirp_dbw,
        rx_g_over_t_db_k=rx_g_over_t_db_k,
        site_diversity_active=site_diversity_active,
        diversity_backup_rain_mm_hr=diversity_backup_rain_mm_hr,
        diversity_backup_cloud_pct=diversity_backup_cloud_pct,
        effective_rain_mm_hr=eff_rain,
        effective_cloud_pct=eff_cloud,
        slant_range_km=round(active["slant_km"], 2),
        fspl_db=round(active["fspl"], 2),
        gaseous_loss_db=round(active["gas_loss"], 2),
        rain_specific_atten_db_km=round(active["gamma_r"], 3),
        rain_fade_db=round(active["rain_fade"], 2),
        total_rf_path_loss_db=round(active["total_loss"], 2),
        c_n0_db_hz=round(active["c_n0"], 2),
        es_n0_db=round(active["es_n0"], 2),
        eb_n0_db=round(active["eb_n0"], 2),
        eb_n0_margin_db=round(active["margin_db"], 2),
        active_modcod=active["modcod"],
        spectral_efficiency_bps_hz=active["eff"],
        ka_throughput_mbps=round(active["ka_mbps"], 1),
        primary_ka_throughput_mbps=round(primary["ka_mbps"], 1),
        diversity_ka_throughput_mbps=round(backup["ka_mbps"], 1),
        diversity_gain_mbps=round(max(0.0, backup["ka_mbps"] - primary["ka_mbps"]), 1),
        optical_cloud_atten_db=round(active["cloud_atten_db"], 2),
        optical_margin_db=round(active["opt_margin_db"], 2),
        optical_throughput_mbps=round(active["opt_mbps"], 1),
        primary_optical_throughput_mbps=round(primary["opt_mbps"], 1),
        diversity_optical_throughput_mbps=round(backup["opt_mbps"], 1),
        recommended_bearer=recommended_bearer,
        link_status=link_status,
        elevation_curve=curve,
    )


def link_budget_to_dict(result: LinkBudgetResult) -> Dict[str, Any]:
    return asdict(result)


# --- v4.0 J2 Secular Perturbation, Optical ISL Shannon Link Budget & CCSDS CDM XML ---


@dataclass(frozen=True)
class J2SecularRates:
    altitude_km: float
    inclination_deg: float
    eccentricity: float
    semi_major_axis_km: float
    mean_motion_rad_s: float
    raan_rate_rad_s: float
    raan_rate_deg_day: float
    argp_rate_rad_s: float
    argp_rate_deg_day: float
    nodal_period_s: float
    is_sun_synchronous: bool


@dataclass(frozen=True)
class OpticalIslLinkBudget:
    range_km: float
    wavelength_nm: float
    tx_power_w: float
    tx_aperture_m: float
    rx_aperture_m: float
    bandwidth_ghz: float
    tx_gain_db: float
    rx_gain_db: float
    fspl_db: float
    pointing_loss_db: float
    optics_loss_db: float
    rx_power_dbw: float
    rx_power_dbm: float
    c_n0_db_hz: float
    snr_db: float
    shannon_throughput_gbps: float
    link_margin_db: float


def compute_j2_secular_rates(
    altitude_km: float = 550.0,
    inclination_deg: float = 53.0,
    eccentricity: float = 0.0,
) -> J2SecularRates:
    """Exact WGS84 J2 oblateness secular nodal (RAAN) and apsidal (argp) precession rates."""
    if altitude_km < 200.0 or altitude_km > 2000.0:
        raise ValueError("altitude_km must be within [200, 2000] km")
    if inclination_deg < 0.0 or inclination_deg > 180.0:
        raise ValueError("inclination_deg must be within [0, 180] degrees")
    if eccentricity < 0.0 or eccentricity >= 0.5:
        raise ValueError("eccentricity must be within [0, 0.5)")

    a = R_EARTH + altitude_km
    p = a * (1.0 - eccentricity * eccentricity)
    n = math.sqrt(GM_EARTH / (a ** 3))
    inc_rad = math.radians(inclination_deg)
    cos_i = math.cos(inc_rad)

    j2_factor = 1.5 * n * J2_EARTH * ((R_EARTH_EQUATORIAL / p) ** 2)
    raan_rate_rad_s = -j2_factor * cos_i
    argp_rate_rad_s = 0.5 * j2_factor * (5.0 * cos_i * cos_i - 1.0)

    raan_deg_day = math.degrees(raan_rate_rad_s) * SECONDS_PER_DAY
    argp_deg_day = math.degrees(argp_rate_rad_s) * SECONDS_PER_DAY

    n_bar = n + 0.5 * j2_factor * math.sqrt(1.0 - eccentricity * eccentricity) * (3.0 * cos_i * cos_i - 1.0)
    nodal_period_s = (2.0 * math.pi) / n_bar
    is_sso = abs(raan_deg_day - 0.985647) <= 0.08

    return J2SecularRates(
        altitude_km=altitude_km,
        inclination_deg=inclination_deg,
        eccentricity=eccentricity,
        semi_major_axis_km=a,
        mean_motion_rad_s=n,
        raan_rate_rad_s=raan_rate_rad_s,
        raan_rate_deg_day=round(raan_deg_day, 6),
        argp_rate_rad_s=argp_rate_rad_s,
        argp_rate_deg_day=round(argp_deg_day, 6),
        nodal_period_s=round(nodal_period_s, 4),
        is_sun_synchronous=is_sso,
    )


def compute_optical_isl_link_budget(
    range_km: float = 2200.0,
    tx_power_w: float = 2.0,
    tx_aperture_m: float = 0.135,
    rx_aperture_m: float = 0.135,
    wavelength_nm: float = 1550.0,
    bandwidth_ghz: float = 10.0,
    pointing_loss_db: float = 1.5,
    optics_efficiency: float = 0.72,
    noise_temp_k: float = 300.0,
) -> OpticalIslLinkBudget:
    """Exact Friis 1550 nm Optical Inter-Satellite Link (ISL) C/N0 and Shannon-Hartley capacity."""
    if range_km <= 0.0 or range_km > 12000.0:
        raise ValueError("range_km must be within (0, 12000] km")
    if tx_power_w <= 0.0 or tx_aperture_m <= 0.0 or rx_aperture_m <= 0.0:
        raise ValueError("tx_power_w and apertures must be positive")
    if wavelength_nm <= 0.0 or bandwidth_ghz <= 0.0:
        raise ValueError("wavelength_nm and bandwidth_ghz must be positive")
    if optics_efficiency <= 0.0 or optics_efficiency > 1.0:
        raise ValueError("optics_efficiency must be in (0, 1]")

    wl_m = wavelength_nm * 1.0e-9
    tx_gain_db = 10.0 * math.log10(((math.pi * tx_aperture_m) / wl_m) ** 2)
    rx_gain_db = 10.0 * math.log10(((math.pi * rx_aperture_m) / wl_m) ** 2)
    fspl_db = 20.0 * math.log10((4.0 * math.pi * range_km * 1000.0) / wl_m)
    optics_loss_db = -10.0 * math.log10(optics_efficiency)
    tx_power_dbw = 10.0 * math.log10(tx_power_w)

    rx_power_dbw = tx_power_dbw + tx_gain_db + rx_gain_db - fspl_db - pointing_loss_db - optics_loss_db
    rx_power_dbm = rx_power_dbw + 30.0
    rx_power_w = 10.0 ** (rx_power_dbw / 10.0)

    nu_hz = C_VACUUM_M_S / wl_m
    quantum_eff = 0.85
    n0_w_hz = (2.0 * PLANCK_H_J_S * nu_hz) / quantum_eff + BOLTZMANN_K_J_K * noise_temp_k
    c_n0_db_hz = 10.0 * math.log10(rx_power_w / n0_w_hz)
    snr_linear = rx_power_w / (n0_w_hz * bandwidth_ghz * 1.0e9)
    snr_db = 10.0 * math.log10(snr_linear)
    shannon_gbps = bandwidth_ghz * math.log2(1.0 + snr_linear)
    link_margin_db = snr_db - 6.0  # 6 dB coherent QPSK FEC lock threshold

    return OpticalIslLinkBudget(
        range_km=range_km,
        wavelength_nm=wavelength_nm,
        tx_power_w=tx_power_w,
        tx_aperture_m=tx_aperture_m,
        rx_aperture_m=rx_aperture_m,
        bandwidth_ghz=bandwidth_ghz,
        tx_gain_db=round(tx_gain_db, 3),
        rx_gain_db=round(rx_gain_db, 3),
        fspl_db=round(fspl_db, 3),
        pointing_loss_db=round(pointing_loss_db, 3),
        optics_loss_db=round(optics_loss_db, 3),
        rx_power_dbw=round(rx_power_dbw, 3),
        rx_power_dbm=round(rx_power_dbm, 3),
        c_n0_db_hz=round(c_n0_db_hz, 3),
        snr_db=round(snr_db, 3),
        shannon_throughput_gbps=round(shannon_gbps, 3),
        link_margin_db=round(link_margin_db, 3),
    )


def format_ccsds_cdm_xml(result: ConjunctionAvoidanceResult, burn_executed: bool = False) -> str:
    """Serialize CCSDS 508.0-B-1 Conjunction Data Message to standards-compliant XML."""
    cdm = result.ccsds_cdm
    active_pc = result.post_burn_pc if burn_executed else result.pre_burn_pc
    active_miss_m = (result.post_burn_miss_km if burn_executed else result.pre_burn_miss_km) * 1000.0
    active_status = result.post_burn_risk_level if burn_executed else result.pre_burn_risk_level
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<cdm id="CCSDS_CDM_VERS" version="1.0">\n'
        '  <header>\n'
        f'    <CREATION_DATE>{cdm["CREATION_DATE"]}</CREATION_DATE>\n'
        f'    <ORIGINATOR>{cdm["ORIGINATOR"]}</ORIGINATOR>\n'
        f'    <MESSAGE_ID>{cdm["MESSAGE_ID"]}</MESSAGE_ID>\n'
        '  </header>\n'
        '  <body>\n'
        '    <relativeMetadataData>\n'
        f'      <TCA>{cdm["TCA"]}</TCA>\n'
        f'      <MISS_DISTANCE units="m">{active_miss_m:.2f}</MISS_DISTANCE>\n'
        f'      <RELATIVE_SPEED units="m/s">{result.relative_velocity_km_s * 1000.0:.2f}</RELATIVE_SPEED>\n'
        f'      <COLLISION_PROBABILITY>{active_pc:.6e}</COLLISION_PROBABILITY>\n'
        f'      <COLLISION_PROBABILITY_METHOD>{cdm["COLLISION_PROBABILITY_METHOD"]}</COLLISION_PROBABILITY_METHOD>\n'
        f'      <SCREENING_VOLUME_SHAPE>{cdm["SCREENING_VOLUME_SHAPE"]}</SCREENING_VOLUME_SHAPE>\n'
        f'      <COMMENT>RISK_STATUS={active_status}; BURN_EXECUTED={str(burn_executed).upper()}</COMMENT>\n'
        '    </relativeMetadataData>\n'
        '    <segment>\n'
        '      <metadata>\n'
        '        <OBJECT>OBJECT1</OBJECT>\n'
        f'        <OBJECT_DESIGNATOR>{result.sat_id}</OBJECT_DESIGNATOR>\n'
        '        <OBJECT_TYPE>PAYLOAD</OBJECT_TYPE>\n'
        '        <MANEUVERABLE>YES</MANEUVERABLE>\n'
        '      </metadata>\n'
        '      <data>\n'
        '        <additionalParameters>\n'
        f'          <MASS units="kg">{result.wet_mass_kg:.2f}</MASS>\n'
        f'          <HBR units="m">{result.hard_body_radius_m:.2f}</HBR>\n'
        '        </additionalParameters>\n'
        '      </data>\n'
        '    </segment>\n'
        '    <segment>\n'
        '      <metadata>\n'
        '        <OBJECT>OBJECT2</OBJECT>\n'
        f'        <OBJECT_DESIGNATOR>{result.debris_id}</OBJECT_DESIGNATOR>\n'
        '        <OBJECT_TYPE>DEBRIS</OBJECT_TYPE>\n'
        '        <MANEUVERABLE>NO</MANEUVERABLE>\n'
        '      </metadata>\n'
        '    </segment>\n'
        '  </body>\n'
        '</cdm>'
    )


def j2_rates_to_dict(result: J2SecularRates) -> Dict[str, Any]:
    return asdict(result)


def optical_isl_to_dict(result: OpticalIslLinkBudget) -> Dict[str, Any]:
    return asdict(result)
