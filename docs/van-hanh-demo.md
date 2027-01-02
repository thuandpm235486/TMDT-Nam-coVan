# Vận hành bản thử Mộc Chi Thảo

Mở cửa hàng tại <http://localhost:3001/shop> và tổng quan quản trị tại <http://localhost:3001/admin/dashboard>. Dùng tài khoản trong README.

## Chuẩn bị dữ liệu

Trên database phát triển, đặt `SEED_DEV_USERS=true` và `STORE_DEMO_ORDERS=true` trong `.env`. Chạy tại thư mục dự án.

```powershell
docker compose up -d --build
docker compose exec -T backend python -m app.seed_demo
```

Bộ mẫu có kho DEMO-TP, kệ DEMO-A, 11 lô cho 11 SKU và 7 đơn. Chạy lại dùng mã lô và mã đơn đã có. Giá lấy từ biến thể trong danh mục. Số lượng nhập, ngưỡng mặc định 10 và hạn dùng của lô mẫu là giả định phục vụ demo. Các đơn thử dùng cơ chế giữ chỗ, xuất kho và hoàn giữ chỗ của ứng dụng. Các đơn tạo mới trong chế độ demo được đánh dấu tại thời điểm tạo.

## 7.1 · Đặt thử, giữ hàng và hủy

Vào trang sản phẩm, mua hai hộp trà MCT-TRA-20 rồi mở mục tồn kho. Tồn khả dụng giảm hai ngay khi đặt thành công. Số hiện có giảm khi kho xuất giao. Hủy đơn đang chờ trên biên nhận để trả lại số lượng khả dụng. Đặt vượt tồn sẽ nhận lỗi và database không lưu đơn đó.

**WooCommerce tùy chọn.** Dùng một cửa hàng thử, tiền VND và SKU trùng với ERP. Khai báo `WOO_WEBHOOK_SECRET` trong backend. Trong WooCommerce → Settings → Advanced → Webhooks, cấu hình hai chủ đề Order created và Order updated, cùng khóa bí mật và URL HTTPS của backend có đường dẫn `/api/v1/integrations/woocommerce/orders`. URL phải truy cập được từ WordPress. Để kiểm tra tồn ngay trước thanh toán, chép `integrations/woocommerce/mct-stock-check.php` vào thư mục plugins của site thử, bật plugin và khai báo hai hằng `MCT_ERP_WEBHOOK_URL`, `MCT_ERP_WEBHOOK_SECRET` trong wp-config.php. Mỗi order ID ánh xạ tới một đơn WC-{id}. Webhook hủy hoặc thanh toán thất bại giải phóng các lô đang giữ. Nếu đổi SKU hay số lượng sau khi giữ hàng, hủy đơn cũ rồi tạo đơn mới. Xuất giao, hoàn thành và xử lý hàng đã giao thực hiện trong ERP.

**Google Sheets và email tùy chọn.**

1. Tạo bảng tính riêng. Trong Apps Script, chép nội dung `integrations/sheets/Code.gs`. Trong Script Properties đặt `SHEET_ID`, `SHEETS_SYNC_TOKEN` (chuỗi bí mật riêng) và `ALERT_EMAIL`.
2. Deploy thành Web app thực thi dưới tài khoản chủ bảng, cho phép worker gọi qua HTTPS. Cấp quyền Sheets và gửi email cho script. Ghi URL triển khai kết thúc bằng `/exec` và cùng token vào `SHEETS_WEBHOOK_URL`, `SHEETS_SYNC_TOKEN` trong `.env`.
3. Chạy `docker compose --profile sheets up -d --build sheets-sync`. Worker đồng bộ khoảng mỗi phút. Tab OrderLines có một dòng cho mỗi SKU của đơn, các lần gửi lại thay thế ảnh chụp dữ liệu. CRM, Inventory và Traffic dùng cùng nguồn PostgreSQL.
4. Kiểm tra email sau lần đồng bộ đầu, sau đó đặt đơn mới. Lần đầu thông báo các đơn và cảnh báo đang có. Sau đó email gộp mã đơn mới và SKU vừa xuống ngưỡng. SKU tăng trở lại trên ngưỡng sẽ được cảnh báo lại ở lần giảm sau. Khi lỗi dịch vụ, worker thử lại; email có thể lặp nếu nhà cung cấp đã nhận thư nhưng ghi trạng thái thất bại.

## 7.2 · BI và đối chiếu

![Biểu đồ trạng thái đơn và giá trị sản phẩm hoàn thành trên máy demo](demo/7-2-dashboard.png)

Biểu đồ tròn đếm **mã đơn duy nhất** theo trạng thái. Biểu đồ cột cộng **tiền các dòng hàng đã hoàn thành** theo SKU, chưa gồm phí giao hàng. Lọc theo SKU, kênh đặt hàng và nguồn dữ liệu. Đối chiếu bộ mẫu ban đầu với 3 đơn hoàn thành, tổng 1.640.000 ₫. Các biểu đồ cập nhật mỗi phút hoặc qua nút Làm mới.

Mở cửa hàng với `/?utm_medium=email` trong tab mới. Dashboard ghi nhận một phiên kênh email. Phiên theo tab hết hạn sau 30 phút không hoạt động giữa các lần ghi nhận. Tỷ lệ chuyển đổi bằng số phiên có ít nhất một lần đặt thành công chia số phiên. Hủy đơn sau đó vẫn giữ sự kiện đã đặt hàng. Báo cáo chỉ đếm từ khi bộ đo được cài, những lượt thử sẽ mang nhãn Thử nghiệm trên máy demo.

Để kết nối GA4, tạo web data stream cho storefront và đặt `NEXT_PUBLIC_GA4_MEASUREMENT_ID=G-...`. Storefront gửi page_view và purchase kèm transaction_id. Trong Looker Studio, thêm nguồn GA4 và Google Sheets. Dùng Session default channel group với Sessions và tỷ lệ phiên có sự kiện purchase. Với OrderLines, đặt bộ lọc status = completed, dùng SUM(amount) cho doanh thu sản phẩm, COUNT_DISTINCT(order) cho số đơn và tạo bộ lọc source/channel/sku. Bật nhúng báo cáo cho người xem được phép, lấy URL nhúng và đặt `NEXT_PUBLIC_LOOKER_REPORT_URL`. Nạp lại frontend bằng `docker compose up -d --build frontend`. Số liệu GA4 phụ thuộc thời gian xử lý của Google và cách GA4 xác định phiên.

## 7.3 · CRM và ngưỡng nhập hàng

**Cảnh báo Telegram.** Dịch vụ `telegram-alerts` kiểm tra PostgreSQL mỗi 30 giây và gửi trực tiếp tới chat đã ghép. Khi bắt đầu, bot gửi thông báo kết nối và các SKU đang chạm ngưỡng. Các lần sau, bot báo đơn mới và SKU vừa giảm xuống bằng hoặc dưới `REORDER_POINT`. Khi tồn khả dụng tăng trên ngưỡng, SKU đó có thể phát cảnh báo mới ở lần giảm tiếp theo.

Khi cài trên máy khác, sao chép `.env.telegram.example` thành `.env.telegram`, điền token và chat ID hoặc một mã ghép riêng. Chạy `docker compose --profile telegram up -d --build telegram-alerts`. Nếu dùng mã ghép, gửi mã đó trong chat cá nhân với bot hoặc gửi `/start MÃ_GHÉP` trong nhóm. Docker volume `telegram_state` lưu chat đã ghép và những cảnh báo đã gửi. Có thể đổi đích bằng `TELEGRAM_CHAT_ID` và chạy lại lệnh Compose.

![Nhóm khách hàng và cảnh báo MCT-QUA-TC còn 6](demo/7-3-crm-kho.png)

Trên Tổng quan, lọc khách Mới, Quay lại hoặc Mua quà. CRM tính theo đơn hoàn thành, ghép theo tài khoản hoặc điện thoại cho khách vãng lai. Với cửa hàng mẫu, SKU thuộc dòng QUA hoặc COMBO được tính là mua quà. Khách thử A đã hoàn thành hai đơn, trong đó có hộp quà. Lô MCT-QUA-TC ban đầu nhập 8, đã xuất 2, còn 6. Đổi `REORDER_POINT` trong môi trường backend và sheets-sync để chỉnh ngưỡng. Cảnh báo dùng tổng tồn khả dụng còn hạn, kể cả SKU chưa nhập lô.

## 7.4 · Sản phẩm dùng kèm

![Danh sách gợi ý trên trang nấm thái lát](demo/7-4-goi-y.png)

Mở nấm thái lát rồi xem Gợi ý dùng kèm ở cuối trang hoặc trong giỏ. Luật ưu tiên combo có chứa SKU đang xem, sau đó tới quà và trà bổ trợ, rồi sản phẩm cùng danh mục. Mỗi danh sách có tối đa ba sản phẩm đang bán và loại những món đã chọn.

## 7.5 · Phân quyền, sao lưu và diễn tập

Nhân viên bán hàng tra sản phẩm, tạo và xác nhận đơn bán lẻ, đánh dấu hoàn thành sau khi giao. Nhân viên kho quản lý hàng hóa, lô tồn và dùng **Phiếu xuất giao** để lấy hàng theo lô, chọn đơn vị vận chuyển và xác nhận xuất. Chủ shop có toàn quyền.

Chủ shop và kế toán mở [Báo cáo doanh thu](http://localhost:3001/admin/revenue), chọn khoảng ngày hoàn thành theo giờ Việt Nam, nguồn dữ liệu và cách tổng hợp theo ngày hoặc tháng. Chọn **Vận hành** để loại đơn thử. Bấm **Tải báo cáo CSV** để lưu bảng và tổng cộng theo bộ lọc. Doanh thu tính theo tiền sản phẩm của các đơn đã hoàn thành, chưa gồm phí vận chuyển.


```powershell
.\scripts\backup.ps1 -RestoreDrill
.\scripts\backup.ps1 -InstallDaily
```

Script lưu database.dump và source.tar.gz vào thư mục backups theo thời điểm. Bản mã nguồn gồm file Git theo dõi và file dự án mới nằm ngoài danh sách bỏ qua. Lưu cấu hình .env riêng ở nơi quản lý bí mật. RestoreDrill phục hồi bản dump vào database tạm có tên riêng, xóa các đơn trong database tạm, phục hồi lần nữa rồi so số đơn trước và sau. Lịch Windows MCT-Covan-Backup chạy lúc 02:00 theo giờ máy và thử chạy bù khi có thể. Docker Desktop cần hoạt động dưới tài khoản chạy tác vụ.

Để sao lưu lên Google Drive, cài rclone trên máy chạy Docker, tạo remote Google Drive riêng bằng `rclone config` và đăng nhập tài khoản sở hữu bản sao. Sau đó chạy:

```powershell
.\scripts\backup.ps1 -DriveRemote 'gdrive:mct-backups' -VerifyRestore
.\scripts\backup.ps1 -DriveRemote 'gdrive:mct-backups' -InstallDaily
```

Sau khi tải database.dump từ Drive, dùng pg_restore vào một database PostgreSQL mới tạo và kiểm tra bảng orders, inventory_lots, users trước khi chuyển ứng dụng qua database vừa khôi phục.
