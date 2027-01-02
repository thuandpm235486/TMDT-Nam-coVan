## Cau hinh moi truong

[Hướng dẫn demo 5 giải pháp, biểu đồ admin, sao lưu và kết nối Google](docs/van-hanh-demo.md)

Tu dong tao file `.env` tu `.env.example`:

```powershell
python .\setup_env.py
```

Hoac tren Windows:

```powershell
.\setup_env.ps1
```

Script chi tao/gia tri bo sung va khong ghi de cac bien da ton tai trong `.env`.
Lần đầu khởi động hoặc sau khi thay đổi thư viện:

```powershell
docker compose up --build
```

Những lần sau, chạy lệnh dưới đây để dùng image đã build:

```powershell
docker compose up -d
```

Mã nguồn được gắn trực tiếp vào container và tự tải lại khi chỉnh sửa. Khi chỉ thay đổi thư viện frontend, build riêng dịch vụ:

```powershell
docker compose up -d --build frontend
```

Docker bỏ qua `node_modules`, `.next` và cache khi gửi mã nguồn để build. Cache tải npm/pip được giữ cho các lần build tiếp theo.

## Tài khoản đăng nhập môi trường hiện tại

| Vai trò            | Email                            | Mật khẩu                           |
| ------------------ | -------------------------------- | ---------------------------------- |
| Quản trị viên      | `admin@mocchithao.example.com`   | `ChangeMe12345`                    |
| Nhân viên kho      | `kho@mocchithao.example.com`     | `m5-HVnfnxgW1TjEXWxgpDZOo_0A_F_uQ` |
| Nhân viên bán hàng | `banhang@mocchithao.example.com` | `m5-HVnfnxgW1TjEXWxgpDZOo_0A_F_uQ` |
| Nhân viên kế toán  | `ketoan@mocchithao.example.com`  | `m5-HVnfnxgW1TjEXWxgpDZOo_0A_F_uQ` |

Các tài khoản này được cấu hình cho cơ sở dữ liệu hiện tại. Khi cài đặt mới, hãy kiểm tra `FIRST_ADMIN_EMAIL`, `FIRST_ADMIN_PASSWORD`, `SEED_DEV_USERS` và `DEV_USER_PASSWORD` trong `.env`. Thay đổi các giá trị này không tự cập nhật mật khẩu của tài khoản đã tồn tại.
