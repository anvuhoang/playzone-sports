/**
 * Error messages come from the API and from the shared Zod schemas in English. They are translated
 * here by their text, so when you add or reword one, add it here too. An unknown message is shown as
 * it is.
 */
const VIETNAMESE: Record<string, string> = {
  // Courts and maintenance (UC-14, UC-15)
  'Time must be on the hour, such as 06:00': 'Giờ phải là giờ chẵn, ví dụ 06:00',
  'Date must be YYYY-MM-DD': 'Vui lòng chọn ngày',
  'Sport name must be at least 2 characters': 'Tên môn phải có ít nhất 2 ký tự',
  'Slug may only contain a-z, 0-9 and single hyphens':
    'Đường dẫn chỉ gồm a-z, 0-9 và dấu gạch nối đơn',
  'Court name must be at least 2 characters': 'Tên sân phải có ít nhất 2 ký tự',
  'Code may only contain A-Z, 0-9 and single hyphens': 'Mã chỉ gồm A-Z, 0-9 và dấu gạch nối đơn',
  'Please enter a court tier': 'Vui lòng nhập loại sân',
  'Capacity must be at least 1': 'Sức chứa phải từ 1 trở lên',
  'Closing time must be after opening time': 'Giờ đóng cửa phải sau giờ mở cửa',
  'Please choose a sport': 'Vui lòng chọn môn',
  'Please choose a court': 'Vui lòng chọn sân',
  'End date cannot be before start date': 'Ngày kết thúc không được trước ngày bắt đầu',
  'End time must be later than start time': 'Giờ kết thúc phải sau giờ bắt đầu',
  'Sport not found': 'Không tìm thấy môn',
  'Sport name or slug already exists': 'Tên môn hoặc đường dẫn đã tồn tại',
  'Court code already exists': 'Mã sân đã tồn tại',
  'A court is booked as a whole; capacity must be 1': 'Sân được đặt nguyên sân, sức chứa phải là 1',
  'Maintenance cannot start in the past': 'Lịch bảo trì không được bắt đầu trong quá khứ',
  'Maintenance block not found': 'Không tìm thấy lịch bảo trì',
  // Shared Zod schemas
  'Full name must be at least 2 characters': 'Họ tên phải có ít nhất 2 ký tự',
  'Invalid email format': 'Email không đúng định dạng',
  'Invalid Vietnamese phone number format': 'Số điện thoại không đúng định dạng',
  'Password must be at least 8 characters': 'Mật khẩu phải có ít nhất 8 ký tự',
  'Password must be at most 72 characters': 'Mật khẩu tối đa 72 ký tự',
  'Password needs at least one letter and one number':
    'Mật khẩu cần có ít nhất một chữ cái và một chữ số',
  'Passwords do not match': 'Mật khẩu nhập lại không khớp',
  'Email or phone is required': 'Vui lòng nhập email hoặc số điện thoại',
  'Password is required': 'Vui lòng nhập mật khẩu',
  'Current password is required': 'Vui lòng nhập mật khẩu hiện tại',
  'Invalid sport category': 'Môn thể thao không hợp lệ',
  'Court tier is required': 'Vui lòng nhập hạng sân',
  'Time must be in HH:mm format': 'Giờ phải có định dạng HH:mm',
  'Price per hour must be a whole number': 'Giá mỗi giờ phải là số nguyên',
  'Price per hour must be greater than 0': 'Giá mỗi giờ phải lớn hơn 0',
  'Deposit rate must be between 0 and 1': 'Tỷ lệ cọc phải từ 0 đến 1',
  'Deposit must be between 0 and 100%': 'Tỷ lệ cọc phải từ 0 đến 100%',
  'End time must be after start time': 'Giờ kết thúc phải sau giờ bắt đầu',
  'Invalid membership tier': 'Hạng hội viên không hợp lệ',
  'Minimum points must be a whole number': 'Điểm tối thiểu phải là số nguyên',
  'Minimum points cannot be negative': 'Điểm tối thiểu không được âm',
  'Discount percentage must be a whole number': 'Phần trăm giảm giá phải là số nguyên',
  'Discount percentage must be between 0 and 100': 'Phần trăm giảm giá phải từ 0 đến 100',
  'Points multiplier must be greater than 0': 'Hệ số điểm phải lớn hơn 0',
  'Points multiplier cannot exceed 10': 'Hệ số điểm tối đa là 10',
  'Tier minimum points must strictly increase from tier to tier':
    'Mốc điểm phải tăng dần giữa các hạng hội viên',
  'Voucher code must be 3-32 uppercase letters, digits, hyphens, or underscores':
    'Mã voucher gồm 3-32 ký tự chữ hoa, số, gạch ngang hoặc gạch dưới',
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
  'At least one field must be provided': 'Vui lòng nhập ít nhất một thông tin cần cập nhật',
  'Date must be in YYYY-MM-DD format': 'Ngày phải theo định dạng YYYY-MM-DD',
  'Invalid calendar date': 'Ngày không hợp lệ',
  'End date must be on or after start date': 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu',
  'Date range cannot exceed 366 days': 'Khoảng thời gian không được vượt quá 366 ngày',
  'Invalid sport identifier': 'Mã môn thể thao không hợp lệ',
  'Export format must be csv, xlsx, or pdf': 'Định dạng xuất phải là csv, xlsx hoặc pdf',
  // API
  'Validation failed': 'Dữ liệu chưa hợp lệ',
  'Invalid credentials': 'Sai thông tin đăng nhập',
  'ThrottlerException: Too Many Requests': 'Bạn thử quá nhiều lần, vui lòng đợi một phút',
  'Session has ended, please sign in again': 'Phiên đã kết thúc, vui lòng đăng nhập lại',
  'Account is locked': 'Tài khoản đã bị khóa',
  'Account is locked or no longer exists': 'Tài khoản đã bị khóa hoặc không còn tồn tại',
  'Email or phone number is already registered': 'Email hoặc số điện thoại đã được đăng ký',
  'Current password is incorrect': 'Mật khẩu hiện tại không đúng',
  'Missing authentication token': 'Bạn cần đăng nhập',
  'Invalid or expired authentication token': 'Phiên đăng nhập đã hết hạn',
  'Facility not found': 'Không tìm thấy sân',
  'Sport category not found': 'Không tìm thấy môn thể thao',
  'Pricing rule not found': 'Không tìm thấy mức giá',
  'This time range overlaps an existing active pricing rule':
    'Khung giờ này chồng lên một mức giá đang hoạt động khác',
  'Membership tier not found': 'Không tìm thấy hạng hội viên',
  'Duplicate membership tier in update payload': 'Danh sách hạng hội viên bị trùng lặp',
  'Voucher code already exists': 'Mã voucher đã tồn tại',
  'Voucher not found': 'Không tìm thấy voucher',
  'Staff account not found': 'Không tìm thấy tài khoản nhân viên',
  'Facility is currently unavailable': 'Sân hiện không nhận đặt',
  'A court is booked as a whole; quantity must be 1': 'Sân được đặt nguyên sân, số lượng phải là 1',
  // Tournaments (UC-08, UC-13, UC-18)
  'Title must be at least 3 characters': 'Tên giải phải có ít nhất 3 ký tự',
  'Organizer name must be at least 2 characters': 'Tên ban tổ chức phải có ít nhất 2 ký tự',
  'Choose at least one court': 'Vui lòng chọn ít nhất một sân',
  'Fee cannot be negative': 'Lệ phí không được âm',
  'At least 2 participants are needed': 'Giải cần ít nhất 2 suất',
  'A team can have at most 30 members': 'Mỗi đội tối đa 30 thành viên',
  'Tournament not found': 'Không tìm thấy giải đấu',
  'You are already registered for this tournament': 'Bạn đã đăng ký giải này rồi',
  'Registration for this tournament is closed': 'Giải đã đóng đăng ký',
  'This tournament is full': 'Giải đã hết suất',
  'A tournament must start in the future': 'Giải đấu phải bắt đầu trong tương lai',
  'Registration not found': 'Không tìm thấy lượt đăng ký',
  'Check-in is only open on the days of the tournament':
    'Chỉ điểm danh được trong những ngày diễn ra giải',
  'This participant is already checked in': 'Người này đã được điểm danh',
  'Quantity must be a positive whole number': 'Số lượng phải là số nguyên dương',
  'This time slot has already started': 'Khung giờ này đã bắt đầu',
  'Internal server error': 'Máy chủ gặp lỗi',
  // Online booking (UC-03 to UC-06)
  'Choose at least one time slot': 'Vui lòng chọn ít nhất một khung giờ',
  'You have chosen too many time slots': 'Bạn chọn quá nhiều khung giờ',
  'The same time slot was chosen twice': 'Một khung giờ bị chọn hai lần',
  'Booking not found': 'Không tìm thấy đơn đặt sân',
  'Your hold has expired': 'Đã hết thời gian giữ chỗ',
  'This voucher cannot be used for this booking': 'Mã này không dùng được cho đơn này',
  'This booking can no longer be cancelled': 'Đơn này không hủy được nữa',
  'Cancelling less than 24 hours before the start forfeits the deposit':
    'Hủy khi còn dưới 24 tiếng sẽ mất tiền cọc',
  'Only confirmed bookings can be rescheduled, at least 24 hours before the start':
    'Chỉ đổi được đơn đã xác nhận, trước giờ chơi ít nhất 24 tiếng',
  'You can only move to a court of the same sport': 'Chỉ đổi được sang sân cùng môn',
  'A rescheduled booking must keep the same number of hours': 'Đổi lịch phải giữ nguyên số giờ',
  'PayOS could not create the payment. Please try again.':
    'PayOS chưa tạo được thanh toán. Vui lòng thử lại.',
  // Web
  'Cannot reach the server. Please try again.': 'Không kết nối được máy chủ. Vui lòng thử lại.',
  'Only bookings for today can be checked in': 'Chỉ nhận sân được đơn của hôm nay',
  'Booking has changed, please reload': 'Đơn vừa thay đổi, vui lòng tải lại',
};

const BLOCK_REASONS: Record<string, string> = { maintenance: 'bảo trì', tournament: 'giải đấu' };

/** Messages that carry a time, a date or a count. */
const VIETNAMESE_PATTERNS: [RegExp, (...parts: string[]) => string][] = [
  [/^Conflicts with bookings: (.+)$/, (codes) => `Trùng với đơn đặt sân: ${codes}`],
  [
    /^(.+) is already blocked for (.+) on (.+)$/,
    (court, reason, date) =>
      `${court} đã bị khóa để ${BLOCK_REASONS[reason] ?? reason} ngày ${date}`,
  ],
  [/^The period must not be longer than (\d+) days$/, (n) => `Khoảng thời gian tối đa ${n} ngày`],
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
  [/^(.+) does not belong to the chosen sport$/, (court) => `${court} không thuộc môn đã chọn`],
  [/^(.+) is not in use$/, (court) => `${court} hiện không hoạt động`],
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
