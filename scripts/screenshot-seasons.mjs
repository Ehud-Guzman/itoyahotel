// Screenshots the artwork previews in season-previews/ so the drawings can be
// looked at without opening a browser by hand.
//
//   node scripts/screenshot-seasons.mjs            parts + cards, every theme
//   node scripts/screenshot-seasons.mjs parts eid  just one page, one theme
//
// The preview pages read the real src/season.css and src/season-art.css from
// disk (no dev server), so what lands in the PNG is what the site renders.
import { chromium } from 'playwright'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const previews = path.join(root, '..', 'season-previews')
const THEMES = ['christmas', 'kenya', 'valentine', 'eid', 'easter', 'mothersday', 'sparkle']

const [kind = 'all', onlyTheme] = process.argv.slice(2)
const themes = onlyTheme ? THEMES.filter((t) => t === onlyTheme) : THEMES
if (!themes.length) {
  console.error(`unknown theme "${onlyTheme}" — one of ${THEMES.join(', ')}`)
  process.exit(1)
}

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1060, height: 900 } })

// One at a time: the preview pages decode a few hundred inline SVGs as they
// paint, and two of those at once starves the compositor.
const shoot = async (file, selector, query, name) => {
  const url = pathToFileURL(path.join(previews, file)).href + (query ? `?${query}` : '')
  await page.goto(url, { waitUntil: 'load' })
  // Long enough for the background images to decode and the greeting's 1.2s
  // fade-in to finish — a screenshot taken at 120ms catches the line half-faded.
  await page.waitForTimeout(1600)
  await (selector ? page.locator(selector) : page).screenshot({
    path: path.join(previews, name),
    ...(selector ? {} : { fullPage: true }),
  })
  console.log(`  ${name}`)
}

if (kind === 'all' || kind === 'parts') {
  console.log('parts')
  for (const theme of themes) await shoot('parts.html', '#out', `theme=${theme}`, `parts-${theme}.png`)
}

if (kind === 'all' || kind === 'cards') {
  console.log('cards')
  for (const theme of themes) await shoot('art-sheet.html', '.row', `theme=${theme}`, `card-${theme}.png`)
}

// The whole contact sheet, every theme down one page.
if (kind === 'all' || kind === 'sheet') {
  console.log('sheet')
  await shoot('art-sheet.html', null, null, 'art-sheet.png')
}

await browser.close()
