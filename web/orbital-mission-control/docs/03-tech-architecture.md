# 03. Công Nghệ Bên Trong / Tech Stack & Architecture — HELIOS-ORBITAL-LEO

> Kiến trúc monorepo song ngữ **Python 3.12 FastAPI + React 18 / TypeScript / Three.js r170**, đạt tương đồng số học tất định tuyệt đối qua bộ vector chuẩn `tests/golden_vectors.json` (v4.0.0), tối ưu mượt `60 FPS` cho cả GPU phần cứng và SwiftShader (0 `PointLight`, 0 `backdrop-filter`), chia gói `React.lazy` tối giản và bảo vệ bằng **OWASP Strict CSP**.

---

## 1. Bảng Công Nghệ Chính Xác / Exact Verified Technology Stack

| Lớp (Layer) | Công nghệ & Phiên bản thực tế | Vai trò kiến trúc (Role) | Nguồn kiểm chứng |
| :--- | :--- | :--- | :--- |
| **Frontend Runtime** | `react ^18.3.1`, `react-dom ^18.3.1` | Giao diện Mission Control sử dụng `React.lazy`, `Suspense`, `startTransition`, `useDeferredValue` | `web/orbital-mission-control/package.json` |
| **3D WebGL2 & Shaders** | `three ^0.170.0`, `@types/three ^0.170.0` | Động cơ WebGL2 3D, 4 custom GLSL shaders, procedural PBR & PMREM, raycasting & Living World rig | `web/orbital-mission-control/package.json` |
| **Language & Build** | `typescript ^5.7.2`, `vite ^6.0.3`, `@vitejs/plugin-react ^4.3.4` | Strict TS (`strict: true`, `noUnusedLocals`), Rollup `manualChunks` tách vendor/3D/workbench | `tsconfig.json`, `vite.config.ts` |
| **Frontend Test Suite** | `vitest ^2.1.8` (`v2.1.9` runtime), Node.js `22` | 123+ bài test (parity golden vectors, astrodynamics, Wave 11/18 smoothness, activity director, docs) | `vitest.config.ts`, `ci-and-deploy.yml` |
| **Backend Microservice** | Python `3.12`, `fastapi==0.115.6`, `uvicorn[standard]==0.34.0`, `pydantic==2.10.4` | Dịch vụ REST Astrodynamics (10 endpoints), xác thực biên Pydantic v2, tài liệu `openapi/openapi.yaml` (3.1.0) | `services/orbital-engine-python/requirements.txt` |
| **Backend Test Suite** | `pytest==8.3.4`, `httpx==0.28.1` | 77 bài test kiểm chứng công thức quỹ đạo, API validation và đồng nhất với `tests/golden_vectors.json` | `services/orbital-engine-python/tests/` |
| **Deployment & Infra** | Docker Compose (`node:22-alpine`, Python Dockerfile), GitHub Actions | Tự động hóa song song Backend Pytest + Frontend Vitest/Vite Build và phát hành lên GitHub Pages | `docker-compose.yml`, `.github/workflows/ci-and-deploy.yml` |

---

## 2. Kiến Trúc Tổng Thể & Tương Đồng Song Ngữ / Modular Dual-Language Architecture

```text
+------------------------------------------------------------------------------+
|                       HELIOS-ORBITAL-LEO MONOREPO (v3.0)                     |
+------------------------------------------------------------------------------+
|                                                                              |
|  [SHARED CONTRACT: tests/golden_vectors.json (v4.0.0) & openapi/openapi.yaml]|
|                     |                                     |                  |
|                     v                                     v                  |
|  +-----------------------------------+   +---------------------------------+ |
|  | Backend: Python 3.12 + FastAPI    |   | Frontend: React 18 + Three.js   | |
|  | services/orbital-engine-python/   |   | web/orbital-mission-control/    | |
|  |  - app/astrodynamics.py           |   |  - src/engines/orbitalEngine.ts | |
|  |  - app/main.py (10 REST routes)   |   |  - src/engines/orbitalActivity  | |
|  |  - tests/ (77 pytest)             |   |      Director.ts (4 phases)     | |
|  +-----------------------------------+   |  - src/graphics/ (GLSL + PBR +  | |
|                                          |      LivingOrbitalActorsRig)    | |
|                                          |  - src/tools/ (SHA-256 Replay + | |
|                                          |      LiveShaderMaterialInsp.)   | |
|                                          |  - src/components/ (Lazy UI +   | |
|                                          |      ProjectDocsDrawer)         | |
|                                          +---------------------------------+ |
+------------------------------------------------------------------------------+
```

### Danh Mục 10 REST API Endpoints (`services/orbital-engine-python/app/main.py`)

| Method | Route | Chức năng chính |
| :--- | :--- | :--- |
| `GET` | `/health` | Trạng thái dịch vụ `v3.0.0`, hằng số WGS84 (`GM_EARTH`, `R_EARTH`) và số trạm mặt đất |
| `GET` | `/api/v1/stations` | Trả danh sách 7 trạm quang mặt đất (`NYC`, `LON`, `FRA`, `SIN`, `SGN`, `TYO`, `SYD`) |
| `GET` | `/api/v1/constellation/state` | Giải trạng thái ECI chòm sao Walker-Delta, vận tốc/chu kỳ Keplerian, lưới ISL và mảnh vỡ |
| `POST` | `/api/v1/routing/isl-vs-fiber` | Định tuyến Dijkstra đa trạm Optical ISL (hỗ trợ `excluded_sat_ids`) đối chiếu cáp quang biển |
| `POST` | `/api/v1/conjunction/avoidance-burn` | Tính Foster-1992 2D `Pc`, đốt Hohmann `Delta v`, nhiên liệu Tsiolkovsky và CCSDS CDM |
| `GET` | `/api/v1/ephemeris/tle` | Sinh danh mục `NORAD TLE` 69 ký tự kèm checksum Modulo-10 cho toàn chòm sao |
| `POST` | `/api/v1/environment/solar-drag` | Khí quyển Harris-Priester/Jacchia-70, rã quỹ đạo King-Hele RK2, kiểm định FCC 5 năm & Kessler 50 năm |
| `POST` | `/api/v1/link/budget` | Ngân sách liên kết Ka-Band vs 1550 nm FSO, suy hao mưa ITU-R P.838-3, DVB-S2X ACM & Site Diversity |
| `GET` | `/api/v1/astrodynamics/j2` | Tính tốc độ tiến động thế kỷ `J2` (`RAAN`, cận điểm, chu kỳ nút và phát hiện quỹ đạo đồng bộ Mặt Trời SSO) |
| `POST` | `/api/v1/link/optical-isl` | Tính ngân sách công suất và dung lượng Shannon cho liên kết quang 1550 nm liên vệ tinh |

---

## 3. Các Động Cơ Tính Toán Vật Lý & Đồ Họa 3D / Physics & 3D Rendering Engines

### A. Động Cơ Thiên Văn Động Lực (`src/engines/orbitalEngine.ts` & `app/astrodynamics.py`)
- **Walker-Delta & WGS84 `J2` Perturbation**: Chuẩn `GM_EARTH = 398600.4418 km^3/s^2`, `R_EARTH = 6371.0 km`, `R_EARTH_EQUATORIAL = 6378.137 km`, `J2_EARTH = 1.08262668e-3`. Hỗ trợ giải quỹ đạo đồng bộ Mặt Trời SSO (`97.59 deg` @ `550 km`, `~+0.986 deg/day`) và góc nghiêng tới hạn `63.435 deg`.
- **4-Terminal Optical ISL Mesh & Multi-Gateway Dijkstra**: Mỗi vệ tinh có 2 cổng nội mặt phẳng và tối đa 2 cổng liên mặt phẳng với điều kiện thông thoáng khí quyển `>= R_E + 50 km` và tầm bắn `<= 4,800 km`; mỗi trạm mặt đất nối tối ưu vào top 3 vệ tinh gần nhất.
- **Foster-1992 2D Polar Midpoint Quadrature**: Tích phân xác suất va chạm trên đĩa Hard-Body Radius bằng lưới cực tất định `16 x 32` (`< 0.05 ms/lần`), kết hợp Hohmann Vis-Viva và phương trình Tsiolkovsky.
- **Harris-Priester 15 tầng + Adaptive RK2 + Kessler 50 năm**: Bảng nhiệt quyển chuẩn `120–1000 km`, hiệu chỉnh nhiệt độ ngoại quyển Jacchia-70, tích phân RK2 thích nghi bước `<= 2 km` tới độ cao tái nhập `120 km`, và hệ ODE 4 bước phụ/năm cho mật độ mảnh vỡ.
- **ITU-R P.838-3 & ETSI EN 302 307-2 DVB-S2X**: Nội suy log-tuyến tính hệ số mưa `(k, alpha)` từ `10–45 GHz`, thang điều chế 10 bậc (`256APSK 3/4` -> `QPSK 1/4 VL-SNR`) và mô hình Site Diversity.

### B. Hệ Thống Shader GLSL Tùy Biến & Procedural PBR (`src/graphics/`)
- **4 Custom GLSL Shaders (`orbitalShaders.ts`)**:
  1. `OrbitalEarthHorizonGLSL`: Tán xạ khí quyển Rayleigh theo góc nhìn Fresnel kết hợp dải cực quang điện từ 2-octave FBM (xanh lục `557.7 nm O-I` -> tím/đỏ `630 nm N2+`) mở rộng vĩ độ theo `uKpIndex`.
  2. `EarthTerminatorSurfaceGLSL`: Bề mặt Trái Đất đa lớp (đại dương phản xạ GGX, lục địa, mây 2-octave trôi theo thời gian, đường hoàng hôn terminator và mạng điểm sáng đô thị ban đêm độ phân giải cao).
  3. `KryptonIonPlumeGLSL`: Luồng plasma động cơ ion Hall-effect Krypton có sóng xung kích Mach shock diamonds và điều chế lực đẩy.
  4. `PhotonicIslFilamentGLSL`: Tia laser quang 1550 nm lõi Gaussian + vầng tán xạ additive suy giảm theo khoảng cách.
- **Procedural PBR Foundry (`aerospacePbr.ts`, `proceduralPbrFoundry.ts`, `proceduralPmrem.ts`)**: Sinh hoàn toàn bằng toán học các map albedo/roughness/normal (`DataTexture`) cho lá vàng Gold Kapton MLI (nhiễu Worley tạo nếp gấp nhiệt), pin quang điện mặt trời, titan phay xước, carbon rèn và môi trường phản chiếu `ObsidianLabPMREM`, khóa cứng biên độ Sobel `normalStrength <= 0.65`.
- **Orbital Robotics Choreography (`orbitalActivityDirector.ts` + `livingOrbitalActors.ts`)**: Dùng hàm `evaluateChoreographyPoseInto` ghi trực tiếp vào đối tượng `pose` cấp phát sẵn và scratch vectors trong `LivingOrbitalActorsRig` (giải 2-link IK cho cánh tay robot Canadarm-3 trên tàu MEV-3 và bám mục tiêu laser trên vệ tinh đánh chặn) — **0 cấp phát bộ nhớ heap mỗi khung hình**, giải phóng triệt để toàn bộ geometry/material trong `dispose()`.

---

## 4. Chiến Lược Chống Lag 60 FPS (Hardware GPU & SwiftShader)

Được cưỡng chế tự động bởi `src/graphics/studioStageRuntime.ts` và kiểm thử hồi quy trong `src/engines/wave9Smoothness.test.ts`:

1. **0 PointLights trên toàn sân khấu 3D**: Tuyệt đối không tạo `THREE.PointLight` (tránh bùng nổ phép tính fragment shader trên SwiftShader). Chiếu sáng sử dụng `DirectionalLight` (Mặt Trời + ánh phản chiếu Trái Đất), `HemisphereLight`, bản đồ môi trường `ObsidianLabPMREM` và tự phát xạ kiểm soát trên vật liệu.
2. **Tự động phân tầng GPU (`detectRenderTier`)**:
   - `balanced-swiftshader` (phần mềm / CI): `maxDpr = 1.0`, `shadowMapSize = 512`, `enableBloom = false`, `shadowAutoUpdate = false`, bộ điều nhịp khung `145 ms`.
   - `high-gpu` (iGPU & dGPU thực tế): iGPU giới hạn `maxDpr = 1.25`, dGPU `maxDpr = 1.5`, `shadowMapSize = 1024`, shadow map được cache tĩnh và chỉ cập nhật khi ánh sáng/cảnh thay đổi (`invalidateShadows()`).
3. **Chủ động dừng WebGL khi không hiển thị (0% GPU lãng phí)**:
   - `document.visibilitychange` (`document.hidden`) dừng vòng lặp khi chuyển tab.
   - `IntersectionObserver` (`threshold: 0.05`) dừng render khi khung 3D cuộn ra khỏi màn hình.
   - Sự kiện `tvt:pause-bg-webgl` tự động đóng băng WebGL khi mở hộp thoại phím tắt hoặc trình đọc tài liệu `ProjectDocsDrawer`.
   - Làm mượt cuộn trang (`handleScrollBurst` 220 ms) và bảo vệ chống kẹt cuộn (chỉ zoom WebGL khi giữ `Ctrl`/`Meta`/`Alt`).
4. **Hàng rào đồng bộ GPU & Zero-GC Loop**: `preserveDrawingBuffer: false`, WebGL2 `gl.fenceSync(SYNC_GPU_COMMANDS_COMPLETE)` chống nghẽn hàng đợi lệnh, `clampDeltaTime <= 0.05 s`, cập nhật chỉ số FPS/Clock/Callout trực tiếp qua DOM refs (0 `setInterval`, 0 `setState` liên tục mỗi frame) và **0px `backdrop-filter`** trên toàn bộ CSS.

---

## 5. Tách Gói Code-Splitting & Bảo Mật OWASP Strict CSP

- **Vite Rollup Manual Chunks (`vite.config.ts`)**: Chuẩn hóa dấu gạch chéo Windows (`id.split("\\").join("/")`), cấu hình `base: "./"` tương thích GitHub Pages subpath, và tách gọn các chunk độc lập (`react`, `three`, `graphics-aaa`, `workbench-deep`, `orbital-wave13-tools`, cùng lazy chunk riêng cho `ProjectDocsDrawer`).
- **OWASP Content-Security-Policy (`index.html`)**:
  ```text
  default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self';
  worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'
  ```
  - Không `unsafe-eval`, không script inline, không phụ thuộc CDN ngoài (`fonts.googleapis.com`, `unpkg.com`, `jsdelivr`), bật `referrer: strict-origin-when-cross-origin`.
- **Zero-XSS Markdown Reader & Signed Replay Codec**:
  - `ProjectDocsDrawer.tsx` phân tích Markdown sang thuần phần tử React JSX — **0 `dangerouslySetInnerHTML`**, **0 `innerHTML`**, **0 `eval`**, và chỉ cho phép giao thức liên kết an toàn (`https://`, `http://`, `#`).
  - `src/tools/deterministicReplayCodec.ts` sử dụng `SplitMix32 + FNV-1a`, JSON chuẩn hóa số nguyên micro, phòng chống prototype-pollution (`Object.create(null)`, chặn `__proto__`/`constructor`/`prototype`) và đối chiếu chữ ký WebCrypto `SHA-256` theo thời gian hằng (`timingSafeHexEqual`).
