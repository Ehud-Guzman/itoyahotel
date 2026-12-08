#!/usr/bin/env node
// Builds the favicon set from the one piece of brand artwork we have:
// public/logos/hotel-itoya-transparent.png.
//
//   node scripts/generate-favicons.mjs
//
// The old favicon was the whole 1536x1024 canvas squeezed into a 512x512
// square, so the wordmark only covered 49% x 28% of it — an 8x4 pixel smudge
// in a 16px tab, pale gold on white. This crops to the artwork's own alpha
// box first, so the mark fills the tile, then knocks it out in white on the
// brand brown the site already declares as its theme-color, so the icon stays
// legible on a dark tab bar instead of dissolving into it.

import sharp from 'sharp'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const SRC = fileURLToPath(new URL('../public/logos/hotel-itoya-transparent.png', import.meta.url))
const pub = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url))

const PLATE = '#8C5F2E' // tailwind primary, and the <meta name="theme-color">
const MARK = '#FFFFFF'

// Where the first and last non-transparent pixels of the artwork sit. Measured
// rather than hardcoded, so redrawing the logo can't silently shrink the icon.
async function artBox() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info
  let left = width, top = height, right = -1, bottom = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * channels + 3] <= 8) continue
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
  }
  if (right < 0) throw new Error(`no visible artwork in ${SRC}`)
  return { left, top, width: right - left + 1, height: bottom - top + 1 }
}

// One square icon: the cropped mark, white, centred on the plate. `fill` is how
// much of the tile the artwork is allowed to occupy — small sizes want more of
// it than the iOS home-screen icon, which is masked into a rounded square.
async function tile(size, fill) {
  const { left, top, width, height } = await artBox()
  const cropped = await sharp(SRC).extract({ left, top, width, height }).ensureAlpha().png().toBuffer()

  const box = Math.max(1, Math.round(size * fill))
  const mark = await sharp(cropped)
    .resize({ width: box, height: box, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()

  // dest-in keeps the white only where the artwork is opaque, so the emblem
  // becomes a knockout of the plate with its anti-aliased edges intact.
  const flat = await sharp({ create: { width: box, height: box, channels: 4, background: MARK } })
    .png()
    .toBuffer()
  const knockout = await sharp(flat).composite([{ input: mark, blend: 'dest-in' }]).png().toBuffer()

  const plate = await sharp({ create: { width: size, height: size, channels: 4, background: PLATE } })
    .png()
    .toBuffer()

  return sharp(plate)
    .composite([{ input: knockout, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toBuffer()
}

// Multi-resolution .ico: browsers and Windows still ask for /favicon.ico, and
// one file per size beats letting the browser downscale a large PNG itself.
function ico(layers) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // 1 = icon
  header.writeUInt16LE(layers.length, 4)

  let offset = 6 + layers.length * 16
  const entries = layers.map(({ size, png }) => {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(size >= 256 ? 0 : size, 0) // width, 0 means 256
    entry.writeUInt8(size >= 256 ? 0 : size, 1) // height
    entry.writeUInt8(0, 2) // palette size
    entry.writeUInt8(0, 3) // reserved
    entry.writeUInt16LE(1, 4) // colour planes
    entry.writeUInt16LE(32, 6) // bits per pixel
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(offset, 12)
    offset += png.length
    return entry
  })

  return Buffer.concat([header, ...entries, ...layers.map((layer) => layer.png)])
}

const targets = [
  { file: 'favicon.png', size: 96, fill: 0.9 },
  { file: 'favicon-32.png', size: 32, fill: 0.94 },
  { file: 'apple-touch-icon.png', size: 180, fill: 0.78 },
]

for (const { file, size, fill } of targets) {
  await writeFile(pub(file), await tile(size, fill))
  console.log(`wrote public/${file} (${size}x${size})`)
}

const small = [
  { size: 16, png: await tile(16, 0.96) },
  { size: 32, png: await tile(32, 0.94) },
]
await writeFile(pub('favicon.ico'), ico(small))
console.log(`wrote public/favicon.ico (${small.map((l) => l.size).join(', ')}px)`)
