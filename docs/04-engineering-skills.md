# 04. Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix — HELIOS-ORBITAL-LEO

> Ma trận năng lực **Solution Architect & Principal/Senior Systems Engineer** được chứng minh trực tiếp bằng mã nguồn, thuật toán vật lý, shader 3D, tối ưu hiệu năng WebGL2 và quy trình kiểm thử tự động trong dự án `helios-orbital-leo`.

---

## 1. Kiến Trúc Hệ Thống & Thiết Kế Giải Pháp / Solution & Systems Architecture

- **Dual-Language Deterministic Digital Twin**: Thiết kế đồng thời bộ giải backend **Python 3.12 FastAPI** (`services/orbital-engine-python/app/astrodynamics.py`) và bản sao chạy trình duyệt **TypeScript** (`web/orbital-mission-control/src/engines/orbitalEngine.ts`) chia sẻ hợp đồng số học duy nhất qua `tests/golden_vectors.json` (v4.0.0) — đạt độ lệch số học xấp xỉ 0 giữa máy chủ và trình duyệt.
- **Architecture Decision Records (ADRs) & API-First Design**: Ghi chép đầy đủ quyết định kiến trúc, đánh đổi kỹ thuật và ràng buộc tuân thủ trong 3 tài liệu `docs/ADR-001`..`ADR-003`, đồng bộ chuẩn hóa đặc tả **OpenAPI 3.1.0** (`openapi/openapi.yaml`) với xác thực biên chặt bằng **Pydantic v2** cho cả 10 REST endpoints.
- **Containerized Multi-Service Orchestration**: Đóng gói sẵn Docker (`Dockerfile`, `docker-compose.yml`) tích hợp HTTP `healthcheck` giữa `orbital-engine:8080` và `mission-control-web:4173`, song song hỗ trợ triển khai static zero-cost lên GitHub Pages.

---

## 2. Toán Ứng Dụng, Vật Lý Vũ Trụ & Giải Thuật / Applied Math, Physics & Algorithms

- **Cơ học Quỹ đạo & Nhiễu loạn `J2`**: Giải phương trình hai vật thể Keplerian, chòm sao Walker-Delta `i:T/P/F`, biến đổi hệ tọa độ ECI/ECEF và tốc độ tiến động thế kỷ `J2` (xác định quỹ đạo đồng bộ Mặt Trời SSO `97.59 deg` và góc tới hạn `63.435 deg`).
- **Tích phân Số & Phương trình Vi phân (Numerical Methods)**:
  - **Foster-1992 2D Polar Midpoint Quadrature (`16 x 32`)**: Tích phân mật độ chuẩn 2 chiều trên miền đĩa Hard-Body Radius không phụ thuộc thư viện nặng SciPy.
  - **Adaptive RK2 Midpoint Integrator**: Tích phân suy giảm bán trục lớn King-Hele xuống độ cao tái nhập `120 km` với bước thích nghi `<= 2.0 km` và nội suy cắt biên chính xác.
  - **Coupled 50-Year Kessler ODE**: Hệ phương trình vi phân liên hợp 4 bước phụ/năm mô phỏng nguồn rác PMD, tốc độ tự làm sạch khí quyển và bùng nổ mảnh vỡ siêu vận tốc.
- **Lý thuyết Đồ thị & Kỹ thuật Viễn thông**:
  - Thuật toán **Dijkstra đa trạm mặt đất** có xử lý ràng buộc hình học che khuất khí quyển (`R_E + 50 km`), ngân sách tầm quang `4,800 km` và tái định tuyến tức thời khi cô lập nút vệ tinh (`excludedSatIds`).
  - Tính toán truyền sóng không gian thực tế: cự ly nghiêng cầu, **Friis FSPL**, suy hao mưa **ITU-R P.838-3**, **Shannon-Hartley** quang học 1550 nm và thang điều chế **ETSI EN 302 307-2 DVB-S2X ACM**.

---

## 3. Đồ Họa 3D Thời Gian Thực, WebGL2 & GLSL / Real-Time 3D Graphics Engineering

- **Lập trình GLSL Shader thuần (`orbitalShaders.ts`)**: Xây dựng 4 bộ vertex/fragment shader chuyên biệt (`OrbitalEarthHorizonGLSL`, `EarthTerminatorSurfaceGLSL`, `KryptonIonPlumeGLSL`, `PhotonicIslFilamentGLSL`) tuân thủ nghiêm ngặt ngân sách `2-octave FBM` để đạt 60 FPS ngay cả trên bộ dựng phần mềm.
- **Procedural PBR & Image-Based Lighting (`aerospacePbr.ts`, `proceduralPmrem.ts`)**: Tổng hợp `DataTexture` không cần tài nguyên ảnh nặng bên ngoài (nhiễu Worley tạo nếp nhăn lá vàng Gold Kapton MLI, pin mặt trời, titan, carbon, bản đồ pháp tuyến Sobel giới hạn `normalStrength <= 0.65` và môi trường phản xạ `ObsidianLabPMREM`).
- **Rigging & Orbital Robotics Choreography (`livingOrbitalActors.ts`, `orbitalActivityDirector.ts`)**: Dựng hình học khớp động bằng Three.js (`LatheGeometry`, `ExtrudeGeometry`, giải động học ngược 2-khớp giải tích 2-link IK không cấp phát bộ nhớ) cho tàu bảo dưỡng MEV-3 cánh tay robot Canadarm-3, đường ống bơm nhiên liệu lạnh phát xung, vệ tinh đánh chặn mảnh vỡ Kessler kèm tia laser cắt gọt & vòng tâm ngắm 3D, chùm laser quang ISL 1550 nm và vòng Delta-V theo máy trạng thái hữu hạn 4 pha với hàm tắt dần mũ độc lập tốc độ khung hình (`1 - exp(-k * dt)`).
- **3D Raycasting & Live Diagnostics**: Bắt tương tác trực tiếp trên lưới 3D (ellipsoid 3-sigma và 72 vệ tinh), chiếu nhãn callout 3D->2D không cấp phát bộ nhớ (`spatialToolsOverlay.ts`) và tích hợp trình kiểm tra vật liệu/shader thời gian thực (`liveShaderMaterialInspector.ts`).

---

## 4. Kỹ Thuật Tối Ưu Hiệu Năng Frontend / Performance & Runtime Engineering

- **Zero-Allocation Render Loop & Direct-DOM HUD**: Tiền cấp phát toàn bộ scratch pool (`Vector3`, `Quaternion`, `Matrix4`, `Color`, `Raycaster`) bên ngoài `requestAnimationFrame`; cập nhật FPS, đồng hồ `T+HH:MM:SS` và tọa độ callout qua DOM refs trực tiếp — loại bỏ 100% `setInterval` và `setState` theo khung hình.
- **Hardware vs Software GPU Tiering**: Tự động phát hiện SwiftShader / iGPU / dGPU (`detectRenderTier`), đóng băng cập nhật bóng thừa (`shadowAutoUpdate: false`), kiểm soát hàng đợi GPU bằng `gl.fenceSync`, và cắt 100% tải GPU nền khi chuyển tab, cuộn khuất màn hình hoặc mở modal (`tvt:pause-bg-webgl`).
- **React 18 Concurrent UI & Lean Bundles**: Kết hợp `useDeferredValue`, `startTransition`, `React.lazy` + `Suspense`, và chiến lược Rollup `manualChunks` đa nền tảng để giữ bundle khởi tạo nhẹ và giao diện thanh trượt phản hồi tức thì không khựng khung hình.

---

## 5. Bảo Mật, Mật Mã Học & Chuẩn Hàng Không / Security, Crypto & Aerospace Standards

- **OWASP Defense-in-Depth**: Áp dụng chính sách **Strict CSP** (`0` `unsafe-eval`, `0` CDN ngoài, `object-src 'none'`), trình đọc tài liệu Markdown thuần JSX loại bỏ tuyệt đối bề mặt tấn công XSS (`0` `dangerouslySetInnerHTML`), và phòng chống prototype pollution (`Object.create(null)`).
- **Tamper-Evident Deterministic Replay (`deterministicReplayCodec.ts`)**: Thiết kế giao thức mã hóa URL Base64URL tích hợp PRNG `SplitMix32 + FNV-1a`, canonical JSON số nguyên micro (đồng nhất bit giữa Node/Python/.NET) và ký kiểm chứng **WebCrypto SHA-256** so sánh hằng thời gian (`timingSafeHexEqual`).
- **Tuân thủ Tiêu chuẩn Công nghiệp Vũ trụ**: Xuất dữ liệu chuẩn **CCSDS 508.0-B-1 CDM** (XML & JSON), định dạng **NORAD TLE 69 ký tự** đúng checksum Modulo-10 và kiểm toán tự động luật **FCC 47 CFR 25.114** (5-year de-orbit).

---

## 6. Kiểm Thử Tự Động, QA & CI/CD / Testing Rigor & Delivery Discipline

| Hạng mục năng lực (Competency) | Hiện vật thực tế trong Repo (Verified Artifact) | Bằng chứng định lượng (Evidence) |
| :--- | :--- | :--- |
| **Cross-Language Parity Testing** | `tests/golden_vectors.json`, `services/.../test_golden_vectors.py`, `src/engines/goldenVectors.test.ts` | `77` Python `pytest` + `123+` TypeScript `Vitest` kiểm chứng đồng nhất đến `1e-5` |
| **Smoothness & Invariant Guards** | `src/engines/wave9Smoothness.test.ts`, `src/engines/orbitalActivityDirector.test.ts` | Khóa cứng `0` PointLight, `0` `backdrop-filter`, `0` `setInterval`, `0` `unsafe-eval`, `0` UI emoji, đủ `.dispose()` |
| **Documentation Integrity Tests** | `src/components/__tests__/projectDocs.test.ts` | Xác nhận 4 tệp `docs/*.md` không rỗng, đủ cấu trúc song ngữ, `0` emoji và `0` thẻ HTML tiêm nhiễm |
| **Multi-Viewport Visual QA** | Playwright headless Chromium + SwiftShader (`1440x900` Desktop & `390x844` Mobile) | `0` console/page error, `0px` tràn ngang (horizontal overflow), nghiệm thu trực quan ảnh chụp |
| **Automated CI/CD Pipeline** | `.github/workflows/ci-and-deploy.yml` | Chạy song song Python 3.12 + Node 22, typecheck `tsc --noEmit`, build & tự động deploy GitHub Pages |
