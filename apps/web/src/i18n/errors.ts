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
  'Invalid membership tier': 'Hạng hội viên không hợp lệ',
  'Minimum points must be a whole number': 'Điểm tối thiểu phải là số nguyên',
  'Minimum points cannot be negative': 'Điểm tối thiểu không được âm',
  'Discount percentage must be a whole number': 'Phần trăm giảm giá phải là số nguyên',
  'Discount percentage must be between 0 and 100': 'Phần trăm giảm giá phải từ 0 đến 100',
  'Points multiplier must be greater than 0': 'Hệ số điểm phải lớn hơn 0',
  'Points multiplier cannot exceed 10': 'Hệ số điểm tối đa là 10',
  'Tier minimum points must strictly increase from tier to tier':
    'Mốc điểm phải tăng dần giữa các hạng hội viên',
  'Voucher code must be 3–32 uppercase letters, digits, hyphens, or underscores':
    'Mã voucher gồm 3–32 ký tự chữ hoa, số, gạch ngang hoặc gạch dưới',
  'Discount value must be a whole number': 'Giá trị giảm phải là số nguyên',
  'Discount value must be greater than 0': 'Giá trị giảm phải lớn hơn 0',
  'Percentage discount cannot exceed 100': 'Giảm theo phần trăm không được vượt quá 100%',
  'Invalid start date': 'Ngày bắt đầu không hợp lệ',
  'Invalid end date': 'Ngày kết thúc không hợp lệ',
  'End date must be after start date': 'Ngày kết thúc phải sau ngày bắt đầu',
  'End date must not be before start date': 'Ngày kết thúc không được trước ngày bắt đầu',
  'Must be a whole number': 'Phải là số nguyên',
  'Must be greater than 0': 'Phải lớn hơn 0',
  'Cannot be negative': 'Không được âm',
  // API
  'Validation failed': 'Dữ liệu chưa hợp lệ',
  'Invalid credentials': 'Sai thông tin đăng nhập',
  'Account is locked': 'Tài khoản đã bị khóa',
  'Account is locked or no longer exists': 'Tài khoản đã bị khóa hoặc không còn tồn tại',
  'Email or phone number is already registered': 'Email hoặc số điện thoại đã được đăng ký',
  'Current password is incorrect': 'Mật khẩu hiện tại không đúng',
  'Missing authentication token': 'Bạn cần đăng nhập',
  'Invalid or expired authentication token': 'Phiên đăng nhập đã hết hạn',
  'Facility not found': 'Không tìm thấy sân',
  'Membership tier not found': 'Không tìm thấy hạng hội viên',
  'Duplicate membership tier in update payload': 'Danh sách hạng hội viên bị trùng lặp',
  'Voucher code already exists': 'Mã voucher đã tồn tại',
  'Voucher not found': 'Không tìm thấy voucher',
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
