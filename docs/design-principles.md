# Dink Over Coffee — design principles

The site should feel like the community does: energetic on court, warm after.
Loud where people decide, calm where they fill in forms.

## Intensity tiers

| Page | Tier | What that means |
|---|---|---|
| Landing (`/`) | Loud | Forest hero block with court lines, hand-lettered notes, countdown, stickers, spinning badge; slow perks ticker under the header. |
| Shop (`/shop`) | High | Hand note + big heading. Product cards stay plain so the merch is the colour. |
| Ladders product page (`/ladders`) | High | One forest hero with court lines and one hand note, then plain cards. The planner demo runs the real planner; its results sit on the block panel. |
| Booking (`/events`) | Calm | Plain cards and pill inputs. The one brand moment is the "You're in." confirmation block. |
| Live DUPR ladder (`/live`) | Clarity first | Scores and standings readable at a glance: big tabular numerals, one lime "On court" pill, the podium as the only flourish (1st on the forest block, lime in dark). One hand note in the header. The empty state gets one photo and a booking button. |
| Legal, 404 | Typography only | Good type, one hand-lettered line at most. The 404 may carry one photo that plays on its joke. |
| Admin | Tokens only | Inherit colours and fonts and reuse the shared classes (`card`, `btn-*`, `input`, `heading-*`); no brand decoration. On match day the screen leads with scoring: big score inputs, the lock bar on the forest block. |

## Colour

Tokens live in `frontend/src/index.css` as `R G B` triplets and are exposed in
Tailwind (`frontend/tailwind.config.js`). Always use tokens, never hex, except
inside fixed brand art (the lime countdown card always pairs `#003D30` on lime).

| Role | Light | Dark |
|---|---|---|
| Background `bg-bg` | cream #F3EEDF | #0A1410 |
| Text `text-primary` | forest #003D30 | #EAFEF6 |
| Buttons `bg-interactive text-inverse` | forest + lime text | lime + forest text |
| Block panels `bg-block text-on-block` | forest | #12352B with a mint edge |
| Accents | `lime`, `mint`, `coffee` | same names, tuned for dark |

Pairs that must stay together: `bg-lime text-on-lime`, `bg-mint text-on-mint`,
`bg-block text-on-block`, `bg-interactive text-inverse`. Don't put
`text-inverse` on anything else (it's lime in light mode). Use `text-white`
on `bg-error`.

## Theme

Follows the device (`prefers-color-scheme`); there is no switch. The script in
`frontend/index.html` sets `.dark` before first paint and follows changes.

## Type

- **Lexend** for everything. Headings 800–900 weight, tight tracking:
  `.display-xl` (hero), `.heading-lg` (page titles), `.heading-md` (sections).
- `.eyebrow` for small uppercase labels above headings.
- **Caveat** (`.hand`) for one short, slightly rotated, coffee-coloured note
  per section at most. Never for anything people must read to act.
- Body copy 15px, line-height ~1.7. Nothing on public pages below 11px.

## Shape and motifs

- Rounded everything: cards 28px, block panels 36px, buttons and inputs fully round.
- 1.5px borders, no drop shadows on light surfaces.
- Motifs (in `frontend/src/components/brand.jsx`): `Diamond` (from the logo),
  `CourtLines` (true 20×44 ft proportions, sideways on wide panels, upright on
  phones; parent needs `relative isolate`), `Scribble`, `Sticker`, `SpinBadge`. Use them on Landing and Shop; at most one on other pages.

## Do / don't

- Do keep the primary action one tap away on phones (sticky bar on Landing).
- Do give every icon-only button an `aria-label`; selected chips get `aria-pressed`.
- Do respect `prefers-reduced-motion` (the animation classes already do).
- Don't stretch court lines; crop them.
- Don't add decoration to forms, payment, or score views.
- Don't add a theme toggle back.
- One moving strip only: the slow perks ticker under the header. No big
  scrolling banners in the page body.

## Photos

Stock and session photos live in `frontend/public/` (`session-photo.jpg`,
`photos/`). Pick shots in the brand palette (green courts, cream, lime ball),
with no text baked in. Save as JPEG, about 1400–1600px wide, quality ~82.
Decorative photos get `alt=""`. The share card (`og-image.jpg`, 1200×630) is
rendered from HTML in the same style; bump the `?v=` on its meta tags in
`frontend/index.html` whenever it changes so link previews refresh.

## Gallery ("The crew")

Group photos from sessions sit on the landing page between the
"Strangers → Friends" panel and the streak. Add photos in
`frontend/src/data/gallery.js` (instructions at the top of that file) with the
files in `frontend/public/gallery/`. The section hides itself while the list is
empty. Use real session photos only, never stock, and get the group's OK
before posting.

## Brand book

The full brand book (colour combinations, logo rules, type, social templates, copy bank, downloads) lives in `docs/brand/` and is published at `/brand` (`frontend/public/brand/index.html`). After editing anything in `docs/brand/`, run `npm run brand` in `frontend/` and commit the regenerated page.
