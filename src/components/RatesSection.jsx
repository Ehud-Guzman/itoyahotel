/* Rates & Policies — the hotel's published tariff in full, read from the same
   live catalogue the booking form charges, plus the booking terms exactly as
   the hotel states them. Nothing here computes a price: it only displays one. */
import { useHotel } from '../lib/hotel'
import { DEFAULT_ROOMS, PLANS, EXTRA_GUEST_FEE, formatMoney, rateFor } from '../lib/hotelData'
import { HOTEL_POLICIES, policyText } from '../lib/hotelPolicies'

const GUEST_TYPES = [
  { residency: 'local',         heading: 'Kenyan residents',       currency: 'KES', blurb: 'Shillings, per room, per night' },
  { residency: 'international', heading: 'International visitors', currency: 'USD', blurb: 'US dollars, per room, per night' },
]

// "3,500" / "124" — the currency is already named at the top of each table.
const amount = (n) => Number(n).toLocaleString('en-KE', { maximumFractionDigits: 2 })

// Four columns will not hold "Bed & Breakfast" on a phone, so the plan headers
// shorten there and keep their full name on the table for screen readers.
const SHORT_PLAN = { bb: 'B&B', hb: 'HB', fb: 'FB' }

export default function RatesSection({ onBookNow }) {
  const { settings, rooms } = useHotel()
  const list = rooms?.length ? rooms : DEFAULT_ROOMS

  return (
    <section id="rates" className="bg-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6 lg:px-10">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-14">
          <div>
            <p className="section-label mb-4">Tariff</p>
            <div className="gold-divider mb-6" />
            <h2 className="section-heading">
              Rates &amp;
              <br />
              <em>Policies</em>
            </h2>
          </div>
          <p className="font-sans font-light text-ink/70 max-w-md text-sm leading-relaxed md:text-right">
            Every rate we charge, for Kenyan residents and international
            visitors alike — inclusive of all taxes and applicable tariffs.
            The hotel confirms your residency at check-in.
          </p>
        </div>

        {/* The two rate tables come first: the prices are what a visitor came
            for. The booking terms follow in one closed disclosure at the foot of
            the section, so they are a tap away rather than a screen above. */}
        <div className="flex items-center gap-5 mb-8">
          <h3 className="font-sans text-[10px] uppercase tracking-[0.3em] text-primary whitespace-nowrap">The tariff</h3>
          <div className="flex-1 h-px bg-stone" />
        </div>
        {/* pr-10 on desktop keeps the last column of figures clear of the
            floating chat button. */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 lg:pr-10">
          {GUEST_TYPES.map(({ residency, heading, currency, blurb }) => (
            <div key={residency}>
              <div className="flex items-baseline justify-between gap-4 border-b border-primary/70 pb-3">
                <h3 className="font-serif text-xl text-ink">{heading}</h3>
                <span className="font-sans text-[10px] uppercase tracking-[0.25em] text-primary">{currency}</span>
              </div>
              <p className="font-sans text-[10.5px] text-ink/55 mt-2 mb-4">{blurb}</p>

              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="font-sans text-[9px] sm:text-[9.5px] uppercase tracking-[0.14em] text-ink/60">
                    <th className="py-2 pr-2 font-medium">Room</th>
                    {PLANS.map((pl) => (
                      <th key={pl.id} className="py-2 pl-1 font-medium text-right whitespace-nowrap">
                        <span aria-hidden="true">
                          <span className="sm:hidden">{SHORT_PLAN[pl.id]}</span>
                          <span className="hidden sm:inline">{pl.label}</span>
                        </span>
                        <span className="sr-only">{pl.label}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.map((room) => (
                    <tr key={room.id || room.label} className="border-t border-stone/50">
                      <td className="py-3 pr-2 font-sans text-xs text-ink/80">
                        {room.label}
                        {room.available === false && (
                          <span className="block font-sans text-[9px] uppercase tracking-[0.14em] text-ink/45 mt-1">
                            Not bookable online
                          </span>
                        )}
                      </td>
                      {PLANS.map((pl) => {
                        const rate = rateFor(room, residency, pl.id)
                        return (
                          <td
                            key={pl.id}
                            className="py-3 pl-1 text-right font-serif text-sm sm:text-[15px] text-primary whitespace-nowrap tabular-nums"
                          >
                            {rate != null ? amount(rate) : <span className="text-ink/25">—</span>}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>

        {/* Plan key, for the shortened headers a phone shows */}
        <div className="mt-6 flex flex-wrap gap-x-4 gap-y-1 font-sans text-[10px] uppercase tracking-[0.14em] text-ink/45 sm:hidden">
          {PLANS.map((pl) => (
            <span key={pl.id} className="whitespace-nowrap">
              {SHORT_PLAN[pl.id]} {pl.label}
            </span>
          ))}
        </div>

        {/* What the rate covers, and what a second guest adds */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-6 bg-mist px-6 py-6 border border-stone/60">
          <div>
            <p className="font-sans text-[9px] uppercase tracking-[0.25em] text-primary mb-2">Each rate covers</p>
            <p className="font-sans font-light text-sm text-ink/80 leading-relaxed">One guest in the room</p>
          </div>
          <div>
            <p className="font-sans text-[9px] uppercase tracking-[0.25em] text-primary mb-2">Each extra person</p>
            <p className="font-sans font-light text-sm text-ink/80 leading-relaxed">
              {formatMoney(EXTRA_GUEST_FEE.local, 'KES')} · {formatMoney(EXTRA_GUEST_FEE.intl, 'USD')} a night
            </p>
          </div>
          <div>
            <p className="font-sans text-[9px] uppercase tracking-[0.25em] text-primary mb-2">Included</p>
            <p className="font-sans font-light text-sm text-ink/80 leading-relaxed">All taxes and applicable tariffs</p>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-14 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <button type="button" onClick={() => onBookNow?.()} className="btn-primary">
            Book a Room
          </button>
          <p className="font-sans font-light text-[11.5px] text-ink/60 leading-relaxed max-w-sm">
            The booking form shows the same rates, the meal plan you choose and
            the extra-person charge before you confirm.
          </p>
        </div>

        {/* Booking terms — the rules a guest is bound by, one tap away from the
            prices instead of ~700px of reading above them. Closed by default,
            and a native <details> so it works without JavaScript and is
            announced as a disclosure to screen readers. */}
        <details className="group mt-16 border-t border-stone pt-8">
          <summary className="flex cursor-pointer list-none items-center gap-5 [&::-webkit-details-marker]:hidden">
            <h3 className="font-sans text-[10px] uppercase tracking-[0.3em] text-primary whitespace-nowrap">
              Booking terms
            </h3>
            <span className="flex-1 h-px bg-stone" aria-hidden="true" />
            <span className="flex items-center gap-2 font-sans text-[10px] uppercase tracking-[0.2em] text-primary whitespace-nowrap">
              <span className="group-open:hidden">Read terms</span>
              <span className="hidden group-open:inline">Hide terms</span>
              <svg
                width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true"
                className="transition-transform duration-200 group-open:rotate-180"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </span>
          </summary>

          <ol className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-7">
            {HOTEL_POLICIES.map((policy, i) => (
              <li key={policy.title} className="flex gap-4">
                <span className="font-serif text-sm text-gold-dark/80 pt-0.5 w-5 shrink-0 tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div>
                  <p className="font-sans text-[13px] font-medium text-ink mb-1">{policy.title}</p>
                  <p className="font-sans font-light text-[12.5px] text-ink/70 leading-relaxed">
                    {policyText(policy, settings)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </details>

      </div>
    </section>
  )
}
