// The posters the hotel puts up day to day: today's pizza, a weekend offer, a
// notice for guests. One page (a "singleton"), one list — drag to reorder, add
// as many as you like.
//
// Each poster can say when to stop showing it, so a Friday pizza special
// retires itself on Saturday without anyone remembering to take it down. Until
// at least one poster is added, the section is not on the website at all.
//
// A single document, like Homepage Photos, so there is no list to browse and
// one Publish covers every poster on it.

export const dailyPosters = {
  name:  'dailyPosters',
  title: 'Daily Posters',
  type:  'document',

  fields: [
    {
      name:  'posters',
      title: 'Posters',
      type:  'array',
      of: [
        {
          type:  'object',
          name:  'dailyPoster',
          title: 'Poster',
          fields: [
            {
              name:       'image',
              title:      'Poster picture',
              type:       'image',
              options:    { hotspot: true },
              validation: (Rule) => Rule.required().error('Please upload the poster.'),
            },
            {
              name:        'title',
              title:       'Title under the poster (optional)',
              type:        'string',
              description: 'A short label, e.g. "Pizza Friday" or "Weekend breakfast offer". Leave blank for a picture on its own.',
              validation:  (Rule) => Rule.max(60),
            },
            {
              name:        'alt',
              title:       'Description for screen readers',
              type:        'string',
              description: 'What the poster says, e.g. "Pizza poster — two for one every Friday". Blind visitors hear this.',
              validation:  (Rule) => Rule.required().error('Please describe the poster — blind visitors hear this.'),
            },
            {
              name:        'until',
              title:       'Last day to show this poster',
              type:        'date',
              description: 'Optional. After this day the poster puts itself away. Leave blank for a poster that stays up.',
            },
            {
              name:        'link',
              title:       'Where tapping it goes (optional)',
              type:        'url',
              description: 'A full web link, e.g. your Instagram post. Leave blank and tapping the poster opens it full size.',
              validation:  (Rule) => Rule.uri({ scheme: ['https', 'http'] }),
            },
          ],
          preview: {
            select: { title: 'title', alt: 'alt', until: 'until', media: 'image' },
            prepare: ({ title, alt, until, media }) => ({
              title: title || alt || 'Poster',
              subtitle: until ? `shown until ${until}` : undefined,
              media,
            }),
          },
        },
      ],
      description: 'Pizza specials, offers and notices. Add as many as you like and drag them into order. The website shows them all in a grid, and hides the section until there is at least one.',
    },
  ],

  preview: { prepare: () => ({ title: 'Daily Posters', subtitle: 'Pizza, offers and notices' }) },
}
