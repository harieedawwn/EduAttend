# Kiểm tra trên máy thật (cậu làm, khoảng 15 phút)

Những việc máy ảo không làm thay được. Thấy lỗi thì ghi một dòng vào `docs/INBOX.md`.

1. **Cài APK**: mở `https://github.com/harieedawwn/EduAttend/releases/latest/download/EduAttend.apk` trên điện thoại Android → cài → mở app: có animation dấu tích, âm thanh khi chạm.
2. **Mất mạng**: bật chế độ máy bay → tạo lớp (hoặc dùng lớp mẫu) → điểm danh 3 buổi (đổi Sáng/Chiều hoặc ngày) → tắt máy bay → đợi vài giây, góc trên không còn "Chờ có mạng".
3. **Hai máy**: trên máy thứ hai (hoặc trình duyệt máy tính, `https://harieedawwn.github.io/EduAttend/`) vào bằng mã mời "Quản lý cả lớp" → thấy đúng 3 buổi vừa chấm.
4. **Quét QR**: tạo mã kích hoạt cho 1 học sinh → máy kia nhập mã, hiện thẻ QR → máy giáo viên vào Quét mã, quét được; thử quét ảnh chụp thẻ sau 1 phút → báo hết hạn.
5. **Excel**: Báo cáo → Xuất Excel → mở bằng Excel hoặc Google Sheets → in thử, vừa một trang ngang A4.
6. **Windows**: cài `EduAttend-Setup.exe` (SmartScreen: Thông tin thêm → Vẫn chạy) → mở được, cùng dữ liệu khi vào bằng mã mời.
7. **Cập nhật tự động**: lần sau có bản mới, cứ mở app như thường; app tự cập nhật khi cậu thoát ra rồi mở lại.
8. **Hướng dẫn nhanh**: lần đầu vào lớp hiện hướng dẫn theo vai; mỗi thẻ có bàn tay chỉ chạm đúng chỗ và lặp lại mượt; "Bỏ qua" hoạt động; Cài đặt → "Xem hướng dẫn" mở lại. Thử cả khi bật "Giảm chuyển động" của máy (chỉ hiện ảnh tĩnh).
9. **Bảng màu**: Cài đặt → Giao diện: Mực xanh, Dấu son (mặc định), Trắng tinh, mỗi bảng sáng và tối; đổi màu có hiệu ứng lan tròn, chữ vẫn đọc rõ ngoài nắng.
10. **Máy tính để bàn** (Windows hoặc trình duyệt rộng ≥ 1100 px): màn điểm danh chia hai ngăn, sơ đồ bên trái, danh sách/bảng đánh dấu bên phải; phím 1–4 chọn lý do trong bảng đánh dấu; kéo cửa sổ hẹp lại thì trở về một cột.
11. **Điện thoại thật, tên dài**: lớp 6 tổ, tên học sinh 4–5 chữ; Tổ 1 hiện đầy đủ, "Theo tổ" không tràn ngang; nút Quay lại của Android đóng bảng đang mở rồi mới thoát màn.
12. **In thẻ cả lớp** (Android): một lần mở bảng chia sẻ cho cả lớp; bấm huỷ thì mã trên thẻ không đổi.
13. **Biểu tượng**: sau cài bản 1.1.0, biểu tượng ở màn hình chính Android và thanh tác vụ Windows sắc nét, không vỡ cạnh.

## Thêm cho bản 2.0
14. **Mã hoá**: lớp cũ (1.1) → cập nhật lên 2.0 → mở lại lớp: tên vẫn đọc được trên cả hai máy; máy còn bản 1.1 thì báo "Cập nhật ứng dụng để tiếp tục". Vào lớp bằng mã mời trên máy mới: thấy tên học sinh, không thấy ký tự lạ (`e1:…`).
15. **Danh sách 45 em, màn 360 px**: bật "Chữ lớn" + giao diện tối; tên dài xuống dòng, không tràn ngang; dòng tóm tắt "Có mặt 42/45 · Nghỉ P · Nghỉ K · Trễ" luôn thấy; không còn chữ "bàn" hay sơ đồ chỗ ngồi.
16. **Chấm điểm 2.0**: chạm một em → chọn Nghỉ có phép → chọn 2 lý do + ghi chú → "Nghỉ nhiều ngày" 5 ngày (Chủ nhật bị bỏ qua) → hoàn tác một chạm → "Nghỉ cả lớp ngày này": ngày đó xám, không tính buổi.
17. **Windows**: cửa sổ mở 1180×760 ở lần đầu sau khi cập nhật; menu bên trái đủ 7 mục; "Sổ chuyên cần" chỉ xem cho đến khi bấm "Chỉnh sửa sổ"; phím mũi tên, P/K/T, Delete, kéo chọn nhiều ô; ô sửa sau khi đã chốt có chấm nhỏ và chú thích "Sửa bởi…".
18. **Xuất file**: tạo 3 mẫu (sổ tháng, tổng hợp học kỳ, báo cáo tuần) → mở bằng Excel → in thử một trang A4, có tiêu đề trường, chữ ký GVCN, "Trang x/y"; "Sao chép cột Nghỉ P / Nghỉ K" dán được vào file của trường. Windows: "In / Lưu PDF" ra đúng trang.
19. **Gộp báo cáo trường**: thả vài file báo cáo tuần của nhiều lớp (và một file Excel khác) → ra một sổ theo khối; file lạ được liệt kê là bị bỏ qua.
20. **Sao lưu / Khôi phục / Sang năm học mới**: sao lưu → xoá dữ liệu trình duyệt → khôi phục: đủ lớp; sang năm học mới tạo được lớp mới từ danh sách cũ, lớp cũ chỉ xem và vẫn xuất được.

