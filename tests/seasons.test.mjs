import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { SEASONS, SEASON_COPY, resolveSeason } from '../src/data/seasons.js'

const at = (iso, preview) => resolveSeason(SEASONS, new Date(iso), preview)

test('outside the festive window there is no season', () => {
  for (const d of ['2026-10-31T12:00:00', '2026-11-30T23:59:00', '2027-01-06T00:00:00', '2027-07-15T12:00:00']) {
    assert.equal(at(d), null, d)
  }
})

test('the built-in Jamhuri Day greeting owns 12 December, and only those days', () => {
  // It sits inside Christmas's own window (1 December onwards), so the earlier
  // entry in SEASONS is what decides: Jamhuri wins the day, Christmas the rest.
  assert.equal(at('2026-12-11T08:00:00').name, 'jamhuri')
  assert.equal(at('2026-12-12T10:00:00').name, 'jamhuri')
  assert.equal(at('2026-12-13T20:00:00').name, 'jamhuri')
  assert.equal(at('2026-12-10T12:00:00').name, 'christmas')
  assert.equal(at('2026-12-14T09:00:00').name, 'christmas')
  // A national day gets gold, not garlands.
  assert.equal(at('2026-12-12T10:00:00').theme, 'sparkle')
  assert.equal(at('2026-12-12T10:00:00').key, 'jamhuri-2026')
})

test('the Jamhuri entry is pinned to 2026, so its priced posters never return', () => {
  // Christmas repeats because "Merry Christmas" is always true; these posters
  // quote 2026 prices, so the following December has to fall back to Christmas
  // rather than show last year's offer.
  assert.equal(at('2027-12-11T08:00:00').name, 'christmas')
  assert.equal(at('2027-12-12T10:00:00').name, 'christmas')
  assert.equal(at('2027-12-13T20:00:00').name, 'christmas')
  assert.equal(at('2027-12-12T10:00:00').year, 2027)
  // Preview still reaches it after the day, which is how it gets checked.
  assert.equal(at('2027-06-01T10:00:00', 'jamhuri').name, 'jamhuri')
  assert.equal(at('2027-06-01T10:00:00', 'jamhuri').phase, 'jamhuri')
})

test('the Jamhuri posters ship with the site, at every width the page asks for', () => {
  // A poster path that points at nothing is a broken image on the day itself,
  // so the copy, the files and the manifest are checked together.
  const variants = JSON.parse(fs.readFileSync(new URL('../src/lib/imageVariants.json', import.meta.url), 'utf8'))
  const posters = SEASON_COPY.jamhuri.jamhuri.festive.posters
  assert.equal(posters.length, 2, 'the two designs the hotel sent')
  for (const poster of posters) {
    assert.ok(poster.alt, 'every poster is described for blind visitors')
    assert.ok(fs.existsSync(new URL(`../public${poster.src}`, import.meta.url)), `${poster.src} is missing from public/`)
    const meta = variants[poster.src]
    assert.ok(meta, `${poster.src} is missing from imageVariants.json — run npm run images`)
    assert.ok(meta.widths.length > 0, `${poster.src} has no smaller variants`)
    for (const w of meta.widths) {
      const variant = poster.src.replace(/\.webp$/, `-${w}w.webp`)
      assert.ok(fs.existsSync(new URL(`../public${variant}`, import.meta.url)), `${variant} is missing`)
    }
  }
})

test('phases and boundaries', () => {
  const phase = (d) => at(d)?.phase
  assert.equal(phase('2026-12-01T00:00:00'), 'greeting')
  assert.equal(phase('2026-12-23T23:59:00'), 'greeting')
  assert.equal(phase('2026-12-24T00:00:00'), 'christmas')
  assert.equal(phase('2026-12-26T23:59:00'), 'christmas')
  assert.equal(phase('2026-12-27T00:00:00'), 'newyear')
  assert.equal(phase('2027-01-05T23:59:00'), 'newyear')
})

test('a season that wraps New Year keeps the year it began in', () => {
  assert.equal(at('2026-12-27T10:00:00').year, 2026)
  assert.equal(at('2027-01-02T10:00:00').year, 2026)       // January belongs to the season that began in December
  assert.equal(at('2027-01-02T10:00:00').key, 'christmas-2026')
})

test('preview parameter', () => {
  assert.equal(at('2026-10-31T12:00:00', 'christmas').name, 'christmas')
  assert.equal(at('2026-10-31T12:00:00', 'christmas:newyear').phase, 'newyear')
  assert.equal(at('2026-10-31T12:00:00', 'christmas:nonsense').phase, 'greeting')   // unknown phase falls back to the first
  assert.equal(at('2026-12-10T12:00:00', 'off'), null)                              // ?season=off wins in season
  assert.equal(at('2026-10-31T12:00:00', 'no-such-season'), null)
})

test('every phase of every season has copy, and the copy promises no price or discount', () => {
  for (const season of SEASONS) {
    for (const phase of season.phases) {
      const copy = SEASON_COPY[season.name]?.[phase.id]
      assert.ok(copy, `${season.name}/${phase.id} has no copy`)
      assert.ok(copy.text && copy.short && copy.cta?.label && copy.hero)
      assert.ok(copy.festive?.eyebrow && copy.festive.title && copy.festive.body, `${phase.id} is missing festive-section copy`)
      const all = [copy.text, copy.short, copy.cta.label, copy.hero, ...Object.values(copy.festive)].join(' ')
      assert.doesNotMatch(all, /%|KES|discount|offer|free/i, 'no invented offers in seasonal copy')
    }
  }
})

test('a season names the theme the CSS keys on, not its own name', () => {
  // src/season.css keys on data-season="christmas" | "sparkle" | "simple", so any
  // holiday the hotel adds can reuse a look without new CSS.
  assert.equal(at('2026-12-10T12:00:00').theme, 'christmas')
  assert.equal(at('2026-10-31T12:00:00', 'christmas').theme, 'christmas')
})

test('resolveSeason is self-contained (it is inlined into /season-boot.js)', () => {
  // Rebuild it from its own source in an empty scope: it must not reference module-level names.
  const standalone = new Function(`return (${resolveSeason.toString()})`)()
  assert.equal(standalone(SEASONS, new Date('2026-12-25T12:00:00'), null).phase, 'christmas')
})
