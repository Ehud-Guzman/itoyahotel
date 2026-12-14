export const specialEvent = {
  name:  'specialEvent',
  title: 'Special Event',
  type:  'document',
  fields: [
    {
      name:       'title',
      title:      'Event Title',
      type:       'string',
      validation: (Rule) => Rule.required(),
    },
    {
      name:    'date',
      title:   'Event Date',
      type:    'date',
      options: { dateFormat: 'MMMM D, YYYY' },
      validation: (Rule) => Rule.required(),
    },
    {
      name:        'description',
      title:       'Event Description',
      type:        'text',
      rows:        3,
      description: 'Brief description of the event. Optional.',
    },
    {
      name:    'category',
      title:   'Event Type',
      type:    'string',
      options: {
        list: [
          { title: 'Wedding Reception',  value: 'Wedding' },
          { title: 'Corporate Event',    value: 'Corporate' },
          { title: 'Cultural Celebration', value: 'Cultural' },
          { title: 'Outside Catering',   value: 'Catering' },
          { title: 'Other',              value: 'Other' },
        ],
        layout: 'radio',
      },
    },
    {
      name:        'images',
      title:       'Event Photos & Posters',
      type:        'array',
      of:          [{ type: 'image', options: { hotspot: true } }],
      description: 'Add as many photos or posters as you like — you can drag several in at once. The first is the cover shown in the Events section; guests can open the whole set full size.',
      // At least one picture is still required, but it may live here or in the
      // old single-photo field below, so an event saved before the gallery
      // existed does not suddenly fail validation.
      validation: (Rule) => Rule.custom((images, { document }) =>
        document?.image || (Array.isArray(images) && images.length > 0)
          ? true
          : 'Add at least one photo or poster.'),
    },
    // The old single-photo field. Kept, hidden, so events saved before the
    // gallery existed still show their photo on the website until the hotel
    // moves it into the list above.
    {
      name:     'image',
      title:    'Event Photo (old single photo)',
      type:     'image',
      options:  { hotspot: true },
      hidden:   true,
      readOnly: false,
    },
    {
      name:         'active',
      title:        'Show on Website',
      type:         'boolean',
      description:  'Uncheck to hide this event without deleting it.',
      initialValue: true,
    },
  ],
  preview: {
    select: {
      title:    'title',
      subtitle: 'date',
      media:    'images.0',
      legacy:   'image',
    },
    prepare({ title, subtitle, media, legacy }) {
      const formatted = subtitle
        ? new Date(subtitle).toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' })
        : 'Date not set'
      return { title, subtitle: formatted, media: media || legacy }
    },
  },
  orderings: [
    {
      title: 'Date (upcoming first)',
      name:  'dateAsc',
      by:    [{ field: 'date', direction: 'asc' }],
    },
  ],
}
