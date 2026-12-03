// Brand partners shown on the landing page ("Member perks") and /partners.
//
// To add or edit a partner, change this list -- order here is display order.
//   (No offer/discount field on purpose: discount details are never
//   published -- members ask on WhatsApp and the organizers reply.)
//   howTo      Optional, only when claiming differs from the usual flow
//              (the 3 steps at the top of /partners), e.g. "Show your DoC
//              membership at their store".
//   logo       Optional path under /public (e.g. '/partners/attivi.png').
//              Without one, a typographic tile in `color` is shown.
//   logoBg     Tile background behind the logo (default white) -- e.g.
//              black for a white logo.
//   logoMark   true when the logo is a symbol only, so the brand name is
//              shown next to it.
//   color      Brand accent (hex) for the tile and category chip.
export const PARTNERS = [
  {
    id: 'attivi',
    name: 'Attivi',
    category: 'Gear',
    url: 'https://attivilife.com/',
    color: '#111111',
    tagline: 'Pickleball paddles, balls & recovery',
    description: 'Performance paddles built for the Indian game, from the all-round Flow T7 to the power-focused Force and Forge T7, plus balls and recovery gear.',
    howTo: null,
    logo: '/partners/attivi.png',
    logoBg: '#111111',
  },
  {
    id: 'pickld',
    name: 'Pickl.d',
    category: 'Hydration',
    url: 'https://pickld.co.in/',
    color: '#4E8A2C',
    tagline: 'Pickle-juice hydration shots',
    description: 'An 80ml shot of electrolytes from fermented pickle juice: helps with cramps on long sessions, zero sugar, and tested to WADA guidelines.',
    howTo: null,
    logo: '/partners/pickld.png',
  },
  {
    id: 'sake-of-health',
    name: 'Sake of Health',
    category: 'Nutrition',
    url: 'https://sakeofhealth.in/',
    color: '#D2400F',
    tagline: 'Daily supplement gummies',
    description: 'Multivitamin, iron, probiotic and athletic-performance gummies made for everyday Indian wellness, an easy habit for active players.',
    howTo: null,
    logo: '/partners/sake-of-health.png',
    logoMark: true,
  },
  {
    id: 'viblee',
    name: 'Viblee',
    category: 'Bags',
    url: 'https://www.viblee.in/',
    color: '#C99A12',
    tagline: 'Handmade bags from Bangalore',
    description: 'Handcrafted backpacks, slings and sports bags from a Bangalore studio, made to carry your paddle, kit and the coffee after.',
    howTo: null,
    logo: '/partners/viblee.png',
    logoMark: true,
  },
]

