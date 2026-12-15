/**
 * Error messages come from the API and from the shared Zod schemas in English. They are translated
 * here by their text, so when you add or reword one, add it here too. An unknown message is shown as
 * it is.
 */
const VIETNAMESE: Record<string, string> = {
  // Shared Zod schemas
  'Full name must be at least 2 characters': 'Họ tên phải có ít nhất 2 ký tự',
  'Invalid email format': 'Email không đúng định dạng',
  'Invalid Vietnamese phone number format': 'Số điện thoại không đúng định dạng',
  'Password must be at least 8 characters': 'Mật khẩu phải có ít nhất 8 ký tự',
  'Passwords do not match': 'Mật khẩu nhập lại không khớp',
  'Email or phone is required': 'Vui lòng nhập email hoặc số điện thoại',
  'Password is required': 'Vui lòng nhập mật khẩu',
  'Current password is required': 'Vui lòng nhập mật khẩu hiện tại',
  'Date must be in YYYY-MM-DD format': 'Ngày phải theo định dạng YYYY-MM-DD',
  'Invalid calendar date': 'Ngày không hợp lệ',
  'End date must be on or after start date': 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu',
  'Date range cannot exceed 366 days': 'Khoảng thời gian không được vượt quá 366 ngày',
  'Invalid sport identifier': 'Mã môn thể thao không hợp lệ',
  'Export format must be csv, xlsx, or pdf': 'Định dạng xuất phải là csv, xlsx hoặc pdf',
  // API
  'Validation failed': 'Dữ liệu chưa hợp lệ',
  'Sport category not found': 'Không tìm thấy môn thể thao',
  'Invalid credentials': 'Sai thông tin đăng nhập',
  'Account is locked': 'Tài khoản đã bị khóa',
  'Account is locked or no longer exists': 'Tài khoản đã bị khóa hoặc không còn tồn tại',
  'Email or phone number is already registered': 'Email hoặc số điện thoại đã được đăng ký',
  'Current password is incorrect': 'Mật khẩu hiện tại không đúng',
  'Missing authentication token': 'Bạn cần đăng nhập',
  'Invalid or expired authentication token': 'Phiên đăng nhập đã hết hạn',
  'Facility not found': 'Không tìm thấy sân',
  'Facility is currently unavailable': 'Sân hiện không nhận đặt',
  'A court is booked as a whole; quantity must be 1': 'Sân được đặt nguyên sân, số lượng phải là 1',
  'Quantity must be a positive whole number': 'Số lượng phải là số nguyên dương',
  'This time slot has already started': 'Khung giờ này đã bắt đầu',
  'Internal server error': 'Máy chủ gặp lỗi',
  // Web
  'Cannot reach the server. Please try again.': 'Không kết nối được máy chủ. Vui lòng thử lại.',
};

const BLOCK_REASONS: Record<string, string> = { maintenance: 'bảo trì', tournament: 'giải đấu' };

/** Messages that carry a time, a date or a count. */
const VIETNAMESE_PATTERNS: [RegExp, (...parts: string[]) => string][] = [
  [/^Facility is open from (.+) to (.+)$/, (from, to) => `Sân mở cửa từ ${from} đến ${to}`],
  [/^No price is configured for (.+) at (.+)$/, (date, at) => `Chưa có giá cho ${at} ngày ${date}`],
  [/^Only (\d+) places left at (.+)$/, (count, at) => `Chỉ còn ${count} chỗ lúc ${at}`],
  [
    /^The (.+) slot has already been booked or held by another customer$/,
    (at) => `Khung ${at} đã có người đặt hoặc đang giữ`,
  ],
  [
    /^Slot is blocked for (.+)$/,
    (reason) => `Khung giờ đang khóa để ${BLOCK_REASONS[reason] ?? reason}`,
  ],
  [/^String must contain at least (\d+) character\(s\)$/, (n) => `Cần ít nhất ${n} ký tự`],
  [/^String must contain at most (\d+) character\(s\)$/, (n) => `Tối đa ${n} ký tự`],
];

export function translateToVietnamese(message: string): string {
  const exact = VIETNAMESE[message];
  if (exact) return exact;

  for (const [pattern, translate] of VIETNAMESE_PATTERNS) {
    const match = pattern.exec(message);
    if (match) return translate(...match.slice(1));
  }
  return message;
}
