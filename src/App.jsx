import { useState, lazy, Suspense } from 'react'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import AboutSection from './components/AboutSection'
import SignatureExperiences from './components/SignatureExperiences'
import RoomsPreview from './components/RoomsPreview'
import RatesSection from './components/RatesSection'
import DiningSection from './components/DiningSection'
import ConferenceSection from './components/ConferenceSection'
import EventsSection from './components/EventsSection'
import LocationSection from './components/LocationSection'
import ContactSection from './components/ContactSection'
import Footer from './components/Footer'
import ParkingSection from './components/ParkingSection'
import ReceptionSection from './components/ReceptionSection'
import BookingBar   from './components/BookingBar'
import SeasonLayer  from './components/season/SeasonLayer'
import FestiveSection from './components/season/FestiveSection'

// The booking flow is ~60 kB of source that nobody needs until they book, so it
// stays out of the first download and is fetched when the button is pressed. It
// renders nothing at all while closed, so mounting it on open is the same thing
// the eager import did — one chunk later.
const BookingModal  = lazy(() => import('./components/BookingModal'))
const GallerySection  = lazy(() => import('./components/GallerySection'))
const Testimonials    = lazy(() => import('./components/Testimonials'))
const ChatBot         = lazy(() => import('./components/ChatBot'))

export default function App() {
  const [bookingOpen, setBookingOpen] = useState(false)
  const [preselected, setPreselected] = useState({})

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
        <FestiveSection onBookNow={() => openBooking()} />
        <ReceptionSection />
        <AboutSection />
        <RoomsPreview onBookRoom={openBooking} />
        <RatesSection onBookNow={() => openBooking()} />
        <DiningSection />
        <ConferenceSection />
        <EventsSection />
        <SignatureExperiences />
        <Suspense fallback={null}>
          <GallerySection />
        </Suspense>
        <Suspense fallback={null}>
          <Testimonials />
        </Suspense>
        <LocationSection />
        <ParkingSection />
        <ContactSection />
      </main>
      <Footer />

      {/* Passed straight through: the bar sends { room, checkIn, checkOut, guests },
          and openBooking is designed to take that object. */}
      <BookingBar onBookNow={openBooking} />

      {/* Snow: lazy, motion-safe, and only mounted while the festive season is on */}
      <SeasonLayer />

      <Suspense fallback={null}>
        <ChatBot />
      </Suspense>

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
