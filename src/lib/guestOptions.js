// Party sizes offered by the quick-search bar (BookingBar).
//
// The bar books ONE room — the booking flow has no multi-room support — so the
// old list ("2 Rooms, 4 Guests", "3 Rooms, 6 Guests", …) offered things the form
// could not deliver, while the rate beside it was always for a single room.
// Rooms are sold as single or double occupancy, so those are the only choices.
//
// The second guest is charged (see EXTRA_GUEST_FEE in hotelData), which is why
// the bar's rate reads 4,500 rather than 3,500 once "2 Guests" is picked.
export const GUEST_OPTIONS = ['1 Room, 1 Guest', '1 Room, 2 Guests']

/** Guest count for one of the options above. Junk, or anything out of range, is one guest. */
export function guestCountFrom(option) {
  const match = /(\d+)\s*Guests?/i.exec(String(option ?? ''))
  const n = match ? parseInt(match[1], 10) : 1
  return Math.min(2, Math.max(1, n))
}
