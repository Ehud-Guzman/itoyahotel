/* Contact Section — reservations & enquiries */
import { useState, cloneElement } from 'react'
import { useHotel } from '../lib/hotel'
import { telHref, waLink } from '../lib/hotelData'

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000'

const initialForm = {
  name: '',
  email: '',
  phone: '',
  type: 'accommodation',
  checkin: '',
  checkout: '',
  guests: '',
  message: '',
  website_url: '', // honeypot — real visitors never see or fill this
}

function Field({ label, error, children }) {
  // The error is shown under the field as well as on it: the browser's own
  // bubble disappears the moment anything else is touched and cannot be read by
  // a screen reader, so the input gets aria-invalid and the message sits in the
  // label beside it.
  const field = error
    ? cloneElement(children, {
        'aria-invalid': true,
        className: `${children.props.className} !border-red-400`,
      })
    : children
  return (
    <div>
      <label className="block">
        <span className="block font-sans text-[9px] uppercase tracking-[0.3em] text-ink/75 mb-2">{label}</span>
        {field}
        {error && (
          <span className="mt-1.5 block font-sans text-[11px] normal-case tracking-normal text-red-600">
            {error}
          </span>
        )}
      </label>
    </div>
  )
}

const inputClass =
  'w-full border border-stone bg-cream font-sans text-sm text-ink px-4 py-3.5 outline-none focus:border-gold transition-colors duration-200 placeholder:text-ink/30'

// Local calendar date as YYYY-MM-DD. toISOString() would give the UTC date,
// which is still "yesterday" in Kenya (UTC+3) between midnight and 3am.
function toDateStr(d) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export default function ContactSection() {
  const { settings } = useHotel()
  const [formData, setFormData] = useState(initialForm)
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [errors, setErrors] = useState({})

  // A guest can't enquire about a stay that starts in the past, and check-out
  // has to be at least the night after check-in — the booking modal guards both.
  const today = toDateStr(new Date())
  const minCheckout = formData.checkin
    ? toDateStr(new Date(new Date(formData.checkin).getTime() + 86_400_000))
    : today

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    // Clear this field's message as soon as the guest starts fixing it.
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev))
  }

  // Moving check-in past the chosen check-out clears it, rather than leaving an
  // impossible range behind.
  const handleCheckIn = (e) => {
    const { value } = e.target
    setFormData((prev) => ({
      ...prev,
      checkin: value,
      checkout: prev.checkout && prev.checkout <= value ? '' : prev.checkout,
    }))
    setErrors((prev) => (prev.checkin || prev.checkout ? { ...prev, checkin: undefined, checkout: undefined } : prev))
  }

  // Checked here rather than by the browser so the message can be shown under
  // the field, in the page's own voice, and stay on screen while it is read.
  const validate = (data) => {
    const next = {}
    if (!data.name.trim()) next.name = 'Please tell us who the enquiry is from.'
    if (!data.email.trim()) next.email = 'We need an email address to reply to.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email.trim()))
      next.email = 'That email address looks incomplete — please check it.'
    if (data.phone.trim() && data.phone.replace(/\D/g, '').length < 7)
      next.phone = 'Please include the full number, with its area code.'
    if (data.checkin && data.checkout && data.checkout <= data.checkin)
      next.checkout = 'Check-out has to be at least the night after check-in.'
    return next
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const found = validate(formData)
    setErrors(found)
    if (Object.keys(found).length) {
      // Put the cursor in the first field that needs attention.
      form.querySelector(`[name="${Object.keys(found)[0]}"]`)?.focus()
      return
    }
    setSending(true)
    setError('')
    try {
      const res = await fetch(`${API}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })
      const json = await res.json()
      if (!res.ok) throw new Error([json.message, json.detail].filter(Boolean).join(' — ') || 'Could not send your enquiry.')
      setSubmitted(true)
    } catch (err) {
      setError(err.message || 'Could not send your enquiry. Please try WhatsApp or call us directly.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section id="contact" className="allow-copy bg-gradient-to-b from-cream to-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6 lg:px-10">

        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <p className="section-label mb-4">Reservations &amp; Enquiries</p>
          <div className="gold-divider mx-auto mb-8" />
          <h2 className="section-heading mb-6">
            Reserve Your Stay
            <br />
            <em>Or Plan Something Bigger</em>
          </h2>
          <p className="font-sans font-light text-ink/70 leading-relaxed text-sm">
            Whether you're booking accommodation, organising an event,
            or planning a corporate stay — our team is ready to assist.
          </p>
        </div>

        {/* Card */}
        <div className="overflow-hidden rounded-sm border border-stone shadow-sm grid grid-cols-1 lg:grid-cols-5">

          {/* Left panel — second on a phone, where the form is what the visitor
              came for and the panel used to bury it a screen further down. */}
          <div className="order-2 lg:order-none lg:col-span-2 bg-primary p-10 lg:p-12 flex flex-col gap-10">

            <div className="space-y-8">
              <p className="font-serif text-2xl text-white">Contact Information</p>

              <div>
                <p className="font-sans text-[9px] uppercase tracking-[0.3em] text-white/90 mb-2">Phone</p>
                {settings.phones.map((phone, i) => (
                  <a
                    key={phone}
                    href={telHref(phone)}
                    className={`block py-1.5 font-sans hover:text-gold transition-colors duration-200 ${i === 0 ? 'text-white' : i === 1 ? 'text-white/90' : 'text-white/80'}`}
                  >
                    {phone}
                  </a>
                ))}
              </div>

              <div>
                <p className="font-sans text-[9px] uppercase tracking-[0.3em] text-white/90 mb-2">Email</p>
                <a href={`mailto:${settings.email}`} className="inline-block py-1.5 font-sans text-white hover:text-gold transition-colors duration-200 break-all">
                  {settings.email}
                </a>
              </div>

              <div>
                <p className="font-sans text-[9px] uppercase tracking-[0.3em] text-white/90 mb-2">Location</p>
                <p className="font-sans text-white leading-relaxed text-sm">
                  {settings.addressLine}<br />
                  {settings.town}
                </p>
                <p className="font-sans text-white/90 text-xs mt-1.5">
                  Minutes from Busia Border Crossing
                </p>
              </div>

              <div>
                <p className="font-sans text-[9px] uppercase tracking-[0.3em] text-white/90 mb-2">Hours</p>
                <p className="font-sans text-white text-sm">Reservations Team · {settings.reservationsHours}</p>
                <p className="font-sans text-white text-sm mt-1">Front Desk · {settings.frontDeskHours}</p>
              </div>
            </div>

            {/* WhatsApp */}
            <a
              href={waLink(settings)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-auto flex items-center justify-center gap-3 bg-[#25D366] hover:bg-[#1fb559] text-white font-sans font-medium tracking-widest uppercase text-xs py-4 transition-colors duration-200"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="flex-shrink-0">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              WhatsApp Us
            </a>

          </div>

          {/* Right — form or success. First on a phone. */}
          <div className="order-1 lg:order-none lg:col-span-3 bg-white p-10 lg:p-12">

            {submitted ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-14 h-14 rounded-full border border-gold flex items-center justify-center mb-6">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gold">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <h3 className="font-serif text-2xl text-ink mb-3">Enquiry Received</h3>
                <p className="font-sans font-light text-ink/55 text-sm leading-relaxed max-w-xs mb-8">
                  Thank you. Our reservations team will get back to you within a few hours.
                </p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="font-sans text-xs uppercase tracking-widest text-primary border-b border-primary/30 hover:border-primary transition-colors duration-200 pb-0.5"
                >
                  Send another enquiry
                </button>
              </div>
            ) : (
              <>
                <h3 className="font-serif text-2xl text-ink mb-8">Send an Enquiry</h3>

                <form onSubmit={handleSubmit} noValidate className="space-y-5">

                  {/* Honeypot — hidden from sighted and screen-reader users alike;
                      bots that auto-fill every field trip it.
                      Named "website_url" so browsers don't autofill it with
                      saved personal/company info. */}
                  <input
                    type="text"
                    name="website_url"
                    value={formData.website_url}
                    onChange={handleChange}
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    className="absolute -left-[9999px] w-px h-px overflow-hidden"
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <Field label="Full Name *" error={errors.name}>
                      <input
                        type="text"
                        name="name"
                        required
                        maxLength={100}
                        autoComplete="name"
                        value={formData.name}
                        onChange={handleChange}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Email Address *" error={errors.email}>
                      <input
                        type="email"
                        name="email"
                        required
                        maxLength={254}
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={handleChange}
                        className={inputClass}
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <Field label="Phone Number" error={errors.phone}>
                      <input
                        type="tel"
                        name="phone"
                        maxLength={20}
                        placeholder="+254 7XX XXX XXX"
                        value={formData.phone}
                        onChange={handleChange}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Enquiry Type">
                      <select
                        name="type"
                        value={formData.type}
                        onChange={handleChange}
                        className={inputClass}
                      >
                        <option value="accommodation">Accommodation</option>
                        <option value="conference">Conference &amp; Meetings</option>
                        <option value="events">Events &amp; Occasions</option>
                        <option value="corporate">Corporate Booking</option>
                        <option value="dining">Dining Reservation</option>
                        <option value="other">General Enquiry</option>
                      </select>
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <Field label="Check-in Date">
                      <input
                        type="date"
                        name="checkin"
                        min={today}
                        value={formData.checkin}
                        onChange={handleCheckIn}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Check-out Date" error={errors.checkout}>
                      <input
                        type="date"
                        name="checkout"
                        min={minCheckout}
                        disabled={!formData.checkin}
                        value={formData.checkout}
                        onChange={handleChange}
                        className={`${inputClass} disabled:opacity-45 disabled:cursor-not-allowed`}
                      />
                    </Field>
                    <Field label="No. of Guests">
                      <select
                        name="guests"
                        value={formData.guests}
                        onChange={handleChange}
                        className={inputClass}
                      >
                        <option value="">Select</option>
                        {['1', '2', '3', '4', '5', '6–10', '11+'].map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <Field label="Message">
                    <textarea
                      name="message"
                      rows={5}
                      maxLength={3000}
                      placeholder="Tell us about your stay, requirements, or any special requests…"
                      value={formData.message}
                      onChange={handleChange}
                      className={`${inputClass} resize-none`}
                    />
                  </Field>

                  {error && (
                    <p className="font-sans text-xs text-red-500 text-center">{error}</p>
                  )}

                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full bg-primary hover:bg-primary-dark text-white font-sans font-medium tracking-widest uppercase text-xs py-4 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {sending ? 'Sending…' : 'Send Enquiry'}
                  </button>

                  <p className="font-sans text-[10px] text-ink/75 text-center">
                    We respond within a few hours · No payment required at this stage
                  </p>

                  <p className="font-sans text-[10px] text-ink/55 text-center leading-relaxed">
                    We use these details only to answer your enquiry.{' '}
                    <a href="/privacy" className="underline decoration-ink/30 underline-offset-2 hover:text-primary hover:decoration-primary">
                      Privacy Policy
                    </a>
                  </p>

                </form>
              </>
            )}

          </div>
        </div>

      </div>
    </section>
  )
}
