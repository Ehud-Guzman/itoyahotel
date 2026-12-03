// The hotel's booking terms, printed on the tariff sheet they hand to guests.
// They are shown on the website as they are written here — information only:
// nothing in this file changes a rate or what a guest is charged (the prices
// come from hotelData.js, and the server always decides the amount).
//
// `detail` is either the wording itself, or a function of the live settings
// when the sentence contains something the hotel edits in the Studio (the
// check-in and check-out times), so the website can never contradict itself.
import { DEFAULT_SETTINGS } from './hotelData'

export const HOTEL_POLICIES = [
  {
    title: 'Payment on arrival',
    detail: 'Room charges are settled on arrival. Cheques are accepted only by prior arrangement with management.',
  },
  {
    title: 'Day use',
    detail: 'A room taken for the day and vacated by 6:00 PM is charged at 75% of the room rate.',
  },
  {
    title: 'Check-in & check-out',
    detail: (settings) => `Rooms are guaranteed ready from ${settings.checkInTime}. Check-out is by ${settings.checkOutTime}.`,
  },
  {
    title: 'Holding a reservation',
    detail: 'A reservation is held until 4:00 PM unless the room is guaranteed.',
  },
  {
    title: 'Cancellations',
    detail: 'A cancellation made within 48 hours of arrival is charged 100% of the applicable rate.',
  },
  {
    title: 'No-shows',
    detail: 'A guest who does not arrive is charged 100% of the applicable rate.',
  },
  {
    title: 'Prices & taxes',
    detail: 'All rates include taxes and applicable tariffs, and are subject to alteration without notice.',
  },
  {
    title: 'Right of admission',
    detail: 'The hotel reserves the right of admission.',
  },
]

/** One policy's wording, with the live check-in/check-out times filled in. */
export const policyText = (policy, settings = DEFAULT_SETTINGS) =>
  typeof policy.detail === 'function' ? policy.detail(settings) : policy.detail
