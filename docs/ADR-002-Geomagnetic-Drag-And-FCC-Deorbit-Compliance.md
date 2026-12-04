# ADR-002: Geomagnetic Solar Storm Thermospheric Drag, FCC 5-Year De-Orbit Compliance & 50-Year Kessler Cascade Twin

- **Status**: Accepted
- **Date**: 2026-12-04
- **Author**: Truong Van Tinh (Principal Systems Architect)
- **Repository**: `tvt987/helios-orbital-leo`
- **Supersedes / Extends**: [`ADR-001`](ADR-001-Optical-ISL-And-Conjunction-Avoidance.md)

---

## 1. Context & Problem Statement

Modern Low Earth Orbit (LEO) constellation engineering must balance an acute multi-decade physics trade-off that static two-body Keplerian solvers alone cannot capture:

1. **Geomagnetic Solar Storm Drag Surges**:
   During solar maximum and geomagnetic storms (such as the February 2022 Starlink G2 loss of 38 satellites and the May 2024 G5 Gannon superstorm), extreme ultraviolet heating ($F_{10.7}$ up to $300\ \text{sfu}$) and auroral Joule heating ($K_p$ up to $9$) expand the upper thermosphere by an order of magnitude at $400\text{–}600\ \text{km}$. Satellite operators face an order-of-magnitude surge in orbital altitude decay ($\text{km/month}$) and annual station-keeping $\Delta v$ propellant burn.
2. **FCC 5-Year Post-Mission Disposal Rule (47 CFR § 25.114 / FCC 22-74)**:
   In September 2022, the U.S. Federal Communications Commission tightened the legacy 25-year de-orbit guideline to a mandatory **5-year post-mission disposal limit** for LEO spacecraft. A flat-panel broadband spacecraft ($B = m/(C_D A) \approx 45\ \text{kg/m}^2$) deployed at $550\ \text{km}$ naturally re-enters in $\sim 4.81\ \text{years}$ under Cycle 25 nominal solar flux — compliant by a slim margin — yet drops out of natural compliance during Solar Minimum ($13.94\ \text{years}$) or in higher shells ($700\text{–}1000\ \text{km}$), requiring verified active retrograde perigee-lowering propellant reserves.
3. **50-Year Kessler Debris Cascade Stability**:
   The exact same atmospheric drag that penalizes station-keeping at $550\ \text{km}$ serves as nature's primary orbital self-cleaning sink. Above $750\text{–}850\ \text{km}$, natural drag removal approaches zero ($\tau > 100\ \text{yr}$); if operator Post-Mission Disposal (PMD) compliance slips below $90\%$, unmaneuverable derelicts accumulate and drive supercritical Kessler fragmentation cascades.

---

## 2. Architectural Decisions

### Decision 1: Piecewise Harris-Priester / CIRA-72 Thermosphere + Jacchia Exospheric Temperature

To maintain **100% deterministic numerical parity** across `services/orbital-engine-python/app/astrodynamics.py` and `web/orbital-mission-control/src/engines/orbitalEngine.ts` without heavy native Fortran/C NRLMSISE-00 bindings that break WebAssembly-free browser execution, both engines share a 15-layer piecewise exponential thermospheric reference table ($120\text{–}1000\ \text{km}$, $T_{\text{ref}} = 900\ \text{K}$) modulated by Jacchia-70 empirical exospheric temperature:

$$T_\infty = (379.0 + 3.24 F_{10.7}) + \left(28.0 K_p + 0.03 e^{K_p}\right)$$

$$\rho(h, F_{10.7}, K_p) = \rho_i \exp\!\left(-\frac{h - h_i}{H_i}\right) \cdot \exp\!\left(\text{clamp}\!\left(\frac{h - 120}{H_i}\left(1 - \frac{900}{T_\infty}\right)0.42,\ -4.5,\ 3.6\right)\right) \cdot \left(1 + 0.14\max(0, K_p - 4)^2\right)$$

- At $550\ \text{km}$ nominal ($F_{10.7}=145, K_p=3$): $T_\infty = 933.40\ \text{K}$, $\rho = 3.516035 \times 10^{-13}\ \text{kg/m}^3$.
- At $550\ \text{km}$ G5 Extreme ($F_{10.7}=290, K_p=9$): $T_\infty = 1813.69\ \text{K}$, $\rho = 5.534254 \times 10^{-12}\ \text{kg/m}^3$ ($15.7\times$ density expansion).

### Decision 2: King-Hele Circular Orbital Decay & Adaptive RK2 Ballistic Lifetime Integrator

Circular drag deceleration $a_{\text{drag}} = \frac{\rho v^2}{2 B}$ yields the King-Hele semi-major axis decay rate:

$$\frac{da}{dt} = -\frac{\rho(h, F_{10.7}, K_p)\cdot v(h)\cdot (R_E + h)}{B}$$

- Continuous station-keeping budget equals $\Delta v_{\text{yr}} = a_{\text{drag}} \cdot T_{\text{yr}}$ with Tsiolkovsky annual propellant sizing across chemical ($230\ \text{s}$) and Hall-effect ion ($1600\ \text{s}$) propulsion.
- Uncontrolled natural de-orbit lifetime is solved by integrating $\frac{dh}{dt}$ downward to the $120\ \text{km}$ Karman re-entry threshold using an adaptive 2nd-order Runge-Kutta (RK2) midpoint integrator targeting $\le 2.0\ \text{km}$ per step with linear crossing interpolation (capped at $100\ \text{yr}$).
- When natural lifetime exceeds the **FCC 5.0-year statutory cap**, the engine computes the exact single-burn retrograde Hohmann transfer $\Delta v$ required to lower perigee to $200\ \text{km}$ guaranteed atmospheric capture ($99.08\ \text{m/s}$ from $550\ \text{km}$; $177.19\ \text{m/s}$ from $850\ \text{km}$).

### Decision 3: Coupled 50-Year Kessler-Cour-Palais Shell Population ODE

Both engines integrate a coupled 4-substep/year differential model over $50\ \text{years}$ tracking active satellites, derelict payloads from failed PMD ($L(1-\eta_{\text{PMD}})$), upper-shell rain-down flux, natural drag scrubbing ($\lambda_{\text{drag}}$), and hypervelocity catastrophic breakups ($\sigma_c = 1.6\times 10^{-5}\ \text{km}^2$, $\bar{v}_{\text{rel}} = 10.5\ \text{km/s}$, $N_{\text{frag}} = 160$ fragments $\ge 10\ \text{cm}$):

- Simultaneously projects the **Active Operator Policy** trajectory against an **FCC 99% PMD + Active CAM** mitigated baseline.
- Classifies the 50-year orbital shell into `SELF_CLEANING` ($\le 1.05\times$), `ELEVATED_GROWTH` ($1.05\text{–}1.75\times$), or `SUPERCRITICAL_CASCADE` ($> 1.75\times$).

### Decision 4: Cross-Language Verification & Mission Risk Dossier Export

- Exposed via FastAPI `POST /api/v1/environment/solar-drag` with strict Pydantic v2 bounds validation and documented in `openapi/openapi.yaml` (`v2.0.0`).
- Verified by **36 Python pytest tests** and **32 TypeScript Vitest tests** (68 total CI tests) asserting exact cross-engine parity (`933.402566 K`, `3.516035e-13 kg/m^3`, `1.0792 km/mo`, `4.807 yr`, `99.08 m/s`, `485.6` vs `191.4` Year-50 fragments).
- Unified 1-click **`HELIOS-DOSSIER-2.0`** JSON export aggregates shell geometry, ISL routing, CCSDS CDM, space weather drag, FCC 5-year compliance, and decade Kessler checkpoints for flight dynamics audits.

---

## 3. UI & Security Invariants Enforced in v2.0

- **Zero `innerHTML` / Zero SAST**: Three.js canvas mounting uses `container.replaceChildren(renderer.domElement)` with full WebGL geometry/material disposal on unmount.
- **Interactive 3D Inspection & Space Weather Coupling**: Clicking any satellite triggers `THREE.Raycaster` telemetry inspection with 1-click CAM target assignment, while Earth's Fresnel atmospheric shader dynamically shifts luminance and hue during $K_p \ge 5$ geomagnetic storms.
- **Bilingual `EN / VI` Operation**: Complete aerospace-grade English and Vietnamese localization with zero emojis and `0px` horizontal overflow across desktop (`1440x900`) and mobile (`390x844`).
