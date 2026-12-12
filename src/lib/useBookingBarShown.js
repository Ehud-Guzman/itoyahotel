import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

// ── "Push the bar down" ──────────────────────────────────────────────────────
// The guest can push the booking bar down with the handle above it (it covers
// a slice of the page, which matters on a short screen). The state lives
// outside React, and in sessionStorage, so BookingBar and ChatBot agree on it
// (the chat button drops back to the floor while the bar is out of the way) and
// a guest who pushed it down is not given it again on the next page in the tab.
const PUSH_KEY = 'itoya-booking-bar-pushed'

let pushed = null                   // null = not read from storage yet
const pushedListeners = new Set()

function readPushed() {
  if (pushed === null) {
    try {
      pushed = typeof window !== 'undefined' && window.sessionStorage.getItem(PUSH_KEY) === '1'
    } catch {
      pushed = false                // private mode: keep it in memory only
    }
  }
  return pushed
}

export function useBookingBarPushed() {
  return useSyncExternalStore(
    (listener) => {
      pushedListeners.add(listener)
      return () => pushedListeners.delete(listener)
    },
    readPushed,
    () => false,
  )
}

export function setBookingBarPushed(next) {
  pushed = next
  try {
    window.sessionStorage.setItem(PUSH_KEY, next ? '1' : '0')
  } catch {
    // private mode, storage full, ...: the value above still works
  }
  pushedListeners.forEach((listener) => listener())
}

// ── When the bar belongs on screen ───────────────────────────────────────────
// Booking bar visibility, shared between BookingBar and ChatBot so the chat
// button can sit just above the bar only while the bar is actually on screen.
//
// Rules: visible once scrolled past the hero, hidden near the footer. Through
// the intro sections (hero → about) it stays put; from the rooms section
// onwards it tucks away while scrolling down and reveals again on scroll up.
export default function useBookingBarShown() {
  const [visible,        setVisible]        = useState(false)
  const [hiddenByScroll, setHiddenByScroll] = useState(false)
  const lastScrollY = useRef(0)

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY
      const nearFooter = currentY + window.innerHeight >= document.documentElement.scrollHeight - 220
      setVisible(currentY > 80 && !nearFooter)

      const roomsEl = document.getElementById('rooms')
      const beforeRooms = roomsEl
        ? roomsEl.getBoundingClientRect().top > window.innerHeight * 0.5
        : false

      const delta = currentY - lastScrollY.current
      if (beforeRooms) setHiddenByScroll(false)
      else if (delta > 4) setHiddenByScroll(true)
      else if (delta < -4) setHiddenByScroll(false)
      lastScrollY.current = currentY
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return { visible, hiddenByScroll, shown: visible && !hiddenByScroll }
}
