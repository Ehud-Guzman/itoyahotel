import { currentSeason } from "../lib/season";

import { useState, useRef, useEffect } from "react";
import {
  FaComments,
  FaTimes,
  FaPaperPlane,
  FaWhatsapp,
  FaPhoneAlt,
  FaEnvelope,
} from "react-icons/fa";
import useBookingBarShown, { useBookingBarPushed } from "../lib/useBookingBarShown";
import { useHotel } from "../lib/hotel";
import { DEFAULT_ROOMS, DEFAULT_SETTINGS, PLANS, EXTRA_GUEST_FEE, rateFor as planRate, formatMoney, telHref, waLink } from "../lib/hotelData";
import { HOTEL_POLICIES, policyText } from "../lib/hotelPolicies";

// Live hotel facts (phones, hours, rates) from the Studio. `H` is refreshed on every
// render of the chat (see syncHotel) and the answers below read it through getters at
// the moment they are used, so an edit in the Studio changes what the chatbot says too.
const H = {
  settings: DEFAULT_SETTINGS,
  rooms: DEFAULT_ROOMS,
  get phones() { return this.settings.phones; },
  get email() { return this.settings.email; },
  get waUrl() { return waLink(this.settings); },
  phoneLines() { return this.phones.map((p) => `📞 ${p}`).join("\n"); },
  // "Bed & Breakfast KES 3,500 · Half Board KES 4,800": every plan offered to this kind of guest
  planSummary(room, residency) {
    const currency = residency === "international" ? "USD" : "KES";
    return PLANS.map((p) => [p.label, planRate(room, residency, p.id)])
      .filter(([, rate]) => rate != null)
      .map(([label, rate]) => `${label} ${formatMoney(rate, currency)}`)
      .join(" · ");
  },
  // "KES 1,000 a night for residents, USD 16 a night for international visitors"
  // — the published charge for every guest after the first, written once here.
  extraGuestLine() {
    return `${formatMoney(EXTRA_GUEST_FEE.local, "KES")} a night for residents, ${formatMoney(EXTRA_GUEST_FEE.intl, "USD")} a night for international visitors`;
  },
  rateLines() {
    const open = this.rooms.filter((r) => r.available !== false);
    const local = open
      .filter((r) => this.planSummary(r, "local"))
      .map((r) => `• **${r.label}** — ${this.planSummary(r, "local")}`);
    const intl = open
      .filter((r) => this.planSummary(r, "international"))
      .map((r) => `• **${r.label}** — ${this.planSummary(r, "international")}`);
    return [
      "**Kenyan residents** (per night):",
      ...local,
      ...(intl.length ? ["", "**International visitors** (per night, US dollars):", ...intl] : []),
      "",
      `Each rate covers one guest; every extra person in the room is charged ${this.extraGuestLine()}. ${this.policy("Prices & taxes")}`,
    ].join("\n");
  },
  // The terms are the hotel's own wording (src/lib/hotelPolicies.js) — the very
  // same strings the Rates & Policies section prints, so the chat can never
  // promise something the published tariff says otherwise.
  policy(title) {
    const p = HOTEL_POLICIES.find((x) => x.title === title);
    return p ? policyText(p, this.settings) : "";
  },
  policyLines() {
    return HOTEL_POLICIES.map((p) => `• **${p.title}** — ${policyText(p, this.settings)}`).join("\n");
  },
};
const syncHotel = ({ settings, rooms }) => { H.settings = settings; H.rooms = rooms; };

const rateFor = (tag) => {
  const r = H.rooms.find((x) => x.tag === tag);
  if (!r) return "";
  if (r.available === false) return `${r.label} is not available to book online right now`;
  const intl = H.planSummary(r, "international");
  return `Kenyan residents: ${H.planSummary(r, "local")} per night.` + (intl ? ` International visitors: ${intl} per night.` : "");
};

// A season running on the page wins over the time of day: "Merry Christmas,
// welcome to Hotel Itoya" is better in December than "Good evening". The
// holiday's own greeting comes from the Studio via src/lib/season.js.
const getGreeting = () => {
  const season = currentSeason();
  if (season?.copy?.hero) return season.copy.hero;
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

// ── Social word lists (exact-match checked before FAQ scoring) ──────────────
const GREETINGS = [
  "hi",
  "hello",
  "hey",
  "hiya",
  "howdy",
  "sup",
  "gm",
  "wagwan",
  "good morning",
  "good afternoon",
  "good evening",
  "greetings",
  "salut",
  "habari",
  "mambo",
  "niaje",
  "sasa",
  "karibu",
];
const FAREWELLS = [
  "bye",
  "goodbye",
  "good bye",
  "see you",
  "cya",
  "take care",
  "farewell",
  "later",
  "talk later",
  "see ya",
  "ttyl",
  "kwaheri",
  "bye bye",
  "good night",
  "gn",
];
const THANKS = [
  "thank you",
  "thanks",
  "thank u",
  "thankyou",
  "thx",
  "cheers",
  "appreciated",
  "appreciate it",
  "asante",
  // Swahili "thank you" as people actually type it, plus common texting shortcuts.
  // Matched exactly (no fuzzy matching: that would turn "thinks" into "thanks").
  "asanti",
  "asante sana",
  "asanti sana",
  "ahsante",
  "ahsante sana",
  "shukrani",
  "shukran",
  "thanx",
  "thnx",
  "thnks",
  "tnx",
  "tks",
  "thank you so much",
  "thanks a lot",
  "thanks so much",
  "many thanks",
  "ok thanks",
  "okay thanks",
  "ok thank you",
  "okay thank you",
  "alright thanks",
  "sure thanks",
  "cool thanks",
  "great thanks",
  "noted thanks",
  "got it thanks",
  "perfect thanks",
  "awesome thanks",
  "nice thanks",
];
const AFFIRMATIONS = [
  "ok",
  "okay",
  "alright",
  "got it",
  "understood",
  "noted",
  "sure",
  "great",
  "perfect",
  "nice",
  "cool",
  "awesome",
  "wonderful",
  "sounds good",
  "makes sense",
  "that helps",
  "that is helpful",
  "very helpful",
  "sawa",
  "sawa sawa",
  "poa",
];
const NEGATIONS = [
  "no",
  "nope",
  "nah",
  "not really",
  "nothing else",
  "that's all",
  "all good",
  "im good",
  "i'm good",
  "no thanks",
  "no thank you",
  "nothing",
  "never mind",
  "nevermind",
  "not now",
];

const FAQ = [
  // ── Check-in / Check-out ────────────────────────────────────────────────
  {
    keywords: [
      "check in",
      "check-in",
      "checkin",
      "arrival",
      "arrive",
      "arriving",
      "late arrival",
      "when can i arrive",
      "early check in",
      "early arrival",
    ],
    get answer() {
      return `${H.policy("Check-in & check-out")} Early arrivals are welcome to relax in our lobby while your room is prepared. ${H.policy("Holding a reservation")} Our front desk is staffed **${H.settings.frontDeskHours}**, so just let us know you're on the way if you will arrive late.`;
    },
  },
  {
    keywords: [
      "check out",
      "check-out",
      "checkout",
      "departure",
      "late check out",
      "when do i leave",
      "checkout time",
      "check out time",
    ],
    get answer() {
      return `Check-out is by **${H.settings.checkOutTime}**. Late check-out can be arranged with reception the evening before, subject to availability — ${H.policy("Day use")}`;
    },
  },

  // ── Feedback & Complaints ───────────────────────────────────────────────
  // Placed early deliberately: when a message ties on score with a neutral
  // facility entry (e.g. "not happy... no hot water" ties with the bathroom
  // FAQ), whichever entry appears first in this array wins the tie. A guest
  // expressing real dissatisfaction should win that tie over a fact restate.
  // 'problem'/'issue' are deliberately excluded as bare keywords — as common
  // rhetorical words ("is that a problem?") they were stealing unrelated
  // matches (e.g. a dog question) purely by having more characters than the
  // real topic's keyword.
  {
    keywords: [
      "complaint",
      "complain",
      "unhappy",
      "disappointed",
      "speak to manager",
      "manager",
      "supervisor",
      "not happy",
    ],
    get answer() { return `We're sorry to hear you've had a concern. Please contact our management team directly and we will resolve it as a priority:\n\n📞 ${H.phones[0]}\n✉️ ${H.email}\n\nYour satisfaction is everything to us.`; },
  },

  // ── Rooms ───────────────────────────────────────────────────────────────
  {
    keywords: [
      "room types",
      "types of rooms",
      "what rooms",
      "room categories",
      "accommodation options",
      "room options",
      "kinds of rooms",
    ],
    answer: `We offer four room categories:\n\n• **Standard** — comfortable essentials\n• **Deluxe** — upgraded space & furnishings\n• **Super Deluxe** — premium comfort\n• **Executive** — our finest rooms\n\nAll include en-suite bathroom, flat-screen TV, work desk, and free Wi-Fi.`,
  },
  {
    keywords: ["standard room", "standard"],
    get answer() { return `Our **Standard Rooms** offer a comfortable bed (single, twin, or king), en-suite bathroom, flat-screen TV, work desk, and complimentary Wi-Fi — everything you need for a great stay.\n\n💰 ${rateFor("Standard")}`; },
  },
  {
    keywords: ["deluxe room", "deluxe"],
    get answer() { return `**Deluxe Rooms** offer upgraded furnishings and more space — a step up in comfort and style from the Standard category.\n\n💰 ${rateFor("Deluxe")}`; },
  },
  {
    keywords: ["super deluxe", "super-deluxe", "superdeluxe"],
    get answer() { return `**Super Deluxe Rooms** combine premium décor with generous space and top-tier in-room facilities — ideal for longer stays or special occasions.\n\n💰 ${rateFor("Super Deluxe")}`; },
  },
  {
    keywords: ["executive room", "executive suite", "executive"],
    get answer() { return `Our **Executive Rooms** are the finest at Hotel Itoya — premium finishes, superior space, and exclusive amenities. Perfect for business executives and discerning guests.\n\n💰 ${rateFor("Executive")}`; },
  },
  {
    keywords: ["single room", "single bed"],
    answer:
      "We have single-bed room options available in our Standard category. Contact us and we'll confirm availability for your travel dates.",
  },
  {
    keywords: ["double room", "double bed"],
    answer:
      "Double-bed rooms are available across multiple categories. Let us know your preference when booking and we'll match you with the best option.",
  },
  {
    keywords: ["twin room", "twin bed", "two beds"],
    answer:
      "Twin-bed rooms (two separate beds) are available. Please mention your preference when booking so we can arrange accordingly.",
  },
  // ── Pricing & Booking ───────────────────────────────────────────────────
  {
    keywords: [
      "price",
      "cost",
      "rate",
      "how much",
      "tariff",
      "fee",
      "charge",
      "price list",
    ],
    get answer() { return `Our current room rates:\n\n${H.rateLines()}\n\nThe full tariff — both guest types, every meal plan, and the booking terms exactly as the hotel states them — is in the **Rates & Policies** section of this page. For a corporate/group quote or the best available rate, reach us on:\n\n📞 ${H.phones[0]}\n💬 WhatsApp us for a quick quote`; },
  },
  {
    keywords: [
      "book",
      "booking",
      "reserve",
      "reservation",
      "availability",
      "available room",
      "room available",
      "any room",
      "free room",
      "vacancy",
      "vacancies",
      "available tonight",
      "make a booking",
      "book a room",
    ],
    get answer() { return `Tap **Book Now** at the top of this page to reserve online — you choose the room, the dates and the meal plan, and the total is shown before you confirm. You can also reach us directly:\n\n📞 ${H.phones[0]}\n✉️ ${H.email}\n\nOur team responds promptly.`; },
  },
  {
    keywords: [
      "deposit",
      "advance payment",
      "prepayment",
      "pre-payment",
      "booking deposit",
    ],
    get answer() {
      return `No deposit is normally needed to reserve a room — ${H.policy("Payment on arrival")} For a group, an event, or a corporate account, reservations may ask for a deposit to guarantee the rooms; they will confirm any such arrangement with you in writing before anything is charged.`;
    },
  },
  {
    // The whole tariff sheet in one answer, built from the same source the
    // Rates & Policies section renders (src/lib/hotelPolicies.js), so the two
    // can never drift apart.
    keywords: [
      "booking terms",
      "booking policy",
      "terms and conditions",
      "terms",
      "policies",
      "policy",
      "house rules",
      "right of admission",
    ],
    get answer() {
      return `These are the hotel's published booking terms:\n\n${H.policyLines()}\n\nThe same terms appear, together with every rate we charge, in the **Rates & Policies** section of this page. If anything is unclear, ask us:\n\n📞 ${H.phones[0]}\n✉️ ${H.email}`;
    },
  },
  {
    keywords: ["day use", "day-use", "day room", "dayuse", "half day"],
    get answer() {
      return `${H.policy("Day use")}\n\nSo a day room up to 6:00 PM is billed at three-quarters of that room's nightly rate. All eight terms are listed in the **Rates & Policies** section of this page, and reception can confirm the total for your dates:\n\n📞 ${H.phones[0]}\n✉️ ${H.email}`;
    },
  },

  {
    keywords: [
      "cancellation",
      "cancel",
      "cancelling",
      "canceling",
      "cancel booking",
      "cancel reservation",
      "cancel my booking",
      "cancellation policy",
      "no show",
      "no-show",
      "did not show up",
    ],
    get answer() {
      return `${H.policy("Cancellations")} ${H.policy("No-shows")} Outside those 48 hours, just let us know so we can release the room.\n\nThese are the hotel's published booking terms — the full list is in the **Rates & Policies** section of this page. To cancel or move a booking, contact reservations:\n\n📞 ${H.phones[0]}\n✉️ ${H.email}`;
    },
  },
  {
    keywords: ["refund", "money back", "get my money back"],
    answer:
      "Refund eligibility depends on the cancellation policy applied to your booking. Contact us directly and our team will advise you on the next steps.",
  },
  {
    keywords: [
      "discount",
      "offers",
      "any offers",
      "deal",
      "promotion",
      "special offer",
      "package",
      "corporate rate",
      "group rate",
    ],
    get answer() { return `We offer corporate rates, group discounts, and seasonal packages. Contact our reservations team for the best available deal:\n\n📞 ${H.phones[0]}\n✉️ ${H.email}`; },
  },

  // ── Payment ─────────────────────────────────────────────────────────────
  {
    keywords: [
      "payment",
      "pay",
      "how to pay",
      "payment method",
      "payment options",
      "accepted payments",
      "how can i pay",
    ],
    get answer() {
      return `We accept the following payment methods:\n\n• 💵 Cash (KES & USD)\n• 📱 M-Pesa\n• 💳 Visa & Mastercard\n\n${H.policy("Payment on arrival")} Kenyan residents are quoted in shillings and international visitors in US dollars, and the hotel confirms your residency at check-in. For corporate accounts, bank transfers are also available — ask reception for details.`;
    },
  },
  {
    keywords: [
      "mpesa",
      "m-pesa",
      "mobile money",
      "mobile payment",
      "lipa na mpesa",
    ],
    answer:
      "Yes, we accept **M-Pesa** payments. Our paybill/till details will be provided at check-in or when you contact us to confirm your booking.",
  },
  {
    keywords: [
      "cash",
      "dollars",
      "usd",
      "kenya shillings",
      "kes",
      "currency",
      "foreign currency",
    ],
    answer:
      "We accept both **Kenyan Shillings (KES)** and **US Dollars (USD)**. Our front desk can also advise on nearby currency exchange services.",
  },
  {
    keywords: ["card", "credit card", "debit card", "visa", "mastercard"],
    answer:
      "We accept **Visa and Mastercard** debit/credit cards. Please inform us in advance for large transactions so we can prepare accordingly.",
  },

  // ── Dining ──────────────────────────────────────────────────────────────
  {
    keywords: [
      "restaurant",
      "dining",
      "food",
      "eat",
      "menu",
      "cuisine",
      "dining hours",
      "open for food",
      "meal",
      "meals",
      "meal time",
      "meal times",
    ],
    get answer() { return `Our restaurant serves local and international cuisine daily:\n\n• 🌅 Breakfast: ${H.settings.breakfastHours}\n• ☀️ Lunch: ${H.settings.lunchHours}\n• 🌙 Dinner: ${H.settings.dinnerHours}\n\nRoom service is available during all restaurant hours.`; },
  },
  {
    keywords: [
      "breakfast",
      "brekfast",
      "brekky",
      "morning meal",
      "when is breakfast",
      "breakfast time",
      "breakfast hours",
    ],
    get answer() {
      return `Breakfast is served daily from **${H.settings.breakfastHours}** — a hearty mix of continental and local dishes to start your day right.`;
    },
  },
  {
    keywords: ["lunch", "afternoon meal", "lunch hours", "lunch time"],
    get answer() {
      return `Lunch is served from **${H.settings.lunchHours}** daily — a varied menu of local and international options.`;
    },
  },
  {
    keywords: [
      "dinner",
      "supper",
      "suppa",
      "evening meal",
      "dinner hours",
      "dinner time",
    ],
    get answer() {
      return `Dinner is served from **${H.settings.dinnerHours}**. Join us for a relaxed evening meal with our full restaurant menu.`;
    },
  },
  {
    keywords: [
      "room service",
      "in-room dining",
      "deliver food",
      "food to room",
      "order food",
      "delivery",
      "delivered",
      "deliver",
    ],
    get answer() {
      return `Room service is available during restaurant hours (breakfast **${H.settings.breakfastHours}**, lunch **${H.settings.lunchHours}**, dinner **${H.settings.dinnerHours}**). Call reception and we will deliver your order to your room.`;
    },
  },
  {
    keywords: [
      "bar",
      "drink",
      "cocktail",
      "lounge",
      "alcohol",
      "beer",
      "wine",
      "spirits",
      "juice",
    ],
    answer:
      "Our bar and lounge is the perfect place to unwind — enjoy cocktails, cold drinks, wines, spirits, or light snacks in a relaxed atmosphere.",
  },
  {
    keywords: [
      "vegetarian",
      "vegan",
      "halal",
      "dietary",
      "allergen",
      "gluten",
      "special diet",
      "food allergy",
    ],
    answer:
      "Our kitchen can accommodate various dietary requirements including vegetarian, vegan, and halal options. Please inform us of any food allergies or special dietary needs when ordering.",
  },
  {
    keywords: ["takeaway", "takeout", "take away", "pack food", "carry out"],
    answer:
      "Yes, takeaway orders from our restaurant are available. Simply call reception or visit our restaurant to place your order.",
  },
  {
    keywords: ["coffee", "tea", "hot drink", "cappuccino", "espresso", "chai"],
    answer:
      "Our restaurant and bar serve a full selection of hot and cold beverages — coffee, tea, chai, and more — available during restaurant hours.",
  },

  // ── Conference & Events ─────────────────────────────────────────────────
  {
    keywords: [
      "conference",
      "meeting room",
      "conference room",
      "seminar",
      "workshop",
      "training",
      "delegate",
      "av equipment",
      "projector",
      "conference hall",
    ],
    answer: `Our conference hall accommodates up to **250 delegates** and features:\n\n• AV equipment & projector\n• High-speed Wi-Fi\n• Flexible seating configurations\n• Full catering service\n\nContact us for a customised conference package.`,
  },
  {
    keywords: [
      "team building",
      "corporate retreat",
      "offsite",
      "company event",
      "staff training",
      "hr event",
      "corporate team",
    ],
    answer:
      "We offer excellent facilities for corporate team building and retreats — conference hall, catering, and accommodation packages all in one place. Contact our events team for a custom proposal.",
  },
  {
    keywords: [
      "wedding",
      "bride",
      "groom",
      "ceremony",
      "bridal",
      "wedding venue",
      "wedding reception",
      "wedding package",
    ],
    answer:
      "We offer complete wedding coordination — venue, catering, décor, and more. Our events team will work with you to create the perfect day. Contact us for a personalised quote.",
  },
  {
    keywords: [
      "birthday",
      "bday",
      "birthday party",
      "celebrate birthday",
      "birthday surprise",
      "birthday celebration",
    ],
    answer:
      "We'd love to help make your birthday special! Contact us in advance and we can arrange a cake, decorations, and a birthday setup — in your room or at our restaurant.",
  },
  {
    keywords: [
      "anniversary",
      "honeymoon",
      "newlywed",
      "romantic",
      "couples getaway",
      "special occasion",
    ],
    answer:
      "Congratulations on your special occasion! Contact our team in advance and we'll arrange a romantic setup — flowers, special décor, and more — to make your stay truly unforgettable.",
  },
  {
    keywords: ["proposal", "engage", "engagement", "surprise proposal"],
    answer:
      "How exciting! Our team can help set up a memorable proposal or surprise. Contact us directly and we'll make it a moment to cherish forever.",
  },
  {
    keywords: [
      "outside catering",
      "outdoor catering",
      "catering service",
      "mobile kitchen",
      "off-site catering",
    ],
    answer:
      "We offer outside catering and mobile kitchen services — bringing Hotel Itoya cuisine directly to your venue. Contact our events team for pricing and availability.",
  },
  {
    keywords: [
      "event",
      "corporate event",
      "gala",
      "party",
      "function",
      "celebration",
      "launch",
      "product launch",
    ],
    answer:
      "We host a wide range of events — corporate galas, cultural celebrations, product launches, graduation parties, and more. Our events team handles every detail from planning to execution.",
  },
  {
    keywords: [
      "homeland itoya",
      "homeland",
      "outdoor venue",
      "outdoor event space",
      "homeland events",
    ],
    answer:
      "**Homeland Itoya** is our outdoor sister venue — spacious and perfect for large-scale events, garden parties, and cultural celebrations. Ask our events team for details and availability.",
  },
  {
    keywords: [
      "capacity",
      "how many people",
      "how many guests",
      "maximum guests",
      "event capacity",
    ],
    answer:
      "Our conference hall holds up to **250 delegates**. For outdoor events at Homeland Itoya, capacity is much larger. Contact our events team for exact figures based on your event type.",
  },

  // ── Facilities & Amenities ──────────────────────────────────────────────
  {
    keywords: [
      "parking",
      "car park",
      "vehicle",
      "free parking",
      "secure parking",
      "where to park",
      "car security",
    ],
    answer:
      "**Free, secure, and well-lit** on-site parking is available for all guests. Your vehicle is safe with us.",
  },
  {
    keywords: [
      "wifi",
      "wi-fi",
      "internet",
      "wireless",
      "broadband",
      "connection",
      "password",
      "network",
      "internet access",
    ],
    answer:
      "Complimentary **high-speed Wi-Fi** is available throughout the hotel — in rooms, the restaurant, bar, and conference hall. The password is provided at reception and in your room.",
  },
  {
    keywords: [
      "gym",
      "fitness",
      "fitness centre",
      "workout",
      "exercise",
      "weights",
      "treadmill",
    ],
    answer:
      "Our **fitness centre** with modern equipment is available to all guests. Ask at reception for access hours.",
  },
  {
    keywords: [
      "pool",
      "swimming pool",
      "swim",
      "swimming",
      "swimming instructor",
    ],
    answer:
      "We don't have a swimming pool on-site. Our fitness centre and spa are available if you'd like to unwind, and reception can point you to nearby options if a pool is important for your stay.",
  },
  {
    keywords: [
      "spa",
      "massage",
      "wellness",
      "treatment",
      "pamper",
      "body treatment",
      "facial",
    ],
    answer:
      "Our **spa** offers a range of relaxing treatments and massages. Ask at reception for the treatment menu, availability, and pricing.",
  },
  {
    keywords: [
      "air conditioning",
      "ac",
      "air con",
      "aircon",
      "fan",
      "temperature",
      "heating",
    ],
    answer:
      "All our rooms are equipped with **air conditioning** to ensure your comfort regardless of the weather.",
  },
  {
    keywords: ["hot water", "shower", "bath", "bathroom", "en suite"],
    answer:
      "All rooms feature private **en-suite bathrooms with hot water showers**. If you experience any issues, contact reception immediately.",
  },
  {
    keywords: [
      "tv",
      "television",
      "cable",
      "dstv",
      "channels",
      "satellite",
      "entertainment",
    ],
    answer:
      "All rooms include a **flat-screen TV** with cable/satellite channels for your entertainment.",
  },
  {
    keywords: [
      "minibar",
      "fridge",
      "refrigerator",
      "kettle",
      "tea",
      "coffee in room",
      "in-room drinks",
    ],
    answer:
      "In-room amenities vary by category. Please ask when booking and we'll confirm exactly what's included in your chosen room type.",
  },
  {
    keywords: [
      "safe deposit box",
      "room safe",
      "in-room safe",
      "store valuables",
      "valuables",
      "locker",
    ],
    answer:
      "In-room safes and safety deposit facilities are available for securing your valuables. Ask reception for assistance.",
  },
  {
    keywords: [
      "luggage",
      "baggage",
      "bags",
      "store luggage",
      "luggage storage",
      "left luggage",
      "bag storage",
      "store bags",
      "leave my bags",
      "keep my bags",
    ],
    answer:
      "We offer **luggage storage** for guests — whether you arrive before check-in or need to leave bags after check-out. Just speak to reception.",
  },
  {
    keywords: [
      "laundry",
      "dry cleaning",
      "washing",
      "iron",
      "ironing",
      "press clothes",
      "wash clothes",
    ],
    answer:
      "Laundry and dry cleaning services are available for guests. Leave your items with reception or housekeeping and we'll take care of them promptly.",
  },
  {
    keywords: [
      "power",
      "electricity",
      "generator",
      "power backup",
      "power cut",
      "load shedding",
      "blackout",
    ],
    answer:
      "Hotel Itoya has **backup generator power** to ensure your stay is uninterrupted during any power outages.",
  },
  {
    keywords: [
      "plug",
      "socket",
      "adapter",
      "power outlet",
      "voltage",
      "charger",
      "plug type",
    ],
    answer:
      "Our rooms have standard **Kenyan power sockets (Type G, 240V)**. We recommend bringing a travel adapter if your devices use a different plug type.",
  },
  {
    keywords: [
      "print",
      "printing",
      "photocopy",
      "scan",
      "business center",
      "business centre",
      "secretarial",
      "fax",
    ],
    answer:
      "Business services including **printing, photocopying, and scanning** are available. Ask at reception and we'll assist you.",
  },

  // ── Safety & Health ─────────────────────────────────────────────────────
  {
    keywords: [
      "safe",
      "safety",
      "security",
      "cctv",
      "secure",
      "is it safe",
      "24 hour security",
    ],
    answer:
      "Your safety is our priority. Hotel Itoya has **24-hour security**, CCTV surveillance, and in-room safes. Our premises are well-lit and monitored around the clock.",
  },
  {
    keywords: [
      "emergency",
      "first aid",
      "doctor",
      "medical",
      "hospital",
      "ambulance",
      "sick",
      "ill",
      "unwell",
    ],
    get answer() {
      return `In a medical emergency, contact reception immediately — we have first aid on site and can arrange transport to the nearest hospital. **Reception is open ${H.settings.frontDeskHours}.**`;
    },
  },
  {
    keywords: ["fire", "fire safety", "fire exit", "evacuation", "fire alarm"],
    answer:
      "Hotel Itoya complies with all fire safety regulations. Fire exits are clearly marked throughout the property and our staff are trained in emergency procedures.",
  },
  {
    keywords: [
      "smoking",
      "smoke",
      "cigarette",
      "non-smoking",
      "smoking room",
      "vape",
      "shisha",
    ],
    answer:
      "Hotel Itoya is a **non-smoking property**. Designated smoking areas are available outside — ask reception for their location.",
  },

  // ── Families & Children ─────────────────────────────────────────────────
  {
    keywords: [
      "children",
      "kid",
      "child",
      "family",
      "baby",
      "infant",
      "toddler",
      "family room",
      "family friendly",
      "bring kids",
    ],
    answer:
      "Hotel Itoya warmly welcomes families! We can arrange extra beds, baby cots, and family-friendly room setups. Please tell us what your family needs when you book so we can prepare in advance.",
  },
  {
    keywords: [
      "extra bed",
      "additional bed",
      "rollaway bed",
      "cot",
      "baby cot",
      "crib",
      "baby bed",
    ],
    get answer() { return `Extra beds and baby cots are available on request, subject to room size and availability. An extra bed counts as an extra guest: ${H.extraGuestLine()}. Please mention it when booking so we can prepare in advance.`; },
  },
  {
    keywords: [
      "kids menu",
      "children menu",
      "food for kids",
      "child food",
      "children food",
    ],
    answer:
      "Our restaurant can prepare **child-friendly meals** on request. Please inform the kitchen of any dietary preferences or allergies for your little ones.",
  },

  // ── Local Area ──────────────────────────────────────────────────────────
  {
    keywords: [
      "nearby",
      "near hotel",
      "close by",
      "what to do",
      "to do around",
      "activities",
      "attractions",
      "things to do",
      "sightseeing",
      "explore busia",
      "busia town",
    ],
    answer:
      "Busia is a vibrant border town with plenty to explore:\n\n• Busia market & shopping\n• Kenya-Uganda border crossing\n• Local restaurants & cultural spots\n\nAsk our reception team for personalised recommendations!",
  },
  {
    keywords: [
      "atm",
      "cash machine",
      "bank",
      "banking",
      "withdraw money",
      "where is atm",
    ],
    answer:
      "ATMs and banking services are available in **Busia town**, a short distance from the hotel. Our reception team can guide you to the nearest ones.",
  },
  {
    keywords: [
      "pharmacy",
      "chemist",
      "medicine",
      "drug store",
      "hospital nearby",
      "clinic",
    ],
    answer:
      "Pharmacies, chemists, and medical facilities are available in Busia town within easy reach. Reception can point you to the nearest one.",
  },
  {
    keywords: [
      "supermarket",
      "shopping",
      "market",
      "buy groceries",
      "shop nearby",
      "mall",
    ],
    answer:
      "Busia town has several supermarkets and a busy local market within easy reach of the hotel. Reception can advise on the closest options.",
  },
  {
    keywords: [
      "fuel",
      "petrol",
      "gas station",
      "petrol station",
      "diesel",
      "fill up",
    ],
    answer:
      "Petrol stations are available in Busia town, close to the hotel. Ask reception for the nearest one.",
  },
  {
    keywords: [
      "border",
      "busia border",
      "kenya uganda border",
      "crossing",
      "cross",
      "immigration",
      "customs",
      "border crossing",
    ],
    answer:
      "Hotel Itoya is conveniently located right near the **Kenya-Uganda border** in Busia. Reception can advise on the crossing process and any current requirements.",
  },
  {
    keywords: [
      "quiet",
      "noise",
      "noisy",
      "peaceful",
      "silent",
      "disturbance",
      "loud",
    ],
    answer:
      "We strive to provide a peaceful environment for all guests. If you experience any noise disturbances during your stay, please contact reception immediately and we will address it.",
  },

  // ── Transport ───────────────────────────────────────────────────────────
  {
    keywords: [
      "airport",
      "shuttle",
      "transfer",
      "taxi",
      "pickup",
      "pick up",
      "transport",
      "rent a car",
      "car rental",
      "boda boda",
      "matatu",
      "uber",
      "bolt",
    ],
    answer:
      "We can arrange **airport transfers and shuttle services** upon request. We can also advise on local taxis, boda bodas, and matatus. Contact us in advance to arrange.",
  },

  // ── Pets ────────────────────────────────────────────────────────────────
  {
    keywords: ["pets", "dog", "cat", "animal", "pet friendly", "bring my pet"],
    answer:
      "We are unable to accommodate pets on the premises. If you travel with a service animal, please contact us in advance and we will do our best to assist.",
  },

  // ── Accessibility ────────────────────────────────────────────────────────
  {
    keywords: [
      "wheelchair",
      "disabled",
      "accessible",
      "disability",
      "mobility",
      "special needs",
      "handicap",
    ],
    answer:
      "We are committed to making every guest comfortable. Please contact us in advance with your specific accessibility requirements so we can make the best arrangements for your stay.",
  },

  // ── Feedback & Complaints ───────────────────────────────────────────────
  {
    keywords: [
      "review",
      "tripadvisor",
      "google review",
      "rating",
      "feedback",
      "rate us",
      "leave a review",
    ],
    answer:
      "We'd love to hear about your experience! Leave us a review on **Google** or **TripAdvisor** — search for **Hotel Itoya Busia**. Your feedback helps us serve you better.",
  },
  {
    keywords: [
      "instagram",
      "facebook",
      "social media",
      "follow us",
      "tiktok",
      "twitter",
    ],
    answer:
      "Find us on social media for the latest updates, offers, and highlights. Search **Hotel Itoya** or **Ayoti Group** on your preferred platform.",
  },

  // ── Bot identity & help ─────────────────────────────────────────────────
  {
    keywords: [
      "who are you",
      "what are you",
      "are you a bot",
      "are you human",
      "are you ai",
      "are you real",
      "robot",
      "chatbot",
      "chatgpt",
      "virtual assistant",
      "bot",
      "your name",
      "talk to a human",
      "speak to a human",
      "chat with a human",
      "real human",
    ],
    answer:
      "I'm the **Hotel Itoya virtual concierge** — here to answer your questions instantly, any time of day. For anything I can't handle, our human team is just a call or WhatsApp away!",
  },
  {
    keywords: [
      "how are you",
      "how are you doing",
      "hows it going",
      "how's it going",
      "hru",
    ],
    answer:
      "I'm doing wonderfully, thank you for asking! Ready to help make your Hotel Itoya experience exceptional. What can I do for you?",
  },
  {
    keywords: [
      "help",
      "what can you do",
      "what do you know",
      "how can you help",
      "options",
      "what can i ask",
    ],
    answer:
      "I can help you with:\n\n• Room types & availability\n• Check-in & check-out times\n• Dining hours & menu info\n• Conference & event facilities\n• Payments, Wi-Fi & amenities\n• Location & transport\n• Bookings & pricing\n• Special occasions & more!\n\nJust ask away!",
  },

  // ── Contact & About ─────────────────────────────────────────────────────
  {
    keywords: [
      "contact",
      "phone",
      "call",
      "email",
      "reach",
      "telephone",
      "number",
      "reception",
      "front desk",
    ],
    get answer() { return `Our front desk hours are **${H.settings.frontDeskHours}**:\n\n${H.phoneLines()}\n✉️ ${H.email}\n\nOr WhatsApp us for a quick response.`; },
  },
  {
    keywords: [
      "whatsapp",
      "whats app",
      "message us",
      "text us",
      "chat with us",
    ],
    get answer() { return `WhatsApp us at **${H.phones[0]}** — we typically respond within minutes during business hours.`; },
  },
  {
    keywords: [
      "location",
      "address",
      "where are you",
      "how to get",
      "how do i get",
      "how do we get",
      "how to reach",
      "how far",
      "how far is it",
      "distance from",
      "far from",
      "coming from",
      "directions",
      "map",
      "find you",
      "where is hotel itoya",
      "located",
    ],
    answer: `We are on **B1 Kisumu-Busia Road, Busia, Kenya** — right near the Kenya-Uganda border.\n\n• From Nairobi: ~7–9 hrs via A104\n• From Kisumu: ~2–3 hrs via A1\n• From Kampala: ~2.5–4 hrs via A109 (includes border crossing)`,
  },
  {
    keywords: [
      "ayoti",
      "ayoti group",
      "who owns",
      "management",
      "parent company",
      "owner",
    ],
    answer:
      "Hotel Itoya is proudly part of the **Ayoti Group** — a trusted hospitality and business group operating across East Africa.",
  },
  {
    keywords: [
      "about the hotel",
      "about this hotel",
      "about your hotel",
      "about hotel itoya",
      "what is hotel itoya",
      "hotel itoya",
      "overview",
    ],
    answer:
      "Hotel Itoya is a **premier business hotel** in Busia, Kenya — on the Kenya-Uganda border. We offer 59 rooms, a full-service restaurant, conference facilities, spa, gym, event services, and more, all under the Ayoti Group.",
  },

  // ── Generic catch-alls — half-weighted so specific entries always win ────
  {
    generic: true,
    keywords: ["room", "suite", "accommodation", "stay", "bed", "king"],
    answer:
      "We offer **59 well-appointed rooms** across four categories: Standard, Deluxe, Super Deluxe, and Executive. All include en-suite bathrooms, TV, work desk, and free Wi-Fi.",
  },
];

// ── Social reply sets ────────────────────────────────────────────────────────
const GREETING_REPLIES = [
  `${getGreeting()}! Great to hear from you. How can I help you today? Feel free to ask about our rooms, dining, conference facilities, or anything else.`,
  `${getGreeting()}! Welcome to Hotel Itoya. What can I assist you with today?`,
  `${getGreeting()}! Happy to help. Ask me anything about Hotel Itoya — rooms, dining, events, location, and more.`,
];

const exact = (list, lower) => {
  const clean = lower
    .replace(/[,!?.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return list.some((w) => clean === w || lower === w);
};

// Whole-word keyword matching — a substring check would make "parking" hit
// "king", "will" hit "ill", "weather" hit "eat", etc. Each word also accepts
// a plural "s"/"es" or past tense "d"/"ed" so 'shower' still matches "showers"
// and 'iron' still matches "ironed".
const KW_REGEX = new Map();
const matchesWord = (text, kw) => {
  let re = KW_REGEX.get(kw);
  if (!re) {
    const pattern = kw
      .split(/\s+/)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:ed|d|es|s)?")
      .join("\\s+");
    re = new RegExp(`\\b${pattern}\\b`);
    KW_REGEX.set(kw, re);
  }
  return re.test(text);
};

const SOCIAL_REPLIES = [
  [
    FAREWELLS,
    () =>
      "Goodbye! We look forward to welcoming you at Hotel Itoya. Have a wonderful day!",
  ],
  [
    THANKS,
    () => "You're most welcome! Is there anything else I can help you with?",
  ],
  [
    GREETINGS,
    () => GREETING_REPLIES[Math.floor(Math.random() * GREETING_REPLIES.length)],
  ],
  [
    AFFIRMATIONS,
    () =>
      "Great! Feel free to ask if you need anything else about Hotel Itoya.",
  ],
  [
    NEGATIONS,
    () =>
      "No problem at all! Feel free to reach out anytime — we look forward to welcoming you at Hotel Itoya.",
  ],
];

// Weighted scoring: longer keyword phrases are more specific and score higher.
// Ties are broken by the longest single keyword matched (so "conference
// charges" goes to conference, not pricing), and `generic: true` entries score
// at half weight so any specific entry beats a catch-all.
const findAnswer = (question) => {
  // Normalize common texting shorthand ("r u ok", "whats ur name") to full
  // words so keyword phrases written in full English still match them.
  const lower = question
    .toLowerCase()
    .trim()
    .replace(/\bur\b/g, "your")
    .replace(/\bu\b/g, "you")
    .replace(/\br\b/g, "are");
  if (!lower) return null;

  for (const [list, reply] of SOCIAL_REPLIES) {
    if (exact(list, lower)) return reply();
  }

  let best = null;
  let bestScore = 0;
  let bestKwLen = 0;
  for (const entry of FAQ) {
    let score = 0;
    let kwLen = 0;
    for (const kw of entry.keywords) {
      if (matchesWord(lower, kw)) {
        score += kw.split(/\s+/).length * (entry.generic ? 0.5 : 1);
        kwLen = Math.max(kwLen, kw.length);
      }
    }
    if (
      score > bestScore ||
      (score === bestScore && score > 0 && kwLen > bestKwLen)
    ) {
      bestScore = score;
      bestKwLen = kwLen;
      best = entry;
    }
  }
  if (best) return best.answer;

  // Not an FAQ hit — a lone "thanks bro" / "hello there" / "sawa" should still
  // get a social reply instead of the contact fallback. Short messages only:
  // "hello, do you offer pizzas" is a real question, not a greeting.
  if (lower.split(/\s+/).length <= 4) {
    for (const [list, reply] of SOCIAL_REPLIES) {
      if (list.some((w) => matchesWord(lower, w))) return reply();
    }
  }
  return null;
};

const QUICK_CHIPS = [
  { label: "Room types", query: "what room types do you have" },
  { label: "Dining hours", query: "what are the dining hours" },
  { label: "Conference", query: "conference facilities" },
  { label: "Location", query: "where are you located" },
  { label: "Parking", query: "do you have parking" },
  { label: "Contact", query: "how do I contact you" },
];

// Renders **bold** and \n line breaks
const MsgText = ({ text }) => (
  <span>
    {text.split("\n").map((line, i, arr) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      return (
        <span key={i} className={i < arr.length - 1 ? "block" : ""}>
          {parts.map((p, j) =>
            p.startsWith("**") && p.endsWith("**") ? (
              <strong key={j}>{p.slice(2, -2)}</strong>
            ) : (
              p
            ),
          )}
        </span>
      );
    })}
  </span>
);

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "bot",
      content: `${getGreeting()}, welcome to Hotel Itoya!\n\nHow can I assist you today? Ask me about rooms, dining, conference facilities, or anything else.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showChips, setShowChips] = useState(true);
  const [mobileScrolled, setMobileScrolled] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  // Lift above the booking bar only while the bar is actually on screen
  // (it's a lg:-only element, so ignore its state on smaller viewports).
  // A bar the guest has pushed down is out of the way, so the button drops back.
  const { shown: barShown } = useBookingBarShown();
  const barPushed = useBookingBarPushed();
  const hotel = useHotel();
  syncHotel(hotel);   // answers read the live settings and rates from here
  const atTop =
    barShown && !barPushed && typeof window !== "undefined" && window.innerWidth >= 1024;

  useEffect(() => {
    const handleScroll = () => setMobileScrolled(window.scrollY > 80);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const send = (text) => {
    if (!text.trim() || loading) return;
    setShowChips(false);
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setLoading(true);
    setTimeout(() => {
      const answer = findAnswer(text);
      setMessages((prev) => [
        ...prev,
        { role: "bot", content: answer, isFallback: !answer },
      ]);
      setLoading(false);
    }, 700);
  };

  return (
    <>
      {!isOpen && (
        <>
          {/* Desktop — floating circle, lifts above booking bar when it's visible */}
          <button
            onClick={() => setIsOpen(true)}
            className={`hidden lg:flex fixed ${atTop ? "bottom-28" : "bottom-6"} right-6 z-50 h-14 w-14 items-center justify-center rounded-full bg-gold text-white shadow-xl shadow-gold/30 transition-all duration-500 hover:scale-105 hover:shadow-2xl`}
            aria-label="Open chat"
          >
            <FaComments size={22} />
          </button>

          {/* Mobile — full bar at top, small circle when scrolled */}
          {!mobileScrolled ? (
            <button
              onClick={() => setIsOpen(true)}
              className="lg:hidden fixed bottom-0 inset-x-0 z-50 flex items-center justify-center gap-2.5 bg-gold text-white py-3.5 shadow-[0_-4px_20px_rgba(0,0,0,0.12)] transition-all duration-500"
            >
              <FaComments size={16} aria-hidden="true" />
              <span className="text-[11px] uppercase tracking-[0.28em] font-medium">
                Chat with us
              </span>
            </button>
          ) : (
            <button
              onClick={() => setIsOpen(true)}
              className="lg:hidden fixed bottom-5 right-4 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-gold text-white shadow-lg shadow-gold/30 transition-all duration-500"
              aria-label="Open chat"
            >
              <FaComments size={18} />
            </button>
          )}
        </>
      )}

      {isOpen && (
        <div
          className={`fixed ${atTop ? "bottom-28" : "bottom-4"} right-3 sm:right-6 z-50 flex h-[520px] w-[calc(100vw-1.5rem)] sm:w-[380px] max-w-[380px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl shadow-black/10 border border-stone/20 transition-all duration-500`}
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-ink px-5 py-4">
            <div>
              <h3 className="font-serif text-base text-white">
                Hotel Itoya Concierge
              </h3>
              <p className="text-[10px] uppercase tracking-[0.2em] text-gold">
                Online · Replies instantly
              </p>
            </div>
            <div className="flex items-center gap-3">
              <a
                href={H.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-green-400 hover:text-green-300 transition-colors"
                title="Chat on WhatsApp"
              >
                <FaWhatsapp size={20} />
              </a>
              <button
                onClick={() => setIsOpen(false)}
                className="text-white/60 hover:text-white transition-colors"
                aria-label="Close chat"
              >
                <FaTimes size={18} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-gold text-white rounded-br-sm"
                      : "bg-stone/30 text-ink/80 border border-stone/20 rounded-bl-sm"
                  }`}
                >
                  {msg.isFallback ? (
                    <span>
                      <span className="block">
                        Need further assistance or clarification? Our dedicated
                        team is always happy to help. Please reach out to us
                        directly, and we’ll be delighted to assist you:
                      </span>

                      <span className="mt-2.5 flex flex-col gap-1.5">
                        {/* WhatsApp */}
                        <a
                          href={H.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg bg-green-500 px-3 py-2 text-white text-xs font-medium hover:bg-green-600 transition-colors"
                        >
                          <FaWhatsapp size={13} /> Chat on WhatsApp
                        </a>

                        {/* Phones: as many as the hotel lists in the Studio */}
                        {H.phones.map((phone) => (
                          <a
                            key={phone}
                            href={telHref(phone)}
                            className="inline-flex items-center gap-2 rounded-lg bg-ink px-3 py-2 text-white text-xs font-medium hover:bg-ink/80 transition-colors"
                          >
                            <FaPhoneAlt size={11} /> Call {phone}
                          </a>
                        ))}

                        {/* Email */}
                        <a
                          href={`mailto:${H.email}`}
                          className="inline-flex items-center gap-2 rounded-lg border border-gold/60 bg-gold/10 px-3 py-2 text-ink text-xs font-medium hover:bg-gold hover:text-white transition-colors"
                        >
                          <FaEnvelope size={11} /> {H.email}
                        </a>
                      </span>
                    </span>
                  ) : (
                    <MsgText text={msg.content} />
                  )}
                </div>
              </div>
            ))}

            {/* Quick reply chips — visible until first user message */}
            {showChips && (
              <div className="flex flex-wrap gap-2 pt-1">
                {QUICK_CHIPS.map(({ label, query }) => (
                  <button
                    key={label}
                    onClick={() => send(query)}
                    className="rounded-full border border-primary/40 bg-primary/5 px-3 py-1.5 text-xs text-primary hover:bg-primary hover:text-white transition-all"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {/* Typing indicator */}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm bg-stone/30 border border-stone/20 px-4 py-3">
                  <span className="flex gap-1 items-center">
                    {[0, 150, 300].map((delay) => (
                      <span
                        key={delay}
                        className="h-1.5 w-1.5 rounded-full bg-gold/60 animate-bounce"
                        style={{ animationDelay: `${delay}ms` }}
                      />
                    ))}
                  </span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2 border-t border-stone/20 px-4 py-3"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything..."
              className="flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink/30"
              disabled={loading}
            />
            <button
              type="submit"
              className="rounded-full bg-gold p-2 text-white transition hover:bg-gold-dark disabled:opacity-40"
              disabled={loading || !input.trim()}
            >
              <FaPaperPlane size={14} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
