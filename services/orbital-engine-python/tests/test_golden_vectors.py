"""Shared tests/golden_vectors.json cross-language parity & extended FastAPI v4.0 test suite."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.astrodynamics import (
    J2_EARTH,
    R_EARTH_EQUATORIAL,
    assess_conjunction_and_avoidance,
    compute_foster_2d_pc,
    compute_j2_secular_rates,
    compute_keplerian_metrics,
    compute_link_budget,
    compute_optical_isl_link_budget,
    format_ccsds_cdm_xml,
    generate_walker_delta_constellation,
    route_isl_vs_fiber,
    simulate_solar_drag_and_kessler,
)
from app.main import app

client = TestClient(app)

GOLDEN_PATH = Path(__file__).resolve().parents[3] / "tests" / "golden_vectors.json"
GOLDEN = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))


def test_golden_schema_version() -> None:
    assert GOLDEN["version"] == "4.0.0"


def test_golden_keplerian_550km_and_400km() -> None:
    m550 = compute_keplerian_metrics(550.0)
    g550 = GOLDEN["keplerian"]["alt550"]
    assert m550.semi_major_axis_km == pytest.approx(g550["semiMajorAxisKm"], abs=1e-6)
    assert m550.orbital_velocity_km_s == pytest.approx(g550["orbitalVelocityKmS"], abs=1e-5)
    assert m550.orbital_period_min == pytest.approx(g550["orbitalPeriodMin"], abs=1e-3)
    assert m550.revs_per_day == pytest.approx(g550["revsPerDay"], abs=1e-4)
    assert m550.max_isl_los_km == pytest.approx(g550["maxIslLosKm"], abs=1e-2)

    m400 = compute_keplerian_metrics(400.0)
    g400 = GOLDEN["keplerian"]["alt400"]
    assert m400.orbital_velocity_km_s == pytest.approx(g400["orbitalVelocityKmS"], abs=1e-5)
    assert m400.orbital_period_min == pytest.approx(g400["orbitalPeriodMin"], abs=1e-3)


def test_golden_j2_secular_prograde_sso_and_critical() -> None:
    r53 = compute_j2_secular_rates(550.0, 53.0, 0.0)
    g53 = GOLDEN["j2Secular"]["leo550_53deg"]
    assert r53.raan_rate_deg_day == pytest.approx(g53["raanRateDegDay"], abs=1e-5)
    assert r53.argp_rate_deg_day == pytest.approx(g53["argpRateDegDay"], abs=1e-5)
    assert r53.nodal_period_s == pytest.approx(g53["nodalPeriodS"], abs=1e-3)
    assert r53.is_sun_synchronous is g53["isSunSynchronous"]

    rsso = compute_j2_secular_rates(550.0, 97.59, 0.0)
    gsso = GOLDEN["j2Secular"]["sso550_97_59deg"]
    assert rsso.raan_rate_deg_day == pytest.approx(gsso["raanRateDegDay"], abs=1e-5)
    assert rsso.argp_rate_deg_day == pytest.approx(gsso["argpRateDegDay"], abs=1e-5)
    assert rsso.is_sun_synchronous is True

    rcrit = compute_j2_secular_rates(550.0, 63.4349488, 0.0)
    gcrit = GOLDEN["j2Secular"]["critical63_435deg"]
    assert rcrit.raan_rate_deg_day == pytest.approx(gcrit["raanRateDegDay"], abs=1e-5)
    assert abs(rcrit.argp_rate_deg_day) < 1e-4


def test_golden_walker_delta_72_6_1_topology() -> None:
    s = generate_walker_delta_constellation(550.0, 53.0, 72, 6, 1, 0.0)
    g = GOLDEN["walkerDelta"]["shell550_72_6_1"]
    assert s.total_sats == g["totalSats"]
    assert s.num_planes == g["numPlanes"]
    assert len(s.isl_links) == g["islLinkCount"]
    assert s.connected_components == g["connectedComponents"]
    assert len(s.debris) == g["debrisCount"]


def test_golden_isl_routing_and_severed_reroute() -> None:
    r = route_isl_vs_fiber("NYC", "TYO")
    g = GOLDEN["islRouting"]["nycToTyo"]
    assert r.leo_rtt_ms == pytest.approx(g["leoRttMs"], abs=1e-3)
    assert r.fiber_rtt_ms == pytest.approx(g["fiberRttMs"], abs=1e-3)
    assert r.hop_count == g["hopCount"]
    assert r.leo_beats_fiber is g["leoBeatsFiber"]
    assert r.satellite_path == g["satellitePath"]

    gc = GOLDEN["islRouting"]["nycToTyoSevered"]
    rc = route_isl_vs_fiber("NYC", "TYO", excluded_sat_ids=[gc["severedSatId"]])
    assert gc["severedSatId"] not in rc.satellite_path
    assert rc.satellite_path == gc["satellitePath"]
    assert rc.leo_rtt_ms == pytest.approx(gc["leoRttMs"], abs=1e-3)
    assert rc.hop_count == gc["hopCount"]


def test_golden_intercontinental_corridors_fra_syd_and_sgn_nyc() -> None:
    fra = route_isl_vs_fiber("FRA", "SYD")
    assert fra.leo_rtt_ms == pytest.approx(GOLDEN["islRouting"]["fraToSyd"]["leoRttMs"], abs=1e-3)
    assert fra.fiber_rtt_ms == pytest.approx(GOLDEN["islRouting"]["fraToSyd"]["fiberRttMs"], abs=1e-3)

    sgn = route_isl_vs_fiber("SGN", "NYC")
    assert sgn.leo_rtt_ms == pytest.approx(GOLDEN["islRouting"]["sgnToNyc"]["leoRttMs"], abs=1e-3)
    assert sgn.fiber_rtt_ms == pytest.approx(GOLDEN["islRouting"]["sgnToNyc"]["fiberRttMs"], abs=1e-3)


def test_golden_conjunction_foster_hohmann_and_hall_propellant() -> None:
    chem = assess_conjunction_and_avoidance(isp_s=230.0)
    gc = GOLDEN["conjunctionHohmann"]["chemicalIsp230"]
    assert chem.pre_burn_pc == pytest.approx(gc["preBurnPc"], rel=1e-5)
    assert chem.pre_burn_risk_level == gc["preBurnRisk"]
    assert chem.post_burn_pc == pytest.approx(gc["postBurnPc"], abs=1e-10)
    assert chem.post_burn_risk_level == gc["postBurnRisk"]
    assert chem.delta_v1_m_s == pytest.approx(gc["deltaV1MS"], abs=1e-5)
    assert chem.delta_v2_m_s == pytest.approx(gc["deltaV2MS"], abs=1e-5)
    assert chem.total_delta_v_m_s == pytest.approx(gc["totalDeltaVMS"], abs=1e-5)
    assert chem.propellant_mass_g == pytest.approx(gc["propellantMassG"], abs=1e-3)
    assert chem.post_burn_miss_km == pytest.approx(gc["postBurnMissKm"], abs=1e-3)

    hall = assess_conjunction_and_avoidance(isp_s=1600.0)
    gh = GOLDEN["conjunctionHohmann"]["hallIonIsp1600"]
    assert hall.propellant_mass_g == pytest.approx(gh["propellantMassG"], abs=1e-3)


def test_golden_optical_isl_link_budget_cn0_and_shannon() -> None:
    b2200 = compute_optical_isl_link_budget(2200.0)
    g2200 = GOLDEN["opticalIslLinkBudget"]["range2200km"]
    assert b2200.tx_gain_db == pytest.approx(g2200["txGainDb"], abs=1e-2)
    assert b2200.fspl_db == pytest.approx(g2200["fsplDb"], abs=1e-2)
    assert b2200.rx_power_dbm == pytest.approx(g2200["rxPowerDbm"], abs=1e-2)
    assert b2200.c_n0_db_hz == pytest.approx(g2200["cN0DbHz"], abs=1e-2)
    assert b2200.snr_db == pytest.approx(g2200["snrDb"], abs=1e-2)
    assert b2200.shannon_throughput_gbps == pytest.approx(g2200["shannonThroughputGbps"], abs=1e-2)

    b4000 = compute_optical_isl_link_budget(4000.0)
    g4000 = GOLDEN["opticalIslLinkBudget"]["range4000km"]
    assert b4000.fspl_db == pytest.approx(g4000["fsplDb"], abs=1e-2)
    assert b4000.c_n0_db_hz == pytest.approx(g4000["cN0DbHz"], abs=1e-2)
    assert b4000.shannon_throughput_gbps == pytest.approx(g4000["shannonThroughputGbps"], abs=1e-2)


def test_golden_ka_band_and_solar_drag_kessler() -> None:
    ka = compute_link_budget(rain_rate_mm_hr=25.0, cloud_cover_pct=35.0, site_diversity_active=False)
    gp = GOLDEN["kaBandFeederLink"]["rain25Primary"]
    assert ka.fspl_db == pytest.approx(gp["fsplDb"], abs=1e-2)
    assert ka.rain_fade_db == pytest.approx(gp["rainFadeDb"], abs=1e-2)
    assert ka.c_n0_db_hz == pytest.approx(gp["cN0DbHz"], abs=1e-2)
    assert ka.active_modcod == gp["activeModcod"]
    assert ka.ka_throughput_mbps == pytest.approx(gp["kaThroughputMbps"], abs=0.1)

    nom = simulate_solar_drag_and_kessler(altitude_km=550.0, f107_sfu=145.0, kp_index=3.0)
    gn = GOLDEN["solarDragKessler"]["nominal550"]
    assert nom.exospheric_temp_k == pytest.approx(gn["exosphericTempK"], abs=1e-3)
    assert nom.natural_deorbit_lifetime_yr == pytest.approx(gn["naturalDeorbitLifetimeYr"], abs=1e-3)
    assert nom.debris_year_50_active == pytest.approx(gn["debrisYear50Active"], abs=0.1)


@pytest.mark.parametrize("alt_km", [350.0, 500.0, 650.0, 900.0, 1200.0])
def test_j2_westward_precession_at_53deg(alt_km: float) -> None:
    r = compute_j2_secular_rates(alt_km, 53.0)
    assert r.raan_rate_deg_day < 0.0
    assert r.argp_rate_deg_day > 0.0


def test_j2_polar_and_eccentricity_and_validation() -> None:
    assert J2_EARTH == pytest.approx(1.08262668e-3, rel=1e-9)
    assert R_EARTH_EQUATORIAL == pytest.approx(6378.137, abs=1e-4)
    polar = compute_j2_secular_rates(550.0, 90.0)
    assert abs(polar.raan_rate_deg_day) < 1e-6

    circ = compute_j2_secular_rates(550.0, 53.0, 0.0)
    ell = compute_j2_secular_rates(550.0, 53.0, 0.15)
    assert abs(ell.raan_rate_deg_day) > abs(circ.raan_rate_deg_day)

    with pytest.raises(ValueError):
        compute_j2_secular_rates(150.0, 53.0)
    with pytest.raises(ValueError):
        compute_j2_secular_rates(550.0, 53.0, 0.7)


@pytest.mark.parametrize("range_km", [1000.0, 2000.0, 3500.0, 4800.0])
def test_optical_isl_shannon_scaling(range_km: float) -> None:
    b = compute_optical_isl_link_budget(range_km=range_km)
    assert b.shannon_throughput_gbps > 80.0
    assert b.link_margin_db > 15.0


def test_optical_isl_doubling_range_and_aperture_laws() -> None:
    r1 = compute_optical_isl_link_budget(1500.0)
    r2 = compute_optical_isl_link_budget(3000.0)
    assert r2.fspl_db - r1.fspl_db == pytest.approx(6.0206, abs=0.01)

    a1 = compute_optical_isl_link_budget(2200.0, tx_aperture_m=0.1, rx_aperture_m=0.1)
    a2 = compute_optical_isl_link_budget(2200.0, tx_aperture_m=0.2, rx_aperture_m=0.2)
    assert a2.c_n0_db_hz - a1.c_n0_db_hz == pytest.approx(12.0412, abs=0.01)

    with pytest.raises(ValueError):
        compute_optical_isl_link_budget(range_km=0.0)
    with pytest.raises(ValueError):
        compute_optical_isl_link_budget(optics_efficiency=1.2)


def test_ccsds_cdm_xml_serialization() -> None:
    conj = assess_conjunction_and_avoidance()
    xml_pre = format_ccsds_cdm_xml(conj, burn_executed=False)
    xml_post = format_ccsds_cdm_xml(conj, burn_executed=True)
    assert '<?xml version="1.0" encoding="UTF-8"?>' in xml_pre
    assert '<cdm id="CCSDS_CDM_VERS" version="1.0">' in xml_pre
    assert "RISK_STATUS=RED; BURN_EXECUTED=FALSE" in xml_pre
    assert "RISK_STATUS=NOMINAL; BURN_EXECUTED=TRUE" in xml_post


def test_foster_quadrant_symmetry() -> None:
    q1 = compute_foster_2d_pc(60.0, 60.0, 15.0, 45.0, 120.0)
    q2 = compute_foster_2d_pc(-60.0, 60.0, 15.0, 45.0, 120.0)
    q3 = compute_foster_2d_pc(-60.0, -60.0, 15.0, 45.0, 120.0)
    assert q1 == pytest.approx(q2, rel=1e-9)
    assert q1 == pytest.approx(q3, rel=1e-9)


def test_api_j2_endpoint_and_validation() -> None:
    resp = client.get("/api/v1/astrodynamics/j2?altitude_km=550&inclination_deg=97.59")
    assert resp.status_code == 200
    body = resp.json()
    assert body["is_sun_synchronous"] is True
    assert body["j2_constant"] == pytest.approx(J2_EARTH)

    bad = client.get("/api/v1/astrodynamics/j2?altitude_km=50")
    assert bad.status_code == 422


def test_api_optical_isl_endpoint_and_validation() -> None:
    resp = client.post(
        "/api/v1/link/optical-isl",
        json={"range_km": 2200.0, "tx_power_w": 2.0, "bandwidth_ghz": 10.0},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["shannon_throughput_gbps"] == pytest.approx(
        GOLDEN["opticalIslLinkBudget"]["range2200km"]["shannonThroughputGbps"], abs=0.05
    )

    bad = client.post("/api/v1/link/optical-isl", json={"range_km": -100.0})
    assert bad.status_code == 422


def test_api_routing_with_excluded_sat_ids() -> None:
    gc = GOLDEN["islRouting"]["nycToTyoSevered"]
    resp = client.post(
        "/api/v1/routing/isl-vs-fiber",
        json={
            "origin_id": "NYC",
            "destination_id": "TYO",
            "excluded_sat_ids": [gc["severedSatId"]],
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert gc["severedSatId"] not in body["satellite_path"]
    assert body["satellite_path"] == gc["satellitePath"]
    assert body["leo_rtt_ms"] == pytest.approx(gc["leoRttMs"], abs=1e-3)
