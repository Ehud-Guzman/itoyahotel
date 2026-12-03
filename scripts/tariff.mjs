// One tariff, one owner.
//
// Prices are set in the Sanity Studio and nowhere else. The website and the
// booking server both read them from Sanity at request time, so the rate table,
// the room cards, the booking form, the chatbot and the emails all quote the
// same numbers -- they cannot disagree with each other.
//
// The two copies of the default rooms (src/lib/hotelData.js for the site,
// server/lib/siteData.js for the booking server) are NOT a second price list.
// They are the outage fallback: what a guest is shown if Sanity cannot be
// reached at all. That fallback only stays honest while it matches the published
// tariff, so this script compares the two and names whatever moved:
//
//   npm run check:tariff     compare the live Studio data with the fallback
//   npm run tariff:sync      copy the live Studio data into both fallback files
//
// `check:tariff` exits 1 when the fallback would quote a different price during
// an outage, so it can gate a release. Run it after the hotel changes a rate.
//
// Runtime rules, identical in both copies (mergeRooms / normalizeRooms):
//   a number -> that is the price
//   0        -> the plan is not offered (leave the box blank to keep a rate)
//   blank    -> the built-in rate is used
//   no doc   -> the built-in room is used
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { DEFAULT_ROOMS } from '../src/lib/hotelData.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CLIENT = path.join(ROOT, 'src', 'lib', 'hotelData.js')
const SERVER = path.join(ROOT, 'server', 'lib', 'siteData.js')

// Which Studio box feeds which rate. The titles are the ones printed above the
// boxes in the Studio, so a report can be read straight off the screen.
const FIELDS = [
  { field: 'pricePerNight',       residency: 'local', plan: 'bb', unit: 'KES', title: 'Bed & Breakfast: Kenyan residents (KES)', required: true },
  { field: 'halfBoardPrice',      residency: 'local', plan: 'hb', unit: 'KES', title: 'Half Board: Kenyan residents (KES)' },
  { field: 'fullBoardPrice',      residency: 'local', plan: 'fb', unit: 'KES', title: 'Full Board: Kenyan residents (KES)' },
  { field: 'intlBedAndBreakfast', residency: 'intl',  plan: 'bb', unit: 'USD', title: 'Bed & Breakfast: international (USD)' },
  { field: 'intlHalfBoard',       residency: 'intl',  plan: 'hb', unit: 'USD', title: 'Half Board: international (USD)' },
  { field: 'intlFullBoard',       residency: 'intl',  plan: 'fb', unit: 'USD', title: 'Full Board: international (USD)' },
]

const PROJECT = process.env.SANITY_PROJECT_ID || 'okmatxt0'
const DATASET = process.env.SANITY_DATASET || 'production'

const QUERY = `*[_type == "room" && defined(roomType)]{
  roomType, title, pricePerNight, halfBoardPrice, fullBoardPrice,
  intlBedAndBreakfast, intlHalfBoard, intlFullBoard
}`

/** The room documents exactly as the site and the booking server read them. */
export async function readStudio({ host } = {}) {
  const base = host || process.env.SANITY_API_HOST || `https://${PROJECT}.api.sanity.io`
  const url = `${base}/v2024-06-01/data/query/${DATASET}?${new URLSearchParams({ query: QUERY })}`
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) })
  if (!res.ok) throw new Error(`Sanity responded ${res.status} — is the "${DATASET}" dataset public?`)
  const body = await res.json()
  return Array.isArray(body.result) ? body.result : []
}

const say = (v, unit) =>
  v === 'off' ? 'not offered' : v === 'blank' ? '(blank)' : v == null ? 'not offered' : `${unit} ${Number(v).toLocaleString('en-US')}`


/**
 * Compare the Studio's rooms with the built-in fallback.
 *
 * severity 'drift' — a guest can be quoted two different prices: the two sides
 *   disagree, or one sells a plan the other does not.
 * severity 'note'  — nothing conflicts today (a blank box falls back, by design)
 *   but the fallback is carrying a rate the Studio does not state.
 */
export function diffTariff(studioRooms, defaults = DEFAULT_ROOMS) {
  const findings = []
  const docs = new Map()
  for (const doc of Array.isArray(studioRooms) ? studioRooms : []) {
    if (!doc || typeof doc.roomType !== 'string') continue
    if (!docs.has(doc.roomType)) docs.set(doc.roomType, doc)
  }
  const known = new Set(defaults.map((r) => r.id))

  for (const room of defaults) {
    const doc = docs.get(room.id)
    if (!doc) {
      findings.push({
        roomId: room.id, room: room.label, title: 'the room document', unit: 'KES',
        studio: 'no document', fallback: say(room.rates.local.bb, 'KES'), severity: 'note',
        why: 'the site is showing the built-in room; publish the document so the Studio owns it',
      })
      continue
    }
    for (const f of FIELDS) {
      const fallback = room.rates[f.residency][f.plan] ?? null
      const raw = doc[f.field]
      const studio = raw === 0 ? 'off' : Number.isFinite(raw) ? raw : 'blank'
      const row = {
        roomId: room.id, room: doc.title || room.label, field: f.field, title: f.title, unit: f.unit,
        studio: say(studio, f.unit), fallback: say(fallback, f.unit),
      }

      if (studio === 'blank') {
        findings.push({ ...row, severity: 'note',
          why: f.required ? 'Bed & Breakfast is required — fill it in' : `blank keeps the built-in ${say(fallback, f.unit)}` })
      } else if (studio === 'off' && fallback != null) {
        findings.push({ ...row, severity: 'drift', why: 'the Studio stops selling this plan, but the fallback still quotes a price' })
      } else if (studio !== 'off' && fallback == null) {
        findings.push({ ...row, severity: 'drift', why: 'the Studio sells this plan, but the fallback drops it during an outage' })
      } else if (studio !== 'off' && studio !== fallback) {
        findings.push({ ...row, severity: 'drift', why: 'the Studio and the fallback quote different prices' })
      }
    }
  }

  for (const [id, doc] of docs) {
    if (!known.has(id)) {
      findings.push({
        roomId: id, room: doc.title || id, title: 'an unknown room type', unit: '',
        studio: id, fallback: 'no such room', severity: 'note',
        why: 'the site has no room type by that name, so this document is ignored',
      })
    }
  }
  return findings
}

/** The findings as a printable report: the Studio column first, as the guest sees it. */
export function formatReport(findings, { label = 'studio' } = {}) {
  if (!findings.length) {
    return `Tariff in sync: the ${label} data matches the built-in fallback for all ${DEFAULT_ROOMS.length} rooms,` +
      ' so an outage cannot quote a different price.'
  }
  const rows = findings.map((f) => [f.room, f.title, f.studio, f.fallback, f.severity.toUpperCase(), f.why])
  const head = ['Room', 'Studio box', `In the ${label}`, 'In the code', 'Kind', 'What it means']
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)))
  const line = (cells) => cells.map((c, i) => String(c).padEnd(widths[i])).join('  ').trimEnd()
  return [line(head), line(widths.map((w) => '-'.repeat(w))), ...rows.map(line)].join('\n')
}

// ---- copying the Studio into the fallback ----
// `npm run tariff:sync` rewrites the six numbers on each room's line in both
// files and touches nothing else (comments, labels, order, spacing of the line
// prefixes stay byte-identical). Each file is re-read and re-parsed afterwards:
// if what came back is not exactly the Studio's tariff, the file is restored and
// the sync fails, so a bad edit can never reach a deploy.

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// A rate is a number, or the word null for "not offered" — the group must accept
// both, because a patched line is re-read to verify itself.
const N = String.raw`(?:\d+(?:\.\d+)?|null)`
const GROUP = String.raw`\{ bb: ${N},\s+hb: ${N},\s+fb: ${N} \}`

// A null rate means "not offered": 0 would be read as a free plan by rateFor().
// Two spaces after each comma matches how these tables are already written, so
// re-writing a rate that has not changed leaves the line byte-identical.
const format = (rates) =>
  `{ bb: ${rates.bb},  hb: ${rates.hb ?? 'null'},  fb: ${rates.fb ?? 'null'} }`

// The two files write the same room differently — a list entry on the site,
// an object key on the server — so the shape is read from the text itself.
const anchorFor = (text, roomId) => {
  const id = escape(roomId)
  const list = new RegExp(String.raw`(room\('${id}',[^\n]*?)${GROUP}(,\s*)${GROUP}`)
  if (list.test(text)) return list
  return new RegExp(String.raw`(\n[ \t]*'${id}':[ \t]*room\([^\n]*?)${GROUP}(,\s*)${GROUP}`)
}

const toNum = (v) => (v === 'null' ? null : Number(v))

/** The six numbers currently written on that room's line, or null if it cannot be found. */
export function readRates(text, roomId) {
  const match = text.match(anchorFor(text, roomId))
  if (!match) return null
  const groups = [...match[0].matchAll(/bb: (\d+(?:\.\d+)?|null),\s+hb: (\d+(?:\.\d+)?|null),\s+fb: (\d+(?:\.\d+)?|null)/g)]
    .map((m) => ({ bb: toNum(m[1]), hb: toNum(m[2]), fb: toNum(m[3]) }))
  return groups.length === 2 ? { local: groups[0], intl: groups[1] } : null
}

/**
 * Rewrite one room's rates in one file. Returns the new text.
 *
 * A room whose numbers already match is returned untouched, so the hand-aligned
 * columns in these tables survive every sync that does not change that room.
 * Throws rather than guess if the line is missing or the result does not verify.
 */
export function patchRoom(text, roomId, local, intl) {
  const current = readRates(text, roomId)
  if (!current) throw new Error(`no room('${roomId}', …) line found`)
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  if (same(current.local, local) && same(current.intl, intl)) return text

  const anchor = anchorFor(text, roomId)
  const next = text.replace(anchor, (_all, prefix, sep) => `${prefix}${format(local)}${sep}${format(intl)}`)
  const got = readRates(next, roomId)
  if (!got || !same(got.local, local) || !same(got.intl, intl)) {
    throw new Error(`rewrite of ${roomId} did not verify — nothing was saved`)
  }
  return next
}
/** The Studio's six rates for one room, plus a list of the boxes that are empty. */
function ratesFrom(doc, roomId) {
  if (!doc) return { roomId, rates: null, empty: ['(the whole room document is missing)'] }
  const empty = []
  const pick = (residency, plan) => {
    const f = FIELDS.find((x) => x.residency === residency && x.plan === plan)
    const raw = doc[f.field]
    if (raw === 0) return null              // the Studio stops selling this plan
    if (Number.isFinite(raw)) return raw
    empty.push(f.title)                     // blank: nothing safe to copy
    return undefined
  }
  const rates = {
    local: { bb: pick('local', 'bb'), hb: pick('local', 'hb'), fb: pick('local', 'fb') },
    intl: { bb: pick('intl', 'bb'), hb: pick('intl', 'hb'), fb: pick('intl', 'fb') },
  }
  return { roomId, rates, empty }
}




/**
 * Copy the Studio's tariff into both fallback files. All-or-nothing: every room
 * must state all six rates (0 = not offered) before anything is written.
 */
export function syncFallback(studioRooms, { files = [CLIENT, SERVER], refreshSeed = true } = {}) {
  const docs = new Map()
  for (const doc of Array.isArray(studioRooms) ? studioRooms : []) {
    if (doc && typeof doc.roomType === 'string' && !docs.has(doc.roomType)) docs.set(doc.roomType, doc)
  }

  const plans = DEFAULT_ROOMS.map((room) => ratesFrom(docs.get(room.id), room.id))
  const missing = plans.flatMap((p) => p.empty.map((box) => `${p.roomId}: ${box}`))
  if (missing.length) {
    throw new Error(
      'the Studio tariff is incomplete, so there is nothing safe to copy. Fill these boxes first\n' +
      ' (enter 0 if the plan is not offered):\n  ' + missing.join('\n  '),
    )
  }

  const originals = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]))
  const next = new Map(originals)
  try {
    for (const file of files) {
      for (const plan of plans) {
        next.set(file, patchRoom(next.get(file), plan.roomId, plan.rates.local, plan.rates.intl))
      }
    }
  } catch (err) {
    for (const [file, text] of originals) fs.writeFileSync(file, text)   // put everything back
    throw err
  }

  const changed = files.filter((f) => next.get(f) !== originals.get(f))
  for (const file of changed) fs.writeFileSync(file, next.get(file))
  // seed.ndjson is generated from these same numbers; keep it in step so the
  // "seed matches the code" test does not fail on the next run.
  if (changed.length && refreshSeed) {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'generate-studio-seed.mjs')], { stdio: 'inherit' })
  }
  return { plans, changed }
}

async function main() {
  const flags = new Set(process.argv.slice(2))
  const write = flags.has('--write')
  const strict = flags.has('--strict')

  console.log(`Tariff: Studio ${PROJECT}/${DATASET} vs the built-in fallback\n`)
  let studio
  try {
    studio = await readStudio()
  } catch (err) {
    console.error(`Could not read the Studio: ${err.message}`)
    console.error('This check needs network access to Sanity; it writes nothing without --write.')
    process.exitCode = 1
    return
  }
  if (!studio.length) {
    console.error('The Studio returned no room documents. Check the project id and dataset.')
    process.exitCode = 1
    return
  }

  const findings = diffTariff(studio)
  const drift = findings.filter((f) => f.severity === 'drift')
  console.log(formatReport(findings, { label: 'Studio' }))

  if (write) {
    if (!drift.length && !findings.some((f) => f.severity === 'note')) {
      console.log('\nNothing to copy: the fallback already matches the Studio.')
      return
    }
    try {
      const { changed } = syncFallback(studio)
      console.log(changed.length
        ? `\nCopied the Studio tariff into ${changed.map((f) => path.relative(ROOT, f)).join(' and ')}, and refreshed studio/seed.ndjson.`
        : '\nNothing to copy: the fallback already matches the Studio.')
      if (changed.length) console.log('Now run `npm test` and commit the result.')
    } catch (err) {
      console.error(`\n${err.message}`)
      process.exitCode = 1
    }
    return
  }

  if (drift.length) {
    console.error(`\n${drift.length} rate${drift.length === 1 ? '' : 's'} would flip if Sanity were unreachable.`)
    console.error('Fix the Studio so it matches the published tariff (usually the right fix),')
    console.error('or run `npm run tariff:sync` if the Studio is the correct one and the code is behind.')
    process.exitCode = 1
    return
  }
  if (strict && findings.length) {
    console.error(`\n${findings.length} box${findings.length === 1 ? '' : 'es'} in the Studio are blank and rely on the fallback.`)
    process.exitCode = 1
    return
  }
  console.log('\nPrices agree: the Studio is the one place they are set.')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
}


