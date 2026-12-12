import { SEASONS, SEASON_THEMES } from './seasons.js'

// Holidays the hotel adds in the Studio ("Holidays & Greetings") arrive as
// documents; this turns one into exactly the shape resolveSeason() and
// useSeason() already understand, so a holiday from the CMS and a season
// written in code are interchangeable.
//
// The holiday may also carry posters and a row of photos, uploaded in the
// Studio; they ride on the invitation section's copy (copy.festive.posters /
// copy.festive.photos) and are already Sanity CDN URLs by the time they get
// here, so the component only has to render them. A picture may carry `until`
// — the last day it may be shown — because a holiday repeats every year while
// its artwork belongs to one year (see stillShowing in src/data/seasons.js).
//
// Pure on purpose (no Sanity client, no DOM, no React): the fetch lives in
// src/lib/holidays.js and this half is unit-tested in tests/holidays.test.mjs.
//
// The Studio stores real dates (2026-12-20); the season engine works in MM-DD
// so a holiday can wrap over New Year and can be left enabled year after year.
// Holidays that move (Idd, Easter) need their dates updated each year — the
// Studio says so on the field.
//
// The code also carries a calendar of its own (src/data/seasons.js: Christmas,
// Boxing Day, New Year's Eve, Jamhuri, Mazingira, Mashujaa, Madaraka, Labour,
// Easter, Idd, Diwali, Valentine's, Women's Day, Mother's and Father's Day), so
// the site is decorated even if nobody visits the Studio. A holiday here with
// the same slug replaces that entry outright.

export const HOLIDAY_QUERY = `*[_type == "holiday" && coalesce(enabled, true) && defined(startDate) && defined(endDate)]
  | order(startDate asc) {
    _id, title, "slug": slug.current, startDate, endDate,
    theme, snow, icon, greeting, barText, barShort, barCta,
    festive { show, eyebrow, title, body },
    "posters": posters[defined(image.asset)]{ "src": image.asset->url, alt, until },
    "photos": photos[defined(image.asset)]{ "src": image.asset->url, alt, until }
  }`

const DEFAULTS = {
  icon: 'sparkles',
  cta: 'Book your stay',
}

// The five days the website's own calendar dresses in the flag (see SEASONS in
// src/data/seasons.js). A Studio holiday with one of these names takes the
// built-in entry's place — and its decoration starts on "Celebration", the
// generic gold, while the flag is a *strip icon* two fields further up. That
// makes 12 December gold because the icon was set and the decoration was not,
// which has already happened once. So the generic gold is corrected for these
// days; anything else the hotel chooses is left alone (see holidayToSeason).
const NATIONAL_DAYS = new Set(['jamhuri', 'labour', 'madaraka', 'mazingira', 'mashujaa'])

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : '')

// "2026-12-13" and nothing else: the form stillShowing() compares against.
const dateOnly = (value) => {
  const match = /^\d{4}-\d{2}-\d{2}$/.exec(text(value))
  return match ? match[0] : ''
}

// One Studio image -> { src, alt, until? }, or null when no file was uploaded.
// A holiday with an empty picture slot must read as "no picture", not as a
// broken image or a blank frame on the page.
const picture = (value) => {
  const src = text(value?.src)
  if (!src) return null
  const picture = { src, alt: text(value?.alt) }
  const until = dateOnly(value?.until)
  return until ? { ...picture, until } : picture
}

// The posters and photos the hotel uploaded, in the order it arranged them.
const pictures = (list) => (Array.isArray(list) ? list : []).map(picture).filter(Boolean)

// "2026-12-20" -> "12-20". Anything else is treated as missing.
const monthDay = (value) => {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(text(value))
  return match ? `${match[1]}-${match[2]}` : ''
}

/**
 * One Studio holiday document -> one season, or null if it can't be used.
 * A holiday has a single phase (`holiday`) and carries its own copy, so the
 * wording lives with the document instead of in SEASON_COPY.
 */
export function holidayToSeason(doc) {
  if (!doc) return null

  const from = monthDay(doc.startDate)
  const to = monthDay(doc.endDate)
  if (!from || !to) return null

  const name = text(doc.slug) || text(doc._id)
  const title = text(doc.title) || 'Celebration'
  if (!name) return null

  const chosen = SEASON_THEMES[doc.theme] ? doc.theme : 'simple'
  // The flag for the national days, unless the hotel picked a look of its own.
  // ("Celebration" is both the default and the only value corrected here.)
  const theme = chosen === 'sparkle' && NATIONAL_DAYS.has(name) ? 'kenya' : chosen
  const greeting = text(doc.greeting) || title
  // Pictures live in the invitation section, so switching that section off
  // hides them with it (the Studio says so on the switch).
  const posters = pictures(doc.posters)
  const photos = pictures(doc.photos)
  const festive = doc.festive && doc.festive.show === false
    ? null
    : {
        eyebrow: text(doc.festive?.eyebrow) || title,
        title: text(doc.festive?.title) || greeting,
        body: text(doc.festive?.body),
        posters,
        photos,
      }

  const copy = {
    icon: text(doc.icon) || DEFAULTS.icon,
    text: text(doc.barText) || greeting,
    short: text(doc.barShort) || text(doc.barText) || greeting,
    cta: { label: text(doc.barCta) || DEFAULTS.cta },
    hero: greeting,
    festive,
  }

  return {
    name,
    label: title,
    theme,
    features: {
      // Snow belongs to the Christmas artwork; the other themes have none, and
      // the Studio switch can turn it off even then.
      snow: theme === 'christmas' && doc.snow !== false,
      themeName: theme === 'christmas' ? 'festive theme' : `${title.toLowerCase()} greeting`,
    },
    phases: [{ id: 'holiday', from, to, copy }],
  }
}

/**
 * All the seasons for the site: the hotel's holidays first, then the ones
 * written in code. A holiday with the same name as a built-in wins (it is the
 * newer decision), which also keeps a hotel-made "Christmas" from showing twice.
 */
export function seasonsFromDocs(docs) {
  const holidays = (Array.isArray(docs) ? docs : []).map(holidayToSeason).filter(Boolean)
  const names = new Set(holidays.map((holiday) => holiday.name))
  return { holidays, schedule: holidays.concat(SEASONS.filter((season) => !names.has(season.name))) }
}
