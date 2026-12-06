# 01. Tổng Quan Dự Án / Project Overview — HELIOS-ORBITAL-LEO (v3.0)

> **Hệ thống Bản sao Số Điều khiển Quỹ đạo LEO (Flight Dynamics System Digital Twin)** kết hợp chòm sao vệ tinh Walker-Delta, định tuyến laser quang học liên vệ tinh Optical ISL 1550 nm, phòng tránh va chạm mảnh vỡ Kessler theo mô hình Foster-1992 2D B-Plane và Hohmann/Tsiolkovsky CAM, khí động học bão từ Mặt Trời chuẩn FCC 5 năm, và ngân sách liên kết Ka-Band (28 GHz) / Optical FSO kèm Site Diversity.

---

## 1. Bối Cảnh Bài Toán Thực Tế / Real-World Aerospace Domain Problem

### Tiếng Việt
Các mạng chòm sao vệ tinh quỹ đạo Trái Đất tầm thấp (LEO Mega-Constellations ở độ cao 400–1200 km, điển hình là vỏ quỹ đạo 550 km) phải đồng thời giải quyết bốn bài toán kỹ thuật hàng không vũ trụ có tính ràng buộc chặt chẽ với nhau:

1. **Độ trễ truyền dẫn liên lục địa vượt giới hạn cáp quang biển**: Ánh sáng truyền trong lõi thủy tinh silica SMF-28 của cáp quang biển (chiết suất `n = 1.47`) chỉ đạt vận tốc `v_fiber = c / 1.47 ≈ 203,940 km/s`, đồng thời tuyến cáp thực tế phải chịu hệ số vòng tránh địa hình `1.25x` so với cung tròn lớn. Ngược lại, liên kết quang học liên vệ tinh (Optical ISL 1550 nm) truyền trong chân không với vận tốc ánh sáng `c = 299,792.458 km/s` (nhanh hơn 47%), giúp rút ngắn độ trễ khứ hồi (RTT) cho các hành lang dài như `NYC-TYO`, `FRA-SYD`, `SGN-NYC` và `LON-SIN`.
2. **Nguy cơ va chạm siêu vận tốc & Chuỗi Kessler (Kessler Syndrome)**: Ở độ cao `550 km`, vận tốc quỹ đạo đạt `7.589 km/s`. Khi chạm trán mảnh vỡ từ các vụ thử ASAT hoặc va chạm lịch sử (`COSMOS-1408`, `FENGYUN-1C`, `IRIDIUM-33`, `COSMOS-2251`, `SL-16-RB`), vận tốc đóng tương đối đạt `9.6–14.2 km/s`. Trung tâm Flight Dynamics System (FDS) phải tính chính xác xác suất va chạm 2D B-Plane (`Foster-1992 Pc`), kích hoạt động cơ đốt tránh va chạm (CAM) khi vượt ngưỡng đỏ NASA CARA (`Pc >= 1e-4`), định lượng nhiên liệu theo phương trình tên lửa Tsiolkovsky, và phát hành bản tin chuẩn CCSDS 508.0-B-1 CDM cùng bộ tham số NORAD TLE.
3. **Bão từ Mặt Trời & Quy chuẩn hủy quỹ đạo 5 năm của FCC (47 CFR 25.114)**: Trong các đợt cực đại Mặt Trời (`F10.7` lên tới `300 sfu`) và bão địa từ cực mạnh `G5` (`Kp = 9.0`), nhiệt độ ngoại quyển tăng vọt (`933.4 K -> 1813.7 K`) làm mật độ nhiệt quyển ở `550 km` giãn nở gấp `15.7 lần`, gây suy giảm độ cao mạnh và đốt cạn ngân sách nhiên liệu duy trì quỹ đạo. Đồng thời, các vệ tinh ở vỏ cao (`700–1000 km`) không thể tự rã quỹ đạo trong hạn 5 năm của FCC nếu thiếu xung đốt hạ cận điểm chủ động và tỷ lệ Post-Mission Disposal (PMD >= 90%).
4. **Suy hao mưa nhiệt đới trên băng tần Ka & che khuất mây trên quang học FSO**: Trạm mặt đất băng tần Ka (`28 GHz`) đạt băng thông đa gigabit (`2.68 Gbps` ở `256APSK 3/4`) nhưng chịu suy hao mưa cực đại theo chuẩn `ITU-R P.838-3` (vượt `35 dB` khi mưa gió mùa `65 mm/hr` tại `SGN` hoặc `SIN`), gây mất liên kết hoàn toàn (`LINK_OUTAGE`). Trong khi đó, tuyến quang học `1550 nm` (`10 Gbps`) lại bị chặn tuyệt đối bởi mây dày (`>= 50%`). Bài toán đặt ra là phối hợp thích nghi điều chế `DVB-S2X ACM` và chuyển mạch phân tập địa lý (`Site Diversity Handover`) để duy trì SLA `> 1.4 Gbps`.

### English
Low Earth Orbit (LEO) mega-constellations operating between `400 km` and `1,200 km` (anchored at the `550 km` reference shell) must solve four tightly coupled astrodynamics and communications engineering challenges in real time:

- **Intercontinental Low-Latency Vacuum Transport**: Subsea SMF-28 silica fiber propagates at `c / 1.47` with ~`1.25x` route tortuosity. A 4-terminal `1550 nm` Optical Inter-Satellite Link (ISL) mesh routes packets in vacuum at `299,792.458 km/s` (`+0.35 ms/hop` optical switching), outperforming terrestrial fiber across transoceanic corridors (`NYC-TYO`, `FRA-SYD`, `SGN-NYC`, `LON-SIN`).
- **Hypervelocity Debris Screening & Autonomous CAM Planning**: Evaluating `Foster-1992` 2D encounter B-plane collision probability (`Pc`) against cataloged fragmentation threats (`COSMOS-1408`, `FENGYUN-1C`, `IRIDIUM-33`, `SL-16-RB`), computing exact Hohmann Vis-Viva impulses and Tsiolkovsky propellant expenditure (`230 s` LMP-103S chemical vs `1,600 s` Krypton Hall-effect thrusters), and exporting CCSDS 508.0-B-1 CDMs and Modulo-10 checksummed NORAD TLEs.
- **Thermospheric Storm Drag & 50-Year Kessler Stability**: Modeling 15-layer Harris-Priester / Jacchia-70 density surges (`F10.7`, `Kp`), King-Hele RK2 natural de-orbit lifetime against the statutory FCC 5-year rule (`47 CFR 25.114`), and 50-year shell debris cascade trajectories.
- **Feeder-Link Tropospheric Resilience**: Combining spherical slant-range Friis FSPL, `ITU-R P.838-3` rain attenuation, `1550 nm` FSO cloud opacity, a 10-step `ETSI EN 302 307-2 DVB-S2X` ACM ladder, and 1-click dry-gateway Site Diversity handover.

---

## 2. Mục Tiêu Hệ Thống & Khả Năng Cốt Lõi / System Goals & Flagship Capabilities

| Module | Chức năng chính (VI) | Flagship Capability (EN) | Anchor Metrics |
| :--- | :--- | :--- | :--- |
| **3D Spatial Stage + Living World** | Sân khấu 3D WebGL2 tương tác với Đạo diễn Chuyến bay, tàu tiếp vận lớp Dragon, Trái Đất terminator/cực quang và chòm sao 72 vệ tinh | Interactive Three.js r170 WebGL2 stage featuring Living World choreography, Dragon docking, custom GLSL Earth/Aurora, and raycast inspection | `0` PointLights, `60 FPS` capped, `4` camera presets, `4` sequence phases |
| **01 Optical ISL Router** | Giải quỹ đạo Walker-Delta `i:T/P/F`, lưới laser 4 cổng quang, thuật toán Dijkstra đa trạm và cắt nút trực tiếp trên 3D | Walker-Delta Keplerian + `J2` precession solver, 4-terminal LOS ISL mesh (`<= 4,800 km`), multi-gateway Dijkstra vs SMF-28 fiber, live 3D node severing | `53 deg: 72/6/1` @ `550 km`, `v = 7.589 km/s`, `T = 95.6 min`, `7` gateways |
| **02 B-Plane CAM Lab** | Tích phân Foster-1992 2D cực `16x32`, đốt Hohmann nâng quỹ đạo, tính nhiên liệu Tsiolkovsky và đồ thị 3-sigma B-Plane | Deterministic `16x32` polar quadrature Foster `Pc`, Vis-Viva Hohmann phasing clearance, Tsiolkovsky propellant budget, 2D SVG B-plane audit | NASA CARA `RED >= 1e-4`, `AMBER >= 1e-5`, `Chem 230s` vs `Hall 1600s` |
| **03 Solar Storm & Kessler** | Khí quyển nhiệt quyển Harris-Priester/Jacchia-70, tích phân RK2 King-Hele, kiểm định FCC 5 năm và mô phỏng Kessler 50 năm | Harris-Priester 15-layer thermosphere, adaptive RK2 ballistic decay to `120 km`, FCC 5-year audit + retrograde perigee burn, 50-yr Kessler ODE | `15.7x` G5 density surge (`Kp 9`), `99.08 m/s` de-orbit from `550 km` |
| **04 Ka / Optical Feeder Link** | Tính suy hao mưa ITU-R P.838-3, điều chế thích nghi DVB-S2X 10 bậc, so sánh quang 1550 nm và chuyển mạch Site Diversity | Spherical slant-range FSPL, ITU-R P.838-3 rain fade (`10-45 GHz`), 10-step DVB-S2X ACM ladder, 1550 nm FSO cloud blackout, 1-click Site Diversity | `65 mm/hr` outage `0 Mbps` -> Diversity `2,681.8 Mbps` Ka / `10 Gbps` FSO |
| **05 Telemetry & Audit Export** | Xuất hồ sơ `HELIOS-DOSSIER-3.0`, bản tin `CCSDS 508.0-B-1 CDM` (XML & JSON), danh mục `NORAD TLE` 69 ký tự và mã `CDM REPLAY` ký SHA-256 | 1-click `HELIOS-DOSSIER-3.0` JSON, CCSDS CDM XML/JSON, Modulo-10 NORAD TLE catalog, printable A4 brief, signed URL replay tokens (`?replay=`) | Exact FE/BE parity verified by `200+` automated tests |

---

## 3. Hệ Sinh Thái 3D Living World / Wave 18 Living World 3D Actors

Được hiện thực hóa trong `src/graphics/livingOrbitalActors.ts` và điều phối bởi `src/engines/orbitalActivityDirector.ts`, sân khấu 3D không chỉ là một quả cầu vệ tinh tĩnh mà vận hành như một trung tâm điều khiển quỹ đạo sống động với 5 cụm thực thể tương tác theo 4 pha biên đạo (`ORBIT_WATCH -> DOCKING_LOCK -> SOLAR_DEPLOY -> DEBRIS_BURN`):

1. **Mission Control Flight Director & Holographic Orbit Console**: Nhân vật 3D Đạo diễn Chuyến bay mặc áo gile trắng chuẩn NASA với phù hiệu vàng, tai nghe boom-mic phát sáng cyan, khớp cổ/đầu/vai/khuỷu tay chuyển động biểu cảm theo từng pha (`SCAN`, `CONFIRM_LOCK`, `MONITOR_POWER`, `SIGN_OFF`) trước bàn điều khiển kính quang học với màn hình CanvasTexture `512x256`, quả địa cầu holographic xoay và anten quang mặt đất.
2. **Dragon-Class Orbital Resupply Spacecraft**: Tàu tiếp vận có thân áp suất dạng gumdrop (tạo hình bằng `LatheGeometry`), 3 cửa sổ sapphire phát sáng, vòng nối mũi titan, khiên nhiệt carbon rèn, khoang dịch vụ phía sau, cặp cánh pin mặt trời vàng/sapphire gập kiểu accordion tự bung mở và 4 cụm động cơ đẩy khí lạnh RCS xanh lam nhấp nháy theo nhịp tiếp cận.
3. **Orbital Hub Capture Lock Ring & Rendezvous Corridor**: Vòng khóa bắt mục tiêu gắn trên cổng mũi vệ tinh trung tâm với 4 cánh căn chỉnh titan cùng 4 vòng dẫn đường hành lang tiếp cận tự mờ dần khi tàu Dragon ghép nối khít (`z = 0.534` khớp vòng khóa `z = 0.334`).
4. **1550 nm Optical Downlink Laser Beam**: Chùm tia laser ngọc lục bảo / xanh lam nối từ cổng quang học của vệ tinh xuống anten bàn điều khiển với 5 gói photon bát diện chạy liên tục, tự đổi sắc sang hổ phách cảnh báo khi kích hoạt lệnh đốt tránh mảnh vỡ.
5. **Amber Delta-V Debris-Avoidance Burn Ring**: Vòng hào quang Delta-V màu hổ phách cùng 6 mũi tên vector cơ động quay quanh mặt phẳng động cơ đẩy phía sau khi thực hiện pha `DEBRIS_BURN` hoặc khi người dùng kích hoạt đốt Hohmann CAM.

---

## 4. Giá Trị Kinh Doanh & Hiệu Quả Kỹ Thuật / Business & Engineering ROI

- **Zero-Latency Static Deployment + Exact Server Parity**: Bộ giải vật lý chạy trực tiếp trên trình duyệt (TypeScript) với độ chính xác tương đồng tuyệt đối (`100% deterministic parity`) với microservice backend Python 3.12 FastAPI — cho phép triển khai bản demo tương tác ngay trên GitHub Pages với chi phí hạ tầng `0 USD` trong khi vẫn sẵn sàng nối API container (`docker-compose.yml`) cho môi trường sản xuất doanh nghiệp.
- **Compliance-Ready Aerospace Artifacts**: Sinh tự động bản tin `CCSDS 508.0-B-1 CDM` (XML/JSON), danh mục `NORAD TLE` có checksum Modulo-10, kiểm định luật `FCC 5-year de-orbit` và gói bằng chứng tái lập có chữ ký `SHA-256` (`?replay=`) giúp rút ngắn thời gian kiểm toán an toàn quỹ đạo.
- **Universal 60 FPS Hardware & Software Ergonomics**: Kiến trúc render tự nhận diện tier GPU (`high-gpu` vs `balanced-swiftshader`), không dùng `PointLight`, không `backdrop-filter`, tự tạm dừng WebGL khi mở hộp thoại hoặc chuyển tab (`tvt:pause-bg-webgl`, `visibilitychange`, `IntersectionObserver`), đảm bảo trải nghiệm mượt mà trên cả laptop văn phòng lẫn máy trạm đồ họa.
