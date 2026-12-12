// Seasonal themes. Add an entry to SEASONS (and its copy in SEASON_COPY) to
// theme another occasion in code; the hotel can also add holidays of their own
// from the Studio (Holidays & Greetings) without a deploy — see
// src/data/holidays.js, which turns those documents into the same shape.
//
// The calendar. The order matters: resolveSeason() stops at the first match, so
// the two that can collide come first — Jamhuri Day sits inside Christmas's own
// December, and the lunar calendar can land an Idd on Valentine's, Women's Day,
// Easter or Labour Day. After those two the year runs straight through:
//
//   Variable           Idd-ul-Fitr, Idd-ul-Adha   IDD_ESTIMATES, 3-day window
//   March/April        Good Friday -> Easter Monday   computed (easterSunday)
//   14 February        Valentine's Day       02-12 -> 02-14
//   8 March            International Women's Day  03-07 -> 03-08
//   1 May              Labour Day            04-30 -> 05-01
//   2nd Sunday May     Mother's Day          rule
//   1 June             Madaraka Day          05-31 -> 06-01
//   3rd Sunday June    Father's Day          rule
//   10 October         Mazingira Day         10-09 -> 10-10
//   20 October         Mashujaa Day          10-19 -> 10-20
//   Variable           Diwali                DIWALI_ESTIMATES, 3-day window
//   1 December         the festive season begins
//   12 December        Jamhuri Day           12-11 -> 12-13
//   24-25 December     Christmas             12-24 -> 12-25
//   26 December        Boxing Day            12-26
//   31 December        New Year's Eve        12-30 -> 12-31
//   1-5 January        New Year              01-01 -> 01-05
//
// Dates are MM-DD, inclusive, in the visitor's local time. A phase whose `to`
// is earlier than its `from` wraps over New Year. A season is active while any
// of its phases matches; the first phase is also its start.
//
// `theme` chooses the look (CSS in src/season.css). A holiday added in the
// Studio picks one too; nothing about a season's name is in the CSS, so any
// number of holidays can share a theme.
//
// Preview out of season with  ?season=christmas  (optionally  &phase=newyear),
// switch it off with  ?season=off , go back to the day's real greeting with
// ?season=today . All three last for the browser session only.

// chrome = the colour the browser's own address bar takes while the theme is
// on (the <meta name="theme-color"> the boot script swaps). Deep and muted on
// purpose: it sits next to the real UI on a phone.
//
// A theme is a look, not a holiday: Jamhuri, Madaraka, Mashujaa and Labour Day
// all dress in `kenya`, so one stylesheet block serves the whole national year.
export const SEASON_THEMES = {
  christmas:  { chrome: '#5a1119', label: 'Christmas' },
  kenya:      { chrome: '#123d28', label: 'Kenyan celebration' },
  valentine:  { chrome: '#7c1230', label: 'Valentine’s' },
  eid:        { chrome: '#0f4a38', label: 'Idd' },
  easter:     { chrome: '#4b2c6b', label: 'Easter' },
  mothersday: { chrome: '#7d3352', label: 'Mother’s Day' },
  sparkle:    { chrome: '#6b4310', label: 'Celebration' },
  simple:     { chrome: '#5b4a33', label: 'Greeting' },
}

/* ---- Working the moving dates out ---------------------------------------
   Two holidays do not sit on a fixed day. Easter is the first Sunday after the
   first full moon on or after 21 March, and the Kenyan calendar runs from Good
   Friday to Easter Monday; Mother's Day is the second Sunday of May and
   Father's Day the third Sunday of June.

   Both are worked out here, at module load, and baked into the calendar below
   as plain numbers. resolveSeason() must not do it: its source is inlined into
   /season-boot.js, where it may not reference anything outside itself. The
   gregorian computus is fifteen lines of arithmetic, and it is worth every one
   of them: nobody has to remember to type next year's Easter in. */

const pad = (value) => String(value).padStart(2, '0')

// A real calendar day, "2026-04-03". The engine works in MM-DD for holidays
// that repeat on the same day each year, but a moving holiday has to be pinned
// to the year it falls in — otherwise 2029's Idd would greet guests in 2026.
const isoDay = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

// Gregorian Easter Sunday. (Anonymous computus via Meeus/Jones/Butcher.)
function easterSunday(year) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

// Good Friday, Holy Saturday, Easter Sunday and Easter Monday, for every year
// up to 2045 — far enough that the hotel's children will be running it.
const EASTER_UNTIL = 2045

function easterDays(until = EASTER_UNTIL) {
  const days = []
  for (let year = 2026; year <= until; year++) {
    const sunday = easterSunday(year)
    for (let offset = -2; offset <= 1; offset++) {
      days.push(isoDay(new Date(year, sunday.getMonth(), sunday.getDate() + offset)))
    }
  }
  return days
}

// Idd in Kenya is announced by the Chief Kadhi once the moon is sighted, so no
// arithmetic can be exact. These are the astronomical estimates through 2030,
// each given a three-day window (the day before to the day after) so the
// greeting lands with the celebrations rather than beside them. The lunar year
// is eleven days shorter than ours, so the date walks backwards each year: from
// 2031 the Studio should carry the year's Idd with the date the mosque
// announces — and it can correct any of these earlier ones in a minute.
const IDD_ESTIMATES = [
  '2026-03-20', '2027-03-10', '2028-02-27', '2029-02-15', '2030-02-05', // Idd-ul-Fitr
  '2026-05-27', '2027-05-17', '2028-05-05', '2029-04-24', '2030-04-14', // Idd-ul-Adha
]

// Diwali is gazetted in Kenya too, and it moves with the Hindu lunisolar
// calendar (Kartika Amavasya) rather than the Islamic one. Published dates
// through 2030; the same caveat as Idd applies — Kenya's gazette can differ by a
// day, hence the window, and from 2031 the Studio should carry the year's date.
// The hotel in Busia does not see a Diwali crowd the way Mombasa or Nairobi
// does, so this is a greeting and an open door, not a campaign.
const DIWALI_ESTIMATES = ['2026-11-08', '2027-10-29', '2028-10-17', '2029-11-05', '2030-10-26']

// A list of real days, each widened by `spread` days either side. Both moon
// holidays above are observations rather than arithmetic, so the greeting
// should arrive with the celebration even when the estimate is a day out.
function around(list, spread = 1) {
  const days = []
  for (const iso of list) {
    const [year, month, day] = iso.split('-').map(Number)
    for (let offset = -spread; offset <= spread; offset++) {
      days.push(isoDay(new Date(year, month - 1, day + offset)))
    }
  }
  return days
}

const iddDays = () => around(IDD_ESTIMATES)
const diwaliDays = () => around(DIWALI_ESTIMATES)

// The year, in the order resolveSeason() searches it — the first match wins, so
// the two that can collide come first. Jamhuri Day sits inside Christmas's own
// December window; Idd is second because the lunar calendar can land it on
// Valentine's, Women's Day, Easter or Labour Day. Everything else is disjoint,
// so it simply runs from February to December. The whole calendar is listed at
// the top of this file.
//
// Every one of these repeats, forever: "Happy Madaraka Day" is as true in 2031
// as it is today. What must not repeat is artwork — a poster quoting this
// year's menu, a photo of last year's party — so a picture carries `until` and
// stillShowing() (below) retires it while the greeting carries on. A Studio
// holiday with the same name replaces its entry here outright.
//
// A phase is one of three shapes:
//   { from, to }        a span of days (wraps New Year when `to` is earlier)
//   { dates: [...] }    the exact days, 2026-04-03 style, for holidays that
//                       move (Easter, Idd, Diwali) — pinned to their year
//                       on purpose, or 2029's Idd would greet guests in 2026
//   { rule: {...} }     the nth weekday of a month (Mother's and Father's Day)
export const SEASONS = [
  // 12 December. The posters live in public/images/holidays/ and are named in
  // SEASON_COPY below; the Studio can replace the whole entry any time by
  // adding a "Jamhuri Day" holiday — that document is listed first, so it wins
  // the day and this one is never reached.
  {
    name: 'jamhuri',
    theme: 'kenya',
    label: 'Jamhuri Day',
    features: { snow: false, themeName: 'Jamhuri Day greeting' },
    phases: [{ id: 'jamhuri', from: '12-11', to: '12-13' }],
  },
  // Idd-ul-Fitr and Idd-ul-Adha, on a three-day window each (see IDD_ESTIMATES).
  // Second in the list because the lunar calendar walks backwards eleven days a
  // year: every few years an Idd lands on Valentine's, Women's Day, Easter or
  // Labour Day, and a religious festival is the bigger occasion of the two.
  {
    name: 'eid',
    theme: 'eid',
    label: 'Idd',
    features: { snow: false, themeName: 'Idd greeting' },
    phases: [{ id: 'eid', dates: iddDays() }],
  },
  // Good Friday to Easter Monday, computed rather than typed in (see above).
  {
    name: 'easter',
    theme: 'easter',
    label: 'Easter',
    features: { snow: false, themeName: 'Easter greeting' },
    phases: [{ id: 'easter', dates: easterDays() }],
  },
  // 14 February, with the run-up.
  {
    name: 'valentine',
    theme: 'valentine',
    label: 'Valentine’s Day',
    features: { snow: false, themeName: 'Valentine’s greetings' },
    phases: [{ id: 'valentine', from: '02-12', to: '02-14' }],
  },
  // 8 March, with the day before. It can never collide with Easter: the earliest
  // Easter Sunday is 22 March, so the Good Friday before it is 20 March at the
  // soonest. Gold rather than rose, because Mother's Day already owns the pink.
  {
    name: 'womensday',
    theme: 'sparkle',
    label: 'International Women’s Day',
    features: { snow: false, themeName: 'Women’s Day greeting' },
    phases: [{ id: 'womensday', from: '03-07', to: '03-08' }],
  },
  // 1 May, with the evening before.
  {
    name: 'labour',
    theme: 'kenya',
    label: 'Labour Day',
    features: { snow: false, themeName: 'Labour Day greeting' },
    phases: [{ id: 'labour', from: '04-30', to: '05-01' }],
  },
  // Second Sunday of May.
  {
    name: 'mothersday',
    theme: 'mothersday',
    label: 'Mother’s Day',
    features: { snow: false, themeName: 'Mother’s Day greeting' },
    phases: [{ id: 'mothersday', rule: { month: 5, weekday: 0, nth: 2 } }],
  },
  // 1 June, with Madaraka Eve.
  {
    name: 'madaraka',
    theme: 'kenya',
    label: 'Madaraka Day',
    features: { snow: false, themeName: 'Madaraka Day greeting' },
    phases: [{ id: 'madaraka', from: '05-31', to: '06-01' }],
  },
  // Third Sunday of June.
  {
    name: 'fathersday',
    theme: 'sparkle',
    label: 'Father’s Day',
    features: { snow: false, themeName: 'Father’s Day greeting' },
    phases: [{ id: 'fathersday', rule: { month: 6, weekday: 0, nth: 3 } }],
  },
  // 10 October. Mazingira Day (formerly Moi Day) is a public holiday since 2020
  // and the quietest of the national days, so it gets a greeting and an open
  // door rather than a campaign — and a leaf instead of the flag.
  {
    name: 'mazingira',
    theme: 'kenya',
    label: 'Mazingira Day',
    features: { snow: false, themeName: 'Mazingira Day greeting' },
    phases: [{ id: 'mazingira', from: '10-09', to: '10-10' }],
  },
  // 20 October, and the day before it so the greeting is up for the long
  // weekend rather than only on the day.
  {
    name: 'mashujaa',
    theme: 'kenya',
    label: 'Mashujaa Day',
    features: { snow: false, themeName: 'Mashujaa Day greeting' },
    phases: [{ id: 'mashujaa', from: '10-19', to: '10-20' }],
  },
  // Diwali, on a three-day window (see DIWALI_ESTIMATES). Gold suits a festival
  // of lights better than the flag does.
  {
    name: 'diwali',
    theme: 'sparkle',
    label: 'Diwali',
    features: { snow: false, themeName: 'Diwali greeting' },
    phases: [{ id: 'diwali', dates: diwaliDays() }],
  },
  // The whole of December, with Christmas at the heart of it and the New Year
  // on the far side. The first season here to carry artwork (src/season-art/).
  //
  // Five greetings, because the last week of December is three different days
  // and one wish ("Happy New Year") is wrong for two of them: Boxing Day, New
  // Year's Eve, then the New Year itself. `newyearseve` has to come before
  // `newyear` — 30 and 31 December match both, and the first match wins.
  {
    name: 'christmas',
    theme: 'christmas',
    label: 'Christmas',
    // What the season switches on besides the announcement bar.
    features: { snow: true, themeName: 'festive theme' },
    phases: [
      { id: 'greeting',    from: '12-01', to: '12-23' },
      { id: 'christmas',   from: '12-24', to: '12-25' },
      { id: 'boxing',      from: '12-26', to: '12-26' },
      { id: 'newyearseve', from: '12-30', to: '12-31' },
      { id: 'newyear',     from: '12-27', to: '01-05' },
    ],
  },
]

// Tokens: {next} is the year a season that began in December leads into
// (Dec 2026 and Jan 2027 -> 2027).
// Per phase:  text/short/cta = the announcement bar,  hero = the line above the
// homepage headline,  festive = the dedicated section under the hero.
// The wording is greetings and an invitation to book. It deliberately promises
// no price, discount or menu: add those here only once the hotel has set them.
export const SEASON_COPY = {
  // Jamhuri Day, from the two posters the hotel sent for the day. The wording
  // mirrors the posters instead of pricing anything: they carry the prices, and
  // a price typed into this file would outlive them.
  jamhuri: {
    jamhuri: {
      icon: 'flag',
      text: 'Happy Jamhuri Day from Hotel Itoya, Busia. Join us for great food, refreshing drinks and a comfortable stay.',
      short: 'Happy Jamhuri Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Jamhuri Day',
      festive: {
        eyebrow: 'Jamhuri Day · 12 December',
        title: 'Celebrate Jamhuri Day with us',
        body: 'Mark Kenya’s national day at Hotel Itoya: great food, refreshing drinks and a comfortable stay, with the whole family welcome.',
        // Shown beside the invitation, and swiped through on a phone. Local
        // paths, not Sanity CDN ones, because these are site images; each also
        // has 640w and 960w variants from `npm run images`.
        //
        // `until` is the day the artwork stops: these two quote 2026's menu, so
        // next December the greeting comes back without them (stillShowing()
        // below) and the section falls back to the hotel photo. The greeting
        // itself never expires.
        posters: [
          {
            src: '/images/holidays/jamhuri-day-celebrations.webp',
            alt: 'Jamhuri Day poster from Hotel Itoya: the Kenyan flag, with great food, refreshing drinks and a comfortable stay',
            until: '2026-12-13',
          },
          {
            src: '/images/holidays/jamhuri-day-mapema.webp',
            alt: 'Jamhuri Day poster from Hotel Itoya: grilled fish with accompaniment and a full chicken with accompaniment, and accommodation available too',
            until: '2026-12-13',
          },
        ],
      },
    },
  },
  // Mazingira Day (10 October).
  mazingira: {
    mazingira: {
      icon: 'leaf',
      text: 'Happy Mazingira Day from Hotel Itoya. One country, one home: let us look after it together.',
      short: 'Happy Mazingira Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Mazingira Day',
      festive: {
        eyebrow: 'Mazingira Day · 10 October',
        title: 'Mazingira Day in Busia',
        body: 'A day for the trees, the rivers and the towns we share. Spend it with family, travel gently, and enjoy the country we are lucky to live in.',
      },
    },
  },
  // Mashujaa Day (20 October).
  mashujaa: {
    mashujaa: {
      icon: 'shield',
      text: 'Happy Mashujaa Day from Hotel Itoya. Today we honour the heroes of our country.',
      short: 'Happy Mashujaa Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Mashujaa Day',
      festive: {
        eyebrow: 'Mashujaa Day · 20 October',
        title: 'Honouring our heroes',
        body: 'We celebrate the people who keep this country going: our parents, our teachers, our farmers, and the neighbours who always show up.',
      },
    },
  },
  // Madaraka Day (1 June).
  madaraka: {
    madaraka: {
      icon: 'flag',
      text: 'Happy Madaraka Day from Hotel Itoya, Busia. Join us for food, drinks and a comfortable stay this long weekend.',
      short: 'Happy Madaraka Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Madaraka Day',
      festive: {
        eyebrow: 'Madaraka Day · 1 June',
        title: 'Madaraka Day in Busia',
        body: 'A national day, a long table and a warm welcome. Spend it with us: a meal at the restaurant, a room for the visitors and space for the family.',
      },
    },
  },
  // Labour Day (1 May).
  labour: {
    labour: {
      icon: 'hat',
      text: 'Happy Labour Day from Hotel Itoya. You have earned the rest: a good meal, a cold drink and a comfortable bed.',
      short: 'Happy Labour Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Labour Day',
      festive: {
        eyebrow: 'Labour Day · 1 May',
        title: 'You have earned the rest',
        body: 'Take the day slowly. Bring the family for a proper meal, and give the visitors a room for the night.',
      },
    },
  },
  // Easter, Good Friday to Easter Monday. The dates are worked out above.
  easter: {
    easter: {
      icon: 'egg',
      text: 'Happy Easter from Hotel Itoya, Busia. Our restaurant and rooms are open all weekend.',
      short: 'Happy Easter from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Easter',
      festive: {
        eyebrow: 'Easter Weekend',
        title: 'A restful Easter in Busia',
        body: 'Gather the family for the long weekend: lunch at the restaurant, rooms for the visitors, and space for the children to play.',
      },
    },
  },
  // Idd-ul-Fitr and Idd-ul-Adha, on the three-day windows set above.
  eid: {
    eid: {
      icon: 'moon',
      text: 'Idd Mubarak from Hotel Itoya, Busia. A warm welcome to family and friends celebrating with us.',
      short: 'Idd Mubarak from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Idd Mubarak',
      festive: {
        eyebrow: 'Idd at Hotel Itoya',
        title: 'Idd Mubarak from all of us',
        body: 'May the day bring peace and good company. Our doors are open to family and friends celebrating in Busia.',
      },
    },
  },
  // Valentine's Day (14 February).
  valentine: {
    valentine: {
      icon: 'heart',
      text: 'Happy Valentine’s Day from Hotel Itoya. Bring someone special for a meal, a drink or a night away in Busia.',
      short: 'Happy Valentine’s Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Valentine’s Day',
      festive: {
        eyebrow: 'Valentine’s Day · 14 February',
        title: 'Bring someone special to Itoya',
        body: 'A quiet table, a good meal and a comfortable room. Tell our team who you are celebrating with and we will look after the rest.',
      },
    },
  },
  // International Women's Day (8 March). Gold rather than rose: Mother's Day is
  // the pink one, and the two are nine weeks apart.
  womensday: {
    womensday: {
      icon: 'flower',
      text: 'Happy International Women’s Day from Hotel Itoya. To the mothers, sisters, teachers and colleagues who hold everything together.',
      short: 'Happy Women’s Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Women’s Day',
      festive: {
        eyebrow: 'International Women’s Day · 8 March',
        title: 'For the women who do it all',
        body: 'Bring her for lunch, or book the room and let her sleep in. Tell our team who you are celebrating and we will look after the rest.',
      },
    },
  },
  // Mother's Day, second Sunday of May (worked out by resolveSeason()'s rule).
  mothersday: {
    mothersday: {
      icon: 'flower',
      text: 'Happy Mother’s Day from Hotel Itoya. Treat her to a meal, or a night off, in Busia.',
      short: 'Happy Mother’s Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Mother’s Day',
      festive: {
        eyebrow: 'Mother’s Day',
        title: 'For the one who does it all',
        body: 'A table set for her, a meal she did not have to cook, and a room for the night. Tell us who you are celebrating with.',
      },
    },
  },
  // Father's Day, third Sunday of June.
  fathersday: {
    fathersday: {
      icon: 'star',
      text: 'Happy Father’s Day from Hotel Itoya. A good meal and a cold drink, on his day.',
      short: 'Happy Father’s Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Father’s Day',
      festive: {
        eyebrow: 'Father’s Day',
        title: 'Sit him down for a good meal',
        body: 'He has been carrying the family all year. Bring him to the restaurant, and let our team do the cooking for once.',
      },
    },
  },
  // Diwali, on the three-day window set above.
  diwali: {
    diwali: {
      icon: 'star',
      text: 'Happy Diwali from Hotel Itoya, Busia. Warm wishes to everyone celebrating the festival of lights.',
      short: 'Happy Diwali from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Diwali',
      festive: {
        eyebrow: 'Diwali · the festival of lights',
        title: 'Happy Diwali from all of us',
        body: 'May the year ahead be a bright one. Our doors are open to family and friends celebrating in Busia, and the restaurant is ready when you are.',
      },
    },
  },
  christmas: {
    greeting: {
      // A sparkle rather than a tree: at 14px a tree reads as a warning sign.
      icon: 'sparkles',
      text: 'Season’s greetings from Hotel Itoya. Spend the festive season with us in Busia.',
      short: 'Season’s greetings from Hotel Itoya',
      cta: { label: 'Book a festive stay' },
      hero: 'Season’s Greetings',
      festive: {
        eyebrow: 'The Festive Season',
        title: 'Celebrate Christmas in Busia',
        body: 'Gather your family, friends or team at Hotel Itoya this season. Stay with us, share a meal, or host your year-end celebration under one roof.',
      },
    },
    christmas: {
      icon: 'gift',
      text: 'Merry Christmas from all of us at Hotel Itoya, Busia.',
      short: 'Merry Christmas from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Merry Christmas',
      festive: {
        eyebrow: 'Christmas at Hotel Itoya',
        title: 'Merry Christmas from all of us',
        body: 'Wishing you and your loved ones a joyful Christmas. Our team is here to host your stay, your meals and your celebrations.',
      },
    },
    // 26 December. The day after is its own occasion in Kenya — the visitors are
    // still there, and nobody wants to cook.
    boxing: {
      icon: 'gift',
      text: 'Happy Boxing Day from Hotel Itoya, Busia. A good meal and a comfortable bed to round off the celebrations.',
      short: 'Happy Boxing Day from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy Boxing Day',
      festive: {
        eyebrow: 'Boxing Day · 26 December',
        title: 'Boxing Day at Hotel Itoya',
        body: 'The family is still with you and the kitchen has done its work. Bring everyone to the restaurant and keep the celebration going one more day.',
      },
    },
    // 31 December. Said before the year turns, so the greeting is about the
    // evening rather than the year that has not started yet.
    newyearseve: {
      icon: 'party',
      text: 'New Year’s Eve at Hotel Itoya, Busia. See the year out with us: a table, a cold drink and a room for the night.',
      short: 'New Year’s Eve at Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'New Year’s Eve',
      festive: {
        eyebrow: 'New Year’s Eve · 31 December',
        title: 'See the year out with us',
        body: 'One last meal together before the year turns. Book a table for the evening, or a room so nobody has to drive home.',
      },
    },
    newyear: {
      icon: 'party',
      text: 'Happy New Year {next} from Hotel Itoya. We look forward to hosting you.',
      short: 'Happy New Year from Hotel Itoya',
      cta: { label: 'Book your stay' },
      hero: 'Happy New Year {next}',
      festive: {
        eyebrow: 'A New Year Begins',
        title: 'Welcome in {next} with us',
        body: 'Start the year in comfort. Book your stay, or plan your first gathering of {next} with the Hotel Itoya team.',
      },
    },
  },
}

/**
 * Works out which season (if any) applies. Pure and self-contained on purpose:
 * vite.config.js inlines this function's source into /season-boot.js so it runs
 * before first paint, which means it must not reference anything outside itself
 * (and is written in plain ES5 for the same reason).
 *
 * @param seasons  the SEASONS array (built-in plus any holidays from the Studio)
 * @param now      a Date
 * @param preview  "off", "<season>" or "<season>:<phase>", or a falsy value
 * @returns {{ name, phase, year, key, theme } | null}  `year` is the year the season began
 *
 * A phase is a span of days (`from`/`to`, wrapping over New Year), a list of
 * days (`dates`, for holidays that move — Easter and Idd) or a weekday rule
 * (`rule`, for the second Sunday of May). Every shape is plain data, because
 * the moving dates are worked out when the module loads, not here.
 *
 * A season may still carry `years` (e.g. [2026]) when what it says only holds
 * for those years — a one-off anniversary, say. The date lookup respects it;
 * the preview ignores it, so a one-year season can still be looked at once it
 * has passed.
 */
export function resolveSeason(seasons, now, preview) {
  var mmdd = function (text) {
    var parts = text.split('-')
    return Number(parts[0]) * 100 + Number(parts[1])
  }
  // The day a `rule` lands on, as MMDD: the second Sunday of May, the third
  // Sunday of June, or (nth -1) the last Friday of a month.
  var ruleDay = function (rule, year) {
    if (rule.nth > 0) {
      var first = new Date(year, rule.month - 1, 1).getDay()
      return rule.month * 100 + (rule.weekday - first + 7) % 7 + 1 + (rule.nth - 1) * 7
    }
    var last = new Date(year, rule.month, 0).getDate()
    var back = (new Date(year, rule.month - 1, last).getDay() - rule.weekday + 7) % 7
    return rule.month * 100 + last - back - (Math.abs(rule.nth) - 1) * 7
  }
  var inPhase = function (phase, value, year) {
    if (phase.dates) {
      // A real day (2029-02-15), so a moving holiday lands in its own year only.
      var day = year * 10000 + value
      for (var d = 0; d < phase.dates.length; d++) {
        var parts = phase.dates[d].split('-')
        if (Number(parts[0]) * 10000 + Number(parts[1]) * 100 + Number(parts[2]) === day) return true
      }
      return false
    }
    if (phase.rule) return ruleDay(phase.rule, year) === value
    if (!phase.from) return false
    var from = mmdd(phase.from)
    var to = mmdd(phase.to || phase.from)
    return from <= to ? value >= from && value <= to : value >= from || value <= to
  }
  var result = function (season, phase, year) {
    return {
      name: season.name,
      phase: phase.id,
      year: year,
      key: season.name + '-' + year,
      theme: season.theme || season.name,
    }
  }

  var parts = preview ? String(preview).split(':') : []
  if (parts[0] === 'off') return null

  var value = (now.getMonth() + 1) * 100 + now.getDate()
  var thisYear = now.getFullYear()

  if (parts[0]) {
    for (var i = 0; i < seasons.length; i++) {
      if (seasons[i].name !== parts[0]) continue
      var chosen = seasons[i].phases[0]
      for (var j = 0; j < seasons[i].phases.length; j++) {
        if (seasons[i].phases[j].id === parts[1]) chosen = seasons[i].phases[j]
      }
      return result(seasons[i], chosen, now.getMonth() < 6 ? thisYear - 1 : thisYear)
    }
  }

  for (var s = 0; s < seasons.length; s++) {
    var season = seasons[s]
    var start = season.phases[0]
    for (var p = 0; p < season.phases.length; p++) {
      var phase = season.phases[p]
      if (!inPhase(phase, value, thisYear)) continue
      // A phase that wraps New Year (27 December to 5 January) belongs to the
      // year before, which is what `key` and {next} are worked out from.
      var year = start.from && phase.from && value < mmdd(start.from) ? thisYear - 1 : thisYear
      if (season.years && season.years.indexOf(year) === -1) continue
      return result(season, phase, year)
    }
  }
  return null
}

/**
 * The artwork still worth showing on `now`.
 *
 * Everything else about a season repeats every year — "Happy Madaraka Day" is
 * as true in 2031 as it is today — but a poster or a photo is a picture of one
 * particular year: last year's menu, last year's party. Such a picture carries
 * `until: '2026-12-13'` (the last day it may appear) and this drops it from
 * that day on, leaving the greeting, the strip and the invitation in place.
 * Artwork with no `until` is timeless and always shown.
 */
export function stillShowing(list, now = new Date()) {
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  return (Array.isArray(list) ? list : [])
    .filter((picture) => picture && picture.src)
    .filter((picture) => !picture.until || picture.until >= today)
}
