import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

import { stillShowingPosters } from '../src/lib/posters.js'

// Daily posters are day-to-day artwork: a pizza special that ended yesterday
// must not show today, while a poster with no end date stays up. The filter is
// pure, so it is checked on its own (see src/lib/posters.js).

test('a poster with no end date is always shown', () => {
  const posters = [
    { src: 'pizza.webp', alt: 'Pizza Friday' },
    { src: 'notice.webp', alt: 'Lobby notice' },
  ]
  assert.equal(stillShowingPosters(posters).length, 2)
})

test('the last day still shows; the day after it is gone', () => {
  const posters = [
    { src: 'pizza.webp', alt: 'Pizza Friday', until: '2026-12-20' },
    { src: 'always.webp', alt: 'Always up' },
  ]
  assert.deepEqual(
    stillShowingPosters(posters, new Date('2026-12-20T20:00:00')).map((p) => p.src),
    ['pizza.webp', 'always.webp'],
    'a poster survives its last day',
  )
  assert.deepEqual(
    stillShowingPosters(posters, new Date('2026-12-21T08:00:00')).map((p) => p.src),
    ['always.webp'],
    'the next day it takes itself down',
  )
})

test('a poster without a picture is dropped, and no uploads is not an error', () => {
  assert.deepEqual(stillShowingPosters(undefined), [])
  assert.equal(stillShowingPosters([{ src: '' }, { alt: 'no picture' }, null]).length, 0)
})

test('the Studio offers a Daily Posters page with a multi-poster list', () => {
  const schema = fs.readFileSync(new URL('../studio/schemas/dailyPosters.js', import.meta.url), 'utf8')
  assert.match(schema, /name:\s*'dailyPosters'/, 'the document the website reads')
  assert.match(schema, /name:\s*'posters'/, 'one list, any number of posters')
  assert.match(schema, /until/, 'a poster can say when to stop showing it')

  const config = fs.readFileSync(new URL('../studio/sanity.config.js', import.meta.url), 'utf8')
  assert.match(config, /'dailyPosters'/, 'reachable from the Studio menu and never duplicated')

  const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(app, /DailyPosters/, 'the section is part of the page')
})

test('a special event can carry several photos, and the old single one still counts', () => {
  const schema = fs.readFileSync(new URL('../studio/schemas/specialEvent.js', import.meta.url), 'utf8')
  assert.match(schema, /name:\s*'images'/, 'events take a gallery now')
  assert.match(schema, /name:\s*'image'/, 'the old single photo is kept for events already saved')

  const section = fs.readFileSync(new URL('../src/components/EventsSection.jsx', import.meta.url), 'utf8')
  assert.match(section, /images\[\]\.asset->url/, 'the website asks for every photo')
  assert.match(section, /event\.images\?\.length \? event\.images/, 'the first photo is the cover')
  assert.match(section, /imgUrl\(cover, 900\)/, 'the cover is fetched whole, not pre-cropped by the CDN')
  assert.match(section, /className="mx-auto block h-auto max-h-\[70vh\] w-full object-contain md:max-h-\[560px\]"/, 'a posted flyer is shown whole, never cropped to a card shape')
  assert.ok(!section.includes('row-span-2'), 'no giant bento cell is left to magnify a low-resolution photo')
  assert.match(section, /lg:grid-cols-5/, 'the event photos are equal tiles')
})
