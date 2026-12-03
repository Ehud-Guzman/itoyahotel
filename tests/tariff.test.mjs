// The tariff has exactly one owner: the Sanity Studio. These tests hold the two
// things that keep it that way —
//   1. drift between the Studio and the built-in fallback is reported (and named)
//   2. `npm run tariff:sync` copies the Studio numbers into the code without
//      reformatting or inventing anything, and refuses an incomplete tariff.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_ROOMS } from '../src/lib/hotelData.js'
import { diffTariff, formatReport, patchRoom, readRates, syncFallback } from '../scripts/tariff.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CLIENT = path.join(ROOT, 'src', 'lib', 'hotelData.js')
const SERVER = path.join(ROOT, 'server', 'lib', 'siteData.js')

// The Studio documents as the site reads them, built from the fallback: the state
// the hotel should be in, where "one source" and "no conflict" are the same thing.
const studioDocs = (override = {}) =>
  DEFAULT_ROOMS.map((r) => ({
    roomType: r.id,
    title: r.label,
    pricePerNight: r.rates.local.bb,
    halfBoardPrice: r.rates.local.hb,
    fullBoardPrice: r.rates.local.fb,
    intlBedAndBreakfast: r.rates.intl.bb,
    intlHalfBoard: r.rates.intl.hb,
    intlFullBoard: r.rates.intl.fb,
    ...(override[r.id] || {}),
  }))

const tmpFile = (name, source) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'itoya-tariff-'))
  const file = path.join(dir, name)
  fs.copyFileSync(source, file)
  return file
}

test('a Studio tariff that matches the fallback has nothing to report', () => {
  assert.deepEqual(diffTariff(studioDocs()), [])
  assert.match(formatReport([]), /in sync/)
})

test('a stale Studio price is drift, and the report names the box and both numbers', () => {
  const findings = diffTariff(studioDocs({ standard: { halfBoardPrice: 4500 } }))
  assert.equal(findings.length, 1)
  const [f] = findings
  assert.equal(f.severity, 'drift')
  assert.equal(f.roomId, 'standard')
  assert.equal(f.field, 'halfBoardPrice')
  assert.equal(f.title, 'Half Board: Kenyan residents (KES)')
  assert.equal(f.studio, 'KES 4,500')
  assert.equal(f.fallback, 'KES 5,500')
  assert.match(formatReport(findings), /DRIFT/)
})

test('a plan sold on one side and not the other is drift, in both directions', () => {
  // Studio sets Full Board to 0 (not offered) but the fallback still has a price.
  const stopped = diffTariff(studioDocs({ deluxe: { fullBoardPrice: 0 } }))
  assert.equal(stopped.length, 1)
  assert.equal(stopped[0].severity, 'drift')
  assert.equal(stopped[0].studio, 'not offered')
  assert.equal(stopped[0].fallback, 'KES 9,000')

  // The mirror: the fallback has dropped a plan the Studio still sells.
  const noExecutiveFb = DEFAULT_ROOMS.map((r) => (r.id !== 'executive' ? r : {
    ...r, rates: { ...r.rates, local: { ...r.rates.local, fb: null } },
  }))
  const dropped = diffTariff(studioDocs(), noExecutiveFb)
  assert.equal(dropped.length, 1)
  assert.equal(dropped[0].severity, 'drift')
  assert.equal(dropped[0].studio, 'KES 13,000')
  assert.equal(dropped[0].fallback, 'not offered')
})

test('a blank box is a note, not drift: the site falls back to the built-in rate', () => {
  const findings = diffTariff(studioDocs({ deluxe: { halfBoardPrice: undefined } }))
  assert.equal(findings.length, 1)
  assert.equal(findings[0].severity, 'note')
  assert.equal(findings[0].studio, '(blank)')
})

test('a room with no document, or an unknown room type, is only a note', () => {
  const noStandard = studioDocs().filter((d) => d.roomType !== 'standard')
  const missing = diffTariff(noStandard)
  assert.equal(missing.length, 1)
  assert.equal(missing[0].severity, 'note')
  assert.match(missing[0].why, /built-in room/)

  const extra = [...studioDocs(), { roomType: 'penthouse', title: 'Penthouse', pricePerNight: 50000 }]
  const unknown = diffTariff(extra)
  assert.equal(unknown.length, 1)
  assert.equal(unknown[0].severity, 'note')
  assert.match(unknown[0].why, /ignored/)
})


test('the fallback files really do carry the tariff the site quotes', () => {
  for (const file of [CLIENT, SERVER]) {
    const text = fs.readFileSync(file, 'utf8')
    for (const room of DEFAULT_ROOMS) {
      const got = readRates(text, room.id)
      assert.ok(got, `${room.id} not found in ${path.basename(file)}`)
      assert.deepEqual(got.local, room.rates.local, `${room.id} KES in ${path.basename(file)}`)
      assert.deepEqual(got.intl, room.rates.intl, `${room.id} USD in ${path.basename(file)}`)
      // Rewriting the numbers it already has must leave the line byte-identical,
      // so a sync can never quietly reformat the file around the numbers.
      assert.equal(patchRoom(text, room.id, got.local, got.intl), text, `${room.id} in ${path.basename(file)}`)
    }
  }
})

test('syncing copies the Studio tariff into both files and leaves the rest alone', () => {
  const client = tmpFile('hotelData.js', CLIENT)
  const server = tmpFile('siteData.js', SERVER)
  const before = { client: fs.readFileSync(CLIENT, 'utf8'), server: fs.readFileSync(SERVER, 'utf8') }

  const { changed } = syncFallback(studioDocs({ standard: { pricePerNight: 3600, halfBoardPrice: 5600 } }), {
    files: [client, server],
    refreshSeed: false,
  })
  assert.deepEqual(changed, [client, server])

  for (const file of [client, server]) {
    const text = fs.readFileSync(file, 'utf8')
    assert.deepEqual(readRates(text, 'standard').local, { bb: 3600, hb: 5600, fb: 7000 })
    const deluxe = DEFAULT_ROOMS.find((r) => r.id === 'deluxe')
    assert.deepEqual(readRates(text, 'deluxe').local, deluxe.rates.local)   // untouched rooms stay untouched
    assert.match(text, /The hotel's tariff sheet/)                          // comments survive
  }
  // The real sources are only ever written by the CLI, never by a test.
  assert.equal(fs.readFileSync(CLIENT, 'utf8'), before.client)
  assert.equal(fs.readFileSync(SERVER, 'utf8'), before.server)
})

test('a plan the Studio stops offering is written as null, never as a free rate', () => {
  const client = tmpFile('hotelData.js', CLIENT)
  syncFallback(studioDocs({ executive: { fullBoardPrice: 0 } }), { files: [client], refreshSeed: false })
  const text = fs.readFileSync(client, 'utf8')
  assert.deepEqual(readRates(text, 'executive').local, { bb: 10000, hb: 11500, fb: null })
  assert.match(text, /fb: null \}/)
})

test('an incomplete Studio tariff is refused and nothing is written', () => {
  const client = tmpFile('hotelData.js', CLIENT)
  const before = fs.readFileSync(client, 'utf8')
  assert.throws(
    () => syncFallback(studioDocs({ deluxe: { fullBoardPrice: undefined } }), { files: [client], refreshSeed: false }),
    /incomplete/,
  )
  assert.equal(fs.readFileSync(client, 'utf8'), before)

  assert.throws(
    () => syncFallback(studioDocs().filter((d) => d.roomType !== 'super-deluxe'), { files: [client], refreshSeed: false }),
    /super-deluxe/,
  )
  assert.equal(fs.readFileSync(client, 'utf8'), before)
})
