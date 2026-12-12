// Checks every decorated theme in a real build, at phone, tablet and desktop
// widths: the right artwork file is linked and only that one, nothing overflows
// sideways, the occasion's decoration is placed where its theme says (a garland
// band for Christmas and Kenya, its own place on the screen for the rest), the
// footer's bunting never doubles with the header's, and how big the artwork is /
// how long it took.
//
//   npm run build
//   npx vite preview --port 4179 --strictPort      (in another terminal)
//   node scripts/check-seasons-live.mjs
//
// Exit code 1 means a theme needs a look. The console errors it reports in a
// local preview come from the Sanity CDN refusing a localhost origin; they are
// not the theme's doing.
import { chromium } from 'playwright'

const BASE = process.env.BASE || 'http://localhost:4179'
// A season whose theme is each one (see src/data/seasons.js).
const SEASONS = { christmas: 'christmas', kenya: 'jamhuri', valentine: 'valentine', eid: 'eid', easter: 'easter', mothersday: 'mothersday', sparkle: 'womensday' }
// The two themes whose form is a rope of decoration across the top edge. The
// rest must not be drawn on that band (see "Where each occasion puts its
// decoration" in src/season.css).
const BAND = new Set(['christmas', 'kenya'])
// Where each occasion's decoration is fixed: `absolute` hangs from the header's
// own edge (and travels with it), `fixed` is the screen itself.
const PLACEMENT = { christmas: 'absolute', kenya: 'absolute', valentine: 'fixed', eid: 'absolute', easter: 'fixed', mothersday: 'absolute', sparkle: 'absolute' }

const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844, mobile: true },
  { name: 'tablet', width: 820, height: 1180, mobile: true },
  { name: 'desktop', width: 1440, height: 900, mobile: false },
]

const browser = await chromium.launch()
let problems = 0

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
    isMobile: vp.mobile,
    hasTouch: vp.mobile,
  })
  for (const [theme, season] of Object.entries(SEASONS)) {
    const page = await context.newPage()
    const errors = []
    const failed = []
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)) })
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 120)))
    page.on('requestfailed', (r) => {
      const url = r.url()
      // The preview has no backend; only same-origin static assets matter here.
      if (url.startsWith(BASE)) failed.push(url.replace(BASE, '') + ' ' + (r.failure()?.errorText || ''))
    })

    await page.goto(`${BASE}/?season=${season}`, { waitUntil: 'load' })
    await page.waitForTimeout(1500)

    const report = await page.evaluate(() => {
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) }
      }
      const css = (sel, prop) => {
        const el = document.querySelector(sel)
        return el ? getComputedStyle(el)[prop] : null
      }
      const art = document.getElementById('season-art')
      const entry = performance.getEntriesByType('resource').find((e) => e.name.includes('season-art'))
      // The header hides one logo per breakpoint, so the widest visible corner
      // piece is the one the guest sees.
      const corners = [...document.querySelectorAll('.season-corner')].map(box).filter((b) => b && b.w > 0)
      // One theme hangs its chain on one side only, so measure the group the
      // guest actually gets rather than always the left-hand one.
      const group = [...document.querySelectorAll('.season-baubles')]
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .find((g) => g.r.width > 0)
      const baubles = group && { w: Math.round(group.r.width), h: Math.round(group.r.height), x: Math.round(group.r.x), y: Math.round(group.r.y) }
      const garlandEl = document.querySelector('.season-garland')
      return {
        season: document.documentElement.dataset.season,
        artHref: art ? new URL(art.href).pathname : null,
        artTheme: art ? art.getAttribute('data-theme') : null,
        artBytes: entry ? Math.round(entry.encodedBodySize / 1024) : null,
        artMs: entry ? Math.round(entry.startTime) : null,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        garland: box(garlandEl),
        garlandShown: garlandEl ? getComputedStyle(garlandEl).display !== 'none' : false,
        garlandMask: css('.season-garland', 'maskImage') ?? css('.season-garland', '-webkit-mask-image'),
        baubles: baubles && `${baubles.w}x${baubles.h} @${baubles.x}`,
        baublesOnScreen: !!baubles && baubles.y < window.innerHeight && baubles.y + baubles.h > 0,
        baublesPlace: group ? getComputedStyle(group.el).position : null,
        baubleScale: css('.season-baubles--left', 'transform'),
        corner: corners.length ? Math.max(...corners.map((b) => b.w)) + 'px' : 'none',
        greetingMark: (() => {
          const g = document.querySelector('.season-hero-greeting')
          if (!g) return null
          return getComputedStyle(g, '::before').backgroundImage === 'none' ? 'none' : 'present'
        })(),
        dcl: Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
      }
    })

    const flags = []
    if (report.season !== theme) flags.push(`data-season=${report.season}`)
    if (report.artHref !== `/season-art-${theme}.css`) flags.push(`art=${report.artHref}`)
    if (report.artTheme !== theme) flags.push(`artTheme=${report.artTheme}`)
    if (report.overflow > 0) flags.push(`overflow ${report.overflow}px`)
    if (report.greetingMark === 'none') flags.push('no greeting mark')
    if (!report.baubles) flags.push('no decoration')
    if (!report.baublesOnScreen) flags.push('decoration off screen')
    // The band across the header is Christmas's form and Kenya's; on the other
    // five the decoration is placed on the screen in its own right. If a theme
    // drifts back onto the band it starts to look like Christmas again.
    const band = BAND.has(theme)
    if (report.garlandShown !== band) flags.push(band ? 'garland band hidden' : 'band on a theme that has none')
    if (band && (!report.garlandMask || report.garlandMask === 'none')) flags.push('garland corners not faded')
    const wantPlace = PLACEMENT[theme]
    if (report.baublesPlace !== wantPlace) flags.push(`decoration is ${report.baublesPlace}, want ${wantPlace}`)

    // At the foot of the page the footer's own bunting is the garland on screen.
    // The header's is fixed and still there, so it has to have stepped aside —
    // two of them in one screenful read as a repeat, not as decoration.
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    await page.waitForTimeout(500) // the 0.4s fade
    const foot = await page.evaluate(() => {
      const header = document.querySelector('.season-garland:not(.season-garland--footer)')
      const footer = document.querySelector('.season-garland--footer')
      const rect = footer?.getBoundingClientRect()
      return {
        headerOpacity: header ? getComputedStyle(header).opacity : null,
        footOnScreen: !!rect && rect.top < window.innerHeight && rect.bottom > 0,
      }
    })
    if (foot.footOnScreen && foot.headerOpacity !== '0') flags.push(`two garlands at the foot (${foot.headerOpacity})`)
    if (flags.length) problems += 1

    const kb = report.artBytes == null ? '?' : `${report.artBytes}kB`
    console.log(
      `${vp.name.padEnd(8)}${theme.padEnd(11)} ${flags.length ? 'FAIL ' + flags.join(', ') : 'ok'}  ` +
      `art ${kb}@${report.artMs}ms  dcl ${report.dcl}ms  garland ${report.garlandShown ? `${report.garland.w}x${report.garland.h}` : 'none'}  ` +
      `baubles ${report.baubles} ${report.baublesPlace} ${report.baubleScale}  corner ${report.corner}` +
      (errors.length ? `  console: ${errors.length} ${errors[0]}` : '') +
      (failed.length ? `  failed: ${failed.slice(0, 2).join(' | ')}` : ''),
    )
    await page.close()
  }
  await context.close()
}

await browser.close()
console.log(problems ? `\n${problems} theme/viewport combinations need a look` : '\nall themes fit every screen')
process.exit(problems ? 1 : 0)
