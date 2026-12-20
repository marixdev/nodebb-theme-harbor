# Harbor Community — hướng dẫn cài đặt

Giao diện NodeBB dựa trên **Harmony**, dành cho cộng đồng Mini Panel. Có chế độ sáng/tối, menu mobile, chuyển giữa 14 ngôn ngữ và dịch tên/mô tả 12 chuyên mục tiêu chuẩn.

Đã kiểm tra với **NodeBB 4.16.9**, **Node.js 24**, **Harmony 3.3.15**. npm tự cài phiên bản Harmony phụ thuộc. Đây là gói giao diện, không phải bộ cài NodeBB; không chạy seed hay thay đổi dữ liệu forum.

## Cài đặt

Sao lưu database, uploads và cấu hình riêng. Chạy bằng **tài khoản sở hữu website NodeBB**, không chạy npm bằng root:

```sh
cd /duong/dan/nodebb
npm install --save https://github.com/marixdev/nodebb-theme-harbor.git
./nodebb build
```

Vào **Admin → Appearance → Themes**, kích hoạt **Harbor Community**, build lại rồi restart.

- Loader tiêu chuẩn: `./nodebb restart`.
- systemd hoặc panel: restart đúng dịch vụ ứng dụng. Nút restart của NodeBB có thể không hoạt động nếu tiến trình được chạy trực tiếp.
- Mini Panel: restart ứng dụng Node.js của website forum bằng phần runtime. Có thể lưu lại cấu hình Node.js hiện tại để restart; giữ nguyên phiên bản Node, entry và giới hạn RAM.

Forum mẫu dùng `/home/mpnforum/htdocs`, entry `forum-start.cjs`. Không đổi entry của máy khác theo ví dụ này. Nếu cấu hình nằm ngoài thư mục NodeBB, thêm `--config=/duong/dan/tuyet/doi/config.json` vào lệnh NodeBB. Không đưa mật khẩu hay OAuth secret vào repo theme.

Kiểm tra trang chủ, chuyên mục, bài viết, đăng nhập, menu mobile và 14 ngôn ngữ sau khi cài. Tải lại không dùng cache nếu trình duyệt còn giữ CSS cũ.

## Cập nhật hoặc cài lại đúng bản

Sao lưu trước. Chọn commit đã kiểm tra trong repo rồi chạy:

```sh
npm install --save https://github.com/marixdev/nodebb-theme-harbor.git#FULL_COMMIT_SHA
./nodebb build
```

Thay `FULL_COMMIT_SHA` bằng mã commit thật, sau đó restart dịch vụ. Lưu `package.json` và `package-lock.json` của bản triển khai để cài lại đúng phiên bản. Hãy sửa mã trong fork/repo nguồn, tránh sửa trực tiếp `node_modules` vì npm có thể ghi đè.

## Chuyển từ theme cũ

Tên cũ là `nodebb-theme-mpanel`. Cài Harbor Community song song, kích hoạt theme mới, build và restart. Chỉ gỡ gói cũ khi đã kiểm tra xong. Đổi theme không xóa bài viết, tài khoản hay đổi URL chuyên mục.

## Tùy chỉnh

- Giao diện: `languages/<mã-ngôn-ngữ>/mpanel.json`. Với tiếng Filipino, chuỗi của NodeBB chưa có bản dịch sẽ hiển thị bằng tiếng Anh.
- Tên chuyên mục: `category-translations.json`.
- Mô tả: `category-descriptions.json`.
- Liên kết/nhận diện: các template `partials/header/brand.tpl`, `partials/sidebar-left.tpl`, `partials/mpanel/hero.tpl` trong thư mục `templates`.

Các mục ở cùng vị trí trong danh sách tương ứng với cùng một chuyên mục ở cả 14 ngôn ngữ. Theme nhận diện theo tên đã khai báo, không phụ thuộc ID. Khi thêm bản dịch, thêm đủ mục tương ứng cho cả 14 ngôn ngữ trong cả hai file JSON. Chuyên mục ngoài danh sách giữ nguyên văn bản gốc.

Tên/mô tả được dịch khi hiển thị trang công khai và dữ liệu điều hướng trang. Tên trong database, slug, URL và biểu mẫu quản trị không đổi. Nội dung bài viết, tiêu đề do người dùng viết và API/socket khác không tự dịch. Namespace `mpanel` được giữ để tương thích, không phải tên gói cài.

## Quay lại Harmony

Nếu còn vào quản trị được: chọn Harmony, build rồi restart. Nếu không vào được:

```sh
cd /duong/dan/nodebb
./nodebb reset -t nodebb-theme-harmony
./nodebb build
```

Restart bằng panel/systemd hoặc loader đang dùng. Thêm `--config` nếu cấu hình nằm ngoài thư mục ứng dụng.

## Giấy phép

MIT. Xem [LICENSE](LICENSE) và [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Giữ nguyên giấy phép các font đi kèm.
