import { useState, useEffect, useMemo, useRef } from 'react'
import {
  FiX, FiChevronLeft, FiChevronRight,
  FiUpload, FiCheck, FiAlertCircle, FiLoader, FiDownload,
} from 'react-icons/fi'
import { useHotel } from '../lib/hotel'
import {
  telHref, waLink, formatMoney, currencyOf, planLabel, rateFor, lowestRate, availablePlans, RESIDENCIES,
  EXTRA_GUEST_FEE, extraGuests, extraGuestFee, nightlyFor,
} from '../lib/hotelData'
import { useFocusTrap } from '../lib/useFocusTrap'
import { downloadReceipt } from '../lib/bookingReceipt'

const STEPS = ['Room & Dates', 'Your Details', 'Upload ID', 'Review', 'Payment', 'Confirmed']

// One line under each step's title, so a guest always knows what the step is for
// before they start filling it in.
const STEP_HINTS = [
  'Choose your room, your dates and the meal plan you would like.',
  'So the hotel can reach you before arrival and during your stay.',
  'Attach a clear photo or PDF of your document.',
  'Check everything here — you can still go back and change it.',
  'Confirm and we will hold the room for you.',
  'Your booking reference is below — keep it for any enquiries.',
]

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000'

// ─── Helpers ──────────────────────────────────────────────────────────────────
// Always spells the currency out ("KES 3,500" / "USD 62") so nobody mistakes one for the other.
const money = (n, currency = 'KES') => formatMoney(n, currency)

// International guests carry foreign numbers: accept any plausible number with a country code.
function isValidInternationalPhone(raw) {
  const t = (raw || '').trim()
  const digits = t.replace(/\D/g, '')
  return /^[+\d\s()-]+$/.test(t) && digits.length >= 9 && digits.length <= 15
}

// Render's free tier spins the backend down after ~15 min idle. During a
// cold start, Render's own proxy can bounce a request with a bare 502
// before the app is even listening — that response carries none of our
// CORS headers, so the browser blocks it and fetch() throws a raw
// "Failed to fetch" TypeError. That's a transient infra hiccup, not a real
// failure, so retry through it a few times before surfacing anything to
// the guest (the keep-alive ping every 10 min makes this rare, but GitHub
// Actions cron isn't exact, so gaps past 15 min do happen).
async function fetchWithRetry(url, options, { retries = 4, delayMs = 4000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, options)
      if (!res.ok && [502, 503, 504].includes(res.status) && attempt < retries) {
        await new Promise(r => setTimeout(r, delayMs))
        continue
      }
      return res
    } catch (err) {
      if (attempt >= retries) throw err
      await new Promise(r => setTimeout(r, delayMs))
    }
  }
}

function normalisePhone(raw) {
  const n = raw.replace(/\D/g, '')
  if (n.startsWith('254') && n.length === 12) return n
  if (n.startsWith('0')   && n.length === 10) return '254' + n.slice(1)
  if (n.length === 9)                          return '254' + n
  return n
}

// Strips everything but digits first (same as normalisePhone) so a number
// typed with dashes or spaces — "0712-345-678" — validates consistently
// instead of failing here while normalisePhone would have accepted it fine.
function isValidKenyanPhone(raw) {
  const d = (raw || '').replace(/\D/g, '')
  return /^(254[17]\d{8}|0[17]\d{8}|[17]\d{8})$/.test(d)
}

const ACCEPTED_ID_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

function fmtDate(str) {
  if (!str) return '—'
  return new Date(str + 'T00:00:00').toLocaleDateString('en-KE', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
  })
}

// ─── Shared input style ───────────────────────────────────────────────────────
const inp = (err) =>
  `w-full border px-4 py-3 text-sm text-ink bg-white outline-none
   transition-colors focus:border-ink placeholder:text-ink/65
   ${err ? 'border-red-300' : 'border-stone/40 hover:border-stone/70'}`

// ─── Main component ───────────────────────────────────────────────────────────
export default function BookingModal({ isOpen, onClose, preselected = {} }) {
  const [step,       setStep]       = useState(0)
  const [errors,     setErrors]     = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [payState,   setPayState]   = useState('idle')
  const [bookingRef, setBookingRef] = useState('')
  const [slowConnect, setSlowConnect] = useState(false)
  // Whether live M-Pesa payment collection is configured server-side. Starts
  // `false` (the safer default — never promises an STK push we can't back)
  // and flips to `true` only once /api/booking/config confirms it.
  const [paymentsLive, setPaymentsLive] = useState(false)
  const [paidOnline,   setPaidOnline]   = useState(false)

  // Prices, guest limits and availability. They come from the hotel's Studio via
  // useHotel(); when the booking server answers, ITS numbers win, because the
  // server is what actually charges. That way the guest is shown exactly what
  // will be charged (the server re-checks it on submit anyway).
  const { rooms: hotelRooms, settings, refresh } = useHotel()
  const [serverRooms,  setServerRooms]  = useState(null)
  // The extra-guest charge the server will actually apply, per currency and per
  // night. Null until /config answers, so the built-in figure is used meanwhile.
  const [serverFee,    setServerFee]    = useState(null)
  const [serverPause,  setServerPause]  = useState(null)   // message when the server says booking is paused
  const ROOMS = useMemo(
    () => hotelRooms.map((r) => (serverRooms?.[r.id] ? { ...r, ...serverRooms[r.id] } : r)),
    [hotelRooms, serverRooms],
  )
  const bookingPaused = !settings.bookingOpen || serverPause !== null
  const pausedMessage = (typeof serverPause === 'string' && serverPause) || settings.bookingPausedMessage
    || `Online booking is paused right now. Please call us on ${settings.phones[0]} or message us on WhatsApp and we will gladly help.`
  const pollRef = useRef(null)
  const slowConnectTimer = useRef(null)
  // A ref, not state — `disabled={submitting}` alone leaves a window where
  // a fast double-click/double-tap fires handlePay twice before React
  // re-renders the disabled button, submitting two separate bookings for
  // one guest action. Checked synchronously at the very top of handlePay.
  const submittingRef = useRef(false)

  const [data, setData] = useState({
    room: '', checkIn: '', checkOut: '', guests: 1,
    residency: 'local', plan: 'bb',
    name: '', phone: '', email: '', requests: '',
    idFront: null, idFrontPreview: '',
    idBack:  null, idBackPreview:  '',
    mpesaPhone: '',
  })

  // Local date (not UTC) so the picker's minimum is correct in Kenya (UTC+3) after midnight
  const today       = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().split('T')[0]
  const room        = ROOMS.find(r => r.id === data.room)
  const nights      = data.checkIn && data.checkOut
    ? Math.max(0, Math.ceil((new Date(data.checkOut) - new Date(data.checkIn)) / 86_400_000))
    : 0
  // How this stay is priced: guest type (Kenyan resident pays KES, international
  // pays USD), meal plan, and the flat per-night charge for every guest after the
  // first (a second guest in a Standard Room is 3,500 + 1,000 = 4,500 a night).
  // The fee table the server sends wins over the built-in one, so the total on
  // screen is always the total that will be charged.
  const international = data.residency === 'international'
  const currency      = currencyOf(data.residency)
  const fees          = serverFee || EXTRA_GUEST_FEE
  const baseRate      = room ? rateFor(room, data.residency, data.plan) : null
  const extra         = extraGuests(data.guests)
  const feePerNight   = room ? extraGuestFee(data.residency, data.guests, fees) : 0
  const nightly       = room ? nightlyFor(room, data.residency, data.plan, data.guests, fees) : null
  const total         = room && nights && nightly != null ? Math.round(nightly * nights * 100) / 100 : 0
  // Shown under the guest picker, so the extra charge is never a surprise at payment.
  const guestHint     = room && room.maxGuests > 1
    ? `A second guest adds ${money(extraGuestFee(data.residency, 2, fees), currency)} a night.`
    : ''
  // International guests are quoted in dollars and pay at the hotel, so M-Pesa never applies to them.
  const payOnline     = paymentsLive && !international
  const minCheckout = data.checkIn
    ? new Date(new Date(data.checkIn).getTime() + 86_400_000).toISOString().split('T')[0]
    : today

  useEffect(() => {
    if (!isOpen) {
      clearInterval(pollRef.current)
      clearTimeout(slowConnectTimer.current)
      return
    }
    setStep(0); setErrors({}); setPayState('idle')
    setBookingRef(''); setSubmitting(false); setSlowConnect(false)
    setPaidOnline(false)
    submittingRef.current = false
    setData(d => ({
      ...d,
      room:     preselected.room     || '',
      checkIn:  preselected.checkIn  || '',
      checkOut: preselected.checkOut || '',
      guests:   preselected.guests   || 1,
      residency: 'local', plan: 'bb',
    }))

    // Check once per open whether live payment collection is configured, so
    // step 4 can render the right flow before the guest ever submits. Uses
    // a short retry so a cold-start blip doesn't wrongly fall back to
    // reservation-only mode for a site that's actually taking live payments.
    setServerRooms(null); setServerPause(null); setServerFee(null)
    refresh({ fresh: true })     // pick up anything the hotel changed in the Studio a moment ago
    fetchWithRetry(`${API}/api/booking/config`, undefined, { retries: 2, delayMs: 2000 })
      .then(r => r.json())
      .then(cfg => {
        setPaymentsLive(Boolean(cfg.live))
        if (cfg.rooms) setServerRooms(cfg.rooms)
        if (cfg.extraGuestFee) setServerFee(cfg.extraGuestFee)
        setServerPause(cfg.bookingOpen === false ? (cfg.pausedMessage || true) : null)
      })
      .catch(() => setPaymentsLive(false))
  }, [isOpen, preselected, refresh])

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const h = e => { if (e.key === 'Escape' && step === 0) onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [isOpen, step, onClose])

  useEffect(() => () => { clearInterval(pollRef.current); clearTimeout(slowConnectTimer.current) }, [])

  const set      = (f, v) => setData(d => ({ ...d, [f]: v }))
  const setErr   = (f, m) => setErrors(e => ({ ...e, [f]: m }))
  const clearErr = f      => setErrors(e => { const n = { ...e }; delete n[f]; return n })

  const validate = () => {
    const e = {}
    if (step === 0) {
      if (!data.room)    e.room     = 'Please select a room'
      else if (room && nightly == null) e.plan = `${planLabel(data.plan)} is not offered online for this room. Please choose another plan.`
      else if (room && room.available === false) e.room = `${room.label} is not available for online booking right now. Please choose another room or call us.`
      if (!data.checkIn) e.checkIn  = 'Select check-in date'
      if (!data.checkOut)e.checkOut = 'Select check-out date'
      if (data.checkIn && data.checkOut && nights < 1) e.checkOut = 'Check-out must be after check-in'
      if (room && room.maxGuests && data.guests > room.maxGuests)
        e.guests = `${room.label} fits up to ${room.maxGuests} guest${room.maxGuests !== 1 ? 's' : ''}`
    }
    if (step === 1) {
      if (!data.name.trim()) e.name = 'Full name is required'
      if (!data.phone.trim()) e.phone = 'Phone number is required'
      else if (international ? !isValidInternationalPhone(data.phone) : !isValidKenyanPhone(data.phone))
        e.phone = international ? 'Enter a valid phone number with its country code' : 'Enter a valid Kenyan phone number'
      if (!data.email.trim()) e.email = 'Email is required'
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) e.email = 'Enter a valid email'
    }
    if (step === 2) {
      if (!data.idFront) e.idFront = international ? 'Upload your passport photo page' : 'Upload the front of your ID'
      // A passport has no back, so for international visitors the second file is optional.
      if (!data.idBack && !international) e.idBack = 'Upload the back of your ID'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const next = () => { if (validate()) setStep(s => s + 1) }
  const back = () => { setErrors({}); setPayState('idle'); setStep(s => s - 1) }

  // A payment request in flight must not be interrupted by a close or a jump.
  const midPayment = payState === 'connecting' || payState === 'waiting'
  // Steps already completed can be revisited straight from the rail (never
  // forward — that would skip the checks each step performs).
  const jumpTo = (i) => {
    if (i >= step || step >= 5 || midPayment) return
    setErrors({}); setPayState('idle'); setStep(i)
  }

  const handleFile = (field, prev, file) => {
    if (!file) return
    if (file.size > 6 * 1024 * 1024) { setErr(field, 'File must be under 6 MB'); return }
    if (!ACCEPTED_ID_TYPES.includes(file.type)) {
      setErr(field, file.type === 'image/heic' || file.type === 'image/heif'
        ? 'HEIC photos aren’t supported — switch your camera to "Most Compatible" in Settings > Camera > Formats, or choose a JPG/PNG/PDF file.'
        : 'Unsupported file type — please upload a JPG, PNG, or PDF.')
      return
    }
    set(field, file); set(prev, URL.createObjectURL(file)); clearErr(field)
  }

  const handlePay = async () => {
    // Closes the race `disabled={submitting}` alone leaves open: a fast
    // double-click/tap can fire this handler twice before React re-renders
    // the disabled button. This ref check is synchronous, so the second
    // call is rejected immediately regardless of render timing.
    if (submittingRef.current) return

    const phone = (data.mpesaPhone || data.phone).trim()
    // The M-Pesa phone field only appears (and only needs re-validating)
    // when live payment collection is actually configured — in reserve-now
    // mode we just reuse the guest's contact phone from step 1.
    if (payOnline) {
      if (!phone) { setErr('mpesaPhone', 'Enter your M-Pesa phone number'); return }
      if (!isValidKenyanPhone(phone)) { setErr('mpesaPhone', 'Enter a valid Kenyan phone number'); return }
    }
    submittingRef.current = true
    setSubmitting(true); setPayState('connecting'); setErrors({}); setSlowConnect(false)

    // Our backend can be cold (free-tier hosting) — if the initial request
    // takes a while, tell the guest what's happening instead of leaving a
    // bare spinner that looks stuck.
    slowConnectTimer.current = setTimeout(() => setSlowConnect(true), 6000)

    // Stable for this one submission attempt, including all of
    // fetchWithRetry's automatic retries of it (they reuse this same body)
    // — lets the server recognize a retried request as the same logical
    // attempt instead of creating a duplicate booking or firing a second
    // STK push. A genuinely new attempt (the guest clicking "Try Again"
    // after a real failure) calls handlePay fresh and gets a new id.
    const clientRequestId = crypto.randomUUID()

    try {
      let ref  = bookingRef
      // Trust the server's response over the pre-fetched config for what
      // happens next — it reflects the mode this booking actually ran
      // under. Falls back to the pre-fetched value (React state updates
      // aren't visible synchronously) only if the response omits it.
      let live = payOnline

      if (ref) {
        // Retrying after a previous failed attempt — reuse the existing
        // booking record instead of creating a duplicate with fresh ID
        // uploads and a brand-new reference.
        const res  = await fetchWithRetry(`${API}/api/booking/${ref}/retry`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mpesaPhone: normalisePhone(phone), clientRequestId }),
        })
        const json = await res.json()
        if (!res.ok) {
          const e = new Error(json.message || 'Server error')
          e.step = json.step; e.field = json.field; e.code = json.code; e.rooms = json.rooms
          throw e
        }
        live = Boolean(json.live)
      } else {
        const fd = new FormData()
        Object.entries({
          room: data.room, roomLabel: room?.label, checkIn: data.checkIn,
          checkOut: data.checkOut, nights, guests: data.guests, name: data.name,
          phone: data.phone, email: data.email, requests: data.requests,
          residency: data.residency, plan: data.plan,
          mpesaPhone: normalisePhone(phone), expectedAmount: total, clientRequestId,
        }).forEach(([k, v]) => fd.append(k, v))
        fd.append('idFront', data.idFront)
        if (data.idBack) fd.append('idBack', data.idBack)

        const res  = await fetchWithRetry(`${API}/api/booking/initiate`, { method: 'POST', body: fd })
        const json = await res.json()
        if (!res.ok) {
          const e = new Error(json.message || 'Server error')
          e.step = json.step; e.field = json.field; e.code = json.code; e.rooms = json.rooms
          throw e
        }
        ref  = json.ref
        live = Boolean(json.live)
      }

      // An international booking is always a reservation: don't let it flip the page-wide payment mode.
      if (!international) setPaymentsLive(live)
      clearTimeout(slowConnectTimer.current); setSlowConnect(false)
      setBookingRef(ref)

      if (!live) {
        // Reservation-only mode: the server already finished the whole
        // thing (record saved, emails sent) inside this one request — no
        // payment to wait on.
        setPaidOnline(false)
        submittingRef.current = false
        setPayState('success'); setSubmitting(false); setStep(5)
        return
      }

      setPayState('waiting')
      const deadline = Date.now() + 180_000
      pollRef.current = setInterval(async () => {
        if (Date.now() > deadline) {
          clearInterval(pollRef.current); submittingRef.current = false; setPayState('failed'); setSubmitting(false); return
        }
        try {
          const s = await fetch(`${API}/api/booking/status/${ref}`).then(r => r.json())
          if (s.status === 'success') {
            clearInterval(pollRef.current); setPaidOnline(true); submittingRef.current = false; setPayState('success'); setSubmitting(false); setStep(5)
          } else if (s.status === 'failed') {
            clearInterval(pollRef.current); submittingRef.current = false; setPayState('failed'); setSubmitting(false)
          }
        } catch { /* keep polling */ }
      }, 3000)
    } catch (err) {
      clearTimeout(slowConnectTimer.current); setSlowConnect(false)
      submittingRef.current = false
      setSubmitting(false)

      // A raw fetch()-level failure (network drop, or all retries in
      // fetchWithRetry exhausted) has a generic browser message like
      // "Failed to fetch" — never show that verbatim to a guest.
      const isNetworkError = !(typeof err.step === 'number') && !err.field
        && (err.name === 'TypeError' || /fetch|network/i.test(err.message || ''))
      const friendlyMessage = isNetworkError
        ? 'Could not reach the booking system. Please check your connection and try again.'
        : err.message

      // Errors that trace back to an earlier step (bad room, invalid dates,
      // a rejected ID upload) belong on that step, not bolted onto the
      // M-Pesa phone field where they'd be unreadable and unfixable.
      if (err.code === 'booking_paused') {
        // The hotel paused online booking while this guest was filling the form in.
        setServerPause(err.message || true)
        setPayState('idle')
      } else if (typeof err.step === 'number' && err.step !== 4) {
        // price_changed: the hotel updated a rate a moment ago. Show the new price
        // (the server sent it) and the explanation; the guest confirms by continuing.
        if (err.code === 'price_changed' && err.rooms) setServerRooms(err.rooms)
        if (err.code === 'room_unavailable') refresh({ fresh: true })
        setPayState('idle')
        setStep(err.step)
        setErrors({ [err.field || '_general']: friendlyMessage })
      } else {
        setPayState('failed')
        setErr(err.field || '_general', friendlyMessage || 'Could not initiate payment. Please try again.')
      }
    }
  }

  const panelRef = useFocusTrap(isOpen)

  if (!isOpen) return null

  if (bookingPaused) {
    return (
      <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
          tabIndex={-1}
          className="relative w-full sm:max-w-[520px] bg-white px-8 py-10 shadow-2xl outline-none"
        >
          <span className="text-[9px] tracking-[0.4em] uppercase text-primary font-medium">Hotel Itoya · Busia</span>
          <h2 id="booking-modal-title" className="font-serif text-[1.35rem] text-ink mt-1 leading-snug">
            Online booking is paused
          </h2>
          <p className="mt-4 text-sm text-ink/80 leading-relaxed">{pausedMessage}</p>
          <div className="mt-7 flex flex-col sm:flex-row gap-3">
            <a
              href={telHref(settings.phones[0])}
              className="flex-1 text-center py-4 bg-primary text-white font-sans font-medium tracking-widest uppercase text-[10px] hover:bg-primary-dark transition-colors duration-200"
            >
              Call {settings.phones[0]}
            </a>
            <a
              href={waLink(settings)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 text-center py-4 border border-primary text-primary font-sans font-medium tracking-widest uppercase text-[10px] hover:bg-primary hover:text-white transition-colors duration-200"
            >
              WhatsApp us
            </a>
          </div>
          <button type="button" onClick={onClose} className="mt-6 text-xs tracking-[0.2em] uppercase text-ink/75 hover:text-ink">
            Close
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
      {/* Backdrop — intentionally no click-to-close to prevent accidental dismissal */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />

      {/* Panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        tabIndex={-1}
        className="relative w-full sm:max-w-[960px] bg-white flex flex-col sm:flex-row max-h-[96vh] sm:max-h-[92vh] shadow-2xl outline-none overflow-hidden"
      >

        {/* ── Rail: brand, the six steps, and the running total ───── */}
        <aside className="hidden sm:flex sm:w-[238px] lg:w-[268px] shrink-0 flex-col bg-mist/70 border-r border-stone/25">
          <div className="px-6 pt-8 pb-6">
            <span className="text-[9px] tracking-[0.4em] uppercase text-primary font-medium">
              Hotel Itoya · Busia
            </span>
            <h2 id="booking-modal-title" className="font-serif text-[1.3rem] text-ink mt-1.5 leading-snug">
              Reserve Your Stay
            </h2>
          </div>

          <nav aria-label="Booking steps" className="px-3">
            <ol className="space-y-1">
              {STEPS.map((label, i) => {
                const done      = i < step
                const active    = i === step
                const reachable = i < step && step < 5 && !midPayment
                return (
                  <li key={label}>
                    <button
                      type="button"
                      onClick={() => jumpTo(i)}
                      disabled={i > step}
                      aria-current={active ? 'step' : undefined}
                      className={`w-full flex items-center gap-3 pl-2 pr-3 py-2 rounded-full text-left transition-colors ${
                        active    ? 'bg-white ring-1 ring-gold/30 shadow-[0_1px_3px_rgba(26,26,26,0.06)]' :
                        reachable ? 'hover:bg-white/70 cursor-pointer' :
                                    'cursor-default'
                      }`}
                    >
                      <span className={`w-8 h-8 rounded-full border flex items-center justify-center text-[11px] font-medium shrink-0 transition-colors ${
                        active ? 'bg-ink border-ink text-white' :
                        done   ? 'bg-white border-gold/70 text-primary' :
                                 'border-stone/45 text-ink/45'
                      }`}>
                        {done ? <FiCheck size={13} /> : i + 1}
                      </span>
                      <span className={`text-[12px] leading-tight ${
                        active ? 'text-ink font-medium' :
                        done   ? 'text-ink/70' :
                                 'text-ink/45'
                      }`}>
                        {label}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>

          {/* Same figures the review step shows, so the total is never a surprise */}
          {step < 5 && room && total > 0 && (
            <div className="mt-auto px-6 py-6">
              <div className="h-px bg-stone/40 mb-4" />
              <p className="text-[9px] tracking-[0.3em] uppercase text-ink/55">Your stay</p>
              <p className="text-[12px] text-ink/80 leading-snug mt-1.5">{room.label}</p>
              <p className="text-[11px] text-ink/55 mt-0.5 leading-relaxed">
                {planLabel(data.plan)} · {nights} night{nights !== 1 ? 's' : ''} · {data.guests} guest{data.guests !== 1 ? 's' : ''}
              </p>
              <p className="font-serif text-lg text-ink mt-2.5">{money(total, currency)}</p>
            </div>
          )}
        </aside>

        {/* ── Content column ──────────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0">

          {/* Header: step name, what it is for, and the way out.
              On the final step the confirmation panel carries its own heading. */}
          {step < 5 && (
            <>
              <div className="flex items-start justify-between gap-4 px-6 sm:px-9 pt-6 sm:pt-8 pb-4 sm:pb-5">
                <div className="min-w-0">
                  <p className="sm:hidden text-[9px] tracking-[0.34em] uppercase text-primary font-medium">
                    Step {step + 1} of 5
                  </p>
                  <h3 className="font-serif text-lg sm:text-[1.3rem] text-ink leading-snug mt-1">
                    {STEPS[step]}
                  </h3>
                  <p className="font-sans text-[11.5px] text-ink/60 leading-relaxed mt-1.5 max-w-[26rem]">
                    {STEP_HINTS[step]}
                  </p>
                  <div className="sm:hidden mt-3.5 flex items-center gap-1.5" aria-hidden="true">
                    {STEPS.slice(0, 5).map((s, i) => (
                      <span key={s} className={`h-[3px] flex-1 rounded-full ${
                        i < step ? 'bg-gold' : i === step ? 'bg-ink' : 'bg-stone/30'
                      }`} />
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (midPayment && !window.confirm(
                      'A payment request is in progress. Closing now will not cancel it, and you may lose your booking reference on screen. Close anyway?'
                    )) return
                    onClose()
                  }}
                  aria-label="Close booking form"
                  className="mt-0.5 text-ink/65 hover:text-ink transition-colors p-1 shrink-0"
                >
                  <FiX size={18} />
                </button>
              </div>

              <div className="h-px bg-stone/20 mx-6 sm:mx-9" />
            </>
          )}

        {/* ── Body ────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-9 py-6 sm:py-7">
          {step === 0 && <StepRoom     rooms={ROOMS} currency={currency} baseRate={baseRate} feePerNight={feePerNight} extra={extra} guestHint={guestHint} data={data} set={set} errors={errors} clearErr={clearErr} today={today} minCheckout={minCheckout} room={room} nights={nights} total={total} />}
          {step === 1 && <StepDetails  data={data} set={set} errors={errors} clearErr={clearErr} international={international} />}
          {step === 2 && <StepId       data={data} handleFile={handleFile} errors={errors} international={international} />}
          {step === 3 && <StepReview   data={data} room={room} nights={nights} total={total} currency={currency} extra={extra} feePerNight={feePerNight} baseRate={baseRate} />}
          {step === 4 && <StepPayment  data={data} set={set} errors={errors} clearErr={clearErr} total={total} currency={currency} international={international} payState={payState} slowConnect={slowConnect} paymentsLive={payOnline} />}
          {step === 5 && <StepDone     bookingRef={bookingRef} data={data} total={total} paid={paidOnline} onClose={onClose} currency={currency} />}
        </div>

        {/* ── Footer ──────────────────────────────────────────────── */}
        {step < 5 && payState !== 'waiting' && (
          <>
            <div className="h-px bg-stone/20 mx-6 sm:mx-9" />
            <div className="px-6 sm:px-9 py-5 flex items-center justify-between">
              {step > 0 && !(step === 4 && (payState === 'connecting' || payState === 'waiting')) ? (
                <button
                  onClick={back}
                  className="flex items-center gap-1.5 text-[11px] tracking-[0.15em] uppercase text-ink/72 hover:text-ink transition-colors"
                >
                  <FiChevronLeft size={13} /> Back
                </button>
              ) : <div />}

              {step < 3 && (
                <button
                  onClick={next}
                  className="ml-auto flex items-center gap-2 bg-ink text-white px-8 py-3 text-[10px] tracking-[0.25em] uppercase hover:bg-ink/80 transition-colors"
                >
                  Continue <FiChevronRight size={12} />
                </button>
              )}
              {step === 3 && (
                <button
                  onClick={next}
                  className="ml-auto bg-ink text-white px-8 py-3 text-[10px] tracking-[0.25em] uppercase hover:bg-ink/80 transition-colors"
                >
                  {payOnline ? 'Proceed to Payment' : 'Continue'}
                </button>
              )}
              {step === 4 && payState !== 'failed' && (
                <button
                  onClick={handlePay}
                  disabled={submitting}
                  className={`ml-auto flex items-center gap-2 text-white px-8 py-3 text-[10px] tracking-[0.25em] uppercase disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                    payOnline ? 'bg-[#2d7a30] hover:bg-[#236125]' : 'bg-ink hover:bg-ink/80'
                  }`}
                >
                  {submitting
                    ? <><FiLoader size={12} className="animate-spin" /> Processing…</>
                    : payOnline ? `Pay ${money(total, currency)}` : 'Confirm Reservation'}
                </button>
              )}
              {step === 4 && payState === 'failed' && (
                <button
                  onClick={() => { setPayState('idle'); setErrors({}) }}
                  className="ml-auto bg-ink text-white px-8 py-3 text-[10px] tracking-[0.25em] uppercase hover:bg-ink/80 transition-colors"
                >
                  Try Again
                </button>
              )}
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  )
}

// ─── Step 0 — Room & Dates ────────────────────────────────────────────────────
function StepRoom({ rooms, currency, baseRate, feePerNight, extra, guestHint, data, set, errors, clearErr, today, minCheckout, room, nights, total }) {
  const plans = room ? availablePlans(room, data.residency) : []

  // Switching guest type changes the currency and the plans on offer: keep the choices valid.
  const chooseResidency = (id) => {
    set('residency', id)
    if (room) {
      const offered = availablePlans(room, id)
      if (offered.length === 0) set('room', '')
      else if (!offered.some((p) => p.id === data.plan)) set('plan', offered[0].id)
    }
  }

  return (
    <div className="space-y-7">
      {/* Guest type: decides the currency and the rates */}
      <div>
        <Label>I am a</Label>
        <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Guest type">
          {RESIDENCIES.map((r) => {
            const on = data.residency === r.id
            return (
              <button
                key={r.id} type="button" role="radio" aria-checked={on}
                onClick={() => chooseResidency(r.id)}
                className={`px-4 py-3 border text-left transition-all duration-200 ${on ? 'border-ink bg-ink text-white' : 'border-stone/35 hover:border-ink/40 bg-white'}`}
              >
                <p className="text-sm font-medium">{r.label}</p>
                <p className={`text-[10.5px] mt-0.5 ${on ? 'text-white/70' : 'text-ink/70'}`}>
                  Rates in {r.currency === 'KES' ? 'Kenya Shillings' : 'US Dollars'}
                </p>
              </button>
            )
          })}
        </div>
        <p className="text-[10.5px] text-ink/68 mt-2 leading-relaxed">
          The hotel confirms this at check-in with your {data.residency === 'international' ? 'passport' : 'ID'}.
        </p>
      </div>

      {/* Room picker */}
      <div>
        <Label>Select Room</Label>
        <div className="mt-3 grid sm:grid-cols-2 gap-2">
          {rooms.map(r => {
            const selected = data.room === r.id
            const unavailable = r.available === false
            const rate   = rateFor(r, data.residency, data.plan)
            const lowest = lowestRate(r, data.residency)
            const offered = lowest != null                // international guests cannot book every room online
            // The small line under the room name follows the chosen plan (the room's own note says "Bed & Breakfast included").
            const subline = rate != null && data.plan !== 'bb' ? planLabel(data.plan) : r.note
            return (
              <button
                key={r.id} type="button"
                disabled={unavailable || !offered}
                onClick={() => {
                  set('room', r.id); clearErr('room')
                  if (data.guests > r.maxGuests) set('guests', r.maxGuests)
                  const offeredPlans = availablePlans(r, data.residency)
                  if (!offeredPlans.some((p) => p.id === data.plan)) set('plan', offeredPlans[0]?.id ?? 'bb')
                }}
                className={`w-full h-full flex flex-col justify-between gap-2.5 px-5 py-4 border text-left transition-all duration-200 ${
                  (unavailable || !offered)
                    ? 'border-stone/25 bg-mist/60 cursor-not-allowed opacity-70'
                    : selected
                      ? 'border-ink bg-ink text-white'
                      : 'border-stone/35 hover:border-ink/40 bg-white'
                }`}
              >
                <div>
                  <p className={`text-sm font-medium ${selected ? 'text-white' : 'text-ink'}`}>
                    {r.label}
                  </p>
                  {subline && (
                    <p className={`text-[10.5px] mt-0.5 ${selected ? 'text-white/60' : 'text-ink/72'}`}>
                      {subline}
                    </p>
                  )}
                </div>
                {(unavailable || !offered) ? (
                  <p className="text-[10.5px] tracking-[0.12em] uppercase text-ink/70">
                    {unavailable ? 'Unavailable' : 'Please enquire'}
                  </p>
                ) : (
                  <p className={`text-sm font-medium ${selected ? 'text-white' : 'text-primary'}`}>
                    {rate != null ? money(rate, currency) : `from ${money(lowest, currency)}`}<span className={`text-[10px] ml-0.5 ${selected ? 'text-white/90' : 'text-ink/80'}`}>/night</span>
                  </p>
                )}
              </button>
            )
          })}
        </div>
        {errors.room && <Err>{errors.room}</Err>}
      </div>

      {/* Meal plan: only the plans actually offered for this room and guest type */}
      {room && plans.length > 0 && (
        <div>
          <Label>Meal plan</Label>
          <div className="mt-3 grid sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Meal plan">
            {plans.map((pl) => {
              const on = data.plan === pl.id
              return (
                <button
                  key={pl.id} type="button" role="radio" aria-checked={on}
                  onClick={() => { set('plan', pl.id); clearErr('plan') }}
                  className={`w-full h-full flex flex-col items-start gap-1.5 px-4 py-3.5 border text-left transition-all duration-200 ${on ? 'border-ink bg-ink text-white' : 'border-stone/35 hover:border-ink/40 bg-white'}`}
                >
                  <span className="text-sm font-medium">{pl.label}</span>
                  <span className={`text-[13px] font-medium ${on ? 'text-white' : 'text-primary'}`}>
                    {money(rateFor(room, data.residency, pl.id), currency)}<span className={`text-[10px] ml-0.5 ${on ? 'text-white/90' : 'text-ink/80'}`}>/night</span>
                  </span>
                </button>
              )
            })}
          </div>
          {errors.plan && <Err>{errors.plan}</Err>}
        </div>
      )}

      {/* Dates */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Check-in" error={errors.checkIn}>
          <input
            type="date" min={today} value={data.checkIn}
            onChange={e => { set('checkIn', e.target.value); set('checkOut', ''); clearErr('checkIn') }}
            className={inp(errors.checkIn)}
          />
        </Field>
        <Field label="Check-out" error={errors.checkOut}>
          <input
            type="date" min={minCheckout} value={data.checkOut} disabled={!data.checkIn}
            onChange={e => { set('checkOut', e.target.value); clearErr('checkOut') }}
            className={`${inp(errors.checkOut)} disabled:opacity-35 disabled:cursor-not-allowed`}
          />
        </Field>
      </div>

      {/* Guests */}
      <Field label="Guests" error={errors.guests}>
        <select
          value={data.guests} onChange={e => set('guests', Number(e.target.value))}
          className={inp(errors.guests)}
        >
          {Array.from({ length: room?.maxGuests ?? 2 }, (_, i) => i + 1).map(n => (
            <option key={n} value={n}>{n} {n === 1 ? 'Guest' : 'Guests'}</option>
          ))}
        </select>
        {guestHint && <p className="text-[10.5px] text-ink/68 mt-1.5">{guestHint}</p>}
      </Field>

      {/* Total — the extra-guest charge on its own line, so the arithmetic is checkable */}
      {nights > 0 && room && (
        <div className="border border-stone/30 p-5">
          <div className="flex justify-between text-sm text-ink/78">
            <span>{room.label} · {planLabel(data.plan)}</span>
            <span>{money(baseRate ?? 0, currency)} × {nights} night{nights !== 1 ? 's' : ''}</span>
          </div>
          {extra > 0 && (
            <div className="flex justify-between text-sm text-ink/78 mt-2">
              <span>{extra === 1 ? 'Second guest' : `${extra} extra guests`}</span>
              <span>{money(feePerNight, currency)} × {nights} night{nights !== 1 ? 's' : ''}</span>
            </div>
          )}
          {data.plan === 'bb' && room.note && (
            <p className="text-[10.5px] text-ink/68 mt-1">{room.note}</p>
          )}
          <div className="flex justify-between items-baseline mt-4 pt-4 border-t border-stone/25">
            <span className="text-xs tracking-[0.2em] uppercase text-ink/75">Total</span>
            <span className="font-serif text-2xl text-ink">{money(total, currency)}</span>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Step 1 — Guest Details ───────────────────────────────────────────────────
function StepDetails({ data, set, errors, clearErr, international }) {
  return (
    <div className="space-y-5">
      <p className="text-[13px] text-ink/75 leading-relaxed">
        The hotel will use these details to confirm and coordinate your reservation.
      </p>

      <div className="grid sm:grid-cols-2 gap-x-5 gap-y-5">
        <Field label="Full Name" error={errors.name}>
          <input type="text" maxLength={100} value={data.name} placeholder="As on your ID"
            onChange={e => { set('name', e.target.value); clearErr('name') }}
            className={inp(errors.name)} />
        </Field>

        <Field label="Phone Number" error={errors.phone}>
          <input type="tel" maxLength={20} value={data.phone} placeholder={international ? '+44 7700 900123 (with country code)' : '+254 7XX XXX XXX'}
            onChange={e => { set('phone', e.target.value); clearErr('phone') }}
            className={inp(errors.phone)} />
        </Field>

        <div className="sm:col-span-2">
          <Field label="Email Address" error={errors.email}>
            <input type="email" maxLength={254} value={data.email} placeholder="you@example.com"
              onChange={e => { set('email', e.target.value); clearErr('email') }}
              className={inp(errors.email)} />
          </Field>
        </div>

        <div className="sm:col-span-2">
          <Field label="Special Requests">
            <textarea rows={3} maxLength={1000} value={data.requests}
              placeholder="Early check-in, dietary needs, room preferences…"
              onChange={e => set('requests', e.target.value)}
              className={`${inp(false)} resize-none`} />
            <p className="text-[10.5px] text-ink/65 mt-1.5">Optional</p>
          </Field>
        </div>
      </div>
    </div>
  )
}

// ─── Step 2 — ID Upload ───────────────────────────────────────────────────────
function StepId({ data, handleFile, errors, international }) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-[13px] text-ink/78 leading-relaxed">
          Kenyan law requires hotels to verify guest identity.
          {international
            ? ' Please upload the photo page of your passport and the second page (such as your visa).'
            : ' Please upload both sides of a valid government-issued ID.'}
        </p>
        <p className="text-[10.5px] text-ink/68">
          JPG, PNG or PDF · Max 6 MB each · See our{' '}
          <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink/80">
            Privacy Policy
          </a>
        </p>
      </div>

      <Zone label={international ? 'Passport photo page' : 'Front of ID'} file={data.idFront} preview={data.idFrontPreview}
        error={errors.idFront} onChange={f => handleFile('idFront', 'idFrontPreview', f)} />
      <Zone label={international ? 'Visa or second page' : 'Back of ID'}  file={data.idBack}  preview={data.idBackPreview}
        error={errors.idBack}  onChange={f => handleFile('idBack',  'idBackPreview',  f)} />
    </div>
  )
}

function Zone({ label, file, preview, error, onChange }) {
  const ref = useRef(null)
  const [drag, setDrag] = useState(false)
  const isImg = file?.type?.startsWith('image/')

  return (
    <div>
      <Label>{label}</Label>
      <div
        role="button" tabIndex={0}
        onClick={() => ref.current?.click()}
        onKeyDown={e => e.key === 'Enter' && ref.current?.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); onChange(e.dataTransfer.files?.[0]) }}
        className={`mt-2 border-2 border-dashed cursor-pointer transition-all duration-200 ${
          drag  ? 'border-ink bg-ink/4' :
          error ? 'border-red-300 bg-red-50/20' :
          file  ? 'border-ink/30 bg-stone/5' :
                  'border-stone/35 hover:border-ink/30'
        }`}
      >
        <input ref={ref} type="file" accept="image/*,.pdf" className="hidden"
          onChange={e => onChange(e.target.files?.[0])} />

        {file ? (
          <div className="p-4 flex items-center gap-4">
            {isImg && preview
              ? <img src={preview} alt="" className="h-14 w-20 object-cover" />
              : <div className="h-14 w-20 bg-stone/15 flex items-center justify-center shrink-0">
                  <span className="text-[9px] uppercase tracking-widest text-ink/72">PDF</span>
                </div>
            }
            <div>
              <p className="text-[13px] text-ink font-medium flex items-center gap-1.5">
                <FiCheck size={12} className="text-ink" /> {file.name}
              </p>
              <p className="text-[11px] text-ink/68 mt-0.5">
                {(file.size / 1024).toFixed(0)} KB · Click to replace
              </p>
            </div>
          </div>
        ) : (
          <div className="py-9 flex flex-col items-center gap-2 text-ink/72">
            <FiUpload size={20} />
            <p className="text-[13px]">Click to upload</p>
            <p className="text-xs text-ink/65">or drag & drop</p>
          </div>
        )}
      </div>
      {error && <Err>{error}</Err>}
    </div>
  )
}

// ─── Step 3 — Review ──────────────────────────────────────────────────────────
function StepReview({ data, room, nights, total, currency, extra, feePerNight, baseRate }) {
  return (
    <div className="space-y-6">
      <p className="text-[13px] text-ink/75">Review your details before payment.</p>

      <div className="divide-y divide-stone/20 border border-stone/25">
        {[
          ['Room',      room?.label || '—'],
          ['Meal plan', planLabel(data.plan)],
          ['Rate',      data.residency === 'international' ? 'International visitor (USD)' : 'Kenyan resident (KES)'],
          ['Check-in',  fmtDate(data.checkIn)],
          ['Check-out', fmtDate(data.checkOut)],
          ['Duration',  `${nights} night${nights !== 1 ? 's' : ''}`],
          ['Guests',    `${data.guests}`],
          ['Per night', money(baseRate ?? 0, currency)],
          ...(extra > 0 ? [[extra === 1 ? 'Second guest' : `${extra} extra guests`, `${money(feePerNight, currency)} / night`]] : []),
          ['Name',      data.name],
          ['Phone',     data.phone],
          ['Email',     data.email],
          ['ID',        data.idBack ? '✓ Both sides uploaded' : '✓ Passport page uploaded'],
          ...(data.requests ? [['Requests', data.requests]] : []),
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between items-start px-5 py-3 gap-6">
            <span className="text-[11px] uppercase tracking-[0.18em] text-ink/72 shrink-0 mt-0.5">{label}</span>
            <span className={`text-[13px] text-right ${label === 'ID' ? 'text-ink font-medium' : 'text-ink/75'}`}>
              {value}
            </span>
          </div>
        ))}
        <div className="flex justify-between items-center px-5 py-4 bg-stone/8">
          <span className="text-[11px] uppercase tracking-[0.18em] text-ink/75">Total</span>
          <span className="font-serif text-xl text-ink">{money(total, currency)}</span>
        </div>
      </div>

      <p className="text-[11px] text-ink/68 leading-relaxed">
        The hotel will contact you after payment to confirm your reservation.
      </p>
    </div>
  )
}

// ─── Step 4 — Payment ─────────────────────────────────────────────────────────
function StepPayment({ data, set, errors, clearErr, total, currency, international, payState, slowConnect, paymentsLive }) {
  if (payState === 'connecting') {
    return (
      <div className="py-12 flex flex-col items-center text-center gap-6">
        <div className="w-12 h-12 border-2 border-ink border-t-transparent rounded-full animate-spin" />
        <div className="space-y-2">
          <h3 className="font-serif text-xl text-ink">
            {paymentsLive ? 'Connecting…' : 'Submitting…'}
          </h3>
          <p className="text-[13px] text-ink/75 leading-relaxed max-w-[17rem] mx-auto">
            {paymentsLive
              ? 'Sending your payment request to our secure booking system.'
              : 'Sending your reservation to Hotel Itoya.'}
          </p>
          {slowConnect && (
            <p className="text-[12px] text-ink/72 leading-relaxed max-w-[18rem] mx-auto pt-2">
              This is taking longer than usual — our booking system may be waking up.
              Please stay on this page, it can take up to a minute.
            </p>
          )}
        </div>
      </div>
    )
  }

  if (payState === 'waiting') {
    return (
      <div className="py-12 flex flex-col items-center text-center gap-6">
        <div className="w-12 h-12 border-2 border-ink border-t-transparent rounded-full animate-spin" />
        <div className="space-y-2">
          <h3 className="font-serif text-xl text-ink">Check Your Phone</h3>
          <p className="text-[13px] text-ink/75 leading-relaxed max-w-[17rem] mx-auto">
            An M-Pesa prompt has been sent to <strong className="text-ink">{data.mpesaPhone || data.phone}</strong>.
            Enter your PIN to complete payment.
          </p>
        </div>
        <p className="text-[11px] text-ink/65">Do not close this window — it will update automatically.</p>
      </div>
    )
  }

  if (payState === 'failed') {
    // A specific message (bad phone format, upload rejected, Safaricom
    // error) always takes priority over the generic fallback — this used to
    // be hardcoded regardless of cause, so an ID-upload failure and a real
    // M-Pesa decline showed the exact same "check your balance" text.
    const msg = errors._general || errors.mpesaPhone
    return (
      <div className="py-12 flex flex-col items-center text-center gap-5">
        <div className="w-12 h-12 border border-red-200 bg-red-50 flex items-center justify-center">
          <FiAlertCircle size={22} className="text-red-400" />
        </div>
        <div className="space-y-2">
          <h3 className="font-serif text-xl text-ink">
            {paymentsLive ? 'Payment Failed' : 'Could Not Submit'}
          </h3>
          <p className="text-[13px] text-ink/75 max-w-[17rem] mx-auto leading-relaxed">
            {msg || (paymentsLive
              ? 'The transaction was not confirmed. Please check your M-Pesa balance and try again.'
              : 'Something went wrong sending your reservation. Please try again.')}
          </p>
        </div>
      </div>
    )
  }

  if (!paymentsLive) {
    return (
      <div className="space-y-7">
        {/* Amount */}
        <div className="text-center py-6 border border-stone/25">
          <p className="text-[10.5px] tracking-[0.26em] uppercase text-ink/80">Amount Due at Check-in</p>
          <p className="font-serif text-[2.75rem] text-ink leading-none mt-2">{money(total, currency)}</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-ink flex items-center justify-center shrink-0">
            <FiCheck size={16} className="text-white" />
          </div>
          <div>
            <p className="text-[13px] font-medium text-ink">Reserve now, pay at the hotel</p>
            <p className="text-[11px] text-ink/72">{international ? 'Payable at the hotel on arrival' : 'Cash or M-Pesa, on arrival'}</p>
          </div>
        </div>

        <p className="text-[13px] text-ink/78 leading-relaxed">
          Online payment isn't required to reserve — your room is held once
          the hotel confirms your booking by phone or email. Please have{' '}
          <strong className="text-ink">{money(total, currency)}</strong> ready at check-in.
        </p>

        <p className="text-[11px] text-ink/68 leading-relaxed">
          By clicking Confirm Reservation you agree to Hotel Itoya's booking terms.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-7">
      {/* Amount */}
      <div className="text-center py-6 border border-stone/25">
        <p className="text-[10.5px] tracking-[0.26em] uppercase text-ink/80">Amount Due</p>
        <p className="font-serif text-[2.75rem] text-ink leading-none mt-2">{money(total, currency)}</p>
      </div>

      {/* M-Pesa label */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 bg-[#2d7a30] flex items-center justify-center shrink-0">
          <span className="text-white text-sm font-bold">M</span>
        </div>
        <div>
          <p className="text-[13px] font-medium text-ink">Pay via M-Pesa</p>
          <p className="text-[11px] text-ink/72">You will receive a prompt on your phone</p>
        </div>
      </div>

      <Field label="M-Pesa Phone Number" error={errors.mpesaPhone}>
        <input type="tel"
          value={data.mpesaPhone || data.phone}
          placeholder="+254 7XX XXX XXX"
          onChange={e => { set('mpesaPhone', e.target.value); clearErr('mpesaPhone') }}
          className={inp(errors.mpesaPhone)} />
        <p className="text-[10.5px] text-ink/65 mt-1.5">Must be the number registered with M-Pesa</p>
      </Field>

      <p className="text-[11px] text-ink/68 leading-relaxed">
        By clicking Pay you agree to Hotel Itoya's booking terms.
        An STK push will prompt you to enter your M-Pesa PIN.
      </p>
    </div>
  )
}

// ─── Step 5 — Confirmation ────────────────────────────────────────────────────
function StepDone({ bookingRef, data, total, paid, onClose, currency }) {
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')

  const handleDownload = async () => {
    setDownloading(true)
    setDownloadError('')
    try {
      // The server renders the PDF — the same file that was emailed to the guest.
      // The reference plus the phone number on the booking is what unlocks it.
      await downloadReceipt({ ref: bookingRef, phone: data.phone })
    } catch (e) {
      console.error('Receipt download failed:', e)
      setDownloadError(e.message || 'Could not download your receipt. A copy is attached to your confirmation email.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="py-4 flex flex-col items-center text-center gap-7">
      {/* Icon */}
      <div className="w-14 h-14 bg-ink flex items-center justify-center">
        <FiCheck size={24} className="text-white" />
      </div>

      <div className="space-y-3">
        <h3 className="font-serif text-2xl text-ink">
          {paid ? 'Booking Received' : 'Reservation Received'}
        </h3>
        <p className="text-[13px] text-ink/75 leading-relaxed max-w-[20rem] mx-auto">
          {paid
            ? 'Payment confirmed. Hotel Itoya will review your booking and contact you to finalise your stay.'
            : `Hotel Itoya will review your reservation and contact you to confirm. Please have ${money(total, currency)} ready to pay at check-in${data.residency === 'international' ? ' in cash or by card.' : ' — M-Pesa or card.'}`}
        </p>
      </div>

      {/* Reference */}
      <div className="w-full border border-stone/30 py-5 px-6">
        <p className="text-[10.5px] tracking-[0.26em] uppercase text-ink/80">Booking Reference</p>
        <p className="font-serif text-xl text-ink tracking-wider mt-1.5">{bookingRef}</p>
      </div>

      {/* Checklist */}
      <div className="w-full text-left space-y-3">
        {[
          `Confirmation, receipt and calendar invite sent to ${data.email}`,
          `Hotel will contact you on ${data.phone}`,
          `Keep your reference for any enquiries`,
        ].map(msg => (
          <p key={msg} className="flex items-start gap-2.5 text-[12.5px] text-ink/78">
            <FiCheck size={13} className="text-ink shrink-0 mt-0.5" />
            {msg}
          </p>
        ))}
      </div>

      <div className="w-full space-y-2.5">
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="w-full flex items-center justify-center gap-2 border border-ink/25 text-ink py-4 text-[10px] tracking-[0.28em] uppercase hover:bg-ink/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {downloading
            ? <><FiLoader size={12} className="animate-spin" /> Preparing…</>
            : <><FiDownload size={12} /> Download Receipt</>}
        </button>
        {downloadError && (
          <p className="flex items-start gap-1.5 text-left text-[11px] text-red-500" role="alert">
            <FiAlertCircle size={11} className="shrink-0 mt-0.5" /> {downloadError}
          </p>
        )}
        <button
          onClick={onClose}
          className="w-full bg-ink text-white py-4 text-[10px] tracking-[0.28em] uppercase hover:bg-ink/80 transition-colors"
        >
          Return to Website
        </button>
      </div>
    </div>
  )
}

// ─── Micro components ─────────────────────────────────────────────────────────
function Label({ children }) {
  return <p className="text-[10.5px] tracking-[0.2em] uppercase text-ink/85 font-medium mb-2">{children}</p>
}

function Field({ label, error, children }) {
  return (
    <div>
      {label ? (
        <label className="block">
          <span className="block text-[10.5px] tracking-[0.2em] uppercase text-ink/85 font-medium mb-2">{label}</span>
          {children}
        </label>
      ) : children}
      {error && <Err>{error}</Err>}
    </div>
  )
}

function Err({ children }) {
  return (
    <p className="mt-1.5 text-[11px] text-red-400 flex items-center gap-1">
      <FiAlertCircle size={10} /> {children}
    </p>
  )
}
