# Lịch cá nhân

Mã nguồn ứng dụng lịch dùng React, Vinext và Cloudflare D1.

## Chạy thử

Cần Node.js 22.13 trở lên. Chạy `npm ci`, sau đó `npm run build`.

Tạo cấu hình `.openai/hosting.json` cho môi trường phát triển với nội dung `{"d1":"DB","r2":null}`. Sau khi build, áp dụng SQL trong thư mục drizzle vào D1 cục bộ theo hướng dẫn Cloudflare Wrangler.

## Đưa lên mạng

GitHub lưu mã nguồn. GitHub Pages chỉ phục vụ trang tĩnh. Ứng dụng này cần máy chủ xử lý API và cơ sở dữ liệu D1 để đồng bộ thiết bị. Có thể triển khai lên Cloudflare Workers với D1 sau khi cấu hình Worker và binding DB, hoặc chuyển API sang máy chủ khác. Cần cấu hình triển khai riêng trước khi dùng ngoài ChatGPT Sites.

Dữ liệu lịch hiện có không nằm trong mã nguồn. Hãy xuất JSON từ mục Đồng bộ trên website rồi nhập lại sau khi chuyển hosting. Giữ kín mã lịch.

Gói này chưa được kiểm thử triển khai ngoài Sites.
