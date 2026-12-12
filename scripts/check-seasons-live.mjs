// Checks every decorated theme in a real build, at phone, tablet and desktop
// widths: the right artwork file is linked and only that one, nothing overflows
// sideways, the garland and its corner ornaments are on screen, and how big the
// artwork is / how long it took.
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
      const baubles = box(document.querySelector('.season-baubles--left'))
      return {
        season: document.documentElement.dataset.season,
        artHref: art ? new URL(art.href).pathname : null,
        artTheme: art ? art.getAttribute('data-theme') : null,
        artBytes: entry ? Math.round(entry.encodedBodySize / 1024) : null,
        artMs: entry ? Math.round(entry.startTime) : null,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        garland: box(document.querySelector('.season-garland')),
        garlandMask: css('.season-garland', 'maskImage') ?? css('.season-garland', '-webkit-mask-image'),
        baubles: baubles && `${baubles.w}x${baubles.h} @${baubles.x}`,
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
    if (!report.baubles) flags.push('no baubles')
    if (!report.garlandMask || report.garlandMask === 'none') flags.push('garland corners not faded')
    if (flags.length) problems += 1

    const kb = report.artBytes == null ? '?' : `${report.artBytes}kB`
    console.log(
      `${vp.name.padEnd(8)}${theme.padEnd(11)} ${flags.length ? 'FAIL ' + flags.join(', ') : 'ok'}  ` +
      `art ${kb}@${report.artMs}ms  dcl ${report.dcl}ms  garland ${report.garland?.w}x${report.garland?.h}  ` +
      `baubles ${report.baubles} ${report.baubleScale}  corner ${report.corner}` +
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
