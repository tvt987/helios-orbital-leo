"""Comprehensive astrodynamics, ISL Dijkstra routing, Foster 2D / Hohmann burn,
TLE/CDM telemetry, and FastAPI endpoint test suite (>= 20 tests).
"""

from __future__ import annotations

import math

import pytest
from fastapi.testclient import TestClient

from app.astrodynamics import (
    C_VACUUM_KM_S,
    FCC_DEORBIT_MAX_YEARS,
    G0_M_S2,
    GM_EARTH,
    R_EARTH,
    assess_conjunction_and_avoidance,
    classify_noaa_storm,
    compute_active_deorbit_burn,
    compute_exospheric_temp_k,
    compute_foster_2d_pc,
    compute_fspl_db,
    compute_itur_rain_fade_db,
    compute_keplerian_metrics,
    compute_link_budget,
    compute_natural_deorbit_lifetime_yr,
    compute_slant_range_km,
    compute_thermospheric_density,
    compute_tle_checksum,
    eci_to_latlon,
    euclidean_distance,
    generate_tle_catalog,
    generate_walker_delta_constellation,
    great_circle_distance_km,
    has_unobstructed_los,
    latlon_to_eci,
    route_isl_vs_fiber,
    select_dvbs2x_modcod,
    simulate_solar_drag_and_kessler,
)
from app.main import app

client = TestClient(app)


def test_keplerian_velocity_and_period_at_550km() -> None:
    metrics = compute_keplerian_metrics(550.0)
    r = R_EARTH + 550.0
    expected_v = math.sqrt(GM_EARTH / r)
    expected_t = 2.0 * math.pi * math.sqrt((r ** 3) / GM_EARTH)
    assert metrics.semi_major_axis_km == pytest.approx(6921.0, abs=1e-6)
    assert metrics.orbital_velocity_km_s == pytest.approx(expected_v, rel=1e-9)
    assert metrics.orbital_velocity_km_s == pytest.approx(7.5890, abs=1e-3)
    assert metrics.orbital_period_s == pytest.approx(expected_t, rel=1e-9)
    assert metrics.orbital_period_min == pytest.approx(95.5, abs=0.3)
    assert metrics.revs_per_day == pytest.approx(15.07, abs=0.05)


def test_keplerian_higher_altitude_slower_velocity_longer_period() -> None:
    low = compute_keplerian_metrics(400.0)
    high = compute_keplerian_metrics(1200.0)
    assert high.orbital_velocity_km_s < low.orbital_velocity_km_s
    assert high.orbital_period_s > low.orbital_period_s
    assert high.max_isl_los_km > low.max_isl_los_km


def test_walker_delta_symmetry_and_shell_radius() -> None:
    state = generate_walker_delta_constellation(
        altitude_km=550.0, inclination_deg=53.0, total_sats=72, num_planes=6, phasing_factor=1, epoch_seconds=0.0
    )
    assert len(state.satellites) == 72
    assert state.connected_components == 1
    expected_r = R_EARTH + 550.0
    raans_by_plane = {p: set() for p in range(6)}
    for sat in state.satellites:
        r_mag = math.sqrt(sat.eci_km[0] ** 2 + sat.eci_km[1] ** 2 + sat.eci_km[2] ** 2)
        v_mag = math.sqrt(sat.velocity_km_s[0] ** 2 + sat.velocity_km_s[1] ** 2 + sat.velocity_km_s[2] ** 2)
        assert r_mag == pytest.approx(expected_r, abs=1e-5)
        assert v_mag == pytest.approx(state.keplerian.orbital_velocity_km_s, abs=1e-5)
        # Position and velocity must be orthogonal in circular orbit
        dot = sum(sat.eci_km[k] * sat.velocity_km_s[k] for k in range(3))
        assert dot == pytest.approx(0.0, abs=1e-4)
        raans_by_plane[sat.plane_index].add(round(sat.raan_deg, 6))
        assert -90.0 <= sat.lat_deg <= 90.0
        assert -180.0 <= sat.lon_deg < 180.0

    for p in range(6):
        assert raans_by_plane[p] == {round(p * 60.0, 6)}


def test_eci_latlon_roundtrip_with_earth_rotation() -> None:
    for epoch in (0.0, 1250.0, 43200.0):
        eci = latlon_to_eci(10.8231, 106.6297, altitude_km=0.0, epoch_seconds=epoch)
        lat, lon = eci_to_latlon(*eci, epoch_seconds=epoch)
        assert lat == pytest.approx(10.8231, abs=1e-6)
        assert lon == pytest.approx(106.6297, abs=1e-6)


def test_limb_line_of_sight_obstruction_detection() -> None:
    r = R_EARTH + 550.0
    a = (r, 0.0, 0.0)
    opposite = (-r, 0.0, 0.0)
    nearby = (r * math.cos(math.radians(25.0)), r * math.sin(math.radians(25.0)), 0.0)
    assert has_unobstructed_los(a, opposite) is False
    assert has_unobstructed_los(a, nearby) is True


def test_great_circle_nyc_to_tokyo_accuracy() -> None:
    d = great_circle_distance_km(40.7128, -74.0060, 35.6762, 139.6503)
    assert 10800.0 <= d <= 10900.0


def test_isl_dijkstra_beats_subsea_fiber_nyc_to_tokyo() -> None:
    res = route_isl_vs_fiber("NYC", "TYO", altitude_km=550.0, inclination_deg=53.0, total_sats=72, num_planes=6)
    assert res.leo_beats_fiber is True
    assert res.leo_rtt_ms < res.fiber_rtt_ms
    assert res.latency_savings_ms > 25.0
    assert res.speedup_pct > 20.0
    assert res.hop_count >= 2
    assert res.hops[0].link_type == "UPLINK"
    assert res.hops[-1].link_type == "DOWNLINK"
    assert sum(h.distance_km for h in res.hops) == pytest.approx(res.leo_total_path_km, abs=1e-6)
    assert 2.0 * sum(h.one_way_ms for h in res.hops) == pytest.approx(res.leo_rtt_ms, abs=1e-6)


def test_isl_dijkstra_beats_subsea_fiber_intercontinental_corridors() -> None:
    for origin, dest in [("LON", "SIN"), ("FRA", "SYD"), ("SGN", "NYC"), ("NYC", "LON")]:
        res = route_isl_vs_fiber(origin, dest)
        assert res.leo_beats_fiber is True, f"Expected LEO to beat fiber on {origin}->{dest}"
        assert res.leo_rtt_ms < res.fiber_rtt_ms
        assert res.leo_total_path_km > res.great_circle_km


def test_routing_is_deterministic_and_propagates_with_epoch() -> None:
    r1 = route_isl_vs_fiber("NYC", "TYO", epoch_seconds=120.0)
    r2 = route_isl_vs_fiber("NYC", "TYO", epoch_seconds=120.0)
    assert r1 == r2
    r3 = route_isl_vs_fiber("NYC", "TYO", epoch_seconds=900.0)
    assert r3.leo_beats_fiber is True
    assert r3.great_circle_km == pytest.approx(r1.great_circle_km, abs=1e-6)


def test_foster_2d_pc_monotonicity_and_bounds() -> None:
    pc_close = compute_foster_2d_pc(20.0, 20.0, 15.0, 45.0, 120.0)
    pc_mid = compute_foster_2d_pc(80.0, 80.0, 15.0, 45.0, 120.0)
    pc_far = compute_foster_2d_pc(1500.0, 1500.0, 15.0, 45.0, 120.0)
    assert 0.0 <= pc_far < pc_mid < pc_close <= 1.0

    pc_small_hbr = compute_foster_2d_pc(60.0, 60.0, 5.0, 45.0, 120.0)
    pc_large_hbr = compute_foster_2d_pc(60.0, 60.0, 25.0, 45.0, 120.0)
    assert pc_large_hbr > pc_small_hbr


def test_conjunction_red_threshold_and_hohmann_vis_viva_math() -> None:
    res = assess_conjunction_and_avoidance(
        sat_id="HEL-01-03",
        debris_id="COSMOS-1408-DEB-01",
        altitude_km=550.0,
        miss_radial_m=60.0,
        miss_intrack_m=60.0,
        hard_body_radius_m=15.0,
        sigma_radial_m=45.0,
        sigma_intrack_m=120.0,
        delta_altitude_km=2.5,
        lead_orbits=0.5,
        wet_mass_kg=260.0,
        isp_s=230.0,
    )
    assert res.pre_burn_risk_level == "RED"
    assert res.pre_burn_pc >= 1.0e-4

    # Independent Vis-Viva verification
    r1 = R_EARTH + 550.0
    r2 = r1 + 2.5
    at = 0.5 * (r1 + r2)
    v1 = math.sqrt(GM_EARTH / r1)
    vp = math.sqrt(GM_EARTH * (2.0 / r1 - 1.0 / at))
    va = math.sqrt(GM_EARTH * (2.0 / r2 - 1.0 / at))
    v2 = math.sqrt(GM_EARTH / r2)
    assert res.delta_v1_m_s == pytest.approx((vp - v1) * 1000.0, rel=1e-9)
    assert res.delta_v2_m_s == pytest.approx((v2 - va) * 1000.0, rel=1e-9)
    assert res.total_delta_v_m_s == pytest.approx(res.delta_v1_m_s + res.delta_v2_m_s, rel=1e-9)

    # Post-burn orbit must clear conjunction to NOMINAL
    assert res.post_burn_miss_km > 5.0
    assert res.post_burn_pc < 1.0e-7
    assert res.post_burn_risk_level == "NOMINAL"
    assert res.post_burn_altitude_km == pytest.approx(552.5, abs=1e-6)


def test_tsiolkovsky_propellant_equation_and_isp_scaling() -> None:
    chem = assess_conjunction_and_avoidance(delta_altitude_km=3.0, wet_mass_kg=300.0, isp_s=220.0)
    hall = assess_conjunction_and_avoidance(delta_altitude_km=3.0, wet_mass_kg=300.0, isp_s=1600.0)

    expected_chem_kg = 300.0 * (1.0 - math.exp(-chem.total_delta_v_m_s / (220.0 * G0_M_S2)))
    assert chem.propellant_mass_kg == pytest.approx(expected_chem_kg, rel=1e-9)
    assert chem.propellant_mass_g == pytest.approx(expected_chem_kg * 1000.0, rel=1e-9)
    # Higher specific impulse Hall thruster uses dramatically less propellant for same delta-V
    assert hall.propellant_mass_kg < chem.propellant_mass_kg / 5.0


def test_maneuvered_satellite_physically_raises_orbit() -> None:
    nominal = generate_walker_delta_constellation(altitude_km=550.0)
    raised = generate_walker_delta_constellation(
        altitude_km=550.0, maneuvered_sat_id="HEL-01-03", maneuver_delta_alt_km=3.5
    )
    s_nom = next(s for s in nominal.satellites if s.sat_id == "HEL-01-03")
    s_rai = next(s for s in raised.satellites if s.sat_id == "HEL-01-03")
    assert s_nom.is_maneuvered is False
    assert s_rai.is_maneuvered is True
    assert s_rai.altitude_km == pytest.approx(553.5, abs=1e-6)
    r_nom = euclidean_distance(s_nom.eci_km, (0.0, 0.0, 0.0))
    r_rai = euclidean_distance(s_rai.eci_km, (0.0, 0.0, 0.0))
    assert r_rai - r_nom == pytest.approx(3.5, abs=1e-5)


def test_norad_tle_catalog_length_and_mod10_checksum() -> None:
    state = generate_walker_delta_constellation(total_sats=36, num_planes=6)
    catalog = generate_tle_catalog(state)
    assert len(catalog) == 36
    for entry in catalog:
        assert len(entry["line1"]) == 69
        assert len(entry["line2"]) == 69
        assert entry["line1"].startswith("1 ")
        assert entry["line2"].startswith("2 ")
        assert int(entry["line1"][-1]) == compute_tle_checksum(entry["line1"][:68])
        assert int(entry["line2"][-1]) == compute_tle_checksum(entry["line2"][:68])


def test_ccsds_cdm_structure_integrity() -> None:
    res = assess_conjunction_and_avoidance()
    cdm = res.ccsds_cdm
    assert cdm["CCSDS_CDM_VERS"] == "1.0"
    assert cdm["COLLISION_PROBABILITY_METHOD"] == "FOSTER-1992-2D-BPLANE"
    assert cdm["OBJECT1"]["OBJECT_TYPE"] == "PAYLOAD"
    assert cdm["OBJECT2"]["OBJECT_TYPE"] == "DEBRIS"
    assert cdm["MITIGATION_PLAN"]["POST_BURN_STATUS"] == "NOMINAL"


def test_api_health_endpoint() -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "NOMINAL"
    assert body["constants"]["gm_earth_km3_s2"] == pytest.approx(GM_EARTH)
    assert body["ground_stations"] == 7


def test_api_constellation_state_endpoint() -> None:
    resp = client.get("/api/v1/constellation/state?altitude_km=550&inclination_deg=53&total_sats=72&num_planes=6")
    assert resp.status_code == 200
    body = resp.json()
    assert body["total_sats"] == 72
    assert len(body["satellites"]) == 72
    assert body["connected_components"] == 1
    assert len(body["debris"]) == 12
    assert body["keplerian"]["orbital_velocity_km_s"] == pytest.approx(7.5890, abs=1e-3)


def test_api_routing_isl_vs_fiber_endpoint() -> None:
    resp = client.post(
        "/api/v1/routing/isl-vs-fiber",
        json={"origin_id": "NYC", "destination_id": "TYO", "altitude_km": 550.0, "total_sats": 72, "num_planes": 6},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["leo_beats_fiber"] is True
    assert body["leo_rtt_ms"] < body["fiber_rtt_ms"]
    assert body["origin"]["id"] == "NYC"
    assert body["destination"]["id"] == "TYO"


def test_api_conjunction_avoidance_endpoint() -> None:
    resp = client.post(
        "/api/v1/conjunction/avoidance-burn",
        json={
            "sat_id": "HEL-02-05",
            "debris_id": "FENGYUN-1C-DEB-07",
            "altitude_km": 550.0,
            "miss_radial_m": 45.0,
            "miss_intrack_m": 55.0,
            "delta_altitude_km": 3.0,
            "lead_orbits": 0.5,
            "wet_mass_kg": 260.0,
            "isp_s": 230.0,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["pre_burn_risk_level"] == "RED"
    assert body["post_burn_risk_level"] == "NOMINAL"
    assert body["total_delta_v_m_s"] > 1.0
    assert body["propellant_mass_g"] > 100.0
    assert body["ccsds_cdm"]["OBJECT1"]["OBJECT_DESIGNATOR"] == "HEL-02-05"


def test_api_ephemeris_tle_endpoint() -> None:
    resp = client.get("/api/v1/ephemeris/tle?total_sats=24&num_planes=4")
    assert resp.status_code == 200
    body = resp.json()
    assert body["count"] == 24
    assert len(body["catalog"]) == 24
    assert len(body["catalog"][0]["line1"]) == 69


def test_api_validation_errors_handled_cleanly() -> None:
    # Unknown station
    bad_station = client.post("/api/v1/routing/isl-vs-fiber", json={"origin_id": "XXX", "destination_id": "TYO"})
    assert bad_station.status_code == 400

    # Same origin & destination
    same_station = client.post("/api/v1/routing/isl-vs-fiber", json={"origin_id": "NYC", "destination_id": "NYC"})
    assert same_station.status_code == 400

    # Non-divisible Walker-Delta shell
    bad_shell = client.get("/api/v1/constellation/state?total_sats=70&num_planes=6")
    assert bad_shell.status_code == 400

    # Out-of-range altitude
    bad_alt = client.get("/api/v1/constellation/state?altitude_km=5000")
    assert bad_alt.status_code == 422


def test_vacuum_speed_of_light_ratio_explains_leo_advantage() -> None:
    # Verify fiber propagation speed is strictly slower than vacuum c by refractive index 1.47
    res = route_isl_vs_fiber("FRA", "SYD")
    assert res.fiber_speed_km_s == pytest.approx(C_VACUUM_KM_S / 1.47, rel=1e-9)
    assert res.subsea_fiber_km == pytest.approx(res.great_circle_km * 1.25, rel=1e-9)
    assert res.leo_beats_fiber is True


# --- v2.0 Geomagnetic Solar Storm Drag, FCC 5-Year De-Orbit & Kessler Cascade Suite ---


def test_exospheric_temperature_and_noaa_g_scale_classification() -> None:
    t_quiet = compute_exospheric_temp_k(75.0, 1.0)
    t_nominal = compute_exospheric_temp_k(145.0, 3.0)
    t_extreme = compute_exospheric_temp_k(290.0, 9.0)
    assert 600.0 < t_quiet < t_nominal < t_extreme < 2000.0
    assert t_nominal == pytest.approx(933.402566, rel=1e-5)
    assert classify_noaa_storm(2.0) == "G0_QUIET"
    assert classify_noaa_storm(5.0) == "G1_MINOR"
    assert classify_noaa_storm(6.2) == "G2_MODERATE"
    assert classify_noaa_storm(7.0) == "G3_STRONG"
    assert classify_noaa_storm(8.4) == "G4_SEVERE"
    assert classify_noaa_storm(9.0) == "G5_EXTREME"


def test_thermospheric_density_monotonic_in_altitude_f107_and_kp() -> None:
    rho_400, _, _ = compute_thermospheric_density(400.0, 145.0, 3.0)
    rho_550, _, _ = compute_thermospheric_density(550.0, 145.0, 3.0)
    rho_800, _, _ = compute_thermospheric_density(800.0, 145.0, 3.0)
    assert rho_400 > rho_550 > rho_800 > 0.0

    rho_quiet, _, _ = compute_thermospheric_density(550.0, 75.0, 1.0)
    rho_storm, _, _ = compute_thermospheric_density(550.0, 290.0, 9.0)
    # G5 extreme geomagnetic storm expands thermosphere by > 10x relative to moderate reference
    assert rho_storm > rho_550 * 10.0
    assert rho_550 > rho_quiet * 2.0


def test_king_hele_drag_decay_scales_inversely_with_ballistic_coefficient() -> None:
    light_panel = simulate_solar_drag_and_kessler(altitude_km=550.0, f107_sfu=145.0, kp_index=3.0, ballistic_coeff_kg_m2=45.0)
    dense_bus = simulate_solar_drag_and_kessler(altitude_km=550.0, f107_sfu=145.0, kp_index=3.0, ballistic_coeff_kg_m2=90.0)
    assert light_panel.altitude_decay_km_per_month == pytest.approx(2.0 * dense_bus.altitude_decay_km_per_month, rel=1e-9)
    assert light_panel.station_keeping_dv_m_s_year == pytest.approx(2.0 * dense_bus.station_keeping_dv_m_s_year, rel=1e-9)


def test_g5_extreme_solar_storm_surges_decay_and_station_keeping_dv() -> None:
    nominal = simulate_solar_drag_and_kessler(altitude_km=550.0, f107_sfu=145.0, kp_index=3.0)
    g5 = simulate_solar_drag_and_kessler(altitude_km=550.0, f107_sfu=290.0, kp_index=9.0)
    assert g5.noaa_storm_scale == "G5_EXTREME"
    assert g5.altitude_decay_km_per_month > nominal.altitude_decay_km_per_month * 10.0
    assert g5.station_keeping_dv_m_s_year > 80.0
    assert g5.natural_deorbit_lifetime_yr < 1.0
    assert g5.fcc_5yr_compliant is True


def test_fcc_5year_deorbit_compliance_rule_across_leo_shells() -> None:
    low_shell = simulate_solar_drag_and_kessler(altitude_km=450.0, f107_sfu=145.0, kp_index=3.0, ballistic_coeff_kg_m2=45.0)
    nominal_550 = simulate_solar_drag_and_kessler(altitude_km=550.0, f107_sfu=145.0, kp_index=3.0, ballistic_coeff_kg_m2=45.0)
    solar_min_550 = simulate_solar_drag_and_kessler(altitude_km=550.0, f107_sfu=75.0, kp_index=1.0, ballistic_coeff_kg_m2=45.0)
    high_shell = simulate_solar_drag_and_kessler(altitude_km=800.0, f107_sfu=145.0, kp_index=3.0, ballistic_coeff_kg_m2=45.0)

    assert low_shell.fcc_5yr_compliant is True
    assert low_shell.natural_deorbit_lifetime_yr <= FCC_DEORBIT_MAX_YEARS
    assert nominal_550.fcc_5yr_compliant is True
    assert nominal_550.natural_deorbit_lifetime_yr == pytest.approx(4.807, abs=0.05)
    # Solar minimum suppresses thermospheric density so uncontrolled 550 km exceeds 5-year FCC cap
    assert solar_min_550.fcc_5yr_compliant is False
    assert solar_min_550.natural_deorbit_lifetime_yr > FCC_DEORBIT_MAX_YEARS
    assert high_shell.fcc_5yr_compliant is False
    assert high_shell.natural_deorbit_lifetime_yr > 50.0


def test_active_deorbit_perigee_lowering_dv_and_tsiolkovsky_propellant() -> None:
    dv_550, prop_550 = compute_active_deorbit_burn(550.0, wet_mass_kg=260.0, isp_s=230.0)
    dv_850, prop_850 = compute_active_deorbit_burn(850.0, wet_mass_kg=260.0, isp_s=230.0)
    dv_200, prop_200 = compute_active_deorbit_burn(200.0, wet_mass_kg=260.0, isp_s=230.0)
    assert dv_200 == 0.0 and prop_200 == 0.0
    assert 95.0 < dv_550 < 105.0
    assert dv_850 > dv_550
    expected_prop = 260.0 * (1.0 - math.exp(-dv_550 / (230.0 * G0_M_S2)))
    assert prop_550 == pytest.approx(expected_prop, rel=1e-9)
    assert prop_850 > prop_550


def test_station_keeping_propellant_hall_ion_vs_chemical_efficiency() -> None:
    chem = simulate_solar_drag_and_kessler(altitude_km=500.0, f107_sfu=210.0, kp_index=7.0, wet_mass_kg=260.0, isp_s=230.0)
    hall = simulate_solar_drag_and_kessler(altitude_km=500.0, f107_sfu=210.0, kp_index=7.0, wet_mass_kg=260.0, isp_s=1600.0)
    assert chem.station_keeping_dv_m_s_year == pytest.approx(hall.station_keeping_dv_m_s_year, rel=1e-9)
    assert hall.annual_sk_propellant_kg < chem.annual_sk_propellant_kg / 5.0


def test_kessler_50yr_cascade_self_cleaning_vs_supercritical_regime() -> None:
    clean = simulate_solar_drag_and_kessler(
        altitude_km=550.0, f107_sfu=145.0, kp_index=3.0, post_mission_disposal_rate=0.90, launch_cadence_per_year=120
    )
    elevated = simulate_solar_drag_and_kessler(
        altitude_km=700.0, f107_sfu=145.0, kp_index=3.0, post_mission_disposal_rate=0.90, launch_cadence_per_year=120
    )
    cascade = simulate_solar_drag_and_kessler(
        altitude_km=850.0, f107_sfu=110.0, kp_index=2.0, post_mission_disposal_rate=0.60, launch_cadence_per_year=240
    )

    assert len(clean.trajectory) == 51
    assert clean.trajectory[0].year == 0
    assert clean.trajectory[-1].year == 50
    assert clean.kessler_regime == "SELF_CLEANING"
    assert clean.debris_year_50_active < clean.initial_debris_count
    assert elevated.kessler_regime == "ELEVATED_GROWTH"
    assert cascade.kessler_regime == "SUPERCRITICAL_CASCADE"
    assert cascade.debris_year_50_active > cascade.initial_debris_count * 5.0


def test_kessler_mitigated_fcc_99_trajectory_dominates_unmitigated_policy() -> None:
    res = simulate_solar_drag_and_kessler(
        altitude_km=800.0, f107_sfu=120.0, kp_index=2.0, post_mission_disposal_rate=0.65, launch_cadence_per_year=200
    )
    assert res.debris_year_50_mitigated < res.debris_year_50_active
    assert res.cumulative_breakups_50yr_mitigated < res.cumulative_breakups_50yr_active
    for pt in res.trajectory:
        assert pt.debris_mitigated_fcc <= pt.debris_active_policy


def test_natural_deorbit_integrator_reentry_and_cap_edges() -> None:
    zero_yr, capped_low = compute_natural_deorbit_lifetime_yr(120.0, 145.0, 3.0, 45.0)
    assert zero_yr == 0.0
    assert capped_low is False

    high_yr, capped_high = compute_natural_deorbit_lifetime_yr(1400.0, 75.0, 1.0, 120.0, max_years=100.0)
    assert high_yr == pytest.approx(100.0, abs=1e-6)
    assert capped_high is True


def test_solar_drag_python_typescript_parity_anchor() -> None:
    # Verified cross-language deterministic anchor values (Python 3.12 <-> TypeScript)
    res = simulate_solar_drag_and_kessler(
        altitude_km=550.0,
        f107_sfu=145.0,
        kp_index=3.0,
        ballistic_coeff_kg_m2=45.0,
        wet_mass_kg=260.0,
        isp_s=230.0,
        initial_debris_count=2400,
        active_satellites=72,
        post_mission_disposal_rate=0.90,
        launch_cadence_per_year=120,
    )
    assert res.exospheric_temp_k == pytest.approx(933.402566, rel=1e-5)
    assert res.thermospheric_density_kg_m3 == pytest.approx(3.516035e-13, rel=1e-5)
    assert res.altitude_decay_km_per_month == pytest.approx(1.0792, rel=1e-3)
    assert res.station_keeping_dv_m_s_year == pytest.approx(7.100, rel=1e-3)
    assert res.natural_deorbit_lifetime_yr == pytest.approx(4.807, rel=1e-3)
    assert res.active_deorbit_dv_m_s == pytest.approx(99.08, rel=1e-3)
    assert res.debris_year_50_active == pytest.approx(485.6, abs=0.5)
    assert res.debris_year_50_mitigated == pytest.approx(191.4, abs=0.5)


def test_api_solar_drag_nominal_and_storm_endpoints() -> None:
    resp_nom = client.post(
        "/api/v1/environment/solar-drag",
        json={
            "altitude_km": 550.0,
            "f107_sfu": 145.0,
            "kp_index": 3.0,
            "ballistic_coeff_kg_m2": 45.0,
            "wet_mass_kg": 260.0,
            "isp_s": 230.0,
            "initial_debris_count": 2400,
            "active_satellites": 72,
            "post_mission_disposal_rate": 0.90,
            "launch_cadence_per_year": 120,
        },
    )
    assert resp_nom.status_code == 200
    body = resp_nom.json()
    assert body["noaa_storm_scale"] == "G0_QUIET"
    assert body["fcc_5yr_compliant"] is True
    assert body["kessler_regime"] == "SELF_CLEANING"
    assert len(body["trajectory"]) == 51

    resp_g5 = client.post(
        "/api/v1/environment/solar-drag",
        json={
            "altitude_km": 550.0,
            "f107_sfu": 290.0,
            "kp_index": 9.0,
            "ballistic_coeff_kg_m2": 45.0,
        },
    )
    assert resp_g5.status_code == 200
    g5_body = resp_g5.json()
    assert g5_body["noaa_storm_scale"] == "G5_EXTREME"
    assert g5_body["altitude_decay_km_per_month"] > body["altitude_decay_km_per_month"] * 10.0


def test_api_solar_drag_kessler_cascade_and_validation_errors() -> None:
    resp_cas = client.post(
        "/api/v1/environment/solar-drag",
        json={
            "altitude_km": 900.0,
            "f107_sfu": 100.0,
            "kp_index": 2.0,
            "post_mission_disposal_rate": 0.55,
            "launch_cadence_per_year": 260,
        },
    )
    assert resp_cas.status_code == 200
    cas_body = resp_cas.json()
    assert cas_body["fcc_5yr_compliant"] is False
    assert cas_body["kessler_regime"] == "SUPERCRITICAL_CASCADE"
    assert cas_body["debris_year_50_active"] > cas_body["debris_year_50_mitigated"]

    # Validation boundaries
    bad_f107 = client.post("/api/v1/environment/solar-drag", json={"f107_sfu": 450.0})
    assert bad_f107.status_code == 422
    bad_kp = client.post("/api/v1/environment/solar-drag", json={"kp_index": 12.0})
    assert bad_kp.status_code == 422
    bad_pmd = client.post("/api/v1/environment/solar-drag", json={"post_mission_disposal_rate": 1.5})
    assert bad_pmd.status_code == 422


def test_api_health_v3_version_reported() -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["version"] == "3.0.0"


# --- v3.0 Ka-Band vs 1550 nm Optical Feeder-Link Budget & ITU-R Site Diversity Suite ---


def test_slant_range_exact_at_zenith_and_monotonic_with_elevation() -> None:
    d_90 = compute_slant_range_km(550.0, 90.0)
    d_45 = compute_slant_range_km(550.0, 45.0)
    d_35 = compute_slant_range_km(550.0, 35.0)
    d_10 = compute_slant_range_km(550.0, 10.0)
    assert d_90 == pytest.approx(550.0, abs=1e-6)
    assert d_10 > d_35 > d_45 > d_90
    assert d_35 == pytest.approx(891.53, abs=0.05)
    assert d_10 == pytest.approx(1815.08, abs=0.05)


def test_friis_fspl_monotonic_in_distance_and_frequency() -> None:
    fspl_ku = compute_fspl_db(891.53, 14.0)
    fspl_ka = compute_fspl_db(891.53, 28.0)
    fspl_qv = compute_fspl_db(891.53, 40.0)
    # Doubling frequency from 14 GHz to 28 GHz adds exactly 20*log10(2) = 6.0206 dB
    assert fspl_ka - fspl_ku == pytest.approx(6.0206, abs=1e-3)
    assert fspl_qv > fspl_ka > fspl_ku

    fspl_near = compute_fspl_db(550.0, 28.0)
    fspl_far = compute_fspl_db(1815.08, 28.0)
    assert fspl_far > fspl_near
    assert fspl_near == pytest.approx(176.20, abs=0.02)


def test_itur_p838_rain_fade_zero_clear_sky_and_surges_in_monsoon() -> None:
    g0, f0 = compute_itur_rain_fade_db(28.0, 35.0, 0.0)
    assert g0 == 0.0 and f0 == 0.0

    g12, f12 = compute_itur_rain_fade_db(28.0, 35.0, 12.0)
    g25, f25 = compute_itur_rain_fade_db(28.0, 35.0, 25.0)
    g65, f65 = compute_itur_rain_fade_db(28.0, 35.0, 65.0)
    assert 0.0 < g12 < g25 < g65
    assert 0.0 < f12 < f25 < f65
    assert f65 > 30.0


def test_itur_rain_fade_increases_at_higher_frequency_and_lower_elevation() -> None:
    _, fade_14 = compute_itur_rain_fade_db(14.0, 35.0, 30.0)
    _, fade_28 = compute_itur_rain_fade_db(28.0, 35.0, 30.0)
    _, fade_40 = compute_itur_rain_fade_db(40.0, 35.0, 30.0)
    assert fade_40 > fade_28 > fade_14

    _, fade_high_el = compute_itur_rain_fade_db(28.0, 75.0, 30.0)
    _, fade_low_el = compute_itur_rain_fade_db(28.0, 15.0, 30.0)
    assert fade_low_el > fade_high_el


def test_dvbs2x_acm_modcod_ladder_stepdown_and_outage() -> None:
    m_hi, eff_hi, mgn_hi = select_dvbs2x_modcod(24.0)
    assert m_hi == "256APSK 3/4" and eff_hi == 5.90 and mgn_hi == pytest.approx(4.4, abs=1e-6)

    m_mid, eff_mid, _ = select_dvbs2x_modcod(11.0)
    assert m_mid == "16APSK 3/4" and eff_mid == 2.96

    m_low, eff_low, _ = select_dvbs2x_modcod(-1.5)
    assert m_low == "QPSK 1/4 VL-SNR" and eff_low == 0.49

    m_out, eff_out, mgn_out = select_dvbs2x_modcod(-6.0)
    assert m_out == "LINK_OUTAGE" and eff_out == 0.0 and mgn_out < 0.0


def test_clear_sky_favors_1550nm_optical_while_cloudy_rain_favors_ka_band() -> None:
    clear = compute_link_budget(elevation_deg=35.0, rain_rate_mm_hr=0.0, cloud_cover_pct=5.0)
    assert clear.recommended_bearer == "OPTICAL_1550NM"
    assert clear.optical_throughput_mbps == pytest.approx(10000.0)
    assert clear.ka_throughput_mbps > 2500.0

    cloudy_rain = compute_link_budget(elevation_deg=35.0, rain_rate_mm_hr=12.0, cloud_cover_pct=55.0)
    assert cloudy_rain.optical_throughput_mbps == 0.0
    assert cloudy_rain.ka_throughput_mbps > 1400.0
    assert cloudy_rain.recommended_bearer == "KA_BAND_RF"


def test_tropical_monsoon_triggers_rain_outage_and_site_diversity_restores_gbps() -> None:
    monsoon = compute_link_budget(
        altitude_km=550.0,
        elevation_deg=35.0,
        carrier_freq_ghz=28.0,
        rain_rate_mm_hr=65.0,
        cloud_cover_pct=92.0,
        site_diversity_active=False,
    )
    assert monsoon.active_modcod == "LINK_OUTAGE"
    assert monsoon.ka_throughput_mbps == 0.0
    assert monsoon.link_status == "RAIN_FADE_OUTAGE"
    assert monsoon.recommended_bearer == "SITE_DIVERSITY_REQUIRED"
    assert monsoon.diversity_ka_throughput_mbps > 1400.0
    assert monsoon.diversity_gain_mbps > 1400.0

    restored = compute_link_budget(
        altitude_km=550.0,
        elevation_deg=35.0,
        carrier_freq_ghz=28.0,
        rain_rate_mm_hr=65.0,
        cloud_cover_pct=92.0,
        site_diversity_active=True,
    )
    assert restored.site_diversity_active is True
    assert restored.ka_throughput_mbps > 1400.0
    assert restored.optical_throughput_mbps == pytest.approx(10000.0)
    assert restored.link_status == "NOMINAL_HIGH_CAPACITY"


def test_link_budget_elevation_curve_monotonicity_and_length() -> None:
    res = compute_link_budget(elevation_deg=35.0, rain_rate_mm_hr=25.0, cloud_cover_pct=35.0)
    assert len(res.elevation_curve) == 11
    assert res.elevation_curve[0].elevation_deg == 10.0
    assert res.elevation_curve[-1].elevation_deg == 90.0
    # Slant range & FSPL strictly decrease from 10 deg horizon to 90 deg zenith
    for i in range(len(res.elevation_curve) - 1):
        assert res.elevation_curve[i].slant_range_km > res.elevation_curve[i + 1].slant_range_km
        assert res.elevation_curve[i].fspl_db > res.elevation_curve[i + 1].fspl_db
        assert res.elevation_curve[i].ka_diversity_throughput_mbps >= res.elevation_curve[i].ka_throughput_mbps


def test_link_budget_bandwidth_and_eirp_scaling() -> None:
    bw_250 = compute_link_budget(bandwidth_mhz=250.0, rain_rate_mm_hr=0.0)
    bw_1000 = compute_link_budget(bandwidth_mhz=1000.0, rain_rate_mm_hr=0.0)
    assert bw_1000.ka_throughput_mbps > bw_250.ka_throughput_mbps * 2.5

    low_eirp = compute_link_budget(tx_eirp_dbw=34.0, rain_rate_mm_hr=15.0)
    hi_eirp = compute_link_budget(tx_eirp_dbw=54.0, rain_rate_mm_hr=15.0)
    assert hi_eirp.c_n0_db_hz == pytest.approx(low_eirp.c_n0_db_hz + 20.0, abs=0.02)
    assert hi_eirp.ka_throughput_mbps > low_eirp.ka_throughput_mbps


def test_link_budget_python_typescript_parity_anchor() -> None:
    res = compute_link_budget(
        altitude_km=550.0,
        elevation_deg=35.0,
        carrier_freq_ghz=28.0,
        rain_rate_mm_hr=25.0,
        cloud_cover_pct=35.0,
        bandwidth_mhz=500.0,
        tx_eirp_dbw=44.0,
        rx_g_over_t_db_k=24.0,
        site_diversity_active=False,
    )
    assert res.slant_range_km == pytest.approx(891.53, abs=0.01)
    assert res.fspl_db == pytest.approx(180.39, abs=0.01)
    assert res.rain_fade_db == pytest.approx(19.90, abs=0.02)
    assert res.c_n0_db_hz == pytest.approx(93.71, abs=0.02)
    assert res.es_n0_db == pytest.approx(7.13, abs=0.02)
    assert res.eb_n0_margin_db == pytest.approx(1.63, abs=0.02)
    assert res.active_modcod == "8PSK 3/5"
    assert res.ka_throughput_mbps == pytest.approx(809.1, abs=0.2)
    assert res.diversity_ka_throughput_mbps == pytest.approx(2681.8, abs=0.2)


def test_link_budget_invalid_inputs_raise_value_error() -> None:
    with pytest.raises(ValueError):
        compute_link_budget(elevation_deg=4.0)
    with pytest.raises(ValueError):
        compute_link_budget(rain_rate_mm_hr=95.0)
    with pytest.raises(ValueError):
        compute_link_budget(carrier_freq_ghz=60.0)
    with pytest.raises(ValueError):
        compute_link_budget(cloud_cover_pct=120.0)


def test_api_link_budget_nominal_endpoint() -> None:
    resp = client.post(
        "/api/v1/link/budget",
        json={
            "altitude_km": 550.0,
            "elevation_deg": 35.0,
            "carrier_freq_ghz": 28.0,
            "rain_rate_mm_hr": 25.0,
            "cloud_cover_pct": 35.0,
            "site_diversity_active": False,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["active_modcod"] == "8PSK 3/5"
    assert body["ka_throughput_mbps"] == pytest.approx(809.1, abs=0.2)
    assert body["recommended_bearer"] == "KA_BAND_RF"
    assert len(body["elevation_curve"]) == 11


def test_api_link_budget_monsoon_site_diversity_handover_endpoint() -> None:
    resp_out = client.post(
        "/api/v1/link/budget",
        json={"elevation_deg": 35.0, "rain_rate_mm_hr": 65.0, "cloud_cover_pct": 92.0, "site_diversity_active": False},
    )
    assert resp_out.status_code == 200
    assert resp_out.json()["link_status"] == "RAIN_FADE_OUTAGE"
    assert resp_out.json()["ka_throughput_mbps"] == 0.0

    resp_div = client.post(
        "/api/v1/link/budget",
        json={"elevation_deg": 35.0, "rain_rate_mm_hr": 65.0, "cloud_cover_pct": 92.0, "site_diversity_active": True},
    )
    assert resp_div.status_code == 200
    assert resp_div.json()["link_status"] == "NOMINAL_HIGH_CAPACITY"
    assert resp_div.json()["ka_throughput_mbps"] > 1400.0


def test_api_link_budget_validation_errors() -> None:
    bad_el = client.post("/api/v1/link/budget", json={"elevation_deg": 3.0})
    assert bad_el.status_code == 422
    bad_rain = client.post("/api/v1/link/budget", json={"rain_rate_mm_hr": 120.0})
    assert bad_rain.status_code == 422
    bad_freq = client.post("/api/v1/link/budget", json={"carrier_freq_ghz": 5.0})
    assert bad_freq.status_code == 422


def test_optical_cloud_attenuation_vs_clear_sky_at_low_elevation() -> None:
    low_clear = compute_link_budget(elevation_deg=10.0, rain_rate_mm_hr=0.0, cloud_cover_pct=5.0)
    low_overcast = compute_link_budget(elevation_deg=10.0, rain_rate_mm_hr=0.0, cloud_cover_pct=85.0)
    assert low_clear.optical_throughput_mbps >= 5000.0
    assert low_overcast.optical_throughput_mbps == 0.0
    assert low_overcast.optical_cloud_atten_db > 50.0


def test_ku_vs_ka_rain_fade_resilience_tradeoff() -> None:
    ku = compute_link_budget(carrier_freq_ghz=14.0, elevation_deg=35.0, rain_rate_mm_hr=45.0)
    ka = compute_link_budget(carrier_freq_ghz=28.0, elevation_deg=35.0, rain_rate_mm_hr=45.0)
    # 14 GHz Ku-band experiences far lower rain attenuation than 28 GHz Ka-band in heavy rain
    assert ku.rain_fade_db < ka.rain_fade_db / 2.0
    assert ku.ka_throughput_mbps > ka.ka_throughput_mbps
