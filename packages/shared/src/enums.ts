export enum UserRole {
  MEMBER = 'MEMBER',
  STAFF = 'STAFF',
  ADMIN = 'ADMIN',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  LOCKED = 'LOCKED',
}

export enum BookingUnit {
  COURT = 'COURT',
  LANE_SESSION = 'LANE_SESSION',
}

export enum FacilityStatus {
  AVAILABLE = 'AVAILABLE',
  MAINTENANCE = 'MAINTENANCE',
  INACTIVE = 'INACTIVE',
}

export enum DayType {
  WEEKDAY = 'WEEKDAY',
  WEEKEND = 'WEEKEND',
}

export enum TimeSlotTier {
  REGULAR = 'REGULAR',
  PEAK = 'PEAK',
}

export enum BookingStatus {
  LOCKED = 'LOCKED',
  CONFIRMED = 'CONFIRMED',
  CHECKED_IN = 'CHECKED_IN',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

export enum BookingSource {
  ONLINE = 'ONLINE',
  WALK_IN = 'WALK_IN',
}

export enum PaymentType {
  DEPOSIT = 'DEPOSIT',
  FINAL_SETTLEMENT = 'FINAL_SETTLEMENT',
  REFUND = 'REFUND',
}

export enum PaymentMethod {
  PAYOS_QR = 'PAYOS_QR',
  BANK_TRANSFER = 'BANK_TRANSFER',
  CASH = 'CASH',
  CARD = 'CARD',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

export enum SlotBlockReason {
  MAINTENANCE = 'MAINTENANCE',
  TOURNAMENT = 'TOURNAMENT',
}

export enum TournamentStatus {
  UPCOMING = 'UPCOMING',
  OPEN_REGISTRATION = 'OPEN_REGISTRATION',
  ONGOING = 'ONGOING',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum DiscountType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED_AMOUNT = 'FIXED_AMOUNT',
}

export enum PointTxType {
  EARN = 'EARN',
  REDEEM = 'REDEEM',
  ADJUST = 'ADJUST',
}
