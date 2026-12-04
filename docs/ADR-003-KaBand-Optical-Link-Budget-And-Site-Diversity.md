# ADR-003: Ka-Band vs 1550 nm Optical Feeder-Link Budget, ITU-R P.838 Rain-Fade & Site Diversity Hardening

- **Status**: Accepted
- **Date**: 2026-12-04
- **Author**: Truong Van Tinh (Principal Systems Architect)
- **Repository**: `tvt987/helios-orbital-leo`
- **Extends**: [`ADR-001`](ADR-001-Optical-ISL-And-Conjunction-Avoidance.md), [`ADR-002`](ADR-002-Geomagnetic-Drag-And-FCC-Deorbit-Compliance.md)

---

## 1. Context & Problem Statement

In Low Earth Orbit (LEO) broadband mega-constellations, vacuum optical inter-satellite routing (`ADR-001`) only delivers end-to-end reliability if the space-to-ground **Feeder Link** can sustain gigabit-class throughput through Earth's troposphere:

1. **Tropical Monsoon Ka-Band Rain Fade**:
   Wideband Ka-band (`28 GHz`) and Q/V-band (`40 GHz`) feeder gateways deliver multi-gigabit DVB-S2X throughput in clear sky, yet suffer severe hydrometeor absorption and scattering during tropical convective rainstorms (e.g., `65 mm/hr` monsoon cells in Ho Chi Minh City `SGN` or Singapore `SIN`, inducing `> 35 dB` slant-path attenuation and driving standard links into complete `LINK_OUTAGE`).
2. **Complementary `1550 nm` Optical FSO Cloud Attenuation**:
   Coherent `1550 nm` Free-Space Optical (FSO) feeder downlinks deliver `10 Gbps` DWDM capacity in clear sky without RF spectrum licensing constraints, yet are completely blocked by optically thick cloud layers (`>= 50%` opaque cumulus).
3. **Frontend Performance & Defense-in-Depth Hardening**:
   Shipping a 3D Three.js orbital scene plus five engineering workbenches requires strict **React.lazy + Suspense** route/module splitting to keep initial critical JS compact, combined with an **OWASP-compliant Content-Security-Policy (CSP)** enforcing zero `unsafe-eval` and zero inline script execution.

---

## 2. Architectural Decisions

### Decision 1: Exact Spherical-Earth Slant Range, Friis FSPL & ITU-R P.838-3 / P.618 Rain Attenuation

Both `services/orbital-engine-python/app/astrodynamics.py` (`POST /api/v1/link/budget`) and `web/orbital-mission-control/src/engines/orbitalEngine.ts` implement exact deterministic link-budget parity:

$$d(\varepsilon, h) = \sqrt{(R_E \sin\varepsilon)^2 + 2 R_E h + h^2} - R_E \sin\varepsilon$$

$$\text{FSPL}_{\text{dB}} = 20 \log_{10}\!\left(\frac{4\pi \, d \, f}{c}\right)$$

$$\gamma_R = k(f)\, R^{\alpha(f)}\ [\text{dB/km}], \qquad L_{\text{eff}} = \frac{h_R / \sin\varepsilon}{1 + (h_R / \sin\varepsilon)\cos\varepsilon\,(0.035 + 0.0028 R)}, \qquad A_{\text{rain}} = \gamma_R L_{\text{eff}}$$

where $(k, \alpha)$ are log-linearly interpolated from ITU-R P.838-3 circular-polarization reference tables across `10–45 GHz` (`k = 0.1964, alpha = 0.968` at `28 GHz`), and convective storm-cell contraction bounds low-elevation slant path length realistically.

### Decision 2: ETSI EN 302 307-2 DVB-S2X ACM Ladder & 1-Click Site Diversity Handover

Receiver Carrier-to-Noise Density ($C/N_0 = \text{EIRP} - L_{\text{total}} + G/T + 228.6\ \text{dB-Hz}$) and symbol SNR ($E_s/N_0 = C/N_0 - 10\log_{10}(R_s)$ with $\alpha_{\text{roll}} = 0.10$) drive a 10-step ETSI DVB-S2X Adaptive Coding & Modulation (ACM) ladder from **`256APSK 3/4` (`5.90 bps/Hz`, `19.6 dB`)** down to **`QPSK 1/4 VL-SNR` (`0.49 bps/Hz`, `-2.35 dB`)** and **`LINK_OUTAGE`**.

- At `550 km, 35° elevation, 28 GHz, 500 MHz`:
  - **Clear Sky (`0 mm/hr`)**: `256APSK 3/4` -> **`2,681.8 Mbps`** Ka RF | **`10,000 Mbps`** `1550 nm` Optical (`OPTICAL_1550NM` recommended).
  - **Heavy Rain (`25 mm/hr`, `35%` cloud)**: `19.90 dB` rain fade -> `8PSK 3/5` -> **`809.1 Mbps`** Ka RF (`KA_BAND_RF` recommended while clouds degrade FSO).
  - **Tropical Monsoon (`65 mm/hr`, `92%` cloud)**: `35.54 dB` rain fade -> **`0.0 Mbps` (`LINK_OUTAGE`)** (`SITE_DIVERSITY_REQUIRED`).
  - **1-Click Site Diversity Handover** (rerouting over vacuum ISL to a geographically separated dry gateway `> 40 km` away with `1.5 mm/hr, 10% cloud`): restores **`2,681.8 Mbps` (> 1.4 Gbps SLA)** on Ka-band and **`10,000 Mbps`** on Optical FSO!

### Decision 3: `React.lazy` + `Suspense` Code-Splitting & Strict OWASP CSP

- `OrbitalScene3D`, `ConjunctionLabPanel`, `TelemetryExportPanel`, `SolarStormKesslerLab`, `LinkBudgetDiversityLab`, `LatencyComparisonChart`, and `BPlaneConjunctionPlot` are dynamically imported via `React.lazy` behind aerospace telemetry `Suspense` skeleton fallbacks.
- Initial entry bundle `index-*.js` dropped **36.8%** (`98.00 kB` -> `61.94 kB` raw; `31.50 kB` -> `22.99 kB` gzip) while isolating `three-vendor` (`489.69 kB`) from critical initial execution.
- `index.html` enforces a strict OWASP `<meta http-equiv="Content-Security-Policy">` allowing `script-src 'self'` (zero `unsafe-eval`, zero `unsafe-inline` scripts), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and strict `referrer` policy.

---

## 3. Verification Matrix

- **Backend Parity (`pytest`)**: **52 tests** covering Keplerian/Walker-Delta, ISL Dijkstra, Foster-1992/Hohmann/Tsiolkovsky, Harris-Priester/FCC/Kessler, and ITU-R P.838/DVB-S2X/Site Diversity + FastAPI `/api/v1/link/budget`.
- **Frontend Parity (`Vitest`)**: **48 tests** asserting identical numerical anchor outputs (`d = 891.53 km`, `FSPL = 180.39 dB`, `fade = 19.90 dB`, `C/N0 = 93.71 dB-Hz`, `809.1 Mbps` primary -> `2,681.8 Mbps` diversity), EN/VI i18n dictionary key parity, and zero-emoji UI invariant.
- **Total CI Verification**: **100 deterministic tests** (`52` pytest + `48` Vitest), `0` SAST findings, `0` console/page errors, `0px` horizontal overflow across Desktop (`1440x900`) and Mobile (`390x844`).
