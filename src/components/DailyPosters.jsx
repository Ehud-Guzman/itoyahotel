/* Daily Posters — pizza specials, offers and notices uploaded in the Studio */
import { useSanityObject, imgUrl, imgSrcSet } from '../lib/sanity'
import { stillShowingPosters } from '../lib/posters'

// One page in the Studio (Daily Posters) holds the whole list. Until the hotel
// adds a poster the section renders nothing, so the page is exactly as it was.
const POSTERS_QUERY = `*[_id == "dailyPosters"][0]{
  posters[]{ "src": image.asset->url, title, alt, until, link }
}`

export default function DailyPosters() {
  const doc = useSanityObject(POSTERS_QUERY, null)

  // Posters whose last day has passed are gone; a poster with no picture is
  // dropped rather than leaving a broken tile.
  const posters = stillShowingPosters(doc?.posters)
  if (posters.length === 0) return null

  return (
    <section id="posters" className="bg-mist py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6 lg:px-10">

        {/* Header */}
        <div className="text-center mb-10">
          <p className="section-label mb-3">Around the hotel</p>
          <div className="gold-divider mx-auto mb-6" />
          <h2 className="section-heading mb-4">
            What&rsquo;s On
            <br />
            <em>at Itoya</em>
          </h2>
          <p className="font-sans font-light text-ink/70 max-w-xl mx-auto leading-relaxed text-sm">
            Daily specials, fresh offers and notices. Tap any poster to see it full size.
          </p>
        </div>

        {/* Poster grid — every design on screen at once, no sideways scrolling */}
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {posters.map((poster, index) => {
            // A poster may send guests somewhere (an Instagram post, a menu)
            // or simply open itself full size when tapped.
            const href = poster.link || poster.src
            const external = /^https?:/i.test(href)

            return (
              <li key={`${poster.src}-${index}`}>
                <figure className="h-full overflow-hidden rounded-sm border border-stone bg-white">
                  <a
                    href={href}
                    {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <img
                      src={imgUrl(poster.src, 640)}
                      srcSet={imgSrcSet(poster.src)}
                      sizes="(min-width: 1024px) 24vw, (min-width: 640px) 32vw, 46vw"
                      alt={poster.alt || poster.title || 'Hotel Itoya poster'}
                      loading="lazy"
                      className="mx-auto block h-auto max-h-[520px] w-full object-contain"
                    />
                  </a>
                  {poster.title && (
                    <figcaption className="border-t border-stone px-3 py-2.5 text-center font-serif text-sm text-ink">
                      {poster.title}
                    </figcaption>
                  )}
                </figure>
              </li>
            )
          })}
        </ul>

      </div>
    </section>
  )
}
