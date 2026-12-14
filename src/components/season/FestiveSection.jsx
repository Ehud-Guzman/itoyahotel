import { LuBedDouble, LuUtensils, LuPartyPopper, LuArrowRight } from 'react-icons/lu'
import { srcSet } from '../../lib/responsive'
import { useSeason } from '../../lib/season'
import { imgUrl, imgSrcSet } from '../../lib/sanity'
import { stillShowing } from '../../data/seasons'

// A season gets a real moment on the homepage, not just decoration: a warm
// invitation to stay, dine or celebrate, pointing at sections the site already
// has. Renders nothing outside a season (or when the visitor has the theme
// off), so it adds nothing to the page the rest of the year.
//
// Which holiday it is only changes the palette (season.css, keyed on
// data-theme), where a countdown makes sense, and which artwork is still in
// date — a holiday the hotel adds in the Studio gets the same invitation
// without any new code.

const DAY = 86_400_000

// Days until Christmas Day for a season that began in `year`; null once it has
// arrived (or is too far off to be worth showing).
function daysToChristmas(year) {
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.round((new Date(year, 11, 25) - start) / DAY)
  return days >= 1 && days <= 60 ? days : null
}

// The three tiles are the site's own sections: rooms, dining and events. The
// wording stays neutral on purpose — the same three are shown for Christmas,
// Idd, Jamhuri and Valentine's, so nothing here may mention one of them.
const TILES = [
  {
    icon: LuBedDouble,
    title: 'Rest easy',
    text: 'Comfortable rooms with bed and breakfast included.',
    link: 'View rooms',
    href: '#rooms',
  },
  {
    icon: LuUtensils,
    title: 'Dine together',
    text: 'Share a meal at our restaurant, in Busia town.',
    link: 'See dining',
    href: '#dining',
  },
  {
    icon: LuPartyPopper,
    title: 'Celebrate with us',
    text: 'Halls and event spaces for family gatherings and celebrations, with outside catering by Homeland Itoya Events.',
    link: 'Plan a gathering',
    href: '#events',
  },
]

// The posters a holiday brings. One sits beside the invitation; two to four sit
// in a grid in the same column so every design is seen at once (a swipe row
// left the second one half cut off at the edge of the section); five or more
// move under the copy at the full width of the section, where a grid has room.
function PosterWall({ posters, title, wide = false }) {
  const grid =
    posters.length === 1 ? 'grid-cols-1'
    : wide ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
    : 'grid-cols-2'

  const sizes =
    wide ? '(min-width: 1024px) 19vw, (min-width: 640px) 32vw, 48vw'
    : posters.length === 1 ? '(min-width: 1024px) 420px, 90vw'
    : '(min-width: 1024px) 260px, 44vw'

  return (
    <ul
      className={`grid w-full gap-3 ${grid} ${!wide && posters.length === 1 ? 'mx-auto max-w-[420px]' : ''}`}
      aria-label={`${posters.length} poster${posters.length === 1 ? '' : 's'}`}
    >
      {posters.map((poster, index) => (
        <li key={`${poster.src}-${index}`}>
          <figure className="festive-poster h-full">
            <a
              href={poster.src}
              target="_blank"
              rel="noopener noreferrer"
              className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <img
                src={imgUrl(poster.src, 840)}
                // A poster from the Studio is a Sanity CDN URL and gets its
                // widths from there; one shipped with the site (see
                // SEASON_COPY) gets them from `npm run images` instead.
                srcSet={imgSrcSet(poster.src) || srcSet(poster.src)}
                sizes={sizes}
                alt={poster.alt || title}
                loading="lazy"
                className="mx-auto block max-h-[420px] w-auto max-w-full object-contain"
              />
            </a>
          </figure>
        </li>
      ))}
    </ul>
  )
}

export default function FestiveSection({ onBookNow }) {
  const { active, copy, phase, year, theme } = useSeason()
  // copy.festive is null when the hotel unticked the invitation on the holiday.
  if (!active || !copy?.festive) return null

  // The hotel can upload posters (shown beside the invitation, or in a grid
  // across the section when there are many) and any number of celebration
  // photos (shown in a row under it). Both are optional: with no uploads the
  // section looks exactly as it always has.
  //
  // A picture may be dated (`until`): last year's menu is not this year's
  // offer, so it drops out while the greeting stays. With every poster expired
  // the section falls back to the hotel photo, exactly as if none was uploaded.
  const posters = stillShowing(copy.festive.posters)
  const photos = stillShowing(copy.festive.photos)
  // Five or more posters are a set to leaf through, not a snapshot beside the
  // copy: they take the full width of the section instead of the side column.
  const posterWall = posters.length > 4

  const christmas = theme === 'christmas'
  const days = christmas && phase === 'greeting' ? daysToChristmas(year) : null
  const pill =
    days !== null ? `${days} ${days === 1 ? 'day' : 'days'} to Christmas`
    : christmas && phase === 'christmas' ? 'Merry Christmas'
    : christmas && phase === 'boxing' ? 'Happy Boxing Day'
    : christmas && phase === 'newyearseve' ? 'New Year’s Eve'
    : christmas && phase === 'newyear' ? `Happy New Year ${year + 1}`
    : null

  return (
    <section
      id="festive"
      data-theme={theme}
      aria-labelledby="festive-title"
      className="festive-section relative overflow-hidden bg-gradient-to-br from-[#3f0d14] via-[#5a1119] to-[#143d28] py-16 lg:py-24 text-white"
    >
      {/* Photo, faint on the right, so the section feels like the hotel and not a template.
          Kept low enough for the white copy, high enough for the room to read.
          Posters uploaded in the Studio take this side instead. */}
      {posters.length === 0 && (
        <img
          src="/images/hero/lounge.webp"
          srcSet={srcSet('/images/hero/lounge.webp')}
          sizes="(min-width: 1024px) 50vw, 100vw"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-1/2 object-cover opacity-[0.38] [mask-image:linear-gradient(to_left,black_0%,rgba(0,0,0,0.55)_45%,transparent_88%)] lg:block"
        />
      )}

      <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
        <div className={posters.length > 0 && !posterWall ? 'grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-14' : ''}>
          <div className="max-w-2xl">
            <p className="font-sans text-[11px] font-medium uppercase tracking-[0.3em] text-[var(--season-gold)]">
              {copy.festive.eyebrow}
            </p>
            <h2 id="festive-title" className="mt-3 font-serif text-3xl leading-tight md:text-4xl lg:text-5xl">
              {copy.festive.title}
            </h2>
            <div className="mt-5 h-[2px] w-20 bg-[var(--season-gold)]" />
            {copy.festive.body && (
              <p className="mt-5 max-w-xl font-sans text-sm leading-relaxed text-white/85 md:text-base">
                {copy.festive.body}
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onBookNow}
                className="inline-flex items-center gap-2 bg-[var(--season-gold)] px-7 py-3.5 font-sans text-xs font-semibold uppercase tracking-[0.22em] text-[var(--season-ink)] transition-colors duration-200 hover:bg-white"
              >
                {copy.cta.label}
                <LuArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {/* Plain text, not a bordered chip: a boxed line next to a filled
                  button reads as a second button that does nothing. */}
              {pill && (
                <span className="inline-flex items-center gap-2 font-sans text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--season-gold)]">
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[var(--season-gold)]" />
                  {pill}
                </span>
              )}
            </div>
          </div>

          {posters.length > 0 && !posterWall && (
            <PosterWall posters={posters} title={copy.festive.title} />
          )}
        </div>

        {posterWall && (
          <div className="mt-10 lg:mt-12">
            <PosterWall posters={posters} title={copy.festive.title} wide />
          </div>
        )}

        <ul className="mt-12 grid gap-4 md:grid-cols-3 lg:mt-16">
          {TILES.map(({ icon: Icon, title, text, link, href }) => (
            <li key={title}>
              <a
                href={href}
                className="festive-tile group flex h-full flex-col border border-white/15 bg-white/5 p-6 backdrop-blur-[2px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Icon className="h-6 w-6 text-[var(--season-gold)]" aria-hidden="true" />
                <h3 className="mt-4 font-serif text-xl">{title}</h3>
                <p className="mt-2 flex-1 font-sans text-sm leading-relaxed text-white/80">{text}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--season-gold)]">
                  {link}
                  <LuArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </a>
            </li>
          ))}
        </ul>

        {photos.length > 0 && (
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo, index) => (
              <li key={`${photo.src}-${index}`}>
                <a
                  href={photo.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden border border-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <img
                    src={imgUrl(photo.src, 640, 480)}
                    srcSet={imgSrcSet(photo.src)}
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                    alt={photo.alt || copy.festive.title}
                    loading="lazy"
                    className="festive-photo aspect-[4/3] w-full object-cover"
                  />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
