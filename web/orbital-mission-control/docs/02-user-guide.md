# 02. Hướng Dẫn Sử Dụng / Interactive User Guide — HELIOS-ORBITAL-LEO

> Tài liệu hướng dẫn thao tác từng bước trên giao diện **Cryo-Space FDS Mission Control**, bao gồm điều khiển sân khấu 3D, biên đạo 4 pha **Orbital Robotics** (Tàu bảo dưỡng MEV-3 cánh tay Canadarm-3, bơm nhiên liệu lạnh, vệ tinh đánh chặn mảnh vỡ Kessler bằng laser & 1550 nm Optical ISL), phòng thí nghiệm **Foster Pc B-Plane CAM**, định tuyến **Optical ISL** và xuất hồ sơ kiểm toán.

---

## 1. Thanh Đầu Trang & Telemetry Tức Thời / Masthead & Live Telemetry

Thanh đầu trang Cryo-Space (`<= 52 px`) hiển thị trạng thái quỹ đạo sống mà không che lấp sân khấu 3D:

- **Chỉ số quỹ đạo thời gian thực (Live Telemetry Strip)**:
  - `VELOCITY`: Vận tốc quỹ đạo Keplerian (`7.589 km/s` ở `550 km`).
  - `ISL RTT`: Độ trễ khứ hồi laser chân không trên hành lang đang chọn (mặc định `NYC-TYO`).
  - `FOSTER Pc`: Xác suất va chạm 2D B-Plane trước hoặc sau khi đốt Hohmann CAM.
  - `NOAA / KA`: Cấp bão địa từ (`G0`..`G5`) và chỉ số `Kp`.
- **Nút thao tác nhanh (Masthead Actions)**:
  - **Status Pill**: Chuyển màu tự động giữa `CONJUNCTION RED`, `CONJUNCTION AMBER`, `CAM NOMINAL` và `ORBIT NOMINAL`.
  - **`EN` / `VI`**: Chuyển đổi ngôn ngữ song ngữ Anh - Việt tức thì (phím tắt `L`).
  - **`CDM REPLAY`**: Mã hóa toàn bộ cấu hình hiện tại (độ cao, góc nghiêng, `Kp`, khoảng trượt B-Plane, trạng thái đốt CAM, hành lang ISL) thành mã URL ký `SHA-256` (`?replay=<token>`) và sao chép vào clipboard để chia sẻ hoặc tái lập chính xác bit-by-bit.
  - **`A4 BRIEF`**: Cuộn thẳng xuống phân hệ xuất báo cáo `CDM & TLE` để in bản tóm tắt A4 hoặc tải JSON/XML.
  - **`DOCS & TECH`**: Mở trình đọc tài liệu kỹ thuật tích hợp (4 tab tài liệu chuẩn, tự động tạm dừng WebGL nền để tiết kiệm 100% GPU khi đọc).
  - **`?`**: Bật/tắt bảng phím tắt điều khiển nhanh.

---

## 2. Điều Khiển Sân Khấu 3D & Phím Tắt / 3D Viewport, Camera & Shortcuts

### Chế độ Camera & Ánh sáng (Bottom Viewport Dock)

| Phím / Nút | Chế độ (Mode) | Góc nhìn & Mục đích sử dụng (VI / EN) |
| :--- | :--- | :--- |
| `1` / **Rendezvous Hero** | `RENDEZVOUS` | Góc cận cảnh Hero: hiển thị vệ tinh trung tâm bọc Gold-MLI, tàu bảo dưỡng tự hành MEV-3 cùng cánh tay robot Canadarm-3 và ống bơm nhiên liệu lạnh ở tiền cảnh trái, vệ tinh đánh chặn mảnh vỡ phóng tia laser bám mục tiêu `COSMOS-1408` ở cánh phải. |
| `2` / **72/6/1 Orbit** | `SHELL` | Toàn cảnh chòm sao Walker-Delta `53 deg: 72/6/1`, lưới liên kết Optical ISL và đường đi Dijkstra phát sáng giữa hai trạm mặt đất. Cho phép **nhấp chuột vào bất kỳ vệ tinh nào để cắt nút ISL**. |
| `3` / **B-Plane View** | `BPLANE` | Phóng thẳng vào khối ellipsoid `3-sigma` va chạm mảnh vỡ quanh vệ tinh mục tiêu. Nhấp trực tiếp vào khối ellipsoid để kích hoạt đốt tránh va chạm Hohmann CAM. |
| `4` / **Polar Aurora** | `AURORA` | Nhìn xuống vùng cực Trái Đất để quan sát dải cực quang điện từ xanh lục - tím - đỏ thẫm giãn nở theo chỉ số bão từ `Kp`. |
| **Lighting Presets** | `Terminator` / `Solar Noon` / `Eclipse Night` | Đổi góc chiếu Mặt Trời: đường ranh giới hoàng hôn kèm đèn đô thị ban đêm (`Terminator`), toàn diện ban ngày (`Solar Noon`) hoặc đêm nhật thực (`Eclipse Night`). |
| **Toggles & Tools** | `ISL Mesh`, `Debris`, `Pause/Resume`, `+`/`-`, `PNG`, `SHADER` | Bật/tắt lưới ISL, lớp mảnh vỡ, tạm dừng quỹ đạo (`Space`), thu phóng không kẹt cuộn trang (`Ctrl/Alt/Meta + Wheel` hoặc `+`/`-`), chụp ảnh `PNG` và mở bảng **Live Shader & Material Inspector** (`SHADER`). |

### Bảng Phím Tắt Toàn Cục / Keyboard Shortcuts

- `1` – `4`: Chuyển nhanh giữa 4 preset camera (`RENDEZVOUS`, `SHELL`, `BPLANE`, `AURORA`).
- `Space`: Tạm dừng hoặc tiếp tục mô phỏng chuyển động quỹ đạo.
- `R`: Đặt lại camera về góc nhìn `Rendezvous Hero` mặc định.
- `L`: Chuyển đổi nhanh giao diện `EN` / `VI`.
- `?`: Mở hoặc đóng bảng tra cứu phím tắt; nhấn `Escape` để đóng mọi hộp thoại.

---

## 3. Điều Phối 4 Pha Robot Quỹ Đạo / Mission Sequence Robotics Walkthrough

Ngay bên dưới khung 3D là thanh **MISSION SEQUENCE** (`data-testid="seq-phase-*"`) điều khiển bộ máy trạng thái biên đạo (`orbitalActivityDirector.ts`). Ở chế độ **`Auto-Cycle`** (mặc định bật), hệ thống tự động tuần hoàn qua 4 pha, mỗi pha kéo dài `8.5 giây`, hoặc bạn có thể nhấp trực tiếp vào từng bước để khóa và quan sát chi tiết:

1. **`01 Rendezvous Scan` (`ORBIT_WATCH`)**:
   - **Tàu bảo dưỡng tự hành MEV-3 & Canadarm-3**: Treo giữ vị trí tiếp cận (`dockingTarget = 0.42`) với 4 vòi đẩy khí lạnh RCS màu xanh lam nhấp nháy; cánh tay robot Canadarm-3 vươn vào vị trí quét kiểm tra và chiếu tia LIDAR xanh lục lam lên vòng khóa cổng mũi của vệ tinh chủ.
   - **Vệ tinh đánh chặn mảnh vỡ Kessler**: Giữ vị trí cánh phải, duy trì liên kết laser quang học ISL `1550 nm` với vệ tinh chủ và chiếu tia laser bám mục tiêu ngọc lục bảo kèm vòng tâm ngắm 3D lên mảnh vỡ `COSMOS-1408`.
2. **`02 Arm Grapple` (`DOCKING_LOCK`)**:
   - **Tàu MEV-3 & Canadarm-3**: Lướt mượt vào vị trí bảo dưỡng sát cận (`dockingTarget = 1.0`, `armGrappleTarget = 1.0`); ngàm 3 chấu titan (LEE) của cánh tay robot kẹp chặt vòng khóa Capture Lock Ring phát sáng xanh ngọc lục bảo (`captureRingTarget = 1.0`).
   - **Đường ống nhiên liệu lạnh Cryogenic**: Hai tuyến ống phát sáng lục lam uốn cong nối từ cặp bình cầu MEV-3 sang cổ ghép nối vệ tinh chủ và bơm liên tục các xung nhiên liệu (`cryoTransferTarget = 1.0`).
3. **`03 Array & ISL` (`SOLAR_DEPLOY`)**:
   - **Cánh pin mặt trời Accordion trên MEV-3**: Hai bộ cánh pin vàng/sapphire gập kiểu accordion bung mở toàn phần (`solarDeployTarget = 1.0`) trong khi vẫn duy trì khóa ngàm bảo dưỡng và bơm bổ sung nhiên liệu.
   - **Liên kết Laser ISL 1550 nm**: Chùm tia laser quang học nối giữa tháp LCT vệ tinh chủ và vệ tinh đánh chặn đạt lưu lượng photon cực đại (`downlinkTarget = 1.0`).
4. **`04 Laser & CAM` (`DEBRIS_BURN`)**:
   - **Vệ tinh đánh chặn mảnh vỡ Kessler**: Tăng công suất tia laser đánh chặn sang sắc hổ phách cực đại (`ablation 100%`) đốt lệch quỹ đạo mảnh vỡ `COSMOS-1408`, đồng thời kích hoạt động cơ RCS nghiêng cánh né tránh (`evade 100%`) nhường đường cho vệ tinh chủ.
   - **Tàu MEV-3 & Vệ tinh chủ Hohmann CAM**: MEV-3 thu gọn cánh tay Canadarm-3 và lùi về khoảng cách an toàn; vòng hào quang Delta-V màu hổ phách cùng 6 mũi tên vector cơ động bùng sáng quanh cụm đẩy ion Krypton (`debrisBurnTarget = 1.0`), nâng quỹ đạo an toàn (`orbitalLiftTarget = 0.20`).

---

## 4. Quy Trình Thao Tác 5 Phân Hệ Chuyên Sâu / Core Engineering Workflows

### Quy trình A: Sàng lọc Va chạm Foster Pc B-Plane & Đốt Hohmann CAM
1. Trên **Command Rail** bên phải (hoặc mở tab **`B-Plane CAM`** ở Deep FDS Workbench bên dưới), chọn một kịch bản đe dọa thực tế: `COSMOS-1408 ASAT CRITICAL`, `FENGYUN-1C RETROGRADE`, `IRIDIUM-33 NEAR-MISS` hoặc `AMBER SCREENING PASS`.
2. Quan sát xác suất va chạm `Pre-Burn Foster Pc` trên đồ thị 2D B-Plane (`Radial` vs `In-Track`, vòng tròn Hard-Body Radius và elip hiệp phương sai `1-sigma`/`3-sigma`).
3. Chuyển đổi hệ động lực giữa **`Chem 230s`** (monopropellant LMP-103S xung lực tức thời) và **`Hall 1600s`** (động cơ ion Krypton hiệu suất cao) để đối chiếu khối lượng nhiên liệu Tsiolkovsky (`Delta m`, tính bằng gram).
4. Điều chỉnh độ cao nâng `Delta h (km)` và thời gian dẫn trước `Lead Orbits (0.5 - 5.0 quỹ đạo)`.
5. Nhấn **`FIRE HOHMANN CAM BURN`** (hoặc nhấp trực tiếp lên khối cầu 3-sigma trên sân khấu 3D) để thực thi đốt tránh va chạm: xác suất `Pc` giảm nhiều bậc độ lớn xuống mức `NOMINAL (< 1e-12)` và trạng thái chuyển sang `CAM NOMINAL`.

### Quy trình B: Định tuyến Laser Optical ISL & Kiểm thử Cắt Nút 3D
1. Chọn nhanh hành lang liên lục địa trên Command Rail (`NYC-TYO`, `FRA-SYD`, `SGN-NYC`, `LON-SIN`) hoặc mở tab **`ISL Router`** để chọn bất kỳ cặp nào trong 7 trạm mặt đất (`NYC`, `LON`, `FRA`, `SIN`, `SGN`, `TYO`, `SYD`).
2. So sánh trực tiếp độ trễ **LEO Optical ISL RTT** với **Subsea SMF-28 Fiber RTT**, xem bảng chi tiết từng chặng Dijkstra (`UPLINK`, `ISL_INTRA`, `ISL_CROSS`, `DOWNLINK`) và dung lượng kênh quang Shannon `1550 nm` (`Gbps`).
3. Điều chỉnh thông số vỏ quỹ đạo Walker-Delta: Độ cao (`400–1200 km`), Góc nghiêng (`Inclination`), Số mặt phẳng quỹ đạo (`Planes`) và Số vệ tinh/mặt phẳng để quan sát sự thay đổi tốc độ tiến động `J2 RAAN Drift (deg/day)`.
4. **Kiểm thử chịu lỗi sống**: Chuyển camera sang `2` (**72/6/1 Orbit**) và **nhấp trực tiếp vào một vệ tinh** nằm trên tuyến laser xanh lục bảo -> nút đó lập tức bị cô lập (`ISL CUT`), thuật toán Dijkstra tự định tuyến lại qua vệ tinh dự phòng và cập nhật RTT mới. Nhấn **`RESTORE SEVERED ISL`** để khôi phục toàn bộ mạng lưới.

### Quy trình C: Bão Từ Mặt Trời, Kiểm Định FCC 5 Năm & Chuỗi Kessler 50 Năm
1. Trên Command Rail, kéo thanh trượt **`Geomagnetic Kp`** hoặc bấm nút **`G5 Storm`** (`Kp = 9.0`, `F10.7 = 290 sfu`) — camera tự động chuyển sang **`Polar Aurora`** để quan sát màn cực quang giãn nở về phía xích đạo.
2. Mở tab **`Solar Storm`** trong Workbench để khảo sát mật độ nhiệt quyển (`kg/m^3`), tốc độ suy giảm quỹ đạo (`km/month`), ngân sách duy trì quỹ đạo hàng năm (`Delta v/yr`) và trạng thái tuân thủ quy định **FCC 5-Year Rule (47 CFR 25.114)**.
3. Thử preset **`Cascade 850 km`** hoặc giảm tỷ lệ tuân thủ `PMD Compliance` xuống dưới `90%` để quan sát đường cong 50 năm chuyển từ chế độ `SELF_CLEANING` sang `SUPERCRITICAL_CASCADE` so với đường cơ sở chuẩn `99% PMD + Active CAM`.

### Quy trình D: Ngân Sách Liên Kết Ka-Band (28 GHz) vs Optical 1550 nm & Site Diversity
1. Mở tab **`Ka / Optical`** và thử tuần tự các preset thời tiết: `Clear Sky (0 mm/hr)` -> `Moderate Rain (12 mm/hr)` -> `Tropical Storm (25 mm/hr)` -> `Monsoon 65 mm/hr` -> `Q/V 40 GHz`.
2. Quan sát suy hao mưa `ITU-R P.838-3 (dB)`, bước hạ điều chế thích nghi `DVB-S2X ACM` (từ `256APSK 3/4` xuống `8PSK 3/5`, `QPSK 1/4 VL-SNR` cho tới `LINK_OUTAGE` `0 Mbps`) và sự che khuất của liên kết quang `1550 nm` khi độ phủ mây vượt `50%`.
3. Nhấn nút **Site Diversity Handover** để chuyển hướng qua trạm mặt đất khô dự phòng cách `> 40 km`: thông lượng lập tức phục hồi lên `2,681.8 Mbps` (Ka-Band) và `10,000 Mbps` (Optical 1550 nm) trên toàn dải góc ngẩng `10 deg – 90 deg`.

### Quy trình E: Xuất Hồ Sơ Kiểm Toán Chuẩn Quốc Tế (CDM, TLE & Dossier)
1. Mở tab **`CDM & TLE`** (hoặc bấm `A4 BRIEF` trên masthead).
2. Chuyển đổi xem trước **CCSDS 508.0-B-1 CDM** ở định dạng `XML` hoặc `JSON`, nhấn sao chép hoặc tải file về máy.
3. Lọc danh mục **NORAD TLE 69 ký tự** theo từng mặt phẳng quỹ đạo (`Plane 01..06` hoặc `ALL`) với checksum Modulo-10 hợp lệ cho cả vệ tinh đã đốt CAM.
4. Nhấn tải **`HELIOS-DOSSIER-3.0`** JSON để lưu toàn bộ ảnh chụp kiểm toán liên thông của cả 5 phân hệ trong một tệp duy nhất.
