import test from 'node:test'
import assert from 'node:assert/strict'
import { holidayToSeason, seasonsFromDocs } from '../src/data/holidays.js'
import { resolveSeason, stillShowing, SEASONS } from '../src/data/seasons.js'

// The shape the Studio writes for one holiday (see studio/schemas/holiday.js).
const doc = (over = {}) => ({
  _id: 'h1',
  title: 'Eid al-Fitr',
  slug: 'eid-al-fitr',
  startDate: '2027-03-19',
  endDate: '2027-03-21',
  theme: 'sparkle',
  greeting: 'Eid Mubarak',
  barText: 'Eid Mubarak from Hotel Itoya, Busia.',
  barShort: 'Eid Mubarak',
  barCta: 'Book your stay',
  icon: 'moon',
  festive: {
    show: true,
    eyebrow: 'Eid at Hotel Itoya',
    title: 'Eid Mubarak from all of us',
    body: 'A warm welcome to family and friends celebrating in Busia.',
  },
  ...over,
})

test('a holiday the hotel adds becomes a season with MM-DD dates', () => {
  const season = holidayToSeason(doc())
  assert.equal(season.name, 'eid-al-fitr')
  assert.equal(season.theme, 'sparkle')
  assert.deepEqual(season.phases.map((phase) => [phase.from, phase.to]), [['03-19', '03-21']])
})

test('its own wording rides on the phase, so SEASON_COPY is not needed', () => {
  const { copy } = holidayToSeason(doc()).phases[0]
  assert.equal(copy.hero, 'Eid Mubarak')
  assert.equal(copy.text, 'Eid Mubarak from Hotel Itoya, Busia.')
  assert.equal(copy.short, 'Eid Mubarak')
  assert.equal(copy.cta.label, 'Book your stay')
  assert.equal(copy.icon, 'moon')
  assert.equal(copy.festive.eyebrow, 'Eid at Hotel Itoya')
})

test('missing dates or a missing name are unusable rather than half-applied', () => {
  assert.equal(holidayToSeason(doc({ startDate: '' })), null)
  assert.equal(holidayToSeason(doc({ endDate: undefined })), null)
  assert.equal(holidayToSeason(doc({ startDate: '19 March 2027' })), null)
  assert.equal(holidayToSeason(null), null)
  // No slug from the Studio: the document id still gives a stable name.
  assert.equal(holidayToSeason(doc({ slug: null })).name, 'h1')
})

test('blank wording falls back instead of rendering an empty strip', () => {
  const { copy } = holidayToSeason(doc({ greeting: '  ', barText: '', barShort: '', barCta: null, icon: null })).phases[0]
  assert.equal(copy.hero, 'Eid al-Fitr')
  assert.equal(copy.text, 'Eid al-Fitr')
  assert.equal(copy.short, 'Eid al-Fitr')
  assert.equal(copy.cta.label, 'Book your stay')
  assert.equal(copy.icon, 'sparkles')
})

test('switching the invitation off keeps the greeting but drops the section', () => {
  const season = holidayToSeason(doc({ festive: { show: false } }))
  assert.equal(season.phases[0].copy.festive, null)
  assert.equal(season.phases[0].copy.hero, 'Eid Mubarak')
})

test('a holiday can carry several posters and photos for the invitation section', () => {
  const { copy } = holidayToSeason(doc({
    posters: [
      { src: 'https://cdn.sanity.io/images/p/p/english.jpg', alt: 'Jamhuri Day poster in English' },
      { src: 'https://cdn.sanity.io/images/p/p/swahili.jpg', alt: 'Jamhuri Day poster in Swahili' },
    ],
    photos: [
      { src: 'https://cdn.sanity.io/images/p/p/flag.jpg', alt: 'Flag raising at the hotel' },
      { src: 'https://cdn.sanity.io/images/p/p/lunch.jpg', alt: 'Jamhuri Day lunch' },
    ],
  })).phases[0]

  // The hotel's order is kept: the first poster is the one guests see first.
  assert.deepEqual(copy.festive.posters, [
    { src: 'https://cdn.sanity.io/images/p/p/english.jpg', alt: 'Jamhuri Day poster in English' },
    { src: 'https://cdn.sanity.io/images/p/p/swahili.jpg', alt: 'Jamhuri Day poster in Swahili' },
  ])
  assert.deepEqual(copy.festive.photos, [
    { src: 'https://cdn.sanity.io/images/p/p/flag.jpg', alt: 'Flag raising at the hotel' },
    { src: 'https://cdn.sanity.io/images/p/p/lunch.jpg', alt: 'Jamhuri Day lunch' },
  ])
})

test('a picture can say when it stops being shown', () => {
  // A holiday repeats every year; the poster quoting this year's menu does not.
  // `until` is the last day it may appear, and stillShowing() acts on it.
  const { copy } = holidayToSeason(doc({
    posters: [
      { src: 'https://cdn.sanity.io/images/p/p/this-year.jpg', alt: 'This year', until: '2026-12-13' },
      { src: 'https://cdn.sanity.io/images/p/p/evergreen.jpg', alt: 'Every year' },
      { src: 'https://cdn.sanity.io/images/p/p/bad-date.jpg', alt: 'Bad date', until: 'next Christmas' },
    ],
  })).phases[0]

  assert.equal(copy.festive.posters[0].until, '2026-12-13')
  assert.equal('until' in copy.festive.posters[1], false, 'an undated picture is timeless')
  assert.equal('until' in copy.festive.posters[2], false, 'a date the engine cannot read is dropped, not guessed')

  // The day after it expires the greeting stays and the picture goes.
  assert.equal(stillShowing(copy.festive.posters, new Date('2026-12-13T20:00:00')).length, 3)
  assert.deepEqual(
    stillShowing(copy.festive.posters, new Date('2026-12-14T09:00:00')).map((picture) => picture.alt),
    ['Every year', 'Bad date'],
  )
})

test('empty picture slots read as "none", never as a broken image', () => {
  // No uploads at all: the section keeps its built-in hotel photo.
  const plain = holidayToSeason(doc()).phases[0].copy
  assert.deepEqual(plain.festive.posters, [])
  assert.deepEqual(plain.festive.photos, [])

  // Empty slots and files that were removed are dropped; a picture with no
  // description is kept (the component falls back to the section title).
  const partial = holidayToSeason(doc({
    posters: [
      { src: 'https://cdn.sanity.io/images/p/p/first.jpg' },
      null,
      { src: '' },
      { src: 'https://cdn.sanity.io/images/p/p/second.jpg', alt: 'Second poster' },
    ],
    photos: [{ src: '', alt: 'No file' }, null, { src: 'https://cdn.sanity.io/images/p/p/ok.jpg' }],
  })).phases[0].copy
  assert.deepEqual(partial.festive.posters, [
    { src: 'https://cdn.sanity.io/images/p/p/first.jpg', alt: '' },
    { src: 'https://cdn.sanity.io/images/p/p/second.jpg', alt: 'Second poster' },
  ])
  assert.deepEqual(partial.festive.photos, [
    { src: 'https://cdn.sanity.io/images/p/p/ok.jpg', alt: '' },
  ])
})

test('the invitation switch hides the posters with the section', () => {
  const { copy } = holidayToSeason(doc({
    festive: { show: false },
    posters: [{ src: 'https://cdn.sanity.io/images/p/p/poster.jpg', alt: 'Poster' }],
  })).phases[0]
  assert.equal(copy.festive, null)
})

test('snow is only offered with the Christmas artwork', () => {
  assert.equal(holidayToSeason(doc({ theme: 'christmas' })).features.snow, true)
  assert.equal(holidayToSeason(doc({ theme: 'christmas', snow: false })).features.snow, false)
  assert.equal(holidayToSeason(doc({ theme: 'sparkle' })).features.snow, false)
  // An unknown theme is harmless: the simplest look.
  assert.equal(holidayToSeason(doc({ theme: 'nonsense' })).theme, 'simple')
})

test('a holiday resolves like any season, including across New Year', () => {
  const { schedule } = seasonsFromDocs([doc({ startDate: '2026-12-30', endDate: '2027-01-02' })])
  const newYear = resolveSeason(schedule, new Date('2027-01-01T10:00:00'), null)
  assert.equal(newYear.name, 'eid-al-fitr')
  assert.equal(newYear.year, 2026, 'January belongs to the holiday that began in December')
  assert.equal(newYear.key, 'eid-al-fitr-2026')
  assert.equal(newYear.theme, 'sparkle')
  assert.equal(resolveSeason(schedule, new Date('2027-02-01T10:00:00'), null), null)
})

test('the built-in seasons are always available, and a holiday may replace one', () => {
  assert.equal(seasonsFromDocs([]).schedule.length, SEASONS.length)

  const { holidays, schedule } = seasonsFromDocs([doc({
    title: 'Christmas',
    slug: 'christmas',
    greeting: 'Merry Christmas',
    theme: 'christmas',
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  })])
  assert.equal(holidays.length, 1)
  assert.equal(schedule.filter((season) => season.name === 'christmas').length, 1, 'no duplicate bar')
  // The hotel's own wording wins, because the holiday is listed first.
  assert.equal(resolveSeason(schedule, new Date('2026-12-10T10:00:00'), null).name, 'christmas')
  assert.equal(schedule[0].phases[0].copy.hero, 'Merry Christmas')
})
test('a national day left on the plain gold is dressed in the flag', () => {
  // The website's own calendar paints Jamhuri, Madaraka, Mashujaa, Mazingira and
  // Labour Day in the flag. A Studio holiday with one of those names replaces
  // that entry, and its decoration starts on "Celebration" — plain gold — while
  // "Icon in the strip" is a separate field, so setting the flag icon and
  // leaving the decoration is the easy mistake. Only that generic gold is
  // corrected; every other look the hotel picks is kept as picked.
  for (const slug of ['jamhuri', 'labour', 'madaraka', 'mazingira', 'mashujaa']) {
    assert.equal(holidayToSeason(doc({ slug, theme: 'sparkle' })).theme, 'kenya', slug)
  }
  // A blank decoration means the Studio's initial value, so it counts as gold.
  assert.equal(holidayToSeason(doc({ slug: 'jamhuri', theme: null })).theme, 'simple')

  assert.equal(holidayToSeason(doc({ slug: 'jamhuri', theme: 'simple' })).theme, 'simple')
  assert.equal(holidayToSeason(doc({ slug: 'jamhuri', theme: 'christmas' })).theme, 'christmas')
  assert.equal(holidayToSeason(doc({ slug: 'diwali', theme: 'sparkle' })).theme, 'sparkle', 'a festival keeps its gold')
  assert.equal(holidayToSeason(doc({ slug: 'fathersday' })).theme, 'sparkle')
})

test('a Jamhuri holiday added in the Studio takes over the built-in greeting', () => {
  // Why the built-in entry is safe to leave in place: a Studio holiday with the
  // same name replaces it outright (seasonsFromDocs drops the built-in one), so
  // there is never a second greeting fighting for 12 December.
  const { holidays, schedule } = seasonsFromDocs([doc({
    title: 'Jamhuri Day',
    slug: 'jamhuri',
    greeting: 'Happy Jamhuri Day',
    theme: 'sparkle',
    startDate: '2026-12-12',
    endDate: '2026-12-12',
    posters: [{ src: 'https://cdn.sanity.io/images/p/p/jamhuri.jpg', alt: 'Jamhuri Day poster' }],
  })])

  assert.equal(holidays.length, 1)
  assert.equal(schedule.filter((season) => season.name === 'jamhuri').length, 1, 'no duplicate greeting')
  const season = resolveSeason(schedule, new Date('2026-12-12T10:00:00'), null)
  assert.equal(season.name, 'jamhuri')
  assert.equal(season.phase, 'holiday')
  // Its decoration slid to "Celebration"; the flag is put back (see above).
  assert.equal(season.theme, 'kenya')
  assert.equal(schedule[0].phases[0].copy.hero, 'Happy Jamhuri Day')
  // Its own posters win too: the site images are only a stand-in.
  assert.deepEqual(schedule[0].phases[0].copy.festive.posters, [
    { src: 'https://cdn.sanity.io/images/p/p/jamhuri.jpg', alt: 'Jamhuri Day poster' },
  ])
})

