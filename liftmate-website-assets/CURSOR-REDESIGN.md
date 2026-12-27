# liftmate landing page redesign: instructions for Cursor

> Read this file, then open `reference/landing-desktop.png`, `reference/landing-mobile.png` and `reference/landing-reference.html`. Redesign the existing liftmate home page to match the reference **using the site's current framework, components and styling approach**. Do not copy the reference HTML wholesale; rebuild it as proper components. Keep every existing route, link and integration working.

## 1. Keep

- The existing dark, Supabase-style theme. Exact values are in `design-tokens.css`. Map them into the existing CSS variables / Tailwind config instead of adding a second system.
- The headline copy: "Share the ride. / Split the fuel."
- The existing Find a lift, Post a trip and ID-checked cards (now restyled inside a bento grid).
- All WhatsApp click-to-chat links (`https://wa.me/<number>?text=...`): "Book a lift" → `Hi, I need a lift`, "Drive with liftmate" → `I want to drive`.

## 2. Assets in this pack

| File | Use |
|---|---|
| `logo/liftmate-logo-dark-bg.svg` | Header + footer logo (replace the current logo). Keep `alt="liftmate"`. |
| `logo/liftmate-mark-dark-bg.svg` | Logo mark alone (small spaces, WhatsApp avatar in mocks). |
| `logo/favicon.svg`, `favicon-32.png`, `apple-touch-icon-180.png` | `<link rel="icon">` and Apple touch icon. |
| `og/og-image-1200x630.png` | Open Graph + Twitter card image (`og:image`, `twitter:card=summary_large_image`). |
| `illustrations/sa-routes.svg` | Popular routes section map. Inline it (so text uses the page font) or use as `<img>` with the same `aria-label`. |
| `illustrations/hero-phone-whatsapp.png` | Fallback only. **Preferred:** build the phone as a real component (see §4) so it's crisp and editable. |
| `icons/*.svg` | 24×24 stroke icons (`currentColor`, 1.8 stroke). Use with the existing icon component or inline. If the site already uses Lucide, use the matching Lucide icons instead: route, shield-check, wallet, message-circle, triangle-alert, fuel, armchair, map-pin, check, car, arrow-right, user. |

Fonts: Inter (body), Source Code Pro (times, prices, small uppercase labels), Sora 700 (wordmark only; the SVG logo already has it outlined, so Sora is optional). Load via `next/font` or the site's existing method.

## 3. Page structure (top to bottom)

1. **Header**: logo · links (How it works, Routes, Safety, For drivers, FAQ) · buttons "Drive with liftmate" (ghost) and "Book a lift" (primary). On mobile, hide links and the ghost button (or put them in a menu).
2. **Hero**, two columns:
   - Left: pill "Runs on WhatsApp · No app to download", H1, subcopy, two CTAs, three checks (Fuel share, no surge · Driver paid at pickup · Free cancellation 24h+).
   - Right: phone mockup with a WhatsApp booking conversation + three floating cards ("Lerato K. is verified · ID · Licence · Car", "Fuel money sent R480 · at pickup 06:29", "Cape Town → Joburg Sat 06:30"). Hide floating cards below 900 px.
   - Background: 56 px grid lines (#1E1E1E) masked with a radial gradient, plus a soft green glow top-right. Keep both subtle.
3. **Trust strip**: 4 items with icons: ID and licence checked · Paid at pickup · Emergency contact · Book in WhatsApp.
4. **Bento grid** ("Everything in one chat / Lift groups, without the guesswork"): Find a lift (2 columns, route rows with mono times), Post a trip (form mock), ID-checked drivers (verification checklist), Paid at pickup (check-in ledger), Help in one tap (10111 / 112 / support).
5. **How it works**: two cards, For riders (4 steps) and For drivers (4 steps), mono step numbers 01–04.
6. **Popular routes**: route list with distance + typical fuel share, and `sa-routes.svg` in a card. Route prices come from the existing site; ideally load them from the trips API later.
7. **How the fuel share works**: explainer + example breakdown (fuel R1,920 ÷ 4 = R480 per seat + R30 booking fee = R510). Pull fee and example values from config so they match the bot.
8. **FAQ**: 5 accordion items (`<details>` or the site's accordion component), first one open.
9. **Final CTA**: "Your next trip is one message away." + buttons + **QR code** that opens the WhatsApp chat. Generate the QR from the real `wa.me` link (e.g. a QR library at build time), dark modules on #EDEDED, 168 px.
10. **Footer**: logo, the "cost-sharing lift club, not a taxi or e-hailing service" line, company name `[COMPANY NAME] (Pty) Ltd` (owner fills the exact CIPC name), Product + Legal links, © year.

## 4. Phone mockup component

Build `<WhatsAppPhone />` (or similar) as markup, not an image:
- Frame 300×610, radius 44, inner screen radius 34, colours from the `--wa-*` tokens.
- Header with the liftmate mark avatar, "liftmate", "Business account".
- Messages as data (array of `{from: 'rider'|'bot', text | card}`) so the same component can show other flows later (driver posting a trip, check-in).
- Times and seat codes use the mono font.
- `aria-hidden="true"` on the decorative phone, with a visually hidden sentence describing it: "Example WhatsApp chat: a rider books a seat with a verified driver."

## 5. Quality bar

- Responsive: single column below 900 px (see `landing-mobile.png`); no horizontal scrolling at 360 px.
- Text contrast ≥ 4.5:1 (muted text is #A0A0A0 on #121212; don't go darker).
- Buttons and links ≥ 44 px tall on touch.
- Respect `prefers-reduced-motion` for any hover/entrance animation you add.
- Lighthouse: performance ≥ 90, accessibility ≥ 95. Images: `next/image` (or equivalent), SVGs inline or optimised.
- SEO: title "liftmate · Share the ride, split the fuel", meta description from the hero subcopy, OG image, canonical URL.
- Anchor links in the header scroll to sections (`#how`, `#routes`, `#safety`, `#drivers`, `#faq`).

## 6. Don't

- Don't use the WhatsApp logo or green bubble icon as liftmate's logo or as a big brand mark. A neutral chat icon is used instead. "WhatsApp" in text is fine.
- Don't invent statistics, reviews or user counts.
- Don't call drivers "earning" or the service "rides for hire". Use fuel share / cost sharing.
