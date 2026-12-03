// Brand partners shown on the landing page ("Member perks") and /partners.
//
// To add or edit a partner, change this list -- order here is display order.
//   offer      Headline perk, e.g. "15% off paddles". null = generic
//              "Exclusive discount for DoC members" until confirmed.
//   howTo      How a member claims it. Codes are never published here:
//              members get them from the organizers (see claimLink in
//              Partners.jsx), so they stay members-only.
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
    offer: null,
    howTo: 'Ask us for the member code, then use it at checkout on attivilife.com.',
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
    offer: null,
    howTo: 'Ask us for the member code, then use it at checkout on pickld.co.in.',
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
    offer: null,
    howTo: 'Ask us for the member code, then use it at checkout on sakeofhealth.in.',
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
    offer: null,
    howTo: 'Ask us for the member code, then use it at checkout on viblee.in.',
    logo: '/partners/viblee.png',
    logoMark: true,
  },
]

export const GENERIC_OFFER = 'Exclusive discount for DoC members'
