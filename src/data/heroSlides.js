// The built-in homepage slideshow, in one place.
//
// Hero.jsx renders these whenever the Studio has no photos of its own (Site
// Settings → Homepage photos), and the build (vite.config.js) uses the very same
// list to write the <link rel="preload"> for the FIRST slide into index.html.
// That preload must name the photo the page shows first in that no-upload case,
// with the same srcset and sizes the <img> uses, or the browser downloads a
// different image (this had silently drifted: the page preloaded a photo that
// was no longer first, wasting its download and leaving the real first image to
// be found late). Once the hotel uploads photos, those lead instead.
import { buildSrcSet } from '../lib/srcset.js'

// Full-screen slideshow. Every entry must be at least 2560px wide: the images
// are object-cover'd across the whole viewport, so a smaller photo is scaled
// past its native size on any ordinary desktop and reads as soft. Text slides
// (index % 3 === 2) hold longer and carry the Welcome -> Motto sequence, so
// they use the darker, more even photos where white type keeps its contrast.
export const HERO_SLIDES = [
  '/images/hero/lobby-chairs.webp',
  '/images/hero/restaurant-hall.webp',

  '/images/hero/lounge.webp',
  '/images/hero/corridor.webp',
  '/images/hero/banquet-hall.webp',

  '/images/hero/itoya-dining.webp',
  '/images/hero/homeland-dining.webp',

  '/images/hero/karen-wedding.webp',
  '/images/hero/homeland-event-karen.webp',
]

// Full-screen cover: portrait phones need width = height x 16/9, so 178vh keeps
// them on the sharpest available file.
export const HERO_SIZES = '(orientation: portrait) 178vh, 100vw'

// On a HiDPI phone that `sizes` resolves to a very large device-pixel width, so
// left uncapped the browser picks the full-resolution base (the 3840w original,
// ~874 kB for the first slide) — most of the LCP. 2560w is the same ceiling the
// Studio's own slides already use (imgSrcSet caps there too), it still resolves
// to ~1.75x the CSS width on a phone (visually sharp), and it is a third of the
// bytes. Photos are object-cover'd, so the extra width was mostly cropped away.
export const HERO_MAX_WIDTH = 2560

/** The <link rel="preload"> tag for the first slide, built from the image manifest. */
export function heroPreloadTag(variants) {
  const first = HERO_SLIDES[0]
  const set = buildSrcSet(first, variants, 'webp', HERO_MAX_WIDTH)
  // Fallback for engines that ignore imagesrcset: point them at the largest
  // file within the cap rather than the full-resolution original.
  const meta = variants[first]
  const capped = meta ? meta.widths.filter((w) => w <= HERO_MAX_WIDTH) : []
  const href = capped.length
    ? first.replace(/\.webp$/i, `-${capped[capped.length - 1]}w.webp`)
    : first
  return (
    `<link rel="preload" as="image" href="${href}"` +
    (set ? ` imagesrcset="${set}" imagesizes="${HERO_SIZES}"` : '') +
    ` fetchpriority="high" />`
  )
}
