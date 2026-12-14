# Hotel Itoya: how to edit your website

Everything below is done in your **Studio** (the editing page for your website). Change something, press **Publish**, and the website, the chatbot, the booking form and the booking emails all update together, usually within a minute.

Nothing you change here can break the website. If a box is left empty, or something is entered that does not look right (a price of "5", a broken link), the website quietly keeps its previous value for that one box.

---

## Site Settings (the first item in the left menu)

One page with the facts that appear all over the website. Change one and it changes everywhere it is shown:

| Section | What it controls |
|---|---|
| **Phone numbers** | Footer, Contact, Location, the chatbot's "call us" buttons, the privacy page, booking emails, receipts. The first number is shown first. Up to 5. |
| **WhatsApp number** | Every "WhatsApp us" button. Country code first, numbers only (example: `254714302777`). |
| **Email, street, town** | Shown in the footer, Contact, Location and booking emails. |
| **Times and hours** | Reservations team hours, front desk hours, check-in and check-out times, breakfast / lunch / dinner hours. The chatbot answers questions about these using what you type here. |
| **Social media** | The Facebook and Instagram buttons in the footer. |
| **Online booking** | The on/off switch described below. |
| **Website look** | Whether the Christmas theme appears (it starts and ends by itself). |

### Pausing online booking
Full house? Renovation? Switch **Accept online bookings** to **off** and publish. Straight away, guests who press "Book" see your message instead of the form (with buttons to call or WhatsApp you), and the booking system refuses new bookings. Switch it back **on** and publish to reopen. Existing bookings are not affected.

---

## Rooms

There is one entry for each of the four bookable rooms (Standard, Deluxe, Super Deluxe, Executive). Open one to change:

### Rates: two groups, three meal plans

Each room has its rates in two boxes of the form:

| Group | Currency | Plans |
|---|---|---|
| **Rates for Kenyan residents** | Kenya Shillings (KES) | Bed & Breakfast, Half Board, Full Board |
| **Rates for international visitors** | US Dollars (USD) | Bed & Breakfast, Half Board, Full Board |

- A rate is the price **per night for the room**. It is what guests are shown **and charged**, and it updates the room cards, the room popup, the booking form, the chatbot and the booking emails together.
- **Leave a rate box blank** to keep the rate the website already has. Every room already has its Bed & Breakfast, Half Board and Full Board rates, in both Kenyan shillings and US dollars.
- **Enter 0** to stop offering that plan.
- **These boxes are the only price list.** Nothing else on the website keeps its own copy of a rate: the room cards, the Rates & Policies tables, the booking form, the chatbot and the confirmation emails all read these same boxes, so they can never disagree — and the price a guest is quoted is the price they are charged.
- The booking form only shows the plans that have a rate. A guest picks *Kenyan resident* or *International visitor*, then a meal plan, and sees the total in the right currency. A room whose dollar rates have all been set to 0 shows "Please enquire" to international visitors.
- **A second guest costs KES 1,000 more a night, in every room.** The rate above is for one guest: a Standard Room at 3,500 is 4,500 a night for two guests, so two nights come to 9,000. The booking form adds this by itself and shows it as its own line ("Second guest") before the total, so the guest can check the arithmetic. For international visitors the same second guest is USD 16 a night (a Deluxe Room at USD 106 is 122 for two). Every room holds two people, so the second guest is the only extra charge there is. To change this figure, ask your web developer — it is set in one place, not per room.
- **International visitors reserve online and pay at the hotel.** They are never sent an M-Pesa request. The booking, the confirmation email and your admin list all show the dollar amount, the meal plan and "International".
- The hotel confirms a guest's residency at check-in with their ID or passport. International visitors upload their passport photo page (a second page, such as the visa, is optional).
- The **Rates & Policies** section, just below the room cards, opens with your eight booking terms and then lists every rate: one table for Kenyan residents in shillings, one for international visitors in dollars, every meal plan side by side, and the second-guest charge. Change a rate in the Studio and both tables follow.
- **The booking form walks the guest through six steps** — Room & Dates, Your Details, Upload ID, Review, Payment, Confirmed — with the numbered list down the left of the screen. A guest can click back to any step they have already finished, and the running total for their stay stays on screen the whole way. On a phone the numbered list becomes a "Step 2 of 5" line with a progress bar.
- **Your booking terms are printed once and quoted everywhere.** The eight terms in the Rates & Policies section (payment on arrival, day use, check-in and check-out, holding a reservation, cancellations, no-shows, prices and taxes, right of admission) are also what the chatbot answers with when a guest asks about policies, deposits, check-in, day rooms or no-shows — so the chat can never promise something the tariff says otherwise. Check-in and check-out times inside those terms come from the times you set in the Studio.



### The rest of the room

- **Maximum guests**: every room holds **two** people, so leave this at 2. The quick-search bar and the booking form both book **one room for 1 or 2 guests** and will not accept more.
- **Available for online booking**: switch **off** when that room type is full or out of service. It then shows as *Unavailable* and cannot be booked online. Switch on again to reopen it.
- **Price note**, the room's **name**, **description** and **photos**. Leave description and photos empty to keep the ones already on the website.

If a guest is in the middle of booking when you change a rate, they are not charged the old price by surprise: they are told the rate has been updated, shown the new total, and asked to confirm.

You cannot create a fifth room type or a second entry for the same room. The Studio will tell you if you try.

---

## Everything else you can edit

| Menu item | What it is |
|---|---|
| **Homepage Photos** | The slideshow at the top of the homepage, and the decorative photos in the Events section. Described below. |
| **Daily Posters** | Pizza specials, offers and notices, shown in their own "What's On" section on the homepage. Described below. |
| **Holidays & Greetings** | The holidays the website greets guests for, with their posters and photos. Described below. |
| **Gallery Images** | Photos in the gallery. They appear first, ahead of the built-in ones. |
| **Dining Menu** | Dishes and their prices. The menu on the website shows exactly what you add here. |
| **Special Events** | Events and offers shown in the Events section. Each event can hold several photos or posters; the first is the cover, shown whole (the website never crops a flyer) beside the event details, and guests can open it — or the whole set — full size. |
| **Testimonials** | Guest reviews. The section stays hidden until you add at least one. |

## Holidays & Greetings (third item in the left menu)

The website can greet guests for as many holidays in a year as you like — Christmas, Eid, Easter, Madaraka Day, Diwali, your anniversary. You set the dates once and the website does the rest: it appears on the first day, and on the day after the last day the site is exactly as plain as it always was.

**To add one**, press **Create new → Holiday** and fill in:

- **Holiday name** and **First day / Last day**. These three are the whole schedule.
- **Greeting** — the line above the big homepage headline, and the chatbot's hello. Keep it short: "Merry Christmas", "Eid Mubarak".
- **Strip message** — the line in the thin strip at the top of every page, with the booking button beside it. **On phones** takes a shorter version if you write one.
- **Invitation under the hero** — the warm "stay, dine or celebrate with us" section. Switch it off for a solemn day, or if you would rather keep to the strip.
- **Pictures & posters** — upload the holiday's **Posters**. The first sits beside the invitation section under the hero; add more (an English and a Swahili version, say) and guests swipe through them. Add any number under **More photos** and they appear in a row beneath. Portrait designs work best, and each picture needs a short **description**, because blind visitors hear it. Guests can tap any poster or photo to open it full size. Leave both empty and the website keeps its usual hotel photo.
- **Decoration** — pick a look: **Christmas** (pine garland, hanging baubles, holly on the logo, snow), **Celebration** (a gold star garland and stars — good for Diwali, Father's Day, an anniversary) or **Just a greeting** (the strip and the greeting line, with no drawings at all).

**If you are in a hurry (for example Jamhuri Day):** **Create new → Holiday**, type the name, set **First day** and **Last day** to the same date, write "Happy Jamhuri Day" as the greeting, pick **Celebration**, upload the poster under **Pictures & posters → Posters**, and press **Publish**. The website shows it within a minute. Because the pictures belong to the invitation section, keep **Show the invitation section** on for them to appear — switching it off hides the posters too.

Two things worth knowing:

- The dates repeat on the same day every year, so **Christmas only needs entering once**. Holidays that move — Eid, Easter — need their dates updated for each year; add a new holiday for the new dates and switch the old one off.
- Guests who do not want the greeting can switch it off themselves (there is a link in the footer), and they will not be asked again for that holiday.

To stop everything, including any holiday you have added, choose **Never show them** under **Site Settings → Website look → Seasonal greetings**.

## Homepage Photos (second item in the left menu)

**Homepage Photos** holds the photos for the top of the homepage, and the Events section's photos.

- **Homepage Slideshow** — the big photos at the very top. Add up to **10**; drag them into the order you want. The Studio will not let you add an 11th until you remove one, so nothing you upload is ever silently ignored.
- Until you add any of your own, the photos the website was built with are shown, so the slideshow is never empty. From your first upload onward, your photos come first and the built-in ones fill whatever slots are left — so with 9 built-in photos, your 1st upload still shows all of them, and your 2nd upload drops the last built-in one. Delete a photo and it comes back.
- **Description for screen readers** is required: blind visitors hear it, so describe what is in the photo ("Hotel lobby with armchairs").
- **Caption over the photo** is optional — a short line of type shown on that photo. Leave it blank for none.
- **Events Gallery Images** — the photos in the Events section, shown as five equal tiles. Add, delete or drag to reorder; leave the list empty to keep the built-in photos.

---

## Daily Posters

A page for the posters you put up day to day — today's pizza, a weekend offer, a notice for guests. They appear on the homepage in their own **"What's On at Itoya"** section, right after Dining. Until you add at least one poster the section is not on the website at all, so it never sits there empty.

To add one, open **Daily Posters** in the left menu and fill in:

- **Poster picture** — the design itself. Add as many posters as you like and drag them into the order you want.
- **Title under the poster** (optional) — a short label, e.g. "Pizza Friday". Leave it blank for a picture on its own.
- **Description for screen readers** — required. Blind visitors hear this, so say what the poster offers: "Pizza poster — two for one every Friday".
- **Last day to show this poster** (optional) — after this day the poster takes itself down, so a Friday special is gone on Saturday. Leave it blank for a poster that stays up.
- **Where tapping it goes** (optional) — paste a full web link (your Instagram post, say) and tapping the poster opens that. Leave it blank and tapping opens the poster full size.

To take a poster down early, delete it from the list (or set its **last day** to today) and press **Publish**. The website follows within a minute.

### Special Events with several photos

Each **Special Event** can now hold a whole set of photos or posters, not just one. Add them under **Event Photos & Posters** — you can drag several in at once. The first is the cover, shown beside the event details without being cropped, so every word on a poster stays readable. Guests tap the poster (or **View the full poster**) to open it full size; with several photos the card offers **View all N photos** and a full-size viewer with arrows.

---

## Not editable here (ask your developer)

- The longer descriptive paragraphs on the page (About, Conference, Reception, Parking and so on).
- The short description Google shows in search results, and the pre-written price range inside it.
- The standalone "page not found" screen.
- Opening the Studio for the first time, publishing a new version of the Studio itself, and where booking alerts are delivered.
