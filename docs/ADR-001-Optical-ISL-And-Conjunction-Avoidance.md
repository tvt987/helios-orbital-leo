# ADR-001: Deterministic Walker-Delta Optical ISL Routing & Foster-1992 Conjunction Avoidance Twin

- **Status**: Accepted
- **Date**: 2026-12-04
- **Author**: Truong Van Tinh (Principal Systems Architect)
- **Repository**: `tvt987/helios-orbital-leo`

---

## 1. Context & Problem Statement

Low Earth Orbit (LEO) broadband mega-constellations (550 km shell) solve two tightly coupled aerospace engineering problems simultaneously:

1. **Intercontinental Low-Latency Transport via Optical Inter-Satellite Links (ISLs)**:
   Light travels through single-mode silica subsea optical fiber (SMF-28, refractive index $n \approx 1.47$) at $v_{\text{fiber}} = c / 1.47 \approx 203{,}940\ \text{km/s}$, and subsea cable landings incur a real-world path tortuosity factor of roughly $1.25\times$ over great-circle distance. By contrast, free-space optical laser relays in vacuum propagate at $c = 299{,}792.458\ \text{km/s}$ — a **47% velocity advantage** that overcomes vertical uplink/downlink climb overhead beyond ~1,200–1,500 km.

2. **Kessler Debris Screening & Autonomous Collision Avoidance Maneuvers (CAM)**:
   At 550 km altitude, orbital velocity reaches $7.589\ \text{km/s}$; cross-plane encounters against retrograde or high-inclination debris fragments (e.g., COSMOS-1408 ASAT, FENGYUN-1C) produce relative closure speeds of $10\text{–}15\ \text{km/s}$. Flight Dynamics Systems (FDS) must evaluate 2D B-plane collision probability ($P_c$), trigger mandatory CAM burns when $P_c \ge 10^{-4}$ (NASA CARA red threshold), compute exact $\Delta v$ & propellant budgets, and emit standards-compliant CCSDS 508.0-B-1 Conjunction Data Messages (CDMs) and updated NORAD TLEs.

---

## 2. Architectural Decisions

### Decision 1: Dual-Language Deterministic Engine Parity (Python 3.12 FastAPI + TypeScript Browser Twin)

We implement the complete astrodynamics core twice with strict numerical parity:
- **Backend Authority**: `services/orbital-engine-python/app/astrodynamics.py` exposed via FastAPI (`/api/v1/constellation/state`, `/api/v1/routing/isl-vs-fiber`, `/api/v1/conjunction/avoidance-burn`, `/api/v1/ephemeris/tle`).
- **Browser Twin**: `web/orbital-mission-control/src/engines/orbitalEngine.ts` executing at 60 FPS inside the static GitHub Pages client with zero backend cold-start latency.

Both engines share identical WGS84 constants (`GM_EARTH = 398600.4418 km^3/s^2`, `R_EARTH = 6371.0 km`, `EARTH_OMEGA_RAD_S = 7.2921159e-5 rad/s`), tie-breaking order in Dijkstra, and quadrature grids in Foster 2D $P_c$. Cross-engine numerical parity is verified by 22 pytest tests and 20 Vitest tests asserting matching outputs (e.g., $v = 7.5890\ \text{km/s}$, pre-burn $P_c = 7.626668 \times 10^{-3}$, Hohmann $\Delta v_1 = 0.6852\ \text{m/s}$, Tsiolkovsky propellant $\Delta m = 157.91\ \text{g}$).

### Decision 2: 4-Terminal Optical ISL Mesh + Multi-Gateway Dijkstra Routing

Each satellite in the Walker-Delta shell $i: T/P/F$ (default $53^\circ: 72/6/1$ at $550\ \text{km}$) maintains:
- **2 Intra-Plane Laser Terminals**: permanent forward and aft links within the same orbital plane (chord length $3{,}583\ \text{km} < 5{,}014\ \text{km}$ atmospheric limb LOS limit).
- **Up to 2 Cross-Plane Laser Terminals**: nearest unobstructed line-of-sight neighbors in adjacent planes within the $4{,}800\ \text{km}$ optical link budget, verifying tangent altitude clearance $\ge R_E + 50\ \text{km}$ above Earth's atmospheric limb.
- **Multi-Gateway Ground Selection**: each ground station connects to its top 3 nearest overhead satellites, allowing Dijkstra to minimize true end-to-end one-way latency (vacuum propagation + $0.35\ \text{ms}$ per optical router hop) rather than naively locking to a sub-optimal closest satellite.

### Decision 3: Deterministic Polar Quadrature for Foster-1992 2D B-Plane $P_c$

Rather than relying on crude point-density approximations (which fail when Hard-Body Radius $R_{\text{HBR}}$ is non-negligible compared to radial $\sigma_R$) or external SciPy bindings (which break TypeScript parity), both engines evaluate the exact Foster 2D Gaussian integral over the circular hard-body disk $x^2 + y^2 \le R_{\text{HBR}}^2$ via a deterministic $16 \times 32$ polar midpoint quadrature grid:

$$P_c = \frac{1}{2\pi \sigma_R \sigma_T} \iint_{x^2 + y^2 \le R_{\text{HBR}}^2} \exp\left(-\frac{1}{2}\left[\frac{(x - \Delta R)^2}{\sigma_R^2} + \frac{(y - \Delta T)^2}{\sigma_T^2}\right]\right) dx\,dy$$

Execution time is under $0.05\ \text{ms}$ per evaluation with four-digit accuracy across red, amber, and nominal regimes.

### Decision 4: Hohmann Vis-Viva Transfer + Phasing Shift + Tsiolkovsky Propellant Sizing

When an avoidance altitude raise $\Delta h$ is commanded `lead_orbits` prior to TCA:
- Exact Vis-Viva transfer velocities give $\Delta v_1$ (apogee raise) and $\Delta v_2$ (re-circularization at $r_2 = r_1 + \Delta h$).
- Along-track phasing clearance at TCA equals $v_1 \cdot N_{\text{orbits}} \cdot (T_{\text{transfer}} - T_{\text{initial}})$ while radial clearance follows $\frac{1}{2}\Delta h(1 - \cos(2\pi N_{\text{orbits}}))$.
- Propellant expenditure follows the Tsiolkovsky rocket equation $\Delta m = m_0(1 - e^{-\Delta v_{\text{total}} / (I_{sp} g_0)})$, allowing instant comparison between impulsive green monopropellant ($230\ \text{s}$) and high-efficiency Krypton Hall-effect thrusters ($1{,}600\ \text{s}$).

---

## 3. Trade-Offs & Future Extensions

- **Two-Body Keplerian vs J2/SGP4 Secular Perturbations**: Circular Keplerian propagation yields instantaneous, closed-form analytical symmetry and exact repeatability across browser and server. Adding $J_2$ nodal precession ($\dot{\Omega}$) and atmospheric drag decay is cleanly isolated inside `_orbital_elements_to_eci_rv`.
- **Three.js Visual Altitude Exaggeration**: A $2.5\ \text{km}$ real Hohmann raise represents $0.039\%$ of Earth's radius — invisible at planetary scale. The WebGL renderer applies a documented visual radial lift during burn animation while strictly preserving exact unscaled kilometers in all astrodynamics calculations, B-plane plots, CCSDS CDMs, and NORAD TLE outputs.
