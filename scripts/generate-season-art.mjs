// Generates the festive artwork as inline SVG data URIs held in CSS custom
// properties (--art-*), so a theme needs no image requests. Deterministic
// (seeded), so re-running it only changes the files when this script changes.
//   Run: node scripts/generate-season-art.mjs
//
// Writes src/season-art.css (every theme, for season-previews/) and one file per
// theme in src/season-art/, which is what a page links: a page only ever wears
// one theme, so it does not download the other seven.
//
// Two families of piece:
//
//   christmas   the original look: pine garland, lit bulbs, glass baubles,
//               holly and a snowflake
//   occasion    one set per theme in SEASON_THEMES — kenya, valentine, eid,
//               easter, mothersday, sparkle — being the garland of what that
//               day is actually made of (bunting for the national days, hearts,
//               lanterns, eggs and palms, blossom, stars), three hanging
//               ornaments, an ornament for the logo, and the small mark the
//               hero greeting repeats at either end
//
// Every garland is drawn on the same 240x64 swag as the Christmas one, so the
// sizes in season.css (desktop, scrolled, phone) dress every theme alike and a
// new theme needs its own ornaments, not its own geometry.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// ---- tiny seeded PRNG so the foliage looks natural but never changes ----
let seed = 20261225
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
const between = (a, b) => a + rand() * (b - a)

const f = (n) => Number(n.toFixed(1))

// ---- garland geometry: a swag between two points at the top of a 240x64 tile ----
const W = 240, H = 64
const P0 = [0, 4], C = [120, 64], P1 = [240, 4]
const at = (t) => [
  (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * C[0] + t ** 2 * P1[0],
  (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * C[1] + t ** 2 * P1[1],
]
const tangent = (t) => {
  const dx = 2 * (1 - t) * (C[0] - P0[0]) + 2 * t * (P1[0] - C[0])
  const dy = 2 * (1 - t) * (C[1] - P0[1]) + 2 * t * (P1[1] - C[1])
  return Math.atan2(dy, dx)
}
const normal = (t) => tangent(t) + Math.PI / 2   // points below the swag

// Unique ids inside one SVG: gradients and clips are scoped to their document,
// but two shapes in the same tile must not share a name.
let uid = 0
const gid = (p) => `${p}${(uid += 1)}`

const circular = (cx, cy, r) =>
  `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`

const radial = (id, c1, c2, cx = '35%', cy = '30%', r = '72%') =>
  `<defs><radialGradient id='${id}' cx='${cx}' cy='${cy}' r='${r}'>` +
  `<stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></radialGradient></defs>`

const linear = (id, stops, x1 = '0%', y1 = '0%', x2 = '100%', y2 = '100%') =>
  `<defs><linearGradient id='${id}' x1='${x1}' y1='${y1}' x2='${x2}' y2='${y2}'>` +
  stops.map(([o, c]) => `<stop offset='${o}' stop-color='${c}'/>`).join('') +
  `</linearGradient></defs>`

// ---- the swag every occasion hangs its ornaments from ----------------------
// A thin cord in the brand's gold: a dark hairline under a pale thread, so it
// stays visible on the near-black Kenyan strip and the emerald one alike.
function cord({ thread: tread = '#e9d3a0', shadow = '#6d5220', pin = true } = {}) {
  const pts = Array.from({ length: 61 }, (_, i) => at(i / 60).map(f).join(' ')).join(' L')
  const parts = [
    `<path d='M${pts}' fill='none' stroke='${shadow}' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/>`,
    `<path d='M${pts}' fill='none' stroke='${tread}' stroke-width='1.25' stroke-linecap='round' stroke-linejoin='round'/>`,
  ]
  if (pin) parts.push(stud(0, 4), stud(W, 4))
  return parts.join('')
}

// The nail the cord hangs from — at x=0 and x=W it also hides the tile seam.
const stud = (x, y, r = 2.8) =>
  `<circle cx='${f(x)}' cy='${f(y)}' r='${f(r)}' fill='#f6e6bc' stroke='#8a6d2f' stroke-width='.8'/>` +
  `<circle cx='${f(x - 0.7)}' cy='${f(y - 0.9)}' r='${f(r * 0.36)}' fill='#fff' opacity='.85'/>`

const thread = (x, y, len, col = '#c9b06b') =>
  `<path d='M${f(x)} ${f(y)}V${f(y + len)}' stroke='${col}' stroke-width='.9' stroke-linecap='round'/>`

// Cloth takes the light unevenly, so a flat fill reads as a sticker. `mix` walks
// a colour toward white or black by t, which is all the shading these pieces
// need: one lighter edge, one heavier fold.
const mix = (hex, toward, t) =>
  `#${[1, 3, 5]
    .map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16)
      const m = toward === 'w' ? 255 : 0
      return Math.round(c + (m - c) * t).toString(16).padStart(2, '0')
    })
    .join('')}`

// A soft highlight, the same gesture the Christmas glass has: an ellipse of
// white at low opacity, turned to the light.
const gloss = (cx, cy, rx, ry, rot = -28, opacity = 0.5) =>
  `<ellipse cx='${f(cx)}' cy='${f(cy)}' rx='${f(rx)}' ry='${f(ry)}' fill='#fff' opacity='${opacity}' transform='rotate(${f(rot)} ${f(cx)} ${f(cy)})'/>`

// A gold bead: the knot where a thread is tied, and the pearl between flowers.
function bead(cx, cy, r, c1 = '#fbf0cd', c2 = '#b08c3c') {
  const id = gid('bd')
  return (
    radial(id, c1, c2, '34%', '28%', '76%') +
    `<circle cx='${f(cx)}' cy='${f(cy)}' r='${f(r)}' fill='url(#${id})' stroke='#8a6d2f' stroke-width='.4'/>`
  )
}

// ---- the ornaments themselves ---------------------------------------------
// Each one takes the point on the cord it hangs from, so a garland is just a
// list of ornaments at chosen points along the swag.

// A four-point star: the shape a celebration makes on a page, at any size.
function starPath(cx, cy, r, waist = 0.17) {
  const k = r * waist
  return (
    `M${f(cx)} ${f(cy - r)}Q${f(cx + k)} ${f(cy - k)} ${f(cx + r)} ${f(cy)}` +
    `Q${f(cx + k)} ${f(cy + k)} ${f(cx)} ${f(cy + r)}` +
    `Q${f(cx - k)} ${f(cy + k)} ${f(cx - r)} ${f(cy)}` +
    `Q${f(cx - k)} ${f(cy - k)} ${f(cx)} ${f(cy - r)}Z`
  )
}

const star = (cx, cy, r, fill, opacity = 1, waist = 0.17) =>
  `<path d='${starPath(cx, cy, r, waist)}' fill='${fill}' opacity='${opacity}'/>`

// A star with body: gold at the arms, white at the heart. A flat star with a dot
// on it reads as a hole; a gradient with a small white star inside reads as light.
function litStar(cx, cy, r, c1 = '#fff3cb', c2 = '#cfa14a', waist = 0.17) {
  const id = gid('ls')
  return (
    radial(id, c1, c2, '40%', '34%', '74%') +
    `<path d='${starPath(cx, cy, r, waist)}' fill='url(#${id})' stroke='${mix(c2, 'k', 0.15)}' stroke-width='.35' stroke-linejoin='round'/>` +
    `<path d='${starPath(cx, cy, r * 0.4, waist * 1.5)}' fill='#fffaf0' opacity='.9'/>`
  )
}

// A heart hangs from its cleft, so it needs the top of the shape, not a centre.
function heart(cx, top, r) {
  const s = r / 10
  const id = gid('he')
  const d = 'M12 21C11.6 20.7 3.6 15.4 2.4 11.4 1.4 7.4 3.6 4 7 4c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 3.4 0 5.6 3.4 4.6 7.4C20.4 15.4 12.4 20.7 12 21z'
  return (
    radial(id, '#f993ab', '#96122f') +
    `<g transform='translate(${f(cx - 12 * s)} ${f(top - 3.4 * s)}) scale(${f(s * 100) / 100})'>` +
    `<path d='${d}' fill='url(#${id})' stroke='#6d0f21' stroke-width='.5' stroke-linejoin='round'/>` +
    gloss(7.8, 8.2, 2.4, 1.6, -30, 0.55) +
    // the rim light down the left shoulder, which is what makes it read as glass
    `<path d='M7 4.4C4.4 4.6 2.6 7.6 3.4 10.6' fill='none' stroke='#ffd7e0' stroke-width='.7' opacity='.55' stroke-linecap='round'/>` +
    `</g>`
  )
}

// An egg stands on its wide end, so the shape is an ovoid, not an ellipse.
function eggPath(cx, top, rx, ry) {
  return (
    `M${f(cx)} ${f(top)}` +
    `C${f(cx + rx * 0.74)} ${f(top + ry * 0.42)} ${f(cx + rx)} ${f(top + ry * 1.22)} ${f(cx)} ${f(top + ry * 2)}` +
    `C${f(cx - rx)} ${f(top + ry * 1.22)} ${f(cx - rx * 0.74)} ${f(top + ry * 0.42)} ${f(cx)} ${f(top)}Z`
  )
}

// Painted eggs: the pattern is clipped to the shell, so no stroke escapes it.
// `hang` off leaves the wax ring off, for the greeting mark, which sits on a line
// of type rather than on a thread.
function egg(cx, top, rx, ry, shell, pattern = 'dots', accent = '#b07d93', hang = true) {
  const clip = gid('clip')
  const shape = eggPath(cx, top, rx, ry)
  const inner = []
  if (pattern === 'dots') {
    for (const [dx, dy, r] of [[-0.4, 0.55, 0.17], [0.36, 0.88, 0.13], [-0.06, 1.22, 0.11], [0.5, 1.5, 0.1], [-0.56, 1.46, 0.09]]) {
      inner.push(`<circle cx='${f(cx + dx * rx)}' cy='${f(top + dy * ry)}' r='${f(r * rx)}' fill='${accent}'/>`)
    }
  } else if (pattern === 'stripes') {
    for (const dy of [0.74, 1.1, 1.5]) {
      inner.push(`<path d='M${f(cx - rx)} ${f(top + dy * ry)}Q${f(cx)} ${f(top + (dy + 0.16) * ry)} ${f(cx + rx)} ${f(top + dy * ry)}' fill='none' stroke='${accent}' stroke-width='${f(rx * 0.16)}' opacity='.85' stroke-linecap='round'/>`)
    }
  } else if (pattern === 'zigzag') {
    inner.push(`<path d='M${f(cx - rx)} ${f(top + 0.98 * ry)}L${f(cx - rx * 0.45)} ${f(top + 0.74 * ry)}L${f(cx + rx * 0.1)} ${f(top + 0.98 * ry)}L${f(cx + rx * 0.65)} ${f(top + 0.74 * ry)}L${f(cx + rx)} ${f(top + 0.92 * ry)}' fill='none' stroke='${accent}' stroke-width='${f(rx * 0.17)}' stroke-linejoin='round'/>`)
    inner.push(`<path d='M${f(cx - rx)} ${f(top + 1.42 * ry)}Q${f(cx)} ${f(top + 1.58 * ry)} ${f(cx + rx)} ${f(top + 1.42 * ry)}' fill='none' stroke='${accent}' stroke-width='${f(rx * 0.14)}' opacity='.7'/>`)
  } else if (pattern === 'band') {
    inner.push(`<path d='M${f(cx - rx)} ${f(top + 1.08 * ry)}h${f(rx * 2)}' stroke='${accent}' stroke-width='${f(ry * 0.17)}'/>`)
    inner.push(`<path d='M${f(cx - rx)} ${f(top + 0.44 * ry)}h${f(rx * 2)}' stroke='${accent}' stroke-width='${f(ry * 0.06)}' opacity='.55'/>`)
    inner.push(`<circle cx='${f(cx)}' cy='${f(top + 0.7 * ry)}' r='${f(rx * 0.2)}' fill='${accent}'/>`)
  }
  const id = gid('sh')
  return (
    `<clipPath id='${clip}'><path d='${shape}'/></clipPath>` +
    radial(id, mix(shell, 'w', 0.5), mix(shell, 'k', 0.12), '34%', '26%', '82%') +
    `<g clip-path='url(#${clip})'><path d='${shape}' fill='url(#${id})'/>${inner.join('')}` +
    // the shadow the shell casts on itself at the foot
    `<ellipse cx='${f(cx + rx * 0.18)}' cy='${f(top + ry * 1.86)}' rx='${f(rx * 0.95)}' ry='${f(ry * 0.4)}' fill='${mix(shell, 'k', 0.32)}' opacity='.5'/>` +
    `<path d='${shape}' fill='none' stroke='rgb(50 28 68 / 0.3)' stroke-width='.6'/></g>` +
    gloss(cx - rx * 0.34, top + ry * 0.52, rx * 0.19, ry * 0.3, -18, 0.5) +
    gloss(cx + rx * 0.42, top + ry * 0.62, rx * 0.08, ry * 0.16, -10, 0.28) +
    (hang
      ? `<path d='M${f(cx)} ${f(top + 0.6)}V${f(top + 2.6)}' stroke='#c9b06b' stroke-width='.9'/>` +
        bead(cx, top + 1.1, 1.5)
      : '')
  )
}

// A blossom: two rings of petals, the inner ring turned off the outer so the
// flower has depth, then a pip of gold stamens. Circles-in-a-ring read as clipart;
// elongated petals that overlap read as a flower.
function blossom(cx, cy, r, petals = '#fbd8e2', inner = '#e88aa8') {
  const out = []
  const ring = (n, rad, rx, ry, fill, rot0) => {
    for (let i = 0; i < n; i += 1) {
      const a = rot0 + (i / n) * Math.PI * 2
      const px = cx + Math.cos(a) * rad
      const py = cy + Math.sin(a) * rad
      out.push(
        `<ellipse cx='${f(px)}' cy='${f(py)}' rx='${f(rx)}' ry='${f(ry)}' transform='rotate(${f((a * 180) / Math.PI + 90)} ${f(px)} ${f(py)})' ` +
          `fill='${fill}' stroke='${inner}' stroke-width='.5' stroke-opacity='.55'/>`
      )
    }
  }
  ring(6, r * 0.56, r * 0.33, r * 0.46, petals, -Math.PI / 2)
  ring(5, r * 0.3, r * 0.26, r * 0.33, mix(petals, 'w', 0.22), -Math.PI / 2 + Math.PI / 5)
  // the pip, then the stamens standing round it
  out.push(`<circle cx='${f(cx)}' cy='${f(cy)}' r='${f(r * 0.19)}' fill='#f6d68d' stroke='#b98f3c' stroke-width='.45'/>`)
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2
    out.push(
      `<circle cx='${f(cx + Math.cos(a) * r * 0.3)}' cy='${f(cy + Math.sin(a) * r * 0.3)}' r='${f(r * 0.055)}' fill='#b98f3c'/>`
    )
  }
  return out.join('')
}

function leaf(x, y, angle, len, fill = '#3f7d57') {
  const ex = x + Math.cos(angle) * len
  const ey = y + Math.sin(angle) * len
  const bow = len * 0.34
  const nx = Math.cos(angle + Math.PI / 2) * bow
  const ny = Math.sin(angle + Math.PI / 2) * bow
  return (
    `<path d='M${f(x)} ${f(y)}Q${f((x + ex) / 2 + nx)} ${f((y + ey) / 2 + ny)} ${f(ex)} ${f(ey)}` +
    `Q${f((x + ex) / 2 - nx)} ${f((y + ey) / 2 - ny)} ${f(x)} ${f(y)}Z' fill='${fill}' stroke='rgb(0 0 0 / 0.18)' stroke-width='.4'/>`
  )
}

// A palm sprig, the Easter palm of the Kenyan church: a stem that bows down and
// out, with leaflets stepped along it, longest in the middle of the arc.
function palmSprig(x, y, len, dir = 1) {
  const cx2 = x + dir * len * 0.1
  const cy2 = y + len * 0.52
  const tipX = x + dir * len * 0.56
  const tipY = y + len * 0.96
  const greens = ['#417a58', '#5d9a72', '#8dbf9c']
  const parts = [
    `<path d='M${f(x)} ${f(y)}Q${f(cx2)} ${f(cy2)} ${f(tipX)} ${f(tipY)}' fill='none' stroke='#265c3a' stroke-width='1.1' stroke-linecap='round'/>`,
  ]
  for (let i = 1; i <= 8; i += 1) {
    const t = i / 9
    const sx = (1 - t) ** 2 * x + 2 * (1 - t) * t * cx2 + t ** 2 * tipX
    const sy = (1 - t) ** 2 * y + 2 * (1 - t) * t * cy2 + t ** 2 * tipY
    const grow = Math.sin(Math.PI * (0.3 + t * 0.6))
    const len2 = len * 0.34 * grow
    // Leaflets fan out and down, the way a palm frond lies.
    parts.push(leaf(sx, sy, dir * (1.05 + t * 0.55), len2, greens[i % greens.length]))
    parts.push(leaf(sx, sy, dir * (-1.12 + t * 0.5), len2 * 0.92, greens[(i + 1) % greens.length]))
  }
  return parts.join('')
}

// An Eid crescent: a disc with a second, larger disc bitten out of it, so the bite
// is transparent on any background rather than painted in the strip's colour. The
// bite is what leaves the horns: its edge sits a third of a radius in from the
// disc's rim, which is the difference between a moon and a ring.
function crescent(cx, cy, r, fill = '#e8d69f') {
  const id = gid('cr')
  return (
    linear(id, [[0, mix(fill, 'w', 0.5)], [0.45, fill], [1, mix(fill, 'k', 0.42)]], '10%', '0%', '90%', '100%') +
    `<path fill-rule='evenodd' fill='url(#${id})' d='${circular(cx, cy, r)} ${circular(cx + r * 0.55, cy - r * 0.14, r * 1.2)}'/>`
  )
}

// A fanous lantern: ring, dome, glass body, base and finial, with the warm
// centre of the glass left bright so the glow layer has something to lift.
function lantern(cx, top, s = 1) {
  const id = gid('lan')
  const w = 9 * s
  const body = 15 * s
  const y0 = top + 6.4 * s
  return (
    linear(id, [[0, '#fff9e2'], [0.55, '#fbe6b0'], [1, '#e8bf74']], '20%', '0%', '80%', '100%') +
    `<circle cx='${f(cx)}' cy='${f(top + 2)}' r='${f(1.7 * s)}' fill='none' stroke='#a8863a' stroke-width='${f(1.1 * s)}'/>` +
    `<path d='M${f(cx - w * 0.92)} ${f(y0)}Q${f(cx)} ${f(y0 - 3.6 * s)} ${f(cx + w * 0.92)} ${f(y0)}' fill='#c9a35a' stroke='#8a6d2f' stroke-width='.5'/>` +
    `<path d='M${f(cx - w)} ${f(y0)}h${f(w * 2)}l${f(-w * 0.14)} ${f(body)}h${f(-w * 1.72)}Z' fill='url(#${id})' stroke='#a8863a' stroke-width='${f(0.9 * s)}' stroke-linejoin='round'/>` +
    `<path d='M${f(cx)} ${f(y0 + 1.6 * s)}v${f(body - 3.2 * s)}' stroke='#c9a35a' stroke-width='${f(0.7 * s)}' opacity='.75'/>` +
    `<path d='M${f(cx - w * 0.86)} ${f(y0 + body)}h${f(w * 1.72)}v${f(1.8 * s)}h${f(-w * 1.72)}Z' fill='#c9a35a' stroke='#8a6d2f' stroke-width='.4'/>` +
    `<path d='M${f(cx)} ${f(y0 + body + 1.8 * s)}v${f(2.2 * s)}' stroke='#a8863a' stroke-width='${f(0.8 * s)}'/>` +
    `<circle cx='${f(cx)}' cy='${f(y0 + body + 5 * s)}' r='${f(1.2 * s)}' fill='#c9a35a' stroke='#8a6d2f' stroke-width='.3'/>`
  )
}

// A triangular pennant, the Kenyan bunting. The hoist is a trapezoid cut to the
// cloth, not a rectangle laid over it, and the cloth carries a light-to-heavy
// wash with a fold down the fly side, so nine of them read as cloth.
function pennant(x, y, colour, w = 21, h = 23, tilt = 0) {
  const top = y + 1.5
  const half = w / 2
  const band = 2.6
  const k = 1 - band / h              // the cloth is this much narrower at the hoist's foot
  const id = gid('pn')
  return (
    `<g transform='rotate(${f(tilt)} ${f(x)} ${f(top)})'>` +
    linear(id, [[0, mix(colour, 'w', 0.3)], [0.55, colour], [1, mix(colour, 'k', 0.22)]], '10%', '0%', '90%', '100%') +
    `<path d='M${f(x - half)} ${f(top)}h${f(w)}L${f(x)} ${f(top + h)}Z' fill='url(#${id})'/>` +
    // the fold down the fly
    `<path d='M${f(x)} ${f(top + h)}L${f(x + half)} ${f(top)}v${f(band)}L${f(x + half * k)} ${f(top + band)}Z' fill='#000' opacity='.16'/>` +
    // the hoist, following the slanted edges
    `<path d='M${f(x - half)} ${f(top)}h${f(w)}L${f(x + half * k)} ${f(top + band)}h${f(-w * k)}Z' fill='#fdfdf8'/>` +
    `<path d='M${f(x - half)} ${f(top + band)}h${f(w * k)}' stroke='rgb(0 0 0 / 0.22)' stroke-width='.5'/>` +
    `<path d='M${f(x - half)} ${f(top)}h${f(w)}L${f(x)} ${f(top + h)}Z' fill='none' stroke='rgb(0 0 0 / 0.18)' stroke-width='.45' stroke-linejoin='round'/>` +
    gloss(x - half * 0.5, top + h * 0.42, w * 0.1, h * 0.3, 0, 0.16) +
    `</g>`
  )
}

// A ring of pleated ribbon: alternating long and short points make the scalloped
// edge, and a radial fill stands in for the folds. Three of these, each turned a
// little off the last, make a lapel cockade.
function pleatRing(cx, cy, r, deep, c1, c2, n = 14, rot = -Math.PI / 2) {
  const id = gid('pl')
  const pts = []
  for (let i = 0; i < n * 2; i += 1) {
    const a = rot + (i / (n * 2)) * Math.PI * 2
    const rr = i % 2 ? r * deep : r
    pts.push(`${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`)
  }
  return (
    radial(id, c1, c2, '38%', '32%', '80%') +
    `<path d='M${pts.join('L')}Z' fill='url(#${id})' stroke='rgb(0 0 0 / 0.22)' stroke-width='.45' stroke-linejoin='round'/>`
  )
}

// A cockade: the flag folded into a rosette, which is how a national day is worn
// on a lapel. Two ribbon tails, three pleated rings, a gold pin.
function cockade(cx, cy, r) {
  const tail = (dir, len, c1, c2) => {
    const id = gid('tl')
    return (
      radial(id, c1, c2, '50%', '10%', '90%') +
      `<path d='M${f(cx + dir * r * 0.1)} ${f(cy + r * 0.26)}` +
      `Q${f(cx + dir * r * 0.95)} ${f(cy + r * 0.5)} ${f(cx + dir * r * 1.02)} ${f(cy + len)}` +
      `l${f(-dir * r * 0.18)} ${f(-r * 0.36)}` +
      `L${f(cx + dir * r * 0.72)} ${f(cy + r * 0.34)}Z'` +
      ` fill='url(#${id})' stroke='rgb(0 0 0 / 0.24)' stroke-width='.45' stroke-linejoin='round'/>`
    )
  }
  const parts = [
    tail(-1, r * 1.94, '#b8353b', '#6b1217'),
    tail(1, r * 1.82, '#146b40', '#08301c'),
    pleatRing(cx, cy, r, 0.86, '#3d3630', '#100d0b', 14),
    pleatRing(cx, cy, r * 0.79, 0.86, '#d24248', '#7d151a', 14, -Math.PI / 2 + 0.22),
    pleatRing(cx, cy, r * 0.58, 0.86, '#249058', '#0b3a22', 13, -Math.PI / 2 + 0.45),
    bead(cx, cy, r * 0.27),
    gloss(cx - r * 0.09, cy - r * 0.11, r * 0.09, r * 0.06, -30, 0.8),
  ]
  return parts.join('')
}

// ---- Christmas: pine, glass and light -------------------------------------

const GREENS = ['#17402a', '#1f5a3d', '#2a6b45', '#3b8257', '#4a9468']

function garlandFoliage() {
  const parts = []
  // base bough
  const pts = Array.from({ length: 41 }, (_, i) => at(i / 40).map(f).join(' ')).join(' L')
  parts.push(`<path d='M${pts}' fill='none' stroke='#123423' stroke-width='9' stroke-linecap='round' stroke-linejoin='round'/>`)
  parts.push(`<path d='M${pts}' fill='none' stroke='#1f5a3d' stroke-width='6' stroke-linecap='round' stroke-linejoin='round'/>`)
  // pine needles fanning out on both sides
  for (let t = 0; t <= 1.0001; t += 0.015) {
    const [x, y] = at(t)
    const a = tangent(t)
    for (const side of [-1, 1]) {
      const spread = between(0.5, 1.15) * side
      const ang = a + spread
      const len = between(6, 11.5)
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len
      const col = GREENS[Math.floor(rand() * GREENS.length)]
      parts.push(`<path d='M${f(x)} ${f(y)}L${f(x2)} ${f(y2)}' stroke='${col}' stroke-width='1.5' stroke-linecap='round'/>`)
    }
  }
  return parts.join('')
}

function bauble(cx, cy, r, c1, c2, id) {
  return (
    `<defs><radialGradient id='${id}' cx='35%' cy='30%' r='75%'><stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></radialGradient></defs>` +
    `<rect x='${f(cx - 2.2)}' y='${f(cy - r - 3.2)}' width='4.4' height='3.6' rx='.8' fill='#e6c887' stroke='#a8863a' stroke-width='.5'/>` +
    `<circle cx='${cx}' cy='${cy}' r='${r}' fill='url(#${id})'/>` +
    `<ellipse cx='${f(cx - r * 0.35)}' cy='${f(cy - r * 0.4)}' rx='${f(r * 0.28)}' ry='${f(r * 0.18)}' fill='#fff' opacity='.55' transform='rotate(-30 ${f(cx - r * 0.35)} ${f(cy - r * 0.4)})'/>`
  )
}

function berries(t) {
  const [x, y] = at(t)
  const [nx, ny] = [Math.cos(normal(t)), Math.sin(normal(t))]
  const out = []
  for (const [dx, dy] of [[-3, 4], [2.5, 5], [0, 8.5]]) {
    const bx = x + nx * dy + Math.cos(tangent(t)) * dx, by = y + ny * dy + Math.sin(tangent(t)) * dx
    out.push(`<circle cx='${f(bx)}' cy='${f(by)}' r='2.6' fill='#b3261e'/><circle cx='${f(bx - 0.8)}' cy='${f(by - 0.9)}' r='.8' fill='#fff' opacity='.7'/>`)
  }
  return out.join('')
}

function garlandTile() {
  const dangle = (t, r, c1, c2, id, drop) => {
    const [x, y] = at(t)
    const cy = y + drop + r
    return `<path d='M${f(x)} ${f(y)}V${f(cy - r - 3)}' stroke='#e6c887' stroke-width='.8'/>` + bauble(f(x), f(cy), r, c1, c2, id)
  }
  const knot = (x) =>
    `<circle cx='${x}' cy='4' r='5.6' fill='#e6c887' stroke='#a8863a' stroke-width='.8'/>` +
    `<circle cx='${x}' cy='4' r='2.2' fill='#8a1c26'/>`
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'>` +
    garlandFoliage() +
    berries(0.37) + berries(0.64) +
    dangle(0.2, 6.4, '#d6495a', '#6e131d', 'ga', 6) +
    dangle(0.5, 8.4, '#f7e3ab', '#b68a3a', 'gb', 7) +
    dangle(0.8, 6.4, '#d6495a', '#6e131d', 'gc', 6) +
    knot(0) + knot(W) +
    `</svg>`
  )
}

// Light bulbs that hang off the swag. `litParity` picks which bulbs are bright,
// so two layers with opposite parity, crossfaded, make the string twinkle.
const BULB = ['#ef4444', '#e6c887', '#7bd389', '#fff1cc']
function garlandLights(litParity) {
  const out = [`<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'>`]
  const ts = [0.08, 0.145, 0.28, 0.35, 0.43, 0.57, 0.65, 0.72, 0.855, 0.92]
  ts.forEach((t, i) => {
    const [x, y] = at(t)
    const [nx, ny] = [Math.cos(normal(t)), Math.sin(normal(t))]
    const bx = x + nx * 9, by = y + ny * 9 + 2
    const lit = i % 2 === litParity
    const col = BULB[i % BULB.length]
    out.push(`<path d='M${f(x)} ${f(y)}L${f(bx)} ${f(by - 3)}' stroke='#6b5d3f' stroke-width='.8'/>`)
    out.push(`<rect x='${f(bx - 1.2)}' y='${f(by - 4)}' width='2.4' height='3' rx='.6' fill='#6b5d3f'/>`)
    if (lit) out.push(`<circle cx='${f(bx)}' cy='${f(by + 1.5)}' r='6' fill='${col}' opacity='.30'/>`)
    out.push(`<ellipse cx='${f(bx)}' cy='${f(by + 1.5)}' rx='2.3' ry='3' fill='${col}' opacity='${lit ? 1 : 0.34}'/>`)
  })
  out.push('</svg>')
  return out.join('')
}

function hangingBauble(len, r, c1, c2, id) {
  const w = r * 2 + 8, h = len + r * 2 + 8
  const cx = w / 2, cy = len + r + 3
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>` +
    `<path d='M${cx} 0V${len - 1}' stroke='#c9b06b' stroke-width='1'/>` +
    bauble(cx, cy, r, c1, c2, id) +
    `<path d='M${f(cx - r)} ${f(cy + 0.5)}Q${cx} ${f(cy + r * 0.55)} ${f(cx + r)} ${f(cy + 0.5)}' fill='none' stroke='#e6c887' stroke-width='1.2' opacity='.85'/>` +
    `</svg>`
  )
}

function holly() {
  const leaflet = (rot) =>
    `<g transform='rotate(${rot} 22 22)'>` +
    `<path d='M22 22C26 12 36 11 44 18C37 20 38 26 31 28C32 33 24 32 22 22Z' fill='#1f5a3d' stroke='#123423' stroke-width='.8'/>` +
    `<path d='M24 22C30 19 36 19 42 18' stroke='#4a9468' stroke-width='1' fill='none'/></g>`
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' width='44' height='40' viewBox='0 0 44 40'>` +
    leaflet(-20) + leaflet(52) +
    `<circle cx='16' cy='24' r='4.6' fill='#b3261e' stroke='#7a1812' stroke-width='.7'/><circle cx='14.6' cy='22.6' r='1.3' fill='#fff' opacity='.7'/>` +
    `<circle cx='23' cy='28' r='4.6' fill='#b3261e' stroke='#7a1812' stroke-width='.7'/><circle cx='21.6' cy='26.6' r='1.3' fill='#fff' opacity='.7'/>` +
    `<circle cx='21' cy='20' r='4.2' fill='#c8322a' stroke='#7a1812' stroke-width='.7'/><circle cx='19.8' cy='18.8' r='1.2' fill='#fff' opacity='.7'/>` +
    `</svg>`
  )
}

// Frosted-gold snowflake: a gold outline under white strokes stays visible on
// cream backgrounds and on photos alike.
function snowflake() {
  const arm = (rot) => {
    const g = (stroke, w) =>
      `<g transform='rotate(${rot} 12 12)' stroke='${stroke}' stroke-width='${w}' stroke-linecap='round' fill='none'>` +
      `<path d='M12 12V1.8M12 5.2L9.2 3M12 5.2L14.8 3M12 8.4L10 6.8M12 8.4L14 6.8'/></g>`
    return [g('#C7A56B', 3.4), g('#ffffff', 1.5)]
  }
  const arms = [0, 60, 120, 180, 240, 300].map(arm)
  return `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'>${arms.map((a) => a[0]).join('')}${arms.map((a) => a[1]).join('')}</svg>`
}

// ---- The occasions: a garland of what the day is made of -------------------

const tile = (inner, w = W, h = H) =>
  `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${inner}</svg>`

// A soft light behind an ornament — the glow layer, crossfaded under the
// garland, is what makes an Eid lantern read as lit rather than painted.
function halo(cx, cy, r, colour, alpha = 0.55) {
  const id = gid('glow')
  return (
    `<defs><radialGradient id='${id}'>` +
    `<stop offset='0' stop-color='${colour}' stop-opacity='${alpha}'/>` +
    `<stop offset='.55' stop-color='${colour}' stop-opacity='${f(alpha * 45) / 100}'/>` +
    `<stop offset='1' stop-color='${colour}' stop-opacity='0'/></radialGradient></defs>` +
    `<circle cx='${f(cx)}' cy='${f(cy)}' r='${f(r)}' fill='url(#${id})'/>`
  )
}

// Kenya: bunting in the flag's three colours, the way a national day is
// decorated along a street. The white hoist on each pennant ties them together,
// and each flag hangs a little off plumb, as cloth on a line does.
const KENYA = ['#12100f', '#9d1c22', '#0f4327']
const KENYA_TILT = [-2.4, 1.8, -1.2, 2.6, -1.6, 1.2, -2.8, 1.6, -1.4]
function kenyaTile() {
  const parts = [cord({ thread: '#f2ddb0', shadow: '#5a4718' })]
  const ts = [0.09, 0.19, 0.29, 0.39, 0.49, 0.59, 0.69, 0.79, 0.89]
  ts.forEach((t, i) => {
    const [x, y] = at(t)
    parts.push(pennant(x, y, KENYA[i % 3], 20 + (i % 2) * 2.5, 21 + (i % 3) * 1.5, KENYA_TILT[i]))
  })
  for (const t of [0.14, 0.44, 0.74]) {
    const [x, y] = at(t)
    parts.push(bead(x, y + 1.6, 1.5))
  }
  return tile(parts.join(''))
}

function valentineTile() {
  const parts = [cord({ thread: '#f6d2da', shadow: '#7d2337' })]
  const beats = [[0.12, 6], [0.26, 8], [0.38, 5.2], [0.5, 9.6], [0.62, 5.2], [0.74, 8], [0.88, 6]]
  for (const [t, r] of beats) {
    const [x, y] = at(t)
    parts.push(thread(x, y, 2.6), bead(x, y + 1.8, 1.4), heart(x, y + 2.6, r))
  }
  for (const [t, r] of [[0.19, 1.7], [0.32, 1.5], [0.44, 1.7], [0.56, 1.5], [0.68, 1.7], [0.81, 1.5]]) {
    const [x, y] = at(t)
    parts.push(bead(x, y + 4, r))
  }
  return tile(parts.join(''))
}

function eidTile() {
  const parts = [cord({ thread: '#f0dfa8', shadow: '#33501f' })]
  for (const [t, s] of [[0.18, 0.82], [0.5, 0.96], [0.82, 0.82]]) {
    const [x, y] = at(t)
    parts.push(thread(x, y, 2.4), lantern(x, y + 2.4, s))
  }
  for (const t of [0.32, 0.68]) {
    const [x, y] = at(t)
    parts.push(thread(x, y, 2.4), crescent(x, y + 2.4 + 2.4, 6))
  }
  for (const [t, r] of [[0.1, 2.4], [0.42, 3], [0.58, 2.4], [0.9, 3]]) {
    const [x, y] = at(t)
    parts.push(star(x, y + 6, r, '#e8cc86'))
  }
  return tile(parts.join(''))
}

// Easter: painted eggs and palm, the way a Kenyan church is dressed on the day.
const EGGS = [
  ['#f7dfe8', 'dots', '#b07d93'],
  ['#e7dcf5', 'zigzag', '#8f7bb5'],
  ['#dcecdd', 'stripes', '#7fae8c'],
  ['#f7ecd2', 'band', '#c0a05c'],
  ['#f7dfe8', 'zigzag', '#b28fb9'],
]
function easterTile() {
  const parts = [cord({ thread: '#eddcf0', shadow: '#4b3860' })]
  for (const [t, dir] of [[0.22, -1], [0.78, 1]]) {
    const [x, y] = at(t)
    parts.push(palmSprig(x, y + 1, 22, dir))
  }
  const eggsAt = [[0.16, 6.6, 8.6], [0.33, 7.2, 9.2], [0.5, 7.6, 9.6], [0.67, 7.2, 9.2], [0.84, 6.6, 8.6]]
  eggsAt.forEach(([t, rx, ry], i) => {
    const [x, y] = at(t)
    const [shell, pattern, accent] = EGGS[i % EGGS.length]
    parts.push(thread(x, y, 1.4), egg(x, y + 1.4, rx, ry, shell, pattern, accent))
  })
  return tile(parts.join(''))
}

function mothersdayTile() {
  const parts = [cord({ thread: '#f8dbe3', shadow: '#6b2c42' })]
  const blooms = [[0.1, 6], [0.24, 7.4], [0.38, 5.6], [0.5, 7.8], [0.62, 5.6], [0.76, 7.4], [0.9, 6]]
  const bloomAt = (x, y, r, dir) => {
    const cy = y + 2.4 + r
    parts.push(thread(x, y, 2.4))
    // a leaf pair under the flower, swinging out from the stem
    parts.push(leaf(x, cy - r * 0.25, Math.PI * 0.5 + dir * 0.95, r * 1.5, '#4e7050'))
    parts.push(leaf(x, cy - r * 0.35, Math.PI * 0.5 - dir * 0.7, r * 1.25, '#6d8a5c'))
    parts.push(blossom(x, cy, r))
  }
  blooms.forEach(([t, r], i) => {
    const [x, y] = at(t)
    bloomAt(x, y, r, i % 2 ? 1 : -1)
  })
  // rosebuds on the cord between the flowers
  for (const [t, r] of [[0.17, 2], [0.31, 1.7], [0.56, 1.7], [0.69, 2], [0.83, 1.8]]) {
    const [x, y] = at(t)
    parts.push(
      `<circle cx='${f(x)}' cy='${f(y + 4.4)}' r='${f(r)}' fill='#f3b6c8' stroke='#c86f8c' stroke-width='.5'/>` +
        gloss(x - r * 0.3, y + 4.4 - r * 0.35, r * 0.35, r * 0.24, -30, 0.7)
    )
  }
  return tile(parts.join(''))
}

function sparkleTile() {
  const parts = [cord({ thread: '#f4dfae', shadow: '#6a4f1c' })]
  const ts = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92]
  const sizes = [5.4, 7.4, 3.8, 8.8, 3.8, 7.4, 5.4, 4.6]
  ts.forEach((t, i) => {
    const [x, y] = at(t)
    const r = sizes[i]
    // the small stars hang close to the cord, the big ones drop lower
    const drop = 1.4 + r * 0.16
    parts.push(thread(x, y, drop), litStar(x, y + drop + r, r))
  })
  // dust on the cord itself, between the hanging stars
  for (const [t, r] of [[0.14, 1.5], [0.26, 1.1], [0.38, 1.6], [0.5, 1.2], [0.62, 1.6], [0.74, 1.1], [0.86, 1.5]]) {
    const [x, y] = at(t)
    parts.push(star(x, y + 2.2, r, '#fff3cb', 0.85, 0.2))
  }
  return tile(parts.join(''))
}

// The glow layers: the same points, only light. season.css crossfades these
// under the garland, so an occasion can breathe without anything moving.
const GLOW_POINTS = {
  valentine: [[0.12, 13], [0.26, 15], [0.5, 17], [0.74, 15], [0.88, 13]],
  easter: [[0.16, 12], [0.33, 13], [0.5, 13], [0.67, 13], [0.84, 12]],
  mothersday: [[0.1, 11], [0.24, 13], [0.5, 14], [0.76, 13], [0.9, 11]],
}
const GLOW_COLOUR = { valentine: '#ff9db4', easter: '#fff0d2', mothersday: '#ffc7d8' }
const GLOW_ALPHA = { valentine: 0.45, easter: 0.3, mothersday: 0.42 }

function glowTile(theme) {
  const parts = []
  if (theme === 'eid') {
    for (const [t, s] of [[0.18, 0.82], [0.5, 0.96], [0.82, 0.82]]) {
      const [x, y] = at(t)
      parts.push(halo(x, y + 15 * s, 20 * s, '#ffcc74', 0.6))
    }
    for (const t of [0.32, 0.68]) {
      const [x, y] = at(t)
      parts.push(halo(x, y + 8, 9, '#ffe6ae', 0.35))
    }
  } else if (theme === 'sparkle') {
    const ts = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92]
    const sizes = [5.4, 7.4, 3.8, 8.8, 3.8, 7.4, 5.4, 4.6]
    ts.forEach((t, i) => {
      const [x, y] = at(t)
      const r = sizes[i]
      parts.push(halo(x, y + 1.8 + r, r * 2.1, '#ffd98a', 0.5), star(x, y + 1.8 + r, r * 0.7, '#fff6dc'))
    })
  } else {
    for (const [t, r] of GLOW_POINTS[theme]) {
      const [x, y] = at(t)
      parts.push(halo(x, y + 9, r, GLOW_COLOUR[theme], GLOW_ALPHA[theme]))
    }
  }
  return tile(parts.join(''))
}

// ---- Hanging ornaments: the pieces that swing under the header -------------
// Same three slots the Christmas baubles use; each occasion fills them with
// what it hangs. Widths and heights are the SVG's own; season.css only scales.

const hanger = (w, h, len, inner) => tile(thread(w / 2, 0, len) + inner, w, h)

function kenyaHang(i) {
  const [w, h, len, fw, fh] = [
    [34, 60, 24, 22, 24],
    [40, 78, 36, 27, 31],
    [28, 46, 12, 18, 20],
  ][i]
  return hanger(w, h, len, pennant(w / 2, len, KENYA[i % 3], fw, fh))
}

function valentineHang(i) {
  const [w, h, len, r] = [[32, 50, 22, 7], [42, 74, 40, 11], [26, 40, 12, 5.5]][i]
  return hanger(w, h, len, heart(w / 2, len, r))
}

function eidHang(i) {
  if (i === 0) return hanger(34, 66, 26, lantern(17, 26, 1.05))
  if (i === 1) return hanger(34, 58, 26, crescent(17, 34, 9) + star(27, 25, 3.4, '#e8cc86'))
  return hanger(26, 46, 12, star(13, 21, 9, '#f4dd9f'))
}

function easterHang(i) {
  if (i === 0) return hanger(30, 52, 16, egg(15, 16, 7, 9, EGGS[0][0], EGGS[0][1], EGGS[0][2]))
  if (i === 1) return hanger(36, 70, 36, egg(18, 36, 8.4, 10.6, EGGS[2][0], EGGS[2][1], EGGS[2][2]))
  // a palm posy: two fronds fanning over an egg, the way a door is dressed
  return hanger(
    38, 76, 14,
    palmSprig(19, 16, 16, -1) + palmSprig(19, 16, 16, 1) +
    egg(19, 32, 6.4, 8.4, EGGS[1][0], EGGS[1][1], EGGS[1][2]),
  )
}

function mothersdayHang(i) {
  if (i === 0) {
    return hanger(
      40, 72, 22,
      leaf(20, 30, Math.PI * 0.5 + 0.95, 12, '#4e7050') +
      leaf(20, 32, Math.PI * 0.5 - 0.75, 10, '#6d8a5c') +
      blossom(20, 30, 7.6) +
      blossom(9, 46, 4.8) + blossom(31, 47, 5.2),
    )
  }
  if (i === 1) return hanger(32, 54, 16, bead(16, 18, 1.6) + blossom(16, 24, 8.2))
  return hanger(
    34, 66, 12,
    leaf(17, 13, Math.PI * 0.45, 13, '#4e7050') +
    `<path d='M17 18Q13 30 17 40' fill='none' stroke='#4e7050' stroke-width='1'/>` +
    blossom(17, 24, 6.4) +
    // a rosebud on the stem's tip, furled rather than open
    `<path d='M17 36.8Q13.4 37.6 13.2 40.6Q13 43.6 17 43.4Q21 43.6 20.8 40.6Q20.6 37.6 17 36.8Z' fill='#f3b6c8' stroke='#c86f8c' stroke-width='.5'/>` +
    gloss(15.6, 39.4, 1.1, 1.6, -18, 0.75),
  )
}

function sparkleHang(i) {
  const [w, h, len, r] = [[30, 50, 20, 7], [40, 74, 38, 11], [24, 40, 10, 6]][i]
  return hanger(w, h, len, bead(w / 2, len + 0.6, 1.5) + litStar(w / 2, len + r + 1.2, r))
}

// ---- The ornament on the logo ---------------------------------------------
// The holly's slot: one piece beside the wordmark, the size of a thumbprint.

const corner = (inner) => tile(inner, 44, 40)

const CORNERS = {
  kenya: () => corner(cockade(22, 14, 12.4)),
  valentine: () => corner(heart(17, 4, 10) + heart(31, 13, 6.2)),
  eid: () => corner(halo(19, 19, 20, '#ffe6ae', 0.42) + crescent(18, 19, 11) + star(33, 9, 4.8, '#e8cc86')),
  easter: () => corner(
    palmSprig(20, 4, 30, -1) + palmSprig(20, 4, 30, 1) +
    egg(20, 15, 6.2, 7.8, '#f7dfe8', 'stripes', '#b07d93'),
  ),
  mothersday: () => corner(
    leaf(15, 20, Math.PI * 0.5 + 0.7, 11, '#4e7050') +
    leaf(18, 21, Math.PI * 0.5 - 0.8, 9, '#6d8a5c') +
    blossom(15, 17, 8.4) + blossom(29, 8, 6) + blossom(31, 26, 5.2),
  ),
  sparkle: () => corner(litStar(19, 16, 10.5) + litStar(32, 7, 4.4) + litStar(31, 27, 3.4)),
}

// ---- The mark the greeting repeats at either end ---------------------------
// 24x24, so one size serves the hero line at every screen.

const glyph = (inner) => tile(inner, 24, 24)

const GLYPHS = {
  kenya: () => {
    // The flag fills the square: 3 bands + 2 fimbriations across 16 units.
    const gap = f(16 / 3.6 * 0.3)
    const band = f((16 - gap * 2) / 3)
    const x0 = 5.4, y0 = 4
    return glyph(
      `<path d='M2.8 1.4v21.2' stroke='#c9a35a' stroke-width='1.5' stroke-linecap='round'/>` +
      `<path d='M2.8 1.4a1 1 0 1 0 .1 0Z' fill='#c9a35a'/>` +
      `<rect x='${x0}' y='${y0}' width='15.4' height='${band}' fill='#12100f'/>` +
      `<rect x='${x0}' y='${f(y0 + band)}' width='15.4' height='${gap}' fill='#fdfdf8'/>` +
      `<rect x='${x0}' y='${f(y0 + band + gap)}' width='15.4' height='${band}' fill='#9d1c22'/>` +
      `<rect x='${x0}' y='${f(y0 + band * 2 + gap)}' width='15.4' height='${gap}' fill='#fdfdf8'/>` +
      `<rect x='${x0}' y='${f(y0 + band * 2 + gap * 2)}' width='15.4' height='${band}' fill='#0f4327'/>`,
    )
  },
  valentine: () => glyph(heart(12, 3.4, 9.6)),
  eid: () => glyph(crescent(10, 12, 8.6) + star(17.6, 7.6, 3.4, '#e8cc86')),
  easter: () => glyph(egg(12, 3.4, 6.2, 8.1, '#f7dfe8', 'band', '#b07d93', false)),
  mothersday: () => glyph(blossom(12, 12, 9)),
  sparkle: () => glyph(litStar(10.6, 13.4, 9.6) + litStar(18.6, 5.6, 3.4)),
}

// ---- emit CSS --------------------------------------------------------------
const uri = (svg) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%2C/g, ',').replace(/%22/g, "'")}")`

// The themes in src/data/seasons.js that dress the page. `simple` is deliberately
// absent: it is the theme with no artwork at all.
const THEMES = ['kenya', 'valentine', 'eid', 'easter', 'mothersday', 'sparkle']
const SWAGS = {
  kenya: kenyaTile, valentine: valentineTile, eid: eidTile,
  easter: easterTile, mothersday: mothersdayTile, sparkle: sparkleTile,
}
const HANGS = {
  kenya: kenyaHang, valentine: valentineHang, eid: eidHang,
  easter: easterHang, mothersday: mothersdayHang, sparkle: sparkleHang,
}

// The Christmas set is the original look: pine garland, lit bulbs, glass
// baubles, holly and a snowflake. Its variables are named for what they are,
// because there is only one of each on the page.
const christmas = {
  garland: garlandTile(),
  'lights-a': garlandLights(0),
  'lights-b': garlandLights(1),
  'bauble-burgundy': hangingBauble(34, 12, '#d6495a', '#5a1119', 'hb1'),
  'bauble-gold': hangingBauble(64, 14, '#f7e3ab', '#a8863a', 'hb2'),
  'bauble-pine': hangingBauble(22, 10, '#4a9468', '#123d27', 'hb3'),
  holly: holly(),
  flake: snowflake(),
}

const sets = { christmas }
for (const theme of THEMES) {
  const set = { [`swag-${theme}`]: SWAGS[theme]() }
  // Kenya's bunting is cloth, not light, so it has no glow layer.
  if (theme !== 'kenya') set[`swag-${theme}-glow`] = glowTile(theme)
  for (let i = 0; i < 3; i += 1) set[`hang-${theme}-${i + 1}`] = HANGS[theme](i)
  set[`corner-${theme}`] = CORNERS[theme]()
  set[`glyph-${theme}`] = GLYPHS[theme]()
  sets[theme] = set
}

const HEAD = `/* GENERATED by scripts/generate-season-art.mjs. Do not edit by hand. */\n` +
  `/* Festive artwork as inline SVG, so a theme costs no image requests. */\n` +
  `/* One set per theme: the garland hung under the header, the light that\n` +
  `   crossfades beneath it (where the occasion has one), the three ornaments\n` +
  `   that swing at the header's corners, the ornament on the logo, and the mark\n` +
  `   the hero greeting repeats at either end. Every garland is drawn on the same\n` +
  `   240x64 swag as the Christmas one, so one set of sizes in season.css dresses\n` +
  `   all of them. */\n`

const block = (set) =>
  `:root {\n` +
  Object.entries(set).map(([k, svg]) => `  --art-${k}: ${uri(svg)};`).join('\n') +
  `\n}\n`

// Two ways out, both from the same drawings:
//
//   src/season-art.css            every theme, for the preview pages
//   src/season-art/<theme>.css    one theme, which is what a page actually links
//
// The page only ever dresses one theme, and the whole set is a quarter of a
// megabyte of CSS, so season-boot.js and src/lib/season.js fetch the one file
// (4-25 kB) rather than all eight. Nothing is duplicated by hand: both come out
// of the loop above.
const all = Object.assign({}, ...Object.values(sets))
fs.writeFileSync(path.join(root, 'src', 'season-art.css'), HEAD + block(all))

const dir = path.join(root, 'src', 'season-art')
fs.mkdirSync(dir, { recursive: true })
for (const [theme, set] of Object.entries(sets)) {
  fs.writeFileSync(path.join(dir, `${theme}.css`), HEAD + block(set))
}

const kb = (text) => (Buffer.byteLength(text) / 1024).toFixed(1)
console.log(`wrote src/season-art.css (${kb(HEAD + block(all))} kB) with ${Object.keys(all).length} pieces`)
for (const [theme, set] of Object.entries(sets)) {
  console.log(`  season-art/${theme}.css  ${kb(HEAD + block(set)).padStart(6)} kB  ${Object.keys(set).length} pieces`)
}

