import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { SEASONS, SEASON_COPY, SEASON_THEMES, resolveSeason, stillShowing } from '../src/data/seasons.js'

// The reader of the calendar. Dates are written out in full so a failure says
// which day broke rather than which number.
const at = (iso, preview) => resolveSeason(SEASONS, new Date(iso), preview)
const on = (iso) => at(iso)?.name ?? null
const phase = (iso) => at(iso)?.phase ?? null
const lone = (seasonName, iso) => resolveSeason(SEASONS.filter((s) => s.name === seasonName), new Date(iso), null)

test('one entry per occasion, and every entry is complete', () => {
  const names = SEASONS.map((season) => season.name)
  assert.equal(new Set(names).size, names.length, 'a name may only appear once')
  assert.deepEqual([...names].sort(), [
    'christmas', 'diwali', 'easter', 'eid', 'fathersday', 'jamhuri', 'labour',
    'madaraka', 'mashujaa', 'mazingira', 'mothersday', 'valentine', 'womensday',
  ])
  for (const season of SEASONS) {
    assert.ok(season.phases.length > 0, `${season.name} has no phases`)
    assert.ok(season.label, `${season.name} has no label for the footer and chatbot`)
    assert.ok(SEASON_THEMES[season.theme], `${season.name} names a theme that does not exist`)
  }
})

test('the fixed public holidays greet every year, without anyone retyping them', () => {
  // Every calendar year, not just this one: the point of the system is that a
  // December in 2040 is greeted without anyone opening a code editor.
  const days = [
    ['01-01', 'christmas'],    // New Year's Day, on the tail of December's season
    ['01-05', 'christmas'],
    ['02-13', 'valentine'],
    ['03-07', 'womensday'],
    ['04-30', 'labour'],
    ['05-01', 'labour'],
    ['05-31', 'madaraka'],
    ['06-01', 'madaraka'],
    ['10-09', 'mazingira'],
    ['10-10', 'mazingira'],
    ['10-19', 'mashujaa'],
    ['10-20', 'mashujaa'],
    ['12-01', 'christmas'],
    ['12-11', 'jamhuri'],
    ['12-12', 'jamhuri'],
    ['12-13', 'jamhuri'],
    ['12-14', 'christmas'],
    ['12-24', 'christmas'],
    ['12-26', 'christmas'],
    ['12-31', 'christmas'],
  ]
  for (const year of [2026, 2027, 2031, 2040]) {
    for (const [monthDay, expected] of days) {
      assert.equal(on(`${year}-${monthDay}T09:00:00`), expected, `${year}-${monthDay}`)
    }
  }
  // A national day dresses in the flag and keeps the year it falls in, so a
  // dismissal is remembered per season rather than forever.
  assert.equal(at('2031-12-12T10:00:00').theme, 'kenya')
  assert.equal(at('2031-12-12T10:00:00').key, 'jamhuri-2031')
  assert.equal(SEASONS.find((season) => season.name === 'jamhuri').years, undefined,
    'a greeting that repeats must not be pinned to a year — only its artwork expires')
})

test('an ordinary day is left alone', () => {
  for (const day of [
    '2026-01-06', '2026-02-11', '2026-02-15', '2026-04-02', '2026-05-02',
    '2026-07-15', '2026-10-11', '2026-11-20', '2027-07-15',
  ]) {
    assert.equal(on(`${day}T12:00:00`), null, day)
  }
})

test('Easter is computed, so nobody has to remember the date', () => {
  // The published Sundays for the first few years, and 25 April 2038 — the
  // latest Easter can ever fall.
  const sundays = { 2026: '04-05', 2027: '03-28', 2028: '04-16', 2029: '04-01', 2030: '04-21', 2038: '04-25' }
  for (const [year, monthDay] of Object.entries(sundays)) {
    assert.equal(lone('easter', `${year}-${monthDay}T12:00:00`)?.phase, 'easter', `Easter ${year}`)
    assert.equal(new Date(`${year}-${monthDay}T12:00:00`).getDay(), 0, `Easter ${year} is a Sunday`)
  }
  // Four days a year through 2045: Good Friday, Holy Saturday, Sunday, Monday.
  for (let year = 2026; year <= 2045; year++) {
    const easter = []
    for (let month = 1; month <= 12; month++) {
      const last = new Date(year, month, 0).getDate()
      for (let day = 1; day <= last; day++) {
        const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        if (lone('easter', `${iso}T12:00:00`)) easter.push(new Date(`${iso}T12:00:00`))
      }
    }
    assert.equal(easter.length, 4, `${year} has exactly four Easter days`)
    assert.equal(easter[0].getDay(), 5, `${year} starts on Good Friday`)
    assert.equal(easter[3].getDay(), 1, `${year} ends on Easter Monday`)
    for (let i = 1; i < easter.length; i++) {
      assert.equal(easter[i] - easter[i - 1], 86400000, `${year} runs without a gap`)
    }
  }
  // And it is the Easter season a visitor actually sees on Good Friday.
  assert.equal(on('2026-04-03T12:00:00'), 'easter')
  assert.equal(on('2026-04-06T12:00:00'), 'easter')
  assert.equal(on('2026-04-07T12:00:00'), null)
})

test('Idd lands in its own year and nowhere else', () => {
  // The estimates are pinned to real days (2026-03-20), not to 20 March: a
  // month-day window let 2029's Idd greet guests in every other year.
  assert.equal(on('2026-03-19T12:00:00'), 'eid', 'a day early, in case the moon is')
  assert.equal(on('2026-03-20T12:00:00'), 'eid')
  assert.equal(on('2026-03-21T12:00:00'), 'eid')
  assert.equal(on('2026-03-18T12:00:00'), null)
  assert.equal(on('2026-03-22T12:00:00'), null)
  assert.equal(on('2027-03-10T12:00:00'), 'eid')
  assert.equal(on('2026-03-10T12:00:00'), null, '2027 IDD must not fire in 2026')
  // Idd-ul-Adha is the second window of the year, not a repeat of the first.
  assert.equal(on('2026-05-27T12:00:00'), 'eid')
  assert.equal(on('2030-04-14T12:00:00'), 'eid')
  // 2031 has no estimate yet: the Studio carries that year's date.
  assert.equal(on('2031-03-05T12:00:00'), null)
  assert.equal(on('2031-02-15T12:00:00'), null)
})

test('a religious festival wins the day it shares with a smaller one', () => {
  // Idd walks backwards eleven days a year, so in 2029 it reaches 14 February.
  assert.equal(on('2029-02-14T12:00:00'), 'eid')
  // In 2028 it is three weeks later, and Valentine's has the day to itself.
  assert.equal(on('2028-02-14T12:00:00'), 'valentine')
})

test('Diwali is pinned to its year too', () => {
  const published = ['2026-11-08', '2027-10-29', '2028-10-17', '2029-11-05', '2030-10-26']
  for (const iso of published) assert.equal(on(`${iso}T12:00:00`), 'diwali', iso)
  assert.equal(on('2026-10-29T12:00:00'), null, '2027 Diwali must not fire in 2026')
  assert.equal(on('2031-10-29T12:00:00'), null, 'no estimate past 2030: the Studio carries the date')
})

test('the weekday rules: second Sunday of May, third Sunday of June', () => {
  const mothers = ['2026-05-10', '2027-05-09', '2028-05-14']
  for (const iso of mothers) {
    assert.equal(on(`${iso}T12:00:00`), 'mothersday', iso)
    assert.equal(new Date(`${iso}T12:00:00`).getDay(), 0, 'a Sunday')
  }
  const fathers = ['2026-06-21', '2027-06-20', '2028-06-18']
  for (const iso of fathers) {
    assert.equal(on(`${iso}T12:00:00`), 'fathersday', iso)
    assert.equal(new Date(`${iso}T12:00:00`).getDay(), 0, 'a Sunday')
  }
  // One day each, not the week: the Saturday before is an ordinary day.
  assert.equal(on('2026-05-09T12:00:00'), null)
  assert.equal(on('2026-06-20T12:00:00'), null)
})


test('the last week of December greets each of its days', () => {
  assert.equal(phase('2026-12-01T00:00:00'), 'greeting')
  assert.equal(phase('2026-12-23T23:59:00'), 'greeting')
  assert.equal(phase('2026-12-24T00:00:00'), 'christmas')
  assert.equal(phase('2026-12-25T23:59:00'), 'christmas')
  assert.equal(phase('2026-12-26T09:00:00'), 'boxing')
  assert.equal(phase('2026-12-27T09:00:00'), 'newyear')
  assert.equal(phase('2026-12-29T23:59:00'), 'newyear')
  assert.equal(phase('2026-12-30T09:00:00'), 'newyearseve')
  assert.equal(phase('2026-12-31T23:59:00'), 'newyearseve')
  assert.equal(phase('2027-01-01T00:00:00'), 'newyear')
  assert.equal(phase('2027-01-05T23:59:00'), 'newyear')
  assert.equal(on('2027-01-06T00:00:00'), null)
  // `newyearseve` is listed before `newyear`: 30 and 31 December match both,
  // and the first match wins, so the order is the greeting's meaning.
  const order = SEASONS.find((season) => season.name === 'christmas').phases.map((entry) => entry.id)
  assert.ok(order.indexOf('newyearseve') < order.indexOf('newyear'))
})

test('a season that wraps New Year keeps the year it began in', () => {
  assert.equal(at('2026-12-27T10:00:00').year, 2026)
  assert.equal(at('2026-12-31T10:00:00').year, 2026)
  assert.equal(at('2027-01-02T10:00:00').year, 2026)       // January belongs to the season that began in December
  assert.equal(at('2027-01-02T10:00:00').key, 'christmas-2026')
})

test('only two greetings ever share a day, and the bigger one wins it', () => {
  // Jamhuri Day sits inside December's season; Idd reaches Valentine's in 2029.
  // Anything else overlapping is a typo in a date, and this is the test that
  // notices it.
  const intended = new Set(['christmas+jamhuri', 'eid+valentine'])
  for (let year = 2026; year <= 2032; year++) {
    for (let month = 1; month <= 12; month++) {
      const last = new Date(year, month, 0).getDate()
      for (let day = 1; day <= last; day++) {
        const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T12:00:00`
        const hits = SEASONS.filter((season) => resolveSeason([season], new Date(iso), null)).map((s) => s.name).sort()
        if (hits.length < 2) continue
        assert.ok(intended.has(hits.join('+')), `${iso}: ${hits.join(' + ')}`)
      }
    }
  }
})

test('preview parameter', () => {
  assert.equal(at('2026-10-31T12:00:00', 'christmas').name, 'christmas')
  assert.equal(at('2026-10-31T12:00:00', 'christmas:newyear').phase, 'newyear')
  assert.equal(at('2026-10-31T12:00:00', 'christmas:newyearseve').phase, 'newyearseve')
  assert.equal(at('2026-10-31T12:00:00', 'christmas:nonsense').phase, 'greeting')   // unknown phase falls back to the first
  assert.equal(at('2026-12-10T12:00:00', 'off'), null)                              // ?season=off wins in season
  assert.equal(at('2026-10-31T12:00:00', 'no-such-season'), null)
  // Every built-in occasion can be looked at out of season, which is how the
  // hotel checks next year's greeting in June.
  for (const season of SEASONS) {
    assert.equal(at('2026-06-15T12:00:00', season.name)?.name, season.name, season.name)
  }
})


test('every phase of every season has copy, and the copy promises no price or discount', () => {
  for (const season of SEASONS) {
    for (const phase of season.phases) {
      const copy = SEASON_COPY[season.name]?.[phase.id]
      assert.ok(copy, `${season.name}/${phase.id} has no copy`)
      assert.ok(copy.text && copy.short && copy.cta?.label && copy.hero)
      assert.ok(copy.icon, `${season.name}/${phase.id} has no icon`)
      assert.ok(copy.festive?.eyebrow && copy.festive.title && copy.festive.body, `${phase.id} is missing festive-section copy`)
      const all = [copy.text, copy.short, copy.cta.label, copy.hero, ...Object.values(copy.festive)].join(' ')
      assert.doesNotMatch(all, /%|KES|discount|offer|free/i, 'no invented offers in seasonal copy')
    }
  }
})

test('every icon and every theme a greeting names exists in the site and the Studio', () => {
  // A greeting naming an icon SeasonBar cannot draw falls back to sparkles, and
  // a theme with no palette renders the page undressed: both are silent, so the
  // three files are checked against each other here instead.
  const bar = fs.readFileSync(new URL('../src/components/season/SeasonBar.jsx', import.meta.url), 'utf8')
  const schema = fs.readFileSync(new URL('../studio/schemas/holiday.js', import.meta.url), 'utf8')
  const css = fs.readFileSync(new URL('../src/season.css', import.meta.url), 'utf8')

  for (const [season, phases] of Object.entries(SEASON_COPY)) {
    for (const copy of Object.values(phases)) {
      assert.match(bar, new RegExp(`\\b${copy.icon}: Lu`), `${season} uses an icon SeasonBar cannot draw: ${copy.icon}`)
      assert.match(schema, new RegExp(`value: '${copy.icon}'`), `${copy.icon} is not offered in the Studio`)
    }
  }

  for (const [theme, meta] of Object.entries(SEASON_THEMES)) {
    assert.ok(meta.chrome && meta.label, `${theme} has no chrome colour or label`)
    assert.match(css, new RegExp(`html\\[data-season="${theme}"\\]`), `${theme} has no palette in season.css`)
    assert.match(schema, new RegExp(`value: '${theme}'`), `${theme} is not offered in the Studio`)
    assert.match(schema, new RegExp(`^\\s{2}${theme}: '`, 'm'), `${theme} has no short label for the Studio's document list`)
    // Christmas paints the invitation section from Tailwind classes in the
    // component itself; every other theme has its own gradient here.
    if (theme !== 'christmas') {
      assert.match(css, new RegExp(`\\.festive-section\\[data-theme="${theme}"\\]`), `${theme} has no invitation-section colour`)
    }
  }

  // Nothing in the CSS is keyed on a season's name: a holiday the hotel adds in
  // the Studio must be able to borrow any theme. (An occasion and a theme may
  // share a word — `eid`, `easter` — which is why the theme's own name is fine.)
  for (const season of SEASONS) {
    if (SEASON_THEMES[season.name]) continue
    assert.doesNotMatch(css, new RegExp(`data-season="${season.name}"`), `season.css should key on the theme, not on ${season.name}`)
  }
})

test('artwork expires while the greeting does not', () => {
  // The rule in one place: `until` is the last day a picture may appear.
  const posters = [
    { src: 'a.webp', alt: 'a', until: '2026-12-13' },
    { src: 'b.webp', alt: 'b' },
    { src: '', alt: 'no file' },
    null,
  ]
  assert.deepEqual(stillShowing(posters, new Date('2026-12-13T23:00:00')).map((p) => p.src), ['a.webp', 'b.webp'],
    'the last day still shows')
  assert.deepEqual(stillShowing(posters, new Date('2026-12-14T00:00:00')).map((p) => p.src), ['b.webp'],
    'the day after, it is gone')
  assert.deepEqual(stillShowing(undefined), [], 'no uploads is not an error')
  // The greeting outlives the picture: Jamhuri Day returns in 2027, its 2026
  // posters do not.
  assert.equal(on('2027-12-12T12:00:00'), 'jamhuri')
  assert.equal(stillShowing(SEASON_COPY.jamhuri.jamhuri.festive.posters, new Date('2027-12-12T12:00:00')).length, 0)
})

test('the Jamhuri posters ship with the site, at every width the page asks for', () => {
  // A poster path that points at nothing is a broken image on the day itself,
  // so the copy, the files and the manifest are checked together.
  const variants = JSON.parse(fs.readFileSync(new URL('../src/lib/imageVariants.json', import.meta.url), 'utf8'))
  const posters = SEASON_COPY.jamhuri.jamhuri.festive.posters
  assert.equal(posters.length, 2, 'the two designs the hotel sent')
  for (const poster of posters) {
    assert.ok(poster.alt, 'every poster is described for blind visitors')
    assert.match(poster.until, /^\d{4}-\d{2}-\d{2}$/, 'dated artwork, so next December is not last year\'s menu')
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

test('posters are a grid at every count, never a sideways scroller', () => {
  // A swipe row left the second design half cut off at the edge of the
  // invitation, which is what the hotel saw on the day. Nothing in the section
  // may scroll sideways, and five or more posters move to the full width.
  const source = fs.readFileSync(
    new URL('../src/components/season/FestiveSection.jsx', import.meta.url), 'utf8')
  assert.ok(!/overflow-x-auto|snap-x|snap-mandatory/.test(source), 'posters must not scroll sideways')
  assert.ok(!/Swipe or scroll/i.test(source), 'the swipe hint belonged to the row that is gone')
  assert.ok(source.includes('grid w-full gap-3'), 'the wall is a grid at every count')
  assert.ok(source.includes('const posterWall = posters.length > 4'), 'here is where a big set moves under the copy')
  assert.ok(/function PosterWall\(/.test(source), 'one place builds the wall, beside the copy and under it')
})

test('the seasonal strip does not repeat the booking bar button on a desktop', () => {
  // BookingBar is lg-only, so from 1024px up it already offers the same call to
  // action; the strip keeps to its message there and stays the booking path on
  // phones and tablets, where the bar never appears.
  const css = fs.readFileSync(new URL('../src/season.css', import.meta.url), 'utf8')
  assert.match(
    css,
    /@media \(min-width: 1024px\) \{\s*\.season-bar \.season-bar__cta \{\s*display: none;/,
    'the strip CTA is hidden from 1024px up',
  )
})

test('every decorated theme has its own artwork file, and a page links only that one', () => {
  // src/season-art/<theme>.css is what season-boot.js links (one file, ~2-5 kB
  // gzipped) instead of the whole set, so a theme in SEASON_THEMES without a file
  // would render a bare page: fail here rather than in the browser.
  const dir = new URL('../src/season-art/', import.meta.url)
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.css')).sort()
  const themes = Object.keys(SEASON_THEMES).filter((theme) => theme !== 'simple').sort()
  assert.deepEqual(files, themes.map((theme) => `${theme}.css`))

  const art = (theme) => fs.readFileSync(new URL(`${theme}.css`, dir), 'utf8')
  for (const theme of themes) {
    const css = art(theme)
    if (theme === 'christmas') {
      // The original set: named for what each piece is, because there is one of
      // each on the page.
      for (const name of ['garland', 'lights-a', 'lights-b', 'bauble-burgundy', 'bauble-gold', 'bauble-pine', 'holly', 'flake']) {
        assert.ok(css.includes(`--art-${name}:`), `christmas has no ${name}`)
      }
      continue
    }
    // A garland for every theme; kenya's bunting is cloth, not light.
    assert.ok(css.includes(`--art-swag-${theme}:`), `${theme} has no garland`)
    assert.equal(css.includes(`--art-swag-${theme}-glow:`), theme !== 'kenya', `${theme} glow layer, only kenya goes without`)
    for (const slot of [1, 2, 3]) assert.ok(css.includes(`--art-hang-${theme}-${slot}:`), `${theme} is short of hanging ornaments`)
    assert.ok(css.includes(`--art-corner-${theme}:`), `${theme} has no logo piece`)
    assert.ok(css.includes(`--art-glyph-${theme}:`), `${theme} has no greeting mark`)
    // Inline SVG only: the whole point is that a season costs no image requests.
    const values = css.match(/--art-[a-z0-9-]+: [^;]+;/g) || []
    assert.ok(values.length >= 6, `${theme} declares too few pieces`)
    for (const value of values) {
      assert.ok(value.includes(': url("data:image/svg+xml,'), `${theme} points at something other than an inline SVG`)
    }
  }

  // season.css asks for the variables by name; a rename on either side is a bug.
  const seasonCss = fs.readFileSync(new URL('../src/season.css', import.meta.url), 'utf8')
  assert.ok(seasonCss.includes('var(--art-garland)'), 'season.css never uses the christmas garland')
  assert.ok(seasonCss.includes('var(--art-swag-kenya)'), "season.css never hangs kenya's bunting")
  for (const theme of themes.filter((t) => t !== 'christmas')) {
    assert.ok(seasonCss.includes(`var(--art-corner-${theme})`), `season.css never uses ${theme}'s logo piece`)
  }

  // The whole set is still emitted for the preview pages in season-previews/.
  const all = fs.readFileSync(new URL('../src/season-art.css', import.meta.url), 'utf8')
  assert.ok(all.includes('--art-garland:'), 'the combined sheet is missing the christmas garland')
  for (const theme of themes.filter((t) => t !== 'christmas')) {
    assert.ok(all.includes(`--art-swag-${theme}:`), `the combined sheet is missing ${theme}`)
  }
})

test('each occasion is dressed its own way, not hung off Christmas\'s garland', () => {
  const css = fs.readFileSync(new URL('../src/season.css', import.meta.url), 'utf8')

  // The band across the top of the header belongs to the two themes whose form is
  // a rope over the room. Any other theme added to it quietly becomes Christmas
  // in another colour — which is what made every occasion look the same.
  const from = css.indexOf('/* A garland across the top edge')
  assert.ok(from > -1, 'the garland band rule is gone')
  const band = css.slice(from, css.indexOf('display: block;', from))
  assert.deepEqual(
    [...band.matchAll(/data-season="(\w+)"/g)].map((m) => m[1]),
    ['christmas', 'kenya'],
    'only Christmas and Kenya hang a garland across the header',
  )

  // The other five are placed on the screen in their own right, and each in a
  // different place: hearts rising, a chain under the header's edge, eggs on the
  // floor, a vine under the corner, stars scattered in the air.
  const placement = (theme) => {
    // The last block in the file is the one that wins; the theme is also named in
    // the shared display list and in the phone overrides, so take the last block
    // that actually places it.
    const rules = [...css.matchAll(new RegExp(`html\\[data-season="${theme}"\\] \\.season-baubles \\{[^}]*\\}`, 'g'))]
      .map((m) => m[0])
      .filter((rule) => rule.includes('position:'))
    assert.ok(rules.length, `${theme} is never given a place of its own`)
    return rules.at(-1)
  }
  const anchored = {
    valentine: [/position: fixed/, /bottom: 2vh/, /column-reverse/],
    eid: [/position: absolute/, /top: 100%/, /column/],
    easter: [/position: fixed/, /bottom: \d/, /flex-end/],
    mothersday: [/position: absolute/, /top: 100%/, /column/],
    sparkle: [/position: absolute/, /top: 100%/, /column/],
  }
  for (const [theme, expected] of Object.entries(anchored)) {
    for (const pattern of expected) assert.match(placement(theme), pattern, `${theme} is not placed as its theme says`)
    // Not the header's own slot: the compacting scale must not carry them.
    assert.match(placement(theme), /transform: /, `${theme}'s marks must not inherit the header's compacting scale`)
  }
  assert.ok(css.includes('@keyframes season-rise'), 'no heartbeat to carry the hearts up')
  // A cord for the chain, a stem for the vine, one side each.
  assert.match(css, /html\[data-season="eid"\] \.season-baubles--left \{ display: none; \}/, 'the lantern chain hangs on one side only')
  assert.match(css, /html\[data-season="eid"\] \.season-baubles--right::before/, 'the lanterns need the cord they are strung on')
  assert.match(css, /html\[data-season="mothersday"\] \.season-baubles--right \{ display: none; \}/, 'the vine climbs one side only')
  assert.match(css, /html\[data-season="mothersday"\] \.season-baubles i:nth-child\(2\)/, 'the vine is not a straight line')
  // The vine is the pieces joined: each thread starts where the flower above ends.
  assert.match(placement('mothersday'), /gap: 0;/, 'the vine joins flower to thread')
  assert.match(css, /html\[data-season="sparkle"\] \.season-baubles--right \{ right: [^;]+; top: [^;]+; \}/, 'the stars are scattered, not in two rows')
  // Valentine's, Easter and the gold themes hang nothing off a thread: a rising
  // heart or a standing egg with a cord on it reads as a balloon or a pull-string.
  for (const theme of ['valentine', 'easter', 'sparkle']) {
    assert.ok(!css.includes(`var(--art-hang-${theme}`), `${theme} still hangs a threaded piece`)
  }
})

test('resolveSeason is self-contained (it is inlined into /season-boot.js)', () => {
  // Rebuild it from its own source in an empty scope: it must not reference
  // module-level names, and it must stay plain ES5 for the inline script.
  const standalone = new Function(`return (${resolveSeason.toString()})`)()
  assert.equal(standalone(SEASONS, new Date('2026-12-25T12:00:00'), null).phase, 'christmas')
  assert.equal(standalone(SEASONS, new Date('2026-10-10T12:00:00'), null).name, 'mazingira')
})

