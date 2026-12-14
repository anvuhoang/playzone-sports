# Business Rules, Financial Formulas & Conventions

This document is the **single source of truth** for all monetary, discount, deposit, cancellation, rescheduling, loyalty-point, and date/time calculations across `@playzone/api` and `@playzone/web`. Every module (`bookings`, `staff-pos`, `loyalty`, `reports`) MUST implement these exact formulas so totals never diverge between checkout, invoices, and revenue reports.

---

## 1. Global Data Conventions (Money, Timezone, Codes & Pagination)

### Currency (`VND` Integer Arithmetic)

- All monetary columns and API fields (`pricePerHour`, `facilitySubtotal`, `discountAmount`, `depositRequired`, `addonSubtotal`, `totalAmount`, `grandTotal`) are stored and transmitted as **non-negative integers in VND** (e.g., `150000` = `150.000 ₫`).
- Never use floating-point numbers for stored money. Whenever a percentage or multiplier is applied, **round to the nearest `1,000 VND`** (or `Math.round(...)` to integer VND — standard rule below uses `Math.round(value)` to integer VND so `100%` audit sums reconcile to the exact dong).

### Timezone (`Asia/Ho_Chi_Minh` — `UTC+7`)

- The sports complex operates physically in Ho Chi Minh City (**`UTC+7`**, no daylight saving time).
- **`bookingDate` / `blockDate`:** Stored as calendar date `YYYY-MM-DD` (`@db.Date`) representing the local date at the complex.
- **`startTime` / `endTime`:** Stored as 24-hour `"HH:mm"` strings in **`UTC+7`** (e.g., `"06:00"` to `"22:00"`), typically in 60-minute slots.
- **Exact Slot Timestamp (for 24-hour lead-time checks):** Combine `bookingDate` (`YYYY-MM-DD`) and the earliest `BookingSlot.startTime` (`HH:mm`) explicitly in `UTC+7`:
  ```ts
  const slotStartUtc = new Date(`${dateStr}T${startTime}:00+07:00`);
  const leadTimeMs = slotStartUtc.getTime() - Date.now();
  const isAtLeast24Hours = leadTimeMs >= 24 * 60 * 60 * 1000;
  ```
- **Audit Timestamps (`createdAt`, `paidAt`, `lockExpiresAt`, `checkedInAt`, `checkedOutAt`):** Stored and serialized in UTC ISO-8601 (`2026-12-14T10:30:00.000Z`).

### Human-Readable Reference Codes

- **Booking Code:** `PZ-YYYYMMDD-XXXX` (e.g., `PZ-20261214-4821`, uppercase alphanumeric/numeric suffix).
- **Invoice Number:** `INV-YYYYMMDD-XXXX` (e.g., `INV-20261214-4821`).
- **Redeemed Voucher Code (`UC-07`):** `RWD-XXXXXX` (unique 6-char uppercase alphanumeric code).

### Standard Pagination Contract

Paginated list endpoints accept `?page=1&limit=20` (`limit` capped at `100`) and return inside `data`:

```json
{
  "items": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 145,
    "totalPages": 8
  }
}
```

---

## 2. Dynamic Slot Pricing (`UC-03`, `UC-04`, `UC-09`, `UC-16`)

For each requested 1-hour slot `[startTime, endTime)` on `bookingDate` (`UTC+7`):

1. **Determine `DayType`:**
   - Monday–Friday -> `WEEKDAY`
   - Saturday–Sunday -> `WEEKEND`
2. **Match `PricingRule`:**
   - Filter active `PricingRule` rows by `(sportId, facility.tier, dayType)` where `rule.startTime <= slot.startTime && slot.endTime <= rule.endTime`.
   - Regular hours default to `06:00–17:00` (`REGULAR`, `depositRate = 0.30`); Peak hours default to `17:00–22:00` (`PEAK`, `depositRate = 0.50`).
3. **Compute Slot Line Cost (`BookingSlot`):**
   - `slotDurationHours = (endMinutes - startMinutes) / 60`
   - `unitPrice = PricingRule.pricePerHour`
   - `slotCost = Math.round(unitPrice * slotDurationHours * quantity)`
     _(where `quantity = 1` for `COURT`, and `quantity = N swimmers` for `LANE_SESSION`)_.
4. **Booking Facility Subtotal:**
   $$\text{facilitySubtotal} = \sum \text{slotCost}$$

---

## 3. Discount Stacking & Deposit Calculation (`UC-04`, `UC-09`)

Per the `UC-04` specification, **discounts are deducted before computing the required deposit**. Apply discounts in this exact deterministic order:

### Step 1: Membership Tier Automatic Discount

If the customer is a logged-in `MEMBER` with a `MembershipTier` (`Standard: 0%`, `Silver: 5%`, `Gold: 10%`, `Platinum: 15%`):
$$\text{tierDiscount} = \text{Math.round}\left(\text{facilitySubtotal} \times \frac{\text{tier.discountPercent}}{100}\right)$$
$$\text{afterTier} = \text{facilitySubtotal} - \text{tierDiscount}$$

### Step 2: Promotional Voucher Discount (Optional — max 1 voucher per booking)

A `PromotionVoucher` is valid only if `isActive === true`, `NOW()` is within `[validFrom, validTo]`, `(usageLimit === null || usedCount < usageLimit)`, and `facilitySubtotal >= minBookingTotal`:

- If `discountType === 'PERCENTAGE'`:
  $$\text{rawVoucherDiscount} = \text{Math.round}\left(\text{afterTier} \times \frac{\text{discountValue}}{100}\right)$$
  $$\text{voucherDiscount} = \text{maxDiscount} \neq \text{null} ? \min(\text{rawVoucherDiscount}, \text{maxDiscount}) : \text{rawVoucherDiscount}$$
- If `discountType === 'FIXED_AMOUNT'`:
  $$\text{voucherDiscount} = \text{discountValue}$$
- Clamp so total never goes negative:
  $$\text{voucherDiscount} = \min(\text{voucherDiscount}, \text{afterTier})$$
  $$\text{afterVoucher} = \text{afterTier} - \text{voucherDiscount}$$

### Step 3: Direct Loyalty Point Redemption (Optional)

- **Redemption Rate:** **`1 point = 1,000 VND`** (`POINT_VALUE_VND = 1000`).
- **Cap:** Points redeemed on a single booking cannot exceed `user.loyaltyPoints` and cannot exceed **50% of `afterVoucher`** (ensuring at least half of the net payable court fee remains cash/deposit-backed):
  $$\text{pointsDiscount} = \min(\text{pointsRedeemed} \times 1000,\ \text{Math.floor}(\text{afterVoucher} \times 0.5))$$

### Step 4: Net Facility Fee & Required Deposit

$$\text{discountAmount} = \text{tierDiscount} + \text{voucherDiscount} + \text{pointsDiscount}$$
$$\text{netFacilityAmount} = \text{facilitySubtotal} - \text{discountAmount}$$

Let `effectiveDepositRate` be the maximum `depositRate` among the booked slots (e.g., `0.50` if any slot is in `PEAK` hours, otherwise `0.30`):
$$\text{depositRequired} = \text{Math.round}(\text{netFacilityAmount} \times \text{effectiveDepositRate})$$

_(Note: Walk-in bookings created by Staff in `UC-09` may collect either `depositRequired` or full `100%` upfront payment)._

---

## 4. Cancellation & Rescheduling Rules (`UC-05`, `UC-06`)

### Cancellation Policy (`UC-05`)

Only bookings in `LOCKED` or `CONFIRMED` status whose first slot has **not yet started** may be cancelled:

1. **If `status === 'LOCKED'` (no deposit paid yet):**
   - If an active PayOS payment link exists (`orderCode`), cancel it via `PayosService.cancelPaymentLink(orderCode, reason)` so the QR cannot be scanned afterwards.
   - Transition immediately to `CANCELLED`; release slot; restore any tentatively held voucher/points.
2. **If `status === 'CONFIRMED'` and `leadTime >= 24 hours`:**
   - Transition `Booking.status` to `CANCELLED`.
   - Insert a `Payment` record with `type = REFUND`, `amount = depositPaid` (since PayOS VietQR transfers directly to the complex's bank account without an automated reverse-transfer API, refunds are recorded for staff bank transfer reconciliation or issued immediately as a 100% refund credit voucher).
   - Refund any `pointsRedeemed` back to `User.loyaltyPoints` via an `ADJUST` `PointTransaction`.
3. **If `status === 'CONFIRMED'` and `0 < leadTime < 24 hours`:**
   - Require explicit confirmation flag (`confirmForfeit: true`); otherwise return a warning preview (`depositForfeited: true`).
   - On confirmation, transition `Booking.status` to `CANCELLED`. **No `REFUND` payment is created** (the paid deposit is retained as cancellation forfeiture revenue).

### Rescheduling Policy (`UC-06`)

- Permitted **only** when `Booking.status === 'CONFIRMED'` and **`leadTime >= 24 hours`** before the current earliest slot start time (otherwise reject with `400 Bad Request`).
- Target slot(s) must belong to the **same sport** and pass the atomic availability lock check.
- **Price Difference Settlement:**
  - Recompute `newFacilitySubtotal`, `newNetFacilityAmount`, and `newDepositRequired` using the target slot's `PricingRule`:
  - **Case A (`newDepositRequired > depositPaid` — e.g., moving from Regular to Peak hours):** Collect simulated additional deposit `extraDeposit = newDepositRequired - depositPaid` (`PaymentType.DEPOSIT`), then update the booking slots.
  - **Case B (`newDepositRequired <= depositPaid` — e.g., moving to equal or cheaper hours):** No extra payment needed at reschedule time (`UC-06` Flow `7a`). Keep existing `depositPaid` on the booking; it will be credited in full against the final bill at Check-out (`UC-12`)!

---

## 5. Counter Add-ons, Check-out & Final Invoice (`UC-11`, `UC-12`)

### Counter Add-on Services (`UC-11`)

- Permitted only when `Booking.status === 'CHECKED_IN'`.
- For each `BookingAddonItem`:
  $$\text{lineTotal} = \text{AddonService.unitPrice} \times \text{quantity}$$
  $$\text{addonSubtotal} = \sum \text{BookingAddonItem.lineTotal}$$

### Check-out & Final Settlement (`UC-12`)

1. If the Member did not apply a voucher or points during online booking (`UC-04`), Staff may optionally apply a valid voucher or redeem points against the remaining bill at check-out (`UC-12` Step 4).
2. Compute final invoice totals:
   $$\text{grandTotal} = \text{facilitySubtotal} + \text{addonSubtotal} - \text{discountAmount}$$
   $$\text{depositPaid} = \sum \text{Payment.amount where type = DEPOSIT and status = PAID}$$
   $$\text{finalAmountDue} = \max(0,\ \text{grandTotal} - \text{depositPaid})$$
   _(If a rescheduled booking moved from Peak to Regular hours such that `depositPaid > grandTotal`, create a `REFUND` payment for `depositPaid - grandTotal` and set `finalPaid = 0`)._
3. Record `Payment` (`type = FINAL_SETTLEMENT`, `status = PAID`, `amount = finalAmountDue`), create the immutable `Invoice` record, and transition `Booking.status` to `COMPLETED`.

---

## 6. Loyalty Point Accrual, Redemption & Tier Upgrades (`UC-07`, `UC-12`, `UC-17`)

### Point Earning Formula (Triggered on `UC-12` Check-out Completion)

Points are awarded to registered `MEMBER` accounts based on actual net revenue spent (`grandTotal`):

- **Base Earn Rate:** **`10,000 VND = 1 base point`**.
- **Tier Multiplier:** Multiply by the Member's current `MembershipTier.pointMultiplier` (`Standard: 1.0x`, `Silver: 1.2x`, `Gold: 1.5x`, `Platinum: 2.0x`):
  $$\text{earnedPoints} = \text{Math.floor}\left(\frac{\text{grandTotal}}{10000} \times \text{tier.pointMultiplier}\right)$$
- Insert `PointTransaction` (`type = EARN`, `points = +earnedPoints`) and increment `User.loyaltyPoints`.

### Point-to-Voucher Catalog Redemption (`UC-07`)

When a Member redeems points on the Membership page (`1 point = 1,000 VND` face value, e.g., `50 points -> 50,000 VND` voucher, `100 points -> 100,000 VND` voucher):

- Deduct points from `User.loyaltyPoints`, insert `PointTransaction` (`type = REDEEM`, `points = -cost`), and generate a single-use `PromotionVoucher` (`code = RWD-XXXXXX`, `usageLimit = 1`, `discountType = FIXED_AMOUNT`, valid for 30 days).

### Tier Upgrade Rule (No Penalty for Redeeming Points)

- Tier eligibility is evaluated against **cumulative lifetime earned points**:
  $$\text{lifetimeEarnedPoints} = \sum \text{PointTransaction.points where type = 'EARN'}$$
- Compare `lifetimeEarnedPoints` against `MembershipTier.minPoints` (`Standard: 0`, `Silver: 500`, `Gold: 1500`, `Platinum: 3000`) and assign the highest qualifying `membershipTierId`. Using `lifetimeEarnedPoints` ensures Members are **never downgraded** for spending their points on rewards!

---

## 7. Revenue & Utilization Report Formulas (`UC-20`)

To keep Admin analytics (`UC-20`) 100% consistent across charts and exports:

- **Net Recognized Revenue (over period `[fromDate, toDate]`):**
  $$\text{netRevenue} = \sum_{\text{PAID}} (\text{DEPOSIT} + \text{FINAL\_SETTLEMENT}) - \sum_{\text{PAID}} \text{REFUND}$$
  _(Includes retained forfeited deposits from `< 24h` cancellations, completed court rentals, and counter add-on sales)._
- **Court / Lane Utilization Rate (%):**
  - For whole-court facilities (`COURT`):
    $$\text{utilizationRate} = \frac{\text{Total Booked Hours (CONFIRMED / CHECKED\_IN / COMPLETED)}}{\text{Total Operating Hours} - \text{Maintenance Hours}} \times 100\%$$
  - For capacity-based swimming facilities (`LANE_SESSION`):
    $$\text{utilizationRate} = \frac{\sum (\text{Booked Slot Hours} \times \text{quantity})}{(\text{Total Operating Hours} - \text{Maintenance Hours}) \times \text{maxCapacity}} \times 100\%$$
