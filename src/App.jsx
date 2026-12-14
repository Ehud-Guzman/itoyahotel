import { useState, useEffect, lazy, Suspense } from 'react'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import BookingBar from './components/BookingBar'
import SeasonLayer from './components/season/SeasonLayer'

// Below-the-fold sections are split into their own chunks and rendered inside
// their own Suspense boundary, so the hero is committed and painted without
// waiting for the rest of the page's code to download, parse and run. Each
// section then appears as soon as its (small) chunk arrives. This is the same
// pattern the gallery, testimonials, chatbot and booking modal already use.
const AboutSection        = lazy(() => import('./components/AboutSection'))
const SignatureExperiences = lazy(() => import('./components/SignatureExperiences'))
const RoomsPreview        = lazy(() => import('./components/RoomsPreview'))
const RatesSection        = lazy(() => import('./components/RatesSection'))
const DiningSection       = lazy(() => import('./components/DiningSection'))
const DailyPosters        = lazy(() => import('./components/DailyPosters'))
const ConferenceSection   = lazy(() => import('./components/ConferenceSection'))
const EventsSection       = lazy(() => import('./components/EventsSection'))
const LocationSection     = lazy(() => import('./components/LocationSection'))
const ContactSection      = lazy(() => import('./components/ContactSection'))
const ParkingSection      = lazy(() => import('./components/ParkingSection'))
const ReceptionSection    = lazy(() => import('./components/ReceptionSection'))
const Footer              = lazy(() => import('./components/Footer'))
const FestiveSection      = lazy(() => import('./components/season/FestiveSection'))

// The booking flow is ~60 kB of source that nobody needs until they book, so it
// stays out of the first download and is fetched when the button is pressed. It
// renders nothing at all while closed, so mounting it on open is the same thing
// the eager import did — one chunk later.
const BookingModal  = lazy(() => import('./components/BookingModal'))
const GallerySection  = lazy(() => import('./components/GallerySection'))
const Testimonials    = lazy(() => import('./components/Testimonials'))
const ChatBot         = lazy(() => import('./components/ChatBot'))

// One boundary per section: a slow chunk delays only itself. The wrapper also
// marks the section off-screen-scrollable-layout (see .section-cv in index.css)
// so the whole page is not laid out in one huge task when it is first inserted.
const Section = ({ children }) => (
  <div className="section-cv">
    <Suspense fallback={null}>{children}</Suspense>
  </div>
)

// The hero photo IS the Largest Contentful Paint. Mounting the below-the-fold
// sections straight away makes ~15 images, ~15 JS chunks and the chatbot race
// the hero for the (mobile, ~2 Mbps) connection and the main thread in the same
// second — which delays the hero's paint, and with it the LCP, by a second or
// more. So we hold those sections back until the first screen is genuinely done:
//
//   • the visitor scrolls / touches / presses a key — they clearly want what's
//     below, so mount immediately and let it load, or
//   • the window `load` event has fired (the hero photo, being the LCP, is then
//     already on screen), so the rest can finally be built without racing it.
//
// A 4 s fallback guarantees the content lands in the DOM even if `load` is
// stalled. Nothing above the fold ever waits on this.
function useDeferredMount() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    const reveal = () => setMounted(true)

    // A deep link (/#rooms, /#contact …) or an in-page nav click points at a
    // section that doesn't exist until we reveal, so mount straight away and let
    // the effect below do the scrolling once the section's chunk has rendered.
    if (window.location.hash) reveal()

    const events = ['scroll', 'wheel', 'touchstart', 'keydown', 'pointerdown']
    events.forEach((e) => window.addEventListener(e, reveal, { once: true, passive: true }))
    window.addEventListener('hashchange', reveal)

    let timer
    if (document.readyState === 'complete') {
      timer = setTimeout(reveal, 200)
    } else {
      window.addEventListener('load', reveal, { once: true })
      timer = setTimeout(reveal, 4000)
    }

    return () => {
      clearTimeout(timer)
      window.removeEventListener('load', reveal)
      window.removeEventListener('hashchange', reveal)
      events.forEach((e) => window.removeEventListener(e, reveal))
    }
  }, [])

  // The target section is a lazy chunk, so it may take a frame or two to appear
  // after we mount, and the lazy images ABOVE it keep loading and growing the
  // page for a while after that — each one pushes the section further down. So a
  // single scroll would land short. Instead, jump instantly (the page's global
  // `scroll-behavior: smooth` would otherwise animate while the layout is still
  // moving) and re-align every frame until the section's document position has
  // held still for a moment, then stop. Bounded in time, and a visitor who starts
  // scrolling/typing takes over immediately.
  useEffect(() => {
    if (!mounted) return
    const id = window.location.hash.slice(1)
    if (!id) return

    let raf = 0
    let done = false
    let lastTop = null
    let steady = 0
    const deadline = performance.now() + 5000
    const userEvents = ['wheel', 'touchstart', 'keydown', 'pointerdown']

    const stop = () => {
      if (done) return
      done = true
      if (raf) cancelAnimationFrame(raf)
      userEvents.forEach((e) => window.removeEventListener(e, stop))
    }
    userEvents.forEach((e) => window.addEventListener(e, stop, { once: true, passive: true }))

    const tick = () => {
      if (done) return
      const el = document.getElementById(id)
      if (el) {
        // Document-space position, independent of our own scrolling: if it stops
        // changing, the content above has finished resizing.
        const top = Math.round(el.getBoundingClientRect().top + window.scrollY)
        steady = top === lastTop ? steady + 1 : 0
        lastTop = top
        el.scrollIntoView({ block: 'start', behavior: 'instant' })
        if (steady >= 10) { stop(); return }
      }
      if (performance.now() < deadline) raf = requestAnimationFrame(tick)
      else stop()
    }
    raf = requestAnimationFrame(tick)

    return stop
  }, [mounted])

  return mounted
}

export default function App() {
  const [bookingOpen, setBookingOpen] = useState(false)
  const [preselected, setPreselected] = useState({})
  const sectionsReady = useDeferredMount()

  // Accepts either a bare room id (from RoomsPreview / RoomModal / nav "Book
  // Now" buttons) or a prefill object with room/checkIn/checkOut/guests
  // (from the homepage quick-search bar), so callers don't need to know
  // which shape the other callers use.
  const openBooking = (prefill = '') => {
    setPreselected(typeof prefill === 'string' ? { room: prefill } : prefill)
    setBookingOpen(true)
  }

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-primary focus:text-white focus:px-4 focus:py-2 focus:text-xs focus:tracking-[0.15em] focus:uppercase"
      >
        Skip to main content
      </a>
      <Navbar onBookNow={() => openBooking()} />
      <main id="main-content" tabIndex={-1} className="outline-none protect">
        <Hero onBookNow={() => openBooking()} />
        {sectionsReady && (
          <>
            <Section><FestiveSection onBookNow={() => openBooking()} /></Section>
            <Section><ReceptionSection /></Section>
            <Section><AboutSection /></Section>
            <Section><RoomsPreview onBookRoom={openBooking} /></Section>
            <Section><RatesSection onBookNow={() => openBooking()} /></Section>
            <Section><DiningSection /></Section>
            <Section><DailyPosters /></Section>
            <Section><ConferenceSection /></Section>
            <Section><EventsSection /></Section>
            <Section><SignatureExperiences /></Section>
            <Section><GallerySection /></Section>
            <Section><Testimonials /></Section>
            <Section><LocationSection /></Section>
            <Section><ParkingSection /></Section>
            <Section><ContactSection /></Section>
          </>
        )}
      </main>
      {sectionsReady && <Section><Footer /></Section>}

      {/* Passed straight through: the bar sends { room, checkIn, checkOut, guests },
          and openBooking is designed to take that object. Kept eager because it is
          the persistent call-to-action and is cheap on its own. */}
      <BookingBar onBookNow={openBooking} />

      {/* Snow: lazy, motion-safe, and only mounted while the festive season is on */}
      <SeasonLayer />

      {sectionsReady && (
        <Suspense fallback={null}>
          <ChatBot />
        </Suspense>
      )}

      {bookingOpen && (
        <Suspense fallback={null}>
          <BookingModal
            isOpen={bookingOpen}
            onClose={() => setBookingOpen(false)}
            preselected={preselected}
          />
        </Suspense>
      )}
    </>
  )
}
