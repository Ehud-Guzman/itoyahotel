/* Events & Homeland Itoya — with upcoming special events from Sanity CMS */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSanity, useSanityObject, imgUrl, imgSrcSet } from '../lib/sanity'
import { srcSet } from '../lib/responsive'
import { useHotel } from '../lib/hotel'
import { waLink } from '../lib/hotelData'
import { useFocusTrap } from '../lib/useFocusTrap'

const EVENTS_QUERY = `*[_type == "specialEvent" && active == true] | order(date asc) {
  _id, title, date, description, category,
  "image": image.asset->url,
  "images": images[].asset->url
}`

// The decorative bento photos live in Studio → Homepage Photos → Events Gallery
// Images, where the hotel can add, delete and reorder them. Until they upload
// any, these built-in photos are shown so the section never goes blank.
const EVENT_GALLERY_QUERY = `*[_id == "homepagePhotos"][0]{ "images": eventGallery[].asset->url }`

// The photo strip below is five equal tiles. Fewer than five leaves holes in
// the row, so a short Studio list is filled up from the built-in set.
const BENTO_SLOTS = 5

const FALLBACK_EVENT_IMAGES = [
  { src: '/images/events/homeland-1.webp',      alt: 'Homeland Itoya Event' },
  { src: '/images/events/events-1.webp',        alt: 'Event Setup' },
  { src: '/images/events/homeland-setup.webp',  alt: 'Homeland Setup' },
  { src: '/images/events/events-2.webp',        alt: 'Outdoor Event' },
  { src: '/images/events/events-3.webp',        alt: 'Special Event' },
]

const eventTypes = [
  { title: 'Wedding Receptions',    desc: 'Elegant setups for your most important day, handled with care.' },
  { title: 'Corporate Gatherings',  desc: 'Large-scale outdoor events professionally managed end to end.' },
  { title: 'Private Functions',     desc: 'Exclusive setups for birthdays, anniversaries, and celebrations.' },
  { title: 'Cultural Celebrations', desc: 'Traditional and modern event setups to mark any occasion.' },
]

const CATEGORY_COLOURS = {
  Wedding:   'bg-gold text-ink',
  Corporate: 'bg-primary text-white',
  Cultural:  'bg-ink text-gold',
  Catering:  'bg-white/20 text-white',
  Other:     'bg-white/20 text-white',
}

// Dates belong to the hotel (Africa/Nairobi). Formatting them in the visitor's
// own timezone would show "24 December" to a guest in London, because a
// date-only string parses as midnight UTC.
const HOTEL_TIME_ZONE = 'Africa/Nairobi'

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString('en-KE', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: HOTEL_TIME_ZONE,
  })
}

// The day and month on their own, for the oversized date beside the details.
function dateParts(dateStr) {
  if (!dateStr) return null
  const d = new Date(dateStr)
  return {
    day: d.toLocaleDateString('en-KE', { day: '2-digit', timeZone: HOTEL_TIME_ZONE }),
    monthYear: d.toLocaleDateString('en-KE', { month: 'short', year: 'numeric', timeZone: HOTEL_TIME_ZONE }),
  }
}

export default function EventsSection() {
  const { settings } = useHotel()
  const { data: specialEvents } = useSanity(EVENTS_QUERY, null)

  // An event can carry several photos or posters now. The viewer shows the
  // full set; an event saved with the old single photo opens it on its own.
  const [lightbox, setLightbox] = useState(null) // { images, index, event }
  const isOpen = Boolean(lightbox)
  const lightboxRef = useFocusTrap(isOpen)

  // One step either way through the open set — the arrow keys, the arrow
  // buttons and a swipe all come through here.
  const step = useCallback((delta) => {
    setLightbox((lb) => {
      if (!lb || lb.images.length < 2) return lb
      const count = lb.images.length
      return { ...lb, index: (lb.index + delta + count) % count }
    })
  }, [])

  // The viewer opens from a thumbnail-sized preview, so the poster it shows is
  // a much bigger file. Pull the rest of the set down while the guest is still
  // reading this one — a step should not mean watching a blank screen.
  useEffect(() => {
    if (!lightbox) return
    const { images, index } = lightbox
    const count = images.length
    const wanted = count <= 6
      ? images.map((_, i) => i)
      : [index, (index + 1) % count, (index - 1 + count) % count]
    wanted.forEach((i) => {
      const src = images[i]
      if (!src) return
      const pre = new Image()
      pre.src = imgUrl(src, 1600)
    })
  }, [lightbox])

  useEffect(() => {
    if (!isOpen) return
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') setLightbox(null)
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key === 'ArrowRight') step(1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [isOpen, step])

  // On a phone the set is one image at a time, so a horizontal swipe across
  // the artwork is the same step as the arrows.
  const touchX = useRef(null)
  const swiped = useRef(false)
  const onTouchStart = (e) => {
    touchX.current = e.touches[0].clientX
    swiped.current = false
  }
  const onTouchEnd = (e) => {
    if (touchX.current === null) return
    const dx = e.changedTouches[0].clientX - touchX.current
    touchX.current = null
    if (Math.abs(dx) > 48) {
      swiped.current = true
      step(dx < 0 ? 1 : -1)
    }
  }

  // A click on the black around the poster closes the viewer; a click on the
  // poster itself does not. Measured rather than target-based: the image fills
  // its box with object-contain, so the element's rectangle is the whole stage
  // and the artwork is the rectangle it is drawn into, centred.
  const posterRef = useRef(null)
  const onStageClick = (e) => {
    // The dialog itself closes on any click that reaches it, so the stage
    // always stops the bubble and decides for itself.
    e.stopPropagation()
    if (swiped.current) { swiped.current = false; return }
    const img = posterRef.current
    const r = img?.getBoundingClientRect()
    if (r && img.naturalWidth && img.naturalHeight) {
      const scale = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight)
      const w = img.naturalWidth * scale
      const h = img.naturalHeight * scale
      const left = r.left + (r.width - w) / 2
      const top = r.top + (r.height - h) / 2
      if (e.clientX >= left && e.clientX <= left + w && e.clientY >= top && e.clientY <= top + h) return
    }
    setLightbox(null)
  }

  // Bento photos from the Studio (Site Settings → Events Gallery Images), or
  // the built-in set when the hotel has not uploaded any yet.
  const galleryDoc = useSanityObject(EVENT_GALLERY_QUERY, null)
  const studioImages = Array.isArray(galleryDoc?.images) ? galleryDoc.images.filter(Boolean) : []
  // The hotel's own photos lead and keep their order; the built-in ones only
  // fill the cells it has not filled (a single upload used to take the big
  // frame and leave the rest of the section blank).
  const bentoImages = studioImages.length > 0
    ? [
        ...studioImages.map((src, i) => ({ src, alt: `Event ${i + 1}` })),
        ...FALLBACK_EVENT_IMAGES
          .filter((fallback) => !studioImages.includes(fallback.src))
          .slice(0, Math.max(0, BENTO_SLOTS - studioImages.length)),
      ]
    : FALLBACK_EVENT_IMAGES

  return (
    <section id="events" className="bg-ink py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6 lg:px-10">

        {/* Header */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-end mb-16">
          <div>
            <p className="font-sans text-[10px] uppercase tracking-[0.35em] text-gold mb-4">Events & Occasions</p>
            <div className="w-10 h-px bg-gold mb-8" />
            <h2 className="font-serif text-4xl md:text-5xl lg:text-6xl text-white font-light leading-[1.1]">
              Events That
              <br />
              <em className="text-gold-light">Leave a Mark</em>
            </h2>
          </div>
          <div className="lg:text-right">
            {/* Homeland Itoya logo lockup */}
            <div className="inline-flex flex-col items-start lg:items-end gap-3 mb-6">
              <p className="font-sans text-[9px] uppercase tracking-[0.35em] text-white/80">In partnership with</p>
              <div className="flex items-center gap-3">
                <div className="bg-white/95 rounded-full p-2 border border-white/20 shadow-lg">
                  <img
                    src="/logos/homeland-logo.webp"
                    alt="Homeland Itoya"
                    className="h-10 w-auto object-contain"
                    width="200" height="90"
                    loading="lazy"
                  />
                </div>
                <div className="text-left">
                  <p className="font-serif text-white text-lg">Homeland Itoya</p>
                  <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-gold">Events &amp; Occasions</p>
                </div>
              </div>
            </div>
            <p className="font-sans font-light text-white/90 leading-relaxed mb-6 max-w-md lg:ml-auto text-sm">
              Through our partnership with Homeland Itoya Events, we bring world-class
              event management and exceptional experiences to any location — from intimate
              gatherings to grand celebrations.
            </p>
            <div className="flex gap-3 flex-wrap justify-start lg:justify-end">
              <a
                href="#contact"
                className="inline-block bg-gold text-ink font-sans font-medium tracking-widest uppercase text-xs px-7 py-3.5 hover:bg-gold-dark transition-colors duration-200"
              >
                Plan an Event
              </a>
              <a
                href={waLink(settings)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-white/20 text-white font-sans font-medium tracking-widest uppercase text-xs px-6 py-3.5 hover:border-gold hover:text-gold transition-colors duration-200"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="flex-shrink-0">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                </svg>
                WhatsApp
              </a>
            </div>
          </div>
        </div>

        {/* ── Upcoming Special Events — only shows when data exists in Sanity ── */}
        {specialEvents?.length > 0 && (
          <div className="mb-14">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-6 h-px bg-gold" />
              <p className="font-sans text-[10px] uppercase tracking-[0.35em] text-gold">Upcoming Events</p>
            </div>
            <div className="divide-y divide-white/10 border border-white/10">
              {specialEvents.map((event) => {
                // Every photo or poster the hotel added for this event. Events
                // saved before the gallery existed carry a single `image`,
                // which still counts, so nothing disappears.
                const gallery = (event.images?.length ? event.images : (event.image ? [event.image] : []))
                  .filter(Boolean)
                const cover = gallery[0]
                const many = gallery.length > 1
                const when = dateParts(event.date)

                return (
                  <article
                    key={event._id}
                    className={`group ${cover ? 'md:grid md:grid-cols-[minmax(0,340px)_1fr]' : ''}`}
                  >
                    {/* A posted flyer is artwork, not a background: contain it, never
                        crop it to a card shape, so every word on it stays readable.
                        Tapping it opens the poster at full size. */}
                    {cover && (
                      <button
                        type="button"
                        onClick={() => setLightbox({ images: gallery, index: 0, event })}
                        aria-label={many ? `View all ${gallery.length} photos of ${event.title}` : `View the poster for ${event.title}`}
                        className="relative block w-full bg-white/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
                      >
                        <img
                          src={imgUrl(cover, 900)}
                          srcSet={imgSrcSet(cover) || srcSet(cover)}
                          sizes="(min-width: 768px) 340px, 100vw"
                          alt={event.title}
                          loading="lazy"
                          className="mx-auto block h-auto max-h-[70vh] w-full object-contain md:max-h-[560px]"
                        />
                        {many && (
                          <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 bg-black/70 px-2.5 py-1 font-sans text-[10px] uppercase tracking-[0.2em] text-white">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                              <rect x="3" y="5" width="14" height="14" rx="1" />
                              <path d="M7 5V3h14v14h-2" />
                            </svg>
                            {gallery.length} photos
                          </span>
                        )}
                      </button>
                    )}

                    {/* Details sit beside the artwork, on the dark ground, so they
                        never fight the poster's own colours for legibility. */}
                    <div className={`flex flex-col justify-center px-6 py-8 lg:px-10 lg:py-10 ${cover ? 'border-t border-white/10 md:border-l md:border-t-0' : ''}`}>
                      <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
                        <div className="max-w-xl">
                          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                            {event.category && (
                              <span className={`inline-block rounded-sm px-2.5 py-0.5 text-[9px] uppercase tracking-[0.25em] ${CATEGORY_COLOURS[event.category] || 'bg-white/20 text-white'}`}>
                                {event.category}
                              </span>
                            )}
                            {event.date && (
                              <p className="font-sans text-xs tracking-wide text-gold-light">
                                {formatDate(event.date)}
                              </p>
                            )}
                          </div>
                          <h3 className="mb-3 font-serif text-2xl leading-snug text-white lg:text-3xl">
                            {event.title}
                          </h3>
                          {event.description && (
                            <p className="font-sans text-sm leading-relaxed text-white/70">
                              {event.description}
                            </p>
                          )}
                          {cover && (
                            <button
                              type="button"
                              onClick={() => setLightbox({ images: gallery, index: 0, event })}
                              className="mt-6 inline-flex items-center gap-2 self-start border border-white/20 px-5 py-3 font-sans text-[10px] uppercase tracking-[0.25em] text-white transition-colors duration-200 hover:border-gold hover:text-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                            >
                              {many ? `View all ${gallery.length} photos` : 'View the full poster'}
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                                <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </button>
                          )}
                        </div>

                        {/* Oversized date fills the wide layout and gives the row
                            an anchor; the full date is already read out above. */}
                        {when && (
                          <div aria-hidden="true" className="hidden shrink-0 border-l border-white/10 pl-8 text-right lg:block">
                            <p className="font-serif text-7xl leading-none text-white/15">{when.day}</p>
                            <p className="mt-3 font-sans text-[10px] uppercase tracking-[0.3em] text-gold">{when.monthYear}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        )}

        {/* Event photos — five equal tiles. The old layout gave the first photo a
            giant half-page cell, which magnified whatever resolution it had; at an
            equal tile it is sharp, and no photo is singled out as "the good one". */}
        <div className="mb-6 flex items-center gap-4">
          <div className="w-6 h-px bg-gold" />
          <p className="font-sans text-[10px] uppercase tracking-[0.35em] text-gold">From Our Events</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-12">
          {bentoImages.map((img) => (
            <div
              key={img.src}
              className="relative aspect-[4/3] overflow-hidden rounded-sm img-placeholder group"
            >
              <img
                src={imgUrl(img.src, 700, 440)}
                srcSet={imgSrcSet(img.src) || srcSet(img.src)}
                sizes="(min-width: 1024px) 19vw, (min-width: 640px) 32vw, 48vw"
                alt={img.alt}
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors duration-300" />
            </div>
          ))}
        </div>

        {/* Event types */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/10">
          {eventTypes.map((e) => (
            <div key={e.title} className="bg-ink p-8 hover:bg-white/5 transition-colors duration-200">
              <div className="w-6 h-px bg-gold mb-5" />
              <p className="font-serif text-lg text-white mb-3">{e.title}</p>
              <p className="font-sans text-xs text-white/70 leading-relaxed">{e.desc}</p>
            </div>
          ))}
        </div>

      </div>

      {/* Full-size viewer for an event's photos or poster.
          Portalled to <body> on purpose: every section sits inside a
          content-visibility wrapper (App.jsx → .section-cv), and that wrapper
          is a containing block for position:fixed children. Inside the section
          "fixed inset-0" was therefore the size of the section — up to a couple
          of screens tall — so the overlay sat off-centre and left the header
          and most of the page uncovered. On <body> it is the screen, always. */}
      {lightbox && createPortal(
        <div
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.images.length > 1 ? `${lightbox.event.title} — photos` : `${lightbox.event.title} — poster`}
          tabIndex={-1}
          className="fixed inset-0 z-[100] flex flex-col bg-black/95 outline-none"
          onClick={() => setLightbox(null)}
        >
          {/* Bar across the top: counter and title on the left, Close on the
              right. Everything that is not the artwork lives up here or in the
              column beside it, so the poster can take the rest of the screen
              instead of floating in the middle of a black one. */}
          <div className="flex shrink-0 items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div
              className="flex min-w-0 items-baseline gap-3 sm:gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="shrink-0 font-sans text-[10px] uppercase tracking-[0.3em] text-gold">
                {lightbox.images.length > 1 ? `${lightbox.index + 1} / ${lightbox.images.length}` : 'Poster'}
              </p>
              {/* A phone has no column beside the artwork, so the title rides
                  along in the bar there. */}
              <p className="truncate font-serif text-base text-white/85 lg:hidden">{lightbox.event.title}</p>
            </div>

            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Close"
              className="flex h-11 w-11 shrink-0 items-center justify-center border border-white/25 text-white/80 transition-colors duration-200 hover:border-white hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                <path d="M1 1l12 12M13 1L1 12" />
              </svg>
            </button>
          </div>
          {/* Artwork beside details */}
          <div className="flex min-h-0 flex-1">

            {/* The artwork column: the poster as tall and as wide as the screen
                allows, never cropped and no longer squeezed in between wide
                margins. Tapping the black around it closes the viewer. */}
            <div
              className="flex min-h-0 min-w-0 flex-1 flex-col"
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              <div
                className="relative flex min-h-0 flex-1 items-center justify-center px-3 py-2 sm:px-6 sm:py-4"
                onClick={onStageClick}
              >
                <img
                  key={lightbox.index}
                  ref={posterRef}
                  src={imgUrl(lightbox.images[lightbox.index], 1600)}
                  srcSet={imgSrcSet(lightbox.images[lightbox.index]) || srcSet(lightbox.images[lightbox.index])}
                  sizes="(min-width: 1024px) 62vw, 96vw"
                  alt={lightbox.images.length > 1 ? `${lightbox.event.title} — photo ${lightbox.index + 1}` : lightbox.event.title}
                  className="block h-full w-full object-contain"
                />

                {/* Arrows sit on the artwork's edges, dark enough to read over
                    any poster, and only exist when there is somewhere to go. */}
                {lightbox.images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); step(-1) }}
                      aria-label="Previous"
                      className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white/85 backdrop-blur-sm transition-colors duration-200 hover:bg-black/85 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:left-4"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="15 18 9 12 15 6" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); step(1) }}
                      aria-label="Next"
                      className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white/85 backdrop-blur-sm transition-colors duration-200 hover:bg-black/85 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:right-4"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  </>
                )}
              </div>

              {/* Which of the set is on screen: the counter says "1 / 4", the
                  thumbnails say which one without counting. */}
              {lightbox.images.length > 1 && (
                <div
                  className="flex shrink-0 items-center justify-center gap-2 px-4 pb-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  {lightbox.images.map((src, i) => (
                    <button
                      key={`${src}-${i}`}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setLightbox((lb) => lb && { ...lb, index: i }) }}
                      aria-label={`Show image ${i + 1} of ${lightbox.images.length}`}
                      aria-current={i === lightbox.index ? 'true' : undefined}
                      className={`h-12 w-12 overflow-hidden rounded-sm border-2 transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                        i === lightbox.index ? 'border-gold' : 'border-transparent opacity-50 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgUrl(src, 160)}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Details column. A portrait poster leaves a wide column of black
                either side of it; on a laptop this puts the event's own words
                in that space — what it is, when it is on, how to ask about it
                — instead of leaving it empty. */}
            <aside
              className="hidden w-80 shrink-0 flex-col justify-center border-l border-white/10 px-8 py-8 lg:flex xl:w-96"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                {lightbox.event.category && (
                  <span className={`inline-block rounded-sm px-2.5 py-0.5 text-[9px] uppercase tracking-[0.25em] ${CATEGORY_COLOURS[lightbox.event.category] || 'bg-white/20 text-white'}`}>
                    {lightbox.event.category}
                  </span>
                )}
                {lightbox.event.date && (
                  <p className="font-sans text-xs tracking-wide text-gold-light">{formatDate(lightbox.event.date)}</p>
                )}
              </div>
              <h2 className="font-serif text-2xl leading-snug text-white xl:text-3xl">{lightbox.event.title}</h2>
              <div className="my-5 h-px w-10 bg-gold" />
              {lightbox.event.description && (
                <p className="font-sans text-sm leading-relaxed text-white/70">{lightbox.event.description}</p>
              )}
              <a
                href="#contact"
                onClick={() => setLightbox(null)}
                className="mt-8 inline-flex items-center gap-2 self-start border-b border-gold/40 pb-1 font-sans text-[10px] uppercase tracking-[0.25em] text-gold transition-colors duration-200 hover:border-gold hover:text-gold-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                Enquire about this event
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </a>
            </aside>

          </div>
        </div>,
        document.body,
      )}
    </section>
  )
}
