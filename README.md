# HELIOS-ORBITAL-LEO (v2.0)

**LEO Satellite Constellation, Optical ISL Laser Routing, Kessler Avoidance & Geomagnetic Solar Storm Digital Twin**

[![CI and GitHub Pages Deploy](https://github.com/tvt987/helios-orbital-leo/actions/workflows/ci-and-deploy.yml/badge.svg)](https://github.com/tvt987/helios-orbital-leo/actions/workflows/ci-and-deploy.yml)
[![Live Mission Control](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-34D399?style=flat-square&logo=github)](https://tvt987.github.io/helios-orbital-leo/)
[![Python 3.12 FastAPI](https://img.shields.io/badge/Backend-Python%203.12%20FastAPI%20(36%20pytest)-38BDF8?style=flat-square)](services/orbital-engine-python)
[![React 18 + Three.js](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Three.js%20(32%20Vitest)-0A101D?style=flat-square)](web/orbital-mission-control)

**Live Interactive Mission Control**: [https://tvt987.github.io/helios-orbital-leo/](https://tvt987.github.io/helios-orbital-leo/)

---

## Executive Overview

`helios-orbital-leo` is a production-grade aerospace systems monorepo combining real two-body Keplerian astrodynamics, Walker-Delta LEO mega-constellation geometry, Optical Inter-Satellite Laser Link (ISL) Dijkstra routing, Foster-1992 2D B-plane conjunction risk analysis, Hohmann/Tsiolkovsky Collision Avoidance Maneuver (CAM) planning, and **v2.0 Harris-Priester geomagnetic solar storm thermospheric drag, FCC 5-year de-orbit rule compliance, and 50-year Kessler debris cascade projection**.

The platform implements **exact deterministic engine parity** across a **Python 3.12 FastAPI** backend service and a **TypeScript browser twin** (**68 verified CI tests**: 36 pytest + 32 Vitest), with a bilingual **EN / VI** Mission Control interface and interactive **Three.js WebGL raycast satellite inspection** running at 60 FPS on static GitHub Pages.

---

## Core Capabilities (v2.0)

### 1. Walker-Delta LEO Constellation & Optical ISL Laser Routing (`Tab 01`)
- **Keplerian Shell Solver**: Generates configurable Walker-Delta $i: T/P/F$ shells (default $53^\circ: 72/6/1$ at $550\ \text{km}$) using WGS84 constants ($\mu = 398{,}600.4418\ \text{km}^3/\text{s}^2$, $R_E = 6{,}371.0\ \text{km}$, $v = 7.589\ \text{km/s}$, $T = 95.6\ \text{min}$).
- **4-Terminal Optical Mesh**: Connects every spacecraft via 2 intra-plane terminals and up to 2 cross-plane optical laser terminals subject to atmospheric limb clearance ($R_E + 50\ \text{km}$) and $4{,}800\ \text{km}$ link budget.
- **Multi-Gateway Dijkstra vs Subsea SMF-28 Fiber**: Computes end-to-end vacuum optical laser RTT ($c = 299{,}792.458\ \text{km/s}$ + $0.35\ \text{ms}$/hop switching) against subsea silica fiber ($v = c / 1.47$, $1.25\times$ cable routing tortuosity) across 7 global gateways (`NYC`, `LON`, `FRA`, `SIN`, `SGN`, `TYO`, `SYD`).
- **Interactive 3D Viewport**: Four camera presets (`ORBIT`, `POLAR`, `EQUATORIAL`, `CAM FOCUS`), click-to-inspect Three.js satellite raycasting with 1-click CAM target assignment, and live geomagnetic aurora atmosphere modulation.

### 2. Kessler Debris Conjunction & Hohmann / Tsiolkovsky CAM Lab (`Tab 02`)
- **Foster-1992 2D Encounter B-Plane Integral**: Evaluates collision probability $P_c$ over the circular Hard-Body Radius ($R_{\text{HBR}}$) via deterministic $16 \times 32$ polar midpoint quadrature with NASA CARA risk thresholds (`RED >= 1e-4`, `AMBER >= 1e-5`, `NOMINAL`).
- **Exact Hohmann Transfer & Orbital Phasing**: Solves Vis-Viva impulses ($\Delta v_1, \Delta v_2, \Delta v_{\text{total}}$), radial altitude clearance, and along-track phasing separation across configurable burn lead times.
- **Tsiolkovsky Propellant Sizing**: Computes exact propellant expenditure $\Delta m = m_0(1 - e^{-\Delta v / (I_{sp} g_0)})$ across LMP-103S green monopropellant ($230\ \text{s}$), hydrazine ($220\ \text{s}$), and Krypton Hall-effect ion thrusters ($1{,}600\ \text{s}$).

### 3. Standards-Compliant Telemetry & Mission Dossier Export (`Tab 03`)
- **Unified `HELIOS-DOSSIER-2.0` Mission Risk Dossier JSON**: 1-click export bundling constellation summary, active ISL routing audit, CCSDS CDM, space weather drag & FCC 5-year compliance, and 50-year Kessler checkpoints.
- **CCSDS 508.0-B-1 CDM JSON**: Deterministic Conjunction Data Messages capturing TCA, miss distance, Foster 2D $P_c$, covariance metadata, and executed CAM records.
- **NORAD TLE Ephemeris Catalog**: Valid 69-character Two-Line Element sets with exact Modulo-10 checksums reflecting updated mean motion (`rev/day`) for maneuvered satellites.

### 4. Geomagnetic Solar Storm & 50-Year Kessler Cascade Lab (`Tab 04` — New in v2.0)
- **Harris-Priester / CIRA-72 Thermosphere + Jacchia Heating**: Driven by Solar Radio Flux $F_{10.7} \in [70, 300]\ \text{sfu}$ and Planetary Geomagnetic Index $K_p \in [0, 9]$ (`G0` quiet through `G5` extreme storm).
- **King-Hele Orbital Decay & Station-Keeping Budget**: Computes instantaneous altitude decay (`km/month`, `m/day`), continuous station-keeping $\Delta v$ (`m/s/yr`), and annual Tsiolkovsky propellant consumption.
- **FCC 5-Year De-Orbit Rule Compliance (47 CFR § 25.114)**: Adaptive RK2 ballistic lifetime integration to $120\ \text{km}$ re-entry plus exact retrograde Hohmann perigee-lowering $\Delta v$ to $200\ \text{km}$ when active de-orbit is required.
- **50-Year Kessler Debris Cascade SVG Trajectory**: Compares active operator Post-Mission Disposal (PMD) policy against an FCC 99% PMD + Active CAM mitigated baseline across `SELF_CLEANING`, `ELEVATED_GROWTH`, and `SUPERCRITICAL_CASCADE` regimes.

---

## Repository Structure

```text
helios-orbital-leo/
├── .github/workflows/ci-and-deploy.yml
├── docker-compose.yml
├── docs/
│   ├── ADR-001-Optical-ISL-And-Conjunction-Avoidance.md
│   └── ADR-002-Geomagnetic-Drag-And-FCC-Deorbit-Compliance.md
├── openapi/
│   └── openapi.yaml
├── services/
│   └── orbital-engine-python/
│       ├── Dockerfile
│       ├── requirements.txt
│       ├── app/
│       │   ├── astrodynamics.py
│       │   └── main.py
│       └── tests/
│           └── test_astrodynamics.py        # 36 pytest tests
└── web/
    └── orbital-mission-control/
        ├── package.json
        ├── vite.config.ts
        ├── vitest.config.ts
        └── src/
            ├── App.tsx
            ├── i18n.ts                      # Bilingual EN / VI dictionary
            ├── styles.css
            ├── engines/
            │   ├── orbitalEngine.ts
            │   └── orbitalEngine.test.ts    # 32 Vitest tests
            └── components/
                ├── OrbitalScene3D.tsx
                ├── LatencyComparisonChart.tsx
                ├── BPlaneConjunctionPlot.tsx
                ├── TelemetryExportPanel.tsx
                └── SolarStormKesslerLab.tsx # Tab 04 Solar Storm & Kessler Lab
```

---

## API Reference (OpenAPI 3.1.0 — v2.0.0)

Full specification: [`openapi/openapi.yaml`](openapi/openapi.yaml)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health (`v2.0.0`) and WGS84 astrodynamics constants |
| `GET` | `/api/v1/stations` | Global optical gateway ground stations |
| `GET` | `/api/v1/constellation/state` | Walker-Delta ECI state, Keplerian metrics, ISL mesh & debris shell |
| `POST` | `/api/v1/routing/isl-vs-fiber` | Multi-gateway Dijkstra Optical ISL vs subsea fiber RTT benchmark |
| `POST` | `/api/v1/conjunction/avoidance-burn` | Foster 2D $P_c$, Hohmann $\Delta v$, Tsiolkovsky propellant & CCSDS CDM |
| `GET` | `/api/v1/ephemeris/tle` | Checksummed 69-char NORAD TLE ephemeris catalog |
| `POST` | `/api/v1/environment/solar-drag` | Harris-Priester solar storm drag, FCC 5-yr de-orbit & 50-yr Kessler cascade |

---

## Local Development & Verification

### Backend (Python 3.12 + FastAPI — 36 Tests)
```bash
cd services/orbital-engine-python
pip install -r requirements.txt
PYTHONPATH=. pytest -v
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

### Frontend (React 18 + Three.js + Vite — 32 Tests)
```bash
cd web/orbital-mission-control
npm ci
npm test
npm run build
npm run dev
```

### Full Stack Containerization
```bash
docker compose up --build
```

---

## Architecture Documentation

- [`docs/ADR-001-Optical-ISL-And-Conjunction-Avoidance.md`](docs/ADR-001-Optical-ISL-And-Conjunction-Avoidance.md) — Walker-Delta geometry, 4-terminal ISL mesh invariants, Foster 2D polar quadrature, Hohmann/Tsiolkovsky CAM parity.
- [`docs/ADR-002-Geomagnetic-Drag-And-FCC-Deorbit-Compliance.md`](docs/ADR-002-Geomagnetic-Drag-And-FCC-Deorbit-Compliance.md) — Harris-Priester/Jacchia thermospheric drag, King-Hele RK2 de-orbit integrator, FCC 5-year statutory audit, and 50-year Kessler cascade dynamics.

---

**Author**: Truong Van Tinh ([github.com/tvt987](https://github.com/tvt987))
