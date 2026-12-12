// A holiday the hotel greets guests for. One document each: Christmas, Idd,
// Easter, Madaraka Day, Diwali, an anniversary — anything with dates and a line
// of greeting. Add as many in a year as you like: the website shows a holiday
// from its start date to its end date and is exactly as it always was in
// between.
//
// A holiday repeats every year. Its dates are read as days of the year, so a
// "12 December" holiday greets guests again next December without anyone
// touching it — and the greeting, the strip and the invitation keep coming back
// while the artwork does not: set "Last day to show this" on a poster or a
// photo (below) and it retires itself while the greeting carries on.
//
// (The website also carries its own calendar — Christmas, Jamhuri, Madaraka,
// Mashujaa, Labour Day, Easter, Idd, Valentine's, Mother's and Father's Day —
// so nothing here is required for those days. A document below with the same
// web address name replaces the built-in entry outright.)
//
// What a holiday changes on the site:
//   - the strip at the top of the header (its wording, and a button to book)
//   - the greeting above the homepage headline
//   - the invitation section under the hero (unless switched off below)
//   - the greeting above the Rooms and Dining headings, and in the footer
//   - the colour of the browser address bar on a phone
//   - the package of decoration the theme brings
//   - the posters and photos in the invitation section, if any were uploaded

const ICONS = [
  { title: 'Sparkles (default)', value: 'sparkles' },
  { title: 'Star',               value: 'star' },
  { title: 'Christmas tree',     value: 'tree' },
  { title: 'Gift',               value: 'gift' },
  { title: 'Party popper',       value: 'party' },
  { title: 'Crescent moon',      value: 'moon' },
  { title: 'Flower',             value: 'flower' },
  { title: 'Heart',              value: 'heart' },
  { title: 'Cake',               value: 'cake' },
  { title: 'Flag (national day)', value: 'flag' },
  { title: 'Shield (heroes)',    value: 'shield' },
  { title: 'Leaf (Mazingira)',   value: 'leaf' },
  { title: 'Hard hat (labour)',  value: 'hat' },
  { title: 'Egg (Easter)',       value: 'egg' },
  { title: 'Baby',               value: 'baby' },
  { title: 'Gem (anniversary)',  value: 'gem' },
]

// The look of the day. Each one is a palette in src/season.css plus a ribbon
// under the header; the name in front of the dash shows in the document list.
const THEMES = [
  { title: 'Christmas - garland, baubles and snow',   value: 'christmas' },
  { title: 'Kenyan national day - flag colours',      value: 'kenya' },
  { title: 'Valentine’s - rose and hearts',           value: 'valentine' },
  { title: 'Idd - emerald and gold stars',            value: 'eid' },
  { title: 'Easter - violet and pale shell',          value: 'easter' },
  { title: 'Mother’s Day - blush and blossom',        value: 'mothersday' },
  { title: 'Celebration - gold, no artwork',          value: 'sparkle' },
  { title: 'Just a greeting - the strip only',        value: 'simple' },
]

// The days the website already dresses in the Kenyan flag. Left on "Celebration"
// they are painted gold instead, which is easy to do by accident: the strip icon
// and the decoration are two different fields.
const NATIONAL_DAYS = {
  jamhuri:   'Jamhuri Day',
  mashujaa:  'Mashujaa Day',
  madaraka:  'Madaraka Day',
  mazingira: 'Mazingira Day',
  labour:    'Labour Day',
}

const THEME_SHORT = {
  christmas: 'Christmas',
  kenya: 'Kenyan',
  valentine: 'Valentine’s',
  eid: 'Idd',
  easter: 'Easter',
  mothersday: 'Mother’s Day',
  sparkle: 'Celebration',
  simple: 'Greeting only',
}

// One image with its description, used by both picture lists below. The
// description is required: it is what blind visitors hear instead of the image.
const picture = (name, title, label) => ({
  type: 'object',
  name,
  title,
  fields: [
    {
      name: 'image', title: 'Picture', type: 'image', options: { hotspot: true },
      validation: (Rule) => Rule.required().error('Please upload a picture.'),
    },
    {
      name: 'alt', title: 'Description for screen readers', type: 'string',
      description: 'What it says or shows, e.g. "Jamhuri Day poster with the Kenyan flag". Blind visitors hear this.',
      validation: (Rule) => Rule.required().error('Please describe it — blind visitors hear this.'),
    },
    {
      name: 'until', title: 'Last day to show this picture', type: 'date',
      description: 'Optional. For artwork that belongs to one year — a poster quoting this year’s menu, photos of this year’s party. After this day the holiday still greets guests, but this picture is put away. Leave blank for a picture that stays true every year.',
    },
  ],
  preview: {
    select: { title: 'alt', until: 'until', media: 'image' },
    prepare: ({ title, until, media }) => ({
      title: title || label,
      subtitle: until ? `shown until ${until}` : undefined,
      media,
    }),
  },
})

export const holiday = {
  name:  'holiday',
  title: 'Holiday',
  type:  'document',

  fieldsets: [
    { name: 'when',   title: 'When',            options: { collapsible: false } },
    { name: 'greet',  title: 'What guests read', options: { collapsible: false } },
    { name: 'invite', title: 'Invitation section under the hero', options: { collapsible: true, collapsed: true } },
    // Left open on purpose: uploading the poster is the reason most hotels open
    // this document at all, so it must be visible without hunting for it.
    { name: 'pictures', title: 'Pictures & posters', options: { collapsible: true, collapsed: false } },
    { name: 'look',   title: 'How it looks',     options: { collapsible: true, collapsed: false } },
  ],

  fields: [
    {
      name: 'title', title: 'Holiday name', type: 'string', fieldset: 'when',
      description: 'For you and the Studio list. Example: Christmas, Eid al-Fitr, Madaraka Day',
      validation: (Rule) => Rule.required().max(60),
    },
    {
      name: 'enabled', title: 'Show this holiday on the website', type: 'boolean',
      fieldset: 'when', initialValue: true,
      description: 'Switch off to keep it here without it appearing on the site.',
    },
    {
      name: 'startDate', title: 'First day', type: 'date', fieldset: 'when',
      description: 'Guests see the greeting from this day.',
      validation: (Rule) => Rule.required(),
    },
    {
      name: 'endDate', title: 'Last day', type: 'date', fieldset: 'when',
      description: 'The greeting stops the day after this one.',
      validation: (Rule) => Rule.required().custom((value, context) => {
        const start = context.document?.startDate
        if (!value || !start) return true
        return value >= start ? true : 'The last day has to be on or after the first day.'
      }),
    },

    {
      name: 'greeting', title: 'Greeting', type: 'string', fieldset: 'greet',
      description: 'The large line above the homepage headline, and the chatbot greeting. Keep it short. Example: Merry Christmas, Eid Mubarak, Happy Madaraka Day',
      validation: (Rule) => Rule.max(60),
    },
    {
      name: 'barText', title: 'Strip message', type: 'string', fieldset: 'greet',
      description: 'The line in the strip at the top of the page. Example: Merry Christmas from all of us at Hotel Itoya, Busia.',
      validation: (Rule) => Rule.max(140),
    },
    {
      name: 'barShort', title: 'Strip message on phones', type: 'string', fieldset: 'greet',
      description: 'Optional shorter version for small screens. Leave blank to use the message above.',
      validation: (Rule) => Rule.max(70),
    },
    {
      name: 'barCta', title: 'Strip button', type: 'string', fieldset: 'greet',
      description: 'The button at the end of the strip. It opens online booking. Default: Book your stay',
      initialValue: 'Book your stay',
      validation: (Rule) => Rule.max(28),
    },
    {
      name: 'icon', title: 'Icon in the strip', type: 'string', fieldset: 'greet',
      options: { layout: 'dropdown', list: ICONS },
      initialValue: 'sparkles',
    },

    {
      name: 'festive', title: 'Invitation under the hero', type: 'object', fieldset: 'invite',
      description: 'A short section inviting guests to stay, dine or celebrate. It points at the Rooms, Dining and Events sections the site already has.',
      options: { collapsible: false },
      fields: [
        {
          name: 'show', title: 'Show the invitation section', type: 'boolean', initialValue: true,
          description: 'Switch off for a solemn day, or if the greeting should stay in the strip only. This also hides the posters and photos below.',
        },
        { name: 'eyebrow', title: 'Small line above the title', type: 'string', description: 'Example: The Festive Season' },
        { name: 'title', title: 'Title', type: 'string', description: 'Example: Celebrate Christmas in Busia' },
        { name: 'body', title: 'Text', type: 'text', rows: 3, description: 'One or two sentences. No prices or promises.' },
      ],
    },

    {
      name: 'posters', title: 'Posters', type: 'array', fieldset: 'pictures',
      description: 'Shown beside the invitation section. One is enough; add more if you have them (an English and a Swahili version, say) and guests swipe through them. Portrait designs work best. Leave empty to keep the built-in hotel photo.',
      of: [picture('holidayPoster', 'Poster', 'Poster')],
    },
    {
      name: 'photos', title: 'More photos', type: 'array', fieldset: 'pictures',
      description: 'Optional. Celebration photos shown in a row under the invitation. Each one needs a short description for blind visitors.',
      of: [picture('holidayPhoto', 'Photo', 'Photo')],
    },

    {
      name: 'theme', title: 'Decoration — the colours of the whole page', type: 'string', fieldset: 'look',
      options: { layout: 'radio', list: THEMES },
      initialValue: 'sparkle',
      description: 'This paints the page: the strip, the ribbon under the header, the greeting, the invitation. It is not the icon in the strip (that is “Icon in the strip”, further up). For Jamhuri Day, Mashujaa Day, Madaraka Day, Mazingira Day and Labour Day choose “Kenyan national day - flag colours”.',
      // Jamhuri and the other national days have their own colours on the
      // website; a document that takes one over and stays on the generic gold is
      // almost always a slip, so say so without blocking the choice.
      validation: (Rule) => Rule.custom((theme, context) => {
        const name = NATIONAL_DAYS[context.document?.slug?.current]
        if (!name || theme !== 'sparkle') return true
        return {
          message: `${name} is dressed in the Kenyan flag on the website. “Celebration” paints it gold instead — choose “Kenyan national day” if you want the flag colours.`,
          level: 'warning',
        }
      }),
    },
    {
      name: 'snow', title: 'Falling snow', type: 'boolean', fieldset: 'look',
      initialValue: true,
      description: 'Only applies when the decoration is Christmas. Guests can always switch it off themselves.',
      hidden: ({ parent }) => parent?.theme !== 'christmas',
    },
    {
      name: 'slug', title: 'Short name the website remembers', type: 'slug', fieldset: 'look',
      options: { source: 'title', maxLength: 40 },
      description: 'Press Generate and leave it as it comes. It remembers which greeting a guest switched off, and it is the name the website knows this holiday by. The only reason to change it is to take over one of the built-in greetings, where it has to match exactly (jamhuri, mashujaa, madaraka, mazingira, labour, easter, eid, diwali, valentine, womensday, mothersday, fathersday); "christmas" is not one to use, because it covers the whole December programme.',
    },
  ],

  orderings: [
    { title: 'Soonest first', name: 'startAsc', by: [{ field: 'startDate', direction: 'asc' }] },
  ],

  preview: {
    select: { title: 'title', startDate: 'startDate', endDate: 'endDate', theme: 'theme', enabled: 'enabled', media: 'posters.0.image' },
    prepare: ({ title, startDate, endDate, theme, enabled, media }) => ({
      title: title || 'Holiday',
      subtitle: [
        startDate ? `${startDate} → ${endDate || '…'}` : 'No dates yet',
        THEME_SHORT[theme] || 'Celebration',
        enabled === false ? 'hidden' : '',
      ].filter(Boolean).join(' · '),
      media,
    }),
  },
}
