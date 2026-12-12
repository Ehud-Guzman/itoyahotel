import { useState } from 'react'
import { FiCalendar, FiUsers, FiChevronDown, FiChevronUp, FiBriefcase } from 'react-icons/fi'
import { useHotel } from '../lib/hotel'
import useBookingBarShown, { setBookingBarPushed, useBookingBarPushed } from '../lib/useBookingBarShown'
import { GUEST_OPTIONS, guestCountFrom } from '../lib/guestOptions'
import { formatMoney, nightlyFor } from '../lib/hotelData'

// Local calendar date as YYYY-MM-DD. toISOString() would give the UTC date,
// which is still "yesterday" in Kenya (UTC+3) between midnight and 3am.
function toDateStr(d) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return toDateStr(new Date(y, m - 1, d + n))
}
function todayStr() {
  return toDateStr(new Date())
}
function tomorrowStr() {
  return addDays(todayStr(), 1)
}

export default function BookingBar({ onBookNow }) {
  const { visible, hiddenByScroll } = useBookingBarShown()
  const pushed = useBookingBarPushed()     // the guest pushed the bar down
  const { rooms: ROOMS } = useHotel()      // live prices from the Studio
  const [hovering,     setHovering]     = useState(false)
  const [checkIn,  setCheckIn]  = useState(todayStr())
  const [checkOut, setCheckOut] = useState(tomorrowStr())
  const [roomId,   setRoomId]   = useState('standard')
  const [guests,   setGuests]   = useState(GUEST_OPTIONS[0])

  const selectedRoom  = ROOMS.find(r => r.id === roomId) ?? ROOMS[0]
  // The rate beside the button has to be the rate for the party selected: the
  // second guest is charged too (hotelData's extra-guest fee), so picking
  // "1 Room, 2 Guests" turns a 3,500 room into 4,500 a night, not 3,500.
  const guestCount    = guestCountFrom(guests)
  const nightlyRate   = nightlyFor(selectedRoom, 'local', 'bb', guestCount) ?? selectedRoom.price

  // A pushed-down bar stays down until the guest pulls it back (it is not
  // re-opened by hover or by scrolling, which is the point of pushing it). It
  // still leaves the page by itself at the top of the page and in the footer.
  const shown = visible && !pushed && (!hiddenByScroll || hovering)

  return (
    <>
    <div
      role="complementary"
      aria-label="Quick booking"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      className={`
        fixed bottom-0 inset-x-0 z-40
        hidden lg:block
        transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]
        ${shown ? 'translate-y-0' : 'translate-y-full pointer-events-none'}
      `}
    >
      {/* The handle that pushes the bar down: it costs no height of its own and
          reads as a drawer, so the page behind it can be seen in full. It
          breathes gold (index.css, .booking-handle) so guests notice both the
          booking bar and the way to get it out of the way. */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setBookingBarPushed(true)}
          aria-label="Push the booking bar down"
          title="Push the booking bar down"
          className="booking-handle flex h-6 w-16 items-center justify-center rounded-t-md border border-b-0 border-gold bg-white text-ink/60 shadow-[0_-3px_10px_rgba(0,0,0,0.10)] transition-colors duration-200 hover:bg-gold hover:text-white"
        >
          <FiChevronDown size={14} aria-hidden="true" className="booking-handle-chevron" />
        </button>
      </div>

      <div className="bg-white border-t-2 border-gold shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-4">
          <div className="flex items-end gap-3">

            {/* Room Type */}
            <div className="flex flex-col gap-1.5 flex-1">
              <label htmlFor="bb-room" className="text-[9.5px] uppercase tracking-[0.2em] text-ink/80 font-sans font-semibold flex items-center gap-1.5">
                <FiBriefcase size={10} /> Room Type
              </label>
              <div className="border border-stone/35 bg-white hover:border-gold/60 transition-colors duration-200 flex items-center px-3 gap-2">
                <select
                  id="bb-room"
                  value={roomId}
                  onChange={e => setRoomId(e.target.value)}
                  className="w-full py-[9px] text-[12.5px] font-sans text-ink bg-transparent outline-none cursor-pointer appearance-none"
                >
                  {ROOMS.map(r => (
                    <option key={r.id} value={r.id} disabled={r.available === false}>
                      {r.label}{r.available === false ? ' (unavailable)' : ''}
                    </option>
                  ))}
                </select>
                <FiChevronDown size={12} className="text-ink/75 shrink-0 pointer-events-none" />
              </div>
            </div>

            <div className="w-px h-14 bg-stone/20 self-end mb-0.5" />

            {/* Check In */}
            <div className="flex flex-col gap-1.5 flex-1">
              <label htmlFor="bb-checkin" className="text-[9.5px] uppercase tracking-[0.2em] text-ink/80 font-sans font-semibold flex items-center gap-1.5">
                <FiCalendar size={10} /> Check In
              </label>
              <div className="border border-stone/35 bg-white hover:border-gold/60 transition-colors duration-200 flex items-center px-3 gap-2">
                <FiCalendar size={12} className="text-ink/75 shrink-0" />
                <input
                  id="bb-checkin"
                  type="date"
                  value={checkIn}
                  min={todayStr()}
                  onChange={e => {
                    setCheckIn(e.target.value)
                    if (e.target.value >= checkOut) {
                      setCheckOut(addDays(e.target.value, 1))
                    }
                  }}
                  className="w-full py-[9px] text-[12.5px] font-sans text-ink bg-transparent outline-none cursor-pointer"
                />
              </div>
            </div>

            {/* Check Out */}
            <div className="flex flex-col gap-1.5 flex-1">
              <label htmlFor="bb-checkout" className="text-[9.5px] uppercase tracking-[0.2em] text-ink/80 font-sans font-semibold flex items-center gap-1.5">
                <FiCalendar size={10} /> Check Out
              </label>
              <div className="border border-stone/35 bg-white hover:border-gold/60 transition-colors duration-200 flex items-center px-3 gap-2">
                <FiCalendar size={12} className="text-ink/75 shrink-0" />
                <input
                  id="bb-checkout"
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={e => setCheckOut(e.target.value)}
                  className="w-full py-[9px] text-[12.5px] font-sans text-ink bg-transparent outline-none cursor-pointer"
                />
              </div>
            </div>

            {/* Rooms & Guests */}
            <div className="flex flex-col gap-1.5 flex-1">
              <label htmlFor="bb-guests" className="text-[9.5px] uppercase tracking-[0.2em] text-ink/80 font-sans font-semibold flex items-center gap-1.5">
                <FiUsers size={10} /> Rooms &amp; Guests
              </label>
              <div className="border border-stone/35 bg-white hover:border-gold/60 transition-colors duration-200 flex items-center px-3 gap-2">
                <FiUsers size={12} className="text-ink/75 shrink-0" />
                <select
                  id="bb-guests"
                  value={guests}
                  onChange={e => setGuests(e.target.value)}
                  className="w-full py-[9px] text-[12.5px] font-sans text-ink bg-transparent outline-none cursor-pointer appearance-none"
                >
                  {GUEST_OPTIONS.map(o => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
                <FiChevronDown size={12} className="text-ink/75 shrink-0 pointer-events-none" />
              </div>
            </div>

            <div className="w-px h-14 bg-stone/20 self-end mb-0.5" />

            {/* Price + CTA */}
            <div className="flex flex-col gap-1.5 shrink-0">
              <span className="text-[9.5px] uppercase tracking-[0.2em] text-ink/80 font-sans font-semibold">
                Rate Per Night
              </span>
              <div className="flex items-stretch">
                <div className="border border-r-0 border-stone/35 px-4 py-[9px] flex flex-col justify-center min-w-[110px]">
                  <span className="text-[15px] font-serif text-ink leading-tight">
                    {formatMoney(nightlyRate, 'KES')}
                  </span>
                  <span className="text-[9.5px] font-sans text-ink/70 tracking-[0.1em]">
                    {selectedRoom.label}{guestCount > 1 ? ` · ${guestCount} guests` : ''}
                  </span>
                </div>
                <button
                  onClick={() => onBookNow({
                    room: roomId,
                    checkIn,
                    checkOut,
                    guests: guestCount,
                  })}
                  className="
                    bg-primary text-white
                    px-8
                    text-[10px] uppercase tracking-[0.28em] font-semibold
                    hover:bg-primary-dark active:scale-[0.98]
                    transition-all duration-200
                    whitespace-nowrap
                  "
                >
                  Book Now
                </button>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>

    {/* Pushed down, the bar leaves one small tab at the foot of the page: the
        way back, without covering anything while the guest reads. */}
    <button
      type="button"
      onClick={() => setBookingBarPushed(false)}
      className={`
        fixed bottom-4 left-1/2 -translate-x-1/2 z-40
        hidden lg:inline-flex items-center gap-2
        border border-gold/70 bg-white/95 px-5 py-2.5
        font-sans text-[9.5px] font-semibold uppercase tracking-[0.22em] text-ink
        shadow-[0_4px_16px_rgba(0,0,0,0.12)]
        transition-all duration-300
        hover:bg-gold hover:text-white
        ${pushed && visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'}
      `}
    >
      <FiChevronUp size={13} aria-hidden="true" />
      Book your stay
    </button>
    </>
  )
}
