// "Dùng lớp mẫu để thử": 36 believable names, 4 tổ.
import type { NewStudent } from '../../db/actions';

const NAMES = [
  'Nguyễn Hoàng Anh', 'Trần Minh Khôi', 'Lê Thị Thu Hà', 'Phạm Quốc Bảo', 'Võ Ngọc Diệp', 'Đặng Gia Hân', 'Bùi Anh Tuấn', 'Hoàng Khánh Linh', 'Đỗ Thanh Tùng',
  'Ngô Bảo Châu', 'Dương Minh Quân', 'Lý Thuỳ Dương', 'Phan Đức Huy', 'Trương Mai Phương', 'Vũ Hải Đăng', 'Đinh Thị Ngọc Ánh', 'Lương Gia Bảo',
  'Tạ Phương Thảo', 'Huỳnh Tấn Phát', 'Mai Khánh Vy', 'Cao Xuân Mai', 'Lâm Hữu Nghĩa', 'Trịnh Diễm My', 'Đoàn Văn Thắng', 'Nguyễn Phạm Hoàng Bảo Ngọc',
  'Châu Nhật Minh', 'Kiều Thanh Hằng', 'Từ Anh Khoa', 'Hồ Thị Yến Nhi', 'Thái Quang Vinh', 'Lê Hải Yến', 'Phùng Đình Trọng', 'Âu Thuỳ Trang',
  'Quách Minh Triết', 'Bạch Lan Chi', 'Trần Khánh Linh',
];

export const SAMPLE_CLASS = '10A1';
export const sampleStudents = (): NewStudent[] =>
  NAMES.map((name, i) => ({ name, group: (i % 4) + 1, ...(i === 0 ? { roleTag: 'lop_truong' as const } : i < 5 ? { roleTag: 'to_truong' as const } : {}) }));
