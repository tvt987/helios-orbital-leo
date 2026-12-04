# HELIOS-ORBITAL-LEO

**LEO Satellite Constellation, Optical ISL Laser Routing & Kessler Debris Avoidance Digital Twin**

[![CI and GitHub Pages Deploy](https://github.com/tvt987/helios-orbital-leo/actions/workflows/ci-and-deploy.yml/badge.svg)](https://github.com/tvt987/helios-orbital-leo/actions/workflows/ci-and-deploy.yml)
[![Live Mission Control](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-34D399?style=flat-square&logo=github)](https://tvt987.github.io/helios-orbital-leo/)
[![Python 3.12 FastAPI](https://img.shields.io/badge/Backend-Python%203.12%20FastAPI-38BDF8?style=flat-square)](services/orbital-engine-python)
[![React 18 + Three.js](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Three.js-0A101D?style=flat-square)](web/orbital-mission-control)

**Live Interactive Mission Control**: [https://tvt987.github.io/helios-orbital-leo/](https://tvt987.github.io/helios-orbital-leo/)

---

## Executive Overview

`helios-orbital-leo` is a production-grade aerospace systems monorepo combining real two-body Keplerian astrodynamics, Walker-Delta LEO mega-constellation geometry, Optical Inter-Satellite Laser Link (ISL) Dijkstra routing, Foster-1992 2D B-plane conjunction risk analysis, and Hohmann/Tsiolkovsky Collision Avoidance Maneuver (CAM) planning.

The platform implements **exact deterministic engine parity** across a **Python 3.12 FastAPI** backend service and a **TypeScript browser twin** so that the interactive Three.js 3D Mission Control client runs live at 60 FPS on static GitHub Pages with zero cold-start latency while maintaining verified numerical parity with the server API.

---

## Core Capabilities

### 1. Walker-Delta LEO Constellation & Optical ISL Laser Routing
- **Keplerian Shell Solver**: Generates configurable Walker-Delta $i: T/P/F$ shells (default $53^\circ: 72/6/1$ at $550\ \text{km}$) using WGS84 constants ($\mu = 398{,}600.4418\ \text{km}^3/\text{s}^2$, $R_E = 6{,}371.0\ \text{km}$, $v = 7.589\ \text{km/s}$, $T = 95.6\ \text{min}$).
- **4-Terminal Optical Mesh**: Connects every spacecraft via 2 intra-plane terminals and up to 2 cross-plane optical laser terminals subject to atmospheric limb clearance ($R_E + 50\ \text{km}$) and $4{,}800\ \text{km}$ link budget.
- **Multi-Gateway Dijkstra vs Subsea SMF-28 Fiber**: Computes end-to-end vacuum optical laser RTT ($c = 299{,}792.458\ \text{km/s}$ + $0.35\ \text{ms}$/hop switching) against subsea silica fiber ($v = c / 1.47$, $1.25\times$ cable routing tortuosity) across 7 global gateways (`NYC`, `LON`, `FRA`, `SIN`, `SGN`, `TYO`, `SYD`), demonstrating $30\text{–}40\%$ latency reductions on long-haul intercontinental corridors such as `NYC <-> TYO` and `FRA <-> SYD`.

### 2. Kessler Debris Conjunction & Hohmann / Tsiolkovsky CAM Lab
- **Foster-1992 2D Encounter B-Plane Integral**: Evaluates collision probability $P_c$ over the circular Hard-Body Radius ($R_{\text{HBR}}$) via deterministic $16 \times 32$ polar midpoint quadrature with NASA CARA risk thresholds (`RED >= 1e-4`, `AMBER >= 1e-5`, `NOMINAL`).
- **Exact Hohmann Transfer & Orbital Phasing**: Solves Vis-Viva impulses ($\Delta v_1, \Delta v_2, \Delta v_{\text{total}}$), radial altitude clearance, and along-track phasing separation across configurable burn lead times.
- **Tsiolkovsky Propellant Sizing**: Computes exact propellant expenditure $\Delta m = m_0(1 - e^{-\Delta v / (I_{sp} g_0)})$ across LMP-103S green monopropellant ($230\ \text{s}$), hydrazine ($220\ \text{s}$), and Krypton Hall-effect ion thrusters ($1{,}600\ \text{s}$).
- **Live 3D Physical Avoidance Maneuver**: Commanding **EXECUTE DELTA-V AVOIDANCE BURN** smoothly lifts the threatened satellite into its raised emerald avoidance orbit ring in the Three.js scene and clears the pulsing Conjunction Alarm sphere from coral red to emerald green.

### 3. Standards-Compliant Telemetry Export
- **CCSDS 508.0-B-1 CDM JSON**: Generates and downloads deterministic Conjunction Data Messages capturing TCA, miss distance, Foster 2D $P_c$, covariance metadata, and executed CAM records.
- **NORAD TLE Ephemeris Catalog**: Exports valid 69-character Two-Line Element sets with exact Modulo-10 checksums for the entire active constellation, reflecting updated mean motion (`rev/day`) for maneuvered satellites.

---

## Repository Structure

```text
helios-orbital-leo/
├── .github/workflows/ci-and-deploy.yml
├── docker-compose.yml
├── docs/
│   └── ADR-001-Optical-ISL-And-Conjunction-Avoidance.md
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
│           └── test_astrodynamics.py
└── web/
    └── orbital-mission-control/
        ├── package.json
        ├── vite.config.ts
        ├── vitest.config.ts
        └── src/
            ├── App.tsx
            ├── styles.css
            ├── engines/
            │   ├── orbitalEngine.ts
            │   └── orbitalEngine.test.ts
            └── components/
                ├── OrbitalScene3D.tsx
                ├── LatencyComparisonChart.tsx
                ├── BPlaneConjunctionPlot.tsx
                └── TelemetryExportPanel.tsx
```

---

## API Reference (OpenAPI 3.1.0)

Full specification: [`openapi/openapi.yaml`](openapi/openapi.yaml)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health and WGS84 astrodynamics constants |
| `GET` | `/api/v1/stations` | Global optical gateway ground stations |
| `GET` | `/api/v1/constellation/state` | Walker-Delta ECI state, Keplerian metrics, ISL mesh & debris shell |
| `POST` | `/api/v1/routing/isl-vs-fiber` | Multi-gateway Dijkstra Optical ISL vs subsea fiber RTT benchmark |
| `POST` | `/api/v1/conjunction/avoidance-burn` | Foster 2D $P_c$, Hohmann $\Delta v$, Tsiolkovsky propellant & CCSDS CDM |
| `GET` | `/api/v1/ephemeris/tle` | Checksummed 69-char NORAD TLE ephemeris catalog |

---

## Local Development & Verification

### Backend (Python 3.12 + FastAPI)
```bash
cd services/orbital-engine-python
pip install -r requirements.txt
PYTHONPATH=. pytest -v
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

### Frontend (React 18 + Three.js + Vite)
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

See [`docs/ADR-001-Optical-ISL-And-Conjunction-Avoidance.md`](docs/ADR-001-Optical-ISL-And-Conjunction-Avoidance.md) for mathematical derivations, 4-terminal ISL mesh invariants, quadrature design rationale, and cross-language parity guarantees.

---

**Author**: Truong Van Tinh ([github.com/tvt987](https://github.com/tvt987))
