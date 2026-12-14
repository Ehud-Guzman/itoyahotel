// Daily posters (pizza specials, offers, notices) reach the site from one
// Studio page as a plain list. A poster may carry `until` — the last day it
// may be shown — so yesterday's offer does not stay up. Anything without
// `until` is timeless. A poster with no picture is dropped rather than leaving
// a broken tile.
//
// Pure on purpose (no React, no Sanity, no DOM) so it can be unit-tested.

const pad = (n) => String(n).padStart(2, '0')

export function stillShowingPosters(list, now = new Date()) {
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

  return (Array.isArray(list) ? list : []).filter((poster) => {
    if (!poster || typeof poster.src !== 'string' || !poster.src) return false
    // `until` is a plain "YYYY-MM-DD" day, the same form the Studio writes.
    const until = typeof poster.until === 'string' ? poster.until.slice(0, 10) : ''
    const dated = /^\d{4}-\d{2}-\d{2}$/.test(until)
    return !dated || until >= today
  })
}
