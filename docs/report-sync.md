# Đồng bộ report với code

Danh sách những chỗ cần sửa trong report để khớp với code, chốt ngày 14/12/2026. Sửa đặc tả thì sửa **cả activity diagram và use-case diagram** tương ứng (các sơ đồ chưa được đối chiếu trong danh sách này).

## 1. Trạng thái booking (dùng cho mọi UC và State diagram)

| Trong code   | Ý nghĩa                       | Tên đang dùng trong report                      |
| :----------- | :---------------------------- | :---------------------------------------------- |
| `LOCKED`     | Đang giữ chỗ 10 phút, chờ cọc | `Pending Deposit` (UC-04, UC-05)                |
| `CONFIRMED`  | Đã cọc                        | `Confirmed` (UC-04), `Deposited` (UC-09, UC-10) |
| `CHECKED_IN` | Đang chơi                     | `In Use`, `In-Progress` (UC-10, 11, 12)         |
| `COMPLETED`  | Đã check-out                  | `Completed`                                     |
| `CANCELLED`  | Đã hủy                        | `Cancelled (Deposit Refunded / Forfeited)`      |
| `EXPIRED`    | Hết hạn giữ chỗ mà chưa cọc   | chưa có trong report                            |

Hủy có hoàn cọc hay mất cọc không phải là hai trạng thái: cả hai đều là `CANCELLED`, khác nhau ở chỗ có bản ghi `Payment` loại `REFUND` hay không.

## 2. Thanh toán: PayOS thật, không còn mô phỏng

| Chỗ trong report                                                  | Sửa thành                                                                                                            |
| :---------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| Chapter 1, Objectives và Limitations (_Simulated online payment_) | Đặt cọc qua PayOS VietQR                                                                                             |
| Chapter 2, yêu cầu chức năng (_simulated online deposit payment_) | Như trên                                                                                                             |
| Actor _Payment Gateway (Simulated)_                               | _PayOS_                                                                                                              |
| UC-04, bước 5 và 6                                                | Khách quét QR; PayOS gọi webhook; hệ thống đối chiếu số tiền rồi mới xác nhận                                        |
| UC-04, ngoại lệ mới                                               | Tiền đến sau khi hết hạn giữ chỗ: booking `EXPIRED`, ghi nhận khoản tiền để hoàn. Số tiền không khớp: không xác nhận |
| UC-05                                                             | PayOS không tự hoàn tiền: hệ thống ghi `REFUND`, nhân viên chuyển khoản lại                                          |
| UC-06, UC-12 (_simulated payment / transfer_)                     | PayOS QR hoặc tiền mặt tại quầy                                                                                      |

## 3. Bỏ khỏi phạm vi

| UC    | Bỏ                                                                                                                        |
| :---- | :------------------------------------------------------------------------------------------------------------------------ |
| UC-03 | Lọc sân trong nhà / ngoài trời và thông tin tiện ích (_amenities_)                                                        |
| UC-11 | Tồn kho: _current stock_, bước kiểm tra và cập nhật tồn, ngoại lệ 5a. Đổi tên `ServiceOrderItem` thành `BookingAddonItem` |
| UC-13 | Lịch từng trận và đổi sân: bước 6, sub flow S1, ngoại lệ 6a, 6b. Chỉ còn xem sân đã chặn và check-in người đăng ký        |

## 4. Đã thêm vào database

| UC    | Thêm                                                                          |
| :---- | :---------------------------------------------------------------------------- |
| UC-06 | Bảng `BookingRescheduleLog` (slot cũ, slot mới, chênh lệch giá, người đổi)    |
| UC-08 | `TournamentRegistration` có thêm `memberNames`, `contactName`, `contactPhone` |

## 5. Sửa câu chữ cho khớp

| Chỗ                       | Sửa                                                                                                                                 |
| :------------------------ | :---------------------------------------------------------------------------------------------------------------------------------- |
| Danh sách use case, UC-01 | Bỏ _with email/phone verification_ (đặc tả chi tiết cũng không có bước xác thực)                                                    |
| UC-08                     | Số người đăng ký được đếm từ bảng đăng ký, không lưu cột riêng; bỏ _sends a notification_                                           |
| UC-10, Alternative flows  | Xóa dòng `None.` thừa                                                                                                               |
| UC-15                     | `MaintenanceSchedule` là `FacilityBlock` (mỗi dòng một ngày, `reason = MAINTENANCE`); _notify customers_ là nhân viên liên hệ khách |
| UC-17                     | Voucher được tắt (`isActive = false`) thay vì xóa; hạng thành viên chỉ tạo và sửa                                                   |
| UC-19                     | Khóa tài khoản có hiệu lực ngay ở request tiếp theo                                                                                 |
