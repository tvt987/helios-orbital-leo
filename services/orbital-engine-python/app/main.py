"""FastAPI service exposing deterministic Helios LEO astrodynamics,
Optical ISL Dijkstra routing, and Kessler debris avoidance burn planning.
"""

from __future__ import annotations

from dataclasses import asdict
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.astrodynamics import (
    GM_EARTH,
    GROUND_STATIONS,
    J2_EARTH,
    R_EARTH,
    assess_conjunction_and_avoidance,
    compute_j2_secular_rates,
    compute_link_budget,
    compute_optical_isl_link_budget,
    conjunction_to_dict,
    constellation_to_dict,
    generate_tle_catalog,
    generate_walker_delta_constellation,
    j2_rates_to_dict,
    link_budget_to_dict,
    optical_isl_to_dict,
    route_isl_vs_fiber,
    routing_to_dict,
    simulate_solar_drag_and_kessler,
    solar_drag_to_dict,
)

app = FastAPI(
    title="Helios Orbital LEO Astrodynamics Engine",
    version="3.0.0",
    description=(
        "Deterministic Walker-Delta LEO satellite constellation solver, "
        "Optical Inter-Satellite Laser Link (ISL) Dijkstra router, "
        "Kessler debris Foster 2D / Hohmann avoidance burn engine, "
        "Harris-Priester geomagnetic solar storm drag / FCC 5-year de-orbit & Kessler cascade simulator, "
        "and ITU-R P.838 Ka-band vs 1550 nm Optical Feeder-Link Budget & Site Diversity engine."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RoutingRequest(BaseModel):
    origin_id: str = Field("NYC", description="Origin ground station IATA-style code (NYC, LON, FRA, SIN, SGN, TYO, SYD)")
    destination_id: str = Field("TYO", description="Destination ground station code")
    altitude_km: float = Field(550.0, ge=200.0, le=2000.0)
    inclination_deg: float = Field(53.0, ge=10.0, le=110.0)
    total_sats: int = Field(72, ge=12, le=240)
    num_planes: int = Field(6, ge=2, le=24)
    phasing_factor: int = Field(1, ge=0, le=23)
    epoch_seconds: float = Field(0.0, ge=0.0)
    excluded_sat_ids: Optional[List[str]] = Field(None, description="Severed satellite IDs excluded from ISL routing")


class OpticalIslRequest(BaseModel):
    range_km: float = Field(2200.0, gt=0.0, le=12000.0)
    tx_power_w: float = Field(2.0, gt=0.0, le=100.0)
    tx_aperture_m: float = Field(0.135, gt=0.01, le=2.0)
    rx_aperture_m: float = Field(0.135, gt=0.01, le=2.0)
    wavelength_nm: float = Field(1550.0, gt=500.0, le=3000.0)
    bandwidth_ghz: float = Field(10.0, gt=0.1, le=200.0)
    pointing_loss_db: float = Field(1.5, ge=0.0, le=20.0)
    optics_efficiency: float = Field(0.72, gt=0.05, le=1.0)
    noise_temp_k: float = Field(300.0, ge=10.0, le=2000.0)


class ConjunctionAvoidanceRequest(BaseModel):
    sat_id: str = Field("HEL-01-03", description="Protected LEO satellite identifier")
    debris_id: str = Field("COSMOS-1408-DEB-01", description="Threatening Kessler debris fragment")
    altitude_km: float = Field(550.0, ge=200.0, le=2000.0)
    miss_radial_m: float = Field(60.0, ge=-50000.0, le=50000.0)
    miss_intrack_m: float = Field(60.0, ge=-50000.0, le=50000.0)
    hard_body_radius_m: float = Field(15.0, gt=0.0, le=500.0)
    sigma_radial_m: float = Field(45.0, gt=0.0, le=5000.0)
    sigma_intrack_m: float = Field(120.0, gt=0.0, le=5000.0)
    relative_velocity_km_s: float = Field(11.4, gt=0.1, le=20.0)
    delta_altitude_km: float = Field(2.5, gt=0.0, le=50.0)
    lead_orbits: float = Field(0.5, ge=0.5, le=5.0)
    wet_mass_kg: float = Field(260.0, gt=1.0, le=10000.0)
    isp_s: float = Field(230.0, gt=10.0, le=5000.0)
    tca_iso: str = Field("2026-12-04T06:42:18.400Z")


class SolarDragRequest(BaseModel):
    altitude_km: float = Field(550.0, ge=200.0, le=2000.0)
    f107_sfu: float = Field(145.0, ge=70.0, le=300.0, description="Solar 10.7 cm radio flux (sfu)")
    kp_index: float = Field(3.0, ge=0.0, le=9.0, description="Planetary geomagnetic Kp index (0-9)")
    ballistic_coeff_kg_m2: float = Field(45.0, ge=10.0, le=500.0, description="Spacecraft ballistic coefficient m/(Cd*A)")
    wet_mass_kg: float = Field(260.0, gt=1.0, le=10000.0)
    isp_s: float = Field(230.0, gt=10.0, le=5000.0)
    initial_debris_count: int = Field(2400, ge=100, le=25000)
    active_satellites: int = Field(72, ge=12, le=10000)
    post_mission_disposal_rate: float = Field(0.90, ge=0.0, le=1.0)
    launch_cadence_per_year: int = Field(120, ge=0, le=2000)


class LinkBudgetRequest(BaseModel):
    altitude_km: float = Field(550.0, ge=200.0, le=2000.0)
    elevation_deg: float = Field(35.0, ge=10.0, le=90.0)
    carrier_freq_ghz: float = Field(28.0, ge=10.0, le=45.0)
    rain_rate_mm_hr: float = Field(25.0, ge=0.0, le=80.0)
    cloud_cover_pct: float = Field(35.0, ge=0.0, le=100.0)
    bandwidth_mhz: float = Field(500.0, ge=50.0, le=2000.0)
    tx_eirp_dbw: float = Field(44.0, ge=30.0, le=85.0)
    rx_g_over_t_db_k: float = Field(24.0, ge=5.0, le=45.0)
    site_diversity_active: bool = Field(False)
    diversity_backup_rain_mm_hr: float = Field(1.5, ge=0.0, le=80.0)
    diversity_backup_cloud_pct: float = Field(10.0, ge=0.0, le=100.0)


@app.get("/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "NOMINAL",
        "service": "helios-orbital-engine",
        "version": "3.0.0",
        "constants": {
            "gm_earth_km3_s2": GM_EARTH,
            "r_earth_km": R_EARTH,
        },
        "ground_stations": len(GROUND_STATIONS),
    }


@app.get("/api/v1/stations")
def list_ground_stations() -> List[Dict[str, Any]]:
    return [asdict(station) for station in GROUND_STATIONS.values()]


@app.get("/api/v1/constellation/state")
def get_constellation_state(
    altitude_km: float = Query(550.0, ge=200.0, le=2000.0),
    inclination_deg: float = Query(53.0, ge=10.0, le=110.0),
    total_sats: int = Query(72, ge=12, le=240),
    num_planes: int = Query(6, ge=2, le=24),
    phasing_factor: int = Query(1, ge=0, le=23),
    epoch_seconds: float = Query(0.0, ge=0.0),
    maneuvered_sat_id: Optional[str] = Query(None),
    maneuver_delta_alt_km: float = Query(0.0, ge=0.0, le=50.0),
) -> Dict[str, Any]:
    try:
        state = generate_walker_delta_constellation(
            altitude_km=altitude_km,
            inclination_deg=inclination_deg,
            total_sats=total_sats,
            num_planes=num_planes,
            phasing_factor=phasing_factor,
            epoch_seconds=epoch_seconds,
            maneuvered_sat_id=maneuvered_sat_id,
            maneuver_delta_alt_km=maneuver_delta_alt_km,
        )
        return constellation_to_dict(state)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/routing/isl-vs-fiber")
def compute_isl_vs_fiber(payload: RoutingRequest) -> Dict[str, Any]:
    try:
        result = route_isl_vs_fiber(
            origin_id=payload.origin_id,
            destination_id=payload.destination_id,
            altitude_km=payload.altitude_km,
            inclination_deg=payload.inclination_deg,
            total_sats=payload.total_sats,
            num_planes=payload.num_planes,
            phasing_factor=payload.phasing_factor,
            epoch_seconds=payload.epoch_seconds,
            excluded_sat_ids=payload.excluded_sat_ids,
        )
        return routing_to_dict(result)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/conjunction/avoidance-burn")
def compute_conjunction_avoidance(payload: ConjunctionAvoidanceRequest) -> Dict[str, Any]:
    try:
        result = assess_conjunction_and_avoidance(
            sat_id=payload.sat_id,
            debris_id=payload.debris_id,
            altitude_km=payload.altitude_km,
            miss_radial_m=payload.miss_radial_m,
            miss_intrack_m=payload.miss_intrack_m,
            hard_body_radius_m=payload.hard_body_radius_m,
            sigma_radial_m=payload.sigma_radial_m,
            sigma_intrack_m=payload.sigma_intrack_m,
            relative_velocity_km_s=payload.relative_velocity_km_s,
            delta_altitude_km=payload.delta_altitude_km,
            lead_orbits=payload.lead_orbits,
            wet_mass_kg=payload.wet_mass_kg,
            isp_s=payload.isp_s,
            tca_iso=payload.tca_iso,
        )
        return conjunction_to_dict(result)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/v1/ephemeris/tle")
def get_tle_ephemeris(
    altitude_km: float = Query(550.0, ge=200.0, le=2000.0),
    inclination_deg: float = Query(53.0, ge=10.0, le=110.0),
    total_sats: int = Query(72, ge=12, le=240),
    num_planes: int = Query(6, ge=2, le=24),
    phasing_factor: int = Query(1, ge=0, le=23),
    epoch_seconds: float = Query(0.0, ge=0.0),
    maneuvered_sat_id: Optional[str] = Query(None),
    maneuver_delta_alt_km: float = Query(0.0, ge=0.0, le=50.0),
) -> Dict[str, Any]:
    try:
        state = generate_walker_delta_constellation(
            altitude_km=altitude_km,
            inclination_deg=inclination_deg,
            total_sats=total_sats,
            num_planes=num_planes,
            phasing_factor=phasing_factor,
            epoch_seconds=epoch_seconds,
            maneuvered_sat_id=maneuvered_sat_id,
            maneuver_delta_alt_km=maneuver_delta_alt_km,
        )
        tle_entries = generate_tle_catalog(state)
        return {
            "constellation": f"WALKER-DELTA {inclination_deg:.1f}:{total_sats}/{num_planes}/{phasing_factor}",
            "altitude_km": altitude_km,
            "count": len(tle_entries),
            "catalog": tle_entries,
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/environment/solar-drag")
def compute_solar_drag_and_kessler(payload: SolarDragRequest) -> Dict[str, Any]:
    try:
        result = simulate_solar_drag_and_kessler(
            altitude_km=payload.altitude_km,
            f107_sfu=payload.f107_sfu,
            kp_index=payload.kp_index,
            ballistic_coeff_kg_m2=payload.ballistic_coeff_kg_m2,
            wet_mass_kg=payload.wet_mass_kg,
            isp_s=payload.isp_s,
            initial_debris_count=payload.initial_debris_count,
            active_satellites=payload.active_satellites,
            post_mission_disposal_rate=payload.post_mission_disposal_rate,
            launch_cadence_per_year=payload.launch_cadence_per_year,
        )
        return solar_drag_to_dict(result)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/link/budget")
def evaluate_feeder_link_budget(payload: LinkBudgetRequest) -> Dict[str, Any]:
    try:
        result = compute_link_budget(
            altitude_km=payload.altitude_km,
            elevation_deg=payload.elevation_deg,
            carrier_freq_ghz=payload.carrier_freq_ghz,
            rain_rate_mm_hr=payload.rain_rate_mm_hr,
            cloud_cover_pct=payload.cloud_cover_pct,
            bandwidth_mhz=payload.bandwidth_mhz,
            tx_eirp_dbw=payload.tx_eirp_dbw,
            rx_g_over_t_db_k=payload.rx_g_over_t_db_k,
            site_diversity_active=payload.site_diversity_active,
            diversity_backup_rain_mm_hr=payload.diversity_backup_rain_mm_hr,
            diversity_backup_cloud_pct=payload.diversity_backup_cloud_pct,
        )
        return link_budget_to_dict(result)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/v1/astrodynamics/j2")
def get_j2_secular_rates(
    altitude_km: float = Query(550.0, ge=200.0, le=2000.0),
    inclination_deg: float = Query(53.0, ge=0.0, le=180.0),
    eccentricity: float = Query(0.0, ge=0.0, lt=0.5),
) -> Dict[str, Any]:
    try:
        rates = compute_j2_secular_rates(
            altitude_km=altitude_km,
            inclination_deg=inclination_deg,
            eccentricity=eccentricity,
        )
        return {**j2_rates_to_dict(rates), "j2_constant": J2_EARTH}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/link/optical-isl")
def evaluate_optical_isl_budget(payload: OpticalIslRequest) -> Dict[str, Any]:
    try:
        res = compute_optical_isl_link_budget(
            range_km=payload.range_km,
            tx_power_w=payload.tx_power_w,
            tx_aperture_m=payload.tx_aperture_m,
            rx_aperture_m=payload.rx_aperture_m,
            wavelength_nm=payload.wavelength_nm,
            bandwidth_ghz=payload.bandwidth_ghz,
            pointing_loss_db=payload.pointing_loss_db,
            optics_efficiency=payload.optics_efficiency,
            noise_temp_k=payload.noise_temp_k,
        )
        return optical_isl_to_dict(res)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
