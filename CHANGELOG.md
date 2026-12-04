# Changelog

## 2.1.0
- Bỏ quét mã và tổ trưởng điểm danh để app gọn hơn; lớp trưởng và GVCN dùng như cũ
- Tài khoản tổ trưởng và thẻ học sinh cũ sẽ hết hiệu lực (máy đó chọn xoá lớp khỏi máy)
- Không còn bước "Cách điểm danh" khi tạo lớp: chỉ còn một cách, chạm vào bạn vắng
- Dữ liệu điểm danh cũ, sao lưu cũ vẫn mở bình thường; "Theo tổ" và cột Tổ trong Excel giữ nguyên

## 2.0.1
- Đổi tên bảng màu: Xanh dương, Đỏ, Trắng

## 2.0.0
- Điểm danh theo danh sách: STT, họ tên đầy đủ, trạng thái bằng chữ ("Nghỉ P", "Nghỉ K", "Trễ 07:18"); sắp theo STT, tên A→Z hoặc tổ; tìm tên không cần gõ dấu; bỏ sơ đồ chỗ ngồi
- Giao diện gọn, nghiêm túc hơn; công tắc "Chữ lớn" ở Cài đặt → Giao diện
- Máy tính: menu bên trái, "Sổ chuyên cần" như sổ giấy (xem trước, bấm "Chỉnh sửa sổ" mới sửa, gõ P/K/T), "Thống kê" theo HK1/HK2/cả năm, quản lý học sinh (chuyển đi, đánh lại STT theo ABC)
- Học sinh chuyển đi vẫn hiện đúng ở các tháng trước khi họ còn học
- Xuất file đúng mẫu nhà trường: sổ chuyên cần tháng, tổng hợp học kỳ/cả năm, báo cáo tuần; có tiêu đề, chữ ký, in vừa một trang A4
- "Gộp sổ kiểm diện các lớp" thành báo cáo toàn trường, ngay trên máy
- "Sao lưu toàn bộ sổ", "Khôi phục từ tệp" và "Sang năm học mới" ở Cài đặt → Dữ liệu
- Tên học sinh, lý do nghỉ và ghi chú được mã hoá trên máy trước khi đồng bộ; máy chủ chỉ giữ dữ liệu đã mã hoá. Hãy giữ mã khôi phục của lớp: mất hết các máy mà không có mã thì không đọc lại được
- Bản app cũ hơn 2.0 sẽ được yêu cầu cập nhật để tiếp tục đồng bộ lớp đã mã hoá

## 2.0.0-beta.1
- Chấm điểm: chọn nhiều lý do cho một bạn (nghỉ: có đơn, việc gia đình, sức khỏe…; trễ: kẹt xe, hỏng xe, mưa bão…) và ghi chú một dòng
- "Nghỉ nhiều ngày": một bạn nghỉ nhiều ngày liền, tự bỏ Chủ nhật và ngày nghỉ toàn lớp, hoàn tác một chạm
- "Nghỉ cả lớp ngày này" (lễ, Tết, bão): không tính buổi, không hiện "Chưa điểm danh"
- Sao chép "Báo cáo tuần" (T2–T7): sĩ số từng ngày, danh sách nghỉ P/K, tổng
- Giáo viên một lớp thấy Sáng/Chiều, Tiết 1–10 nằm ở "Thêm buổi"; giáo viên nhiều lớp thấy Tiết trước

## 1.1.0
- Sửa các lỗi tester gặp: sau khi chốt buổi thì chạm vào học sinh chỉ báo "đã chốt", muốn sửa phải Mở lại
- Sổ và báo cáo Excel tính đúng buổi chiều; Cài đặt có mục "Buổi chính" (Sáng/Chiều)
- Thay đổi không gửi được lên máy chủ không còn mất âm thầm: góc trên báo, chạm vào để Thử lại hoặc Bỏ
- Sơ đồ 6 tổ trên điện thoại không còn mất Tổ 1; tên dài không làm tràn màn hình
- Vào lớp khác bằng mã ngay trong app; mỗi lớp giữ khoá học sinh riêng
- In thẻ cả lớp ra một tệp duy nhất; nút Quay lại của Android đóng bảng đang mở
- Giao diện mới "Giấy và mực": ba bảng màu (Dấu son là mặc định), chuyển màu mượt, máy tính để bàn chia hai ngăn và có phím tắt
- Biểu tượng app sắc nét hơn trên Android và Windows
- Hướng dẫn nhanh có hình minh hoạ chạy thử trên giao diện thật; mở lại ở Cài đặt → Xem hướng dẫn

## 1.0.1
- Sửa lỗi app Android đứng ở màn hình khởi động

## 1.0.0
- Điểm danh mặc định có mặt trên sơ đồ chỗ ngồi, mỗi ngoại lệ 1–2 chạm
- Dùng được khi không có mạng, đồng bộ giữa giáo viên, lớp trưởng và tổ trưởng
- Thẻ QR cho học sinh và sổ điểm danh Excel theo tháng
- Chạy trên web, Android (APK) và Windows (EXE); app tự cập nhật ngầm
