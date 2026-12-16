// The site's own community. Its ladders appear on /live and /fame; other
// communities' ladders live under /c/<slug>.
import { playladderOrigin } from './site.js'

export const DOC_COMMUNITY = 'dink-over-coffee'

// A community's link name: lowercase letters, digits and single hyphens,
// 3 to 40 characters (matches the check on communities.slug).
export function slugify(name) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
}

export function slugError(slug) {
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug || '')) return 'Use 3 to 40 lowercase letters, numbers or hyphens.'
  if (RESERVED.has(slug)) return 'That link is reserved. Try another.'
  return null
}

const RESERVED = new Set(['admin', 'host', 'api', 'live', 'fame', 'events', 'shop', 'brand', 'join', 'score', 'new', 'c'])

// Club pages, sign-up and scoring links are Playladder pages: they point at
// playladder.in once it has its domain (lib/site.js), wherever they are made.
export const siteOrigin = () => playladderOrigin()
export const communityUrl = (slug) => `${siteOrigin()}/c/${slug}`
export const eventUrl = (slug, id) => `${siteOrigin()}/c/${slug}/${id}`
export const signupUrl = (id, token) => `${siteOrigin()}/join/${id}?t=${token}`
export const scoreUrl = (id, token) => `${siteOrigin()}/score/${id}?t=${token}`
export const courtScoreUrl = (id, token, court) => `${siteOrigin()}/score/${id}?t=${token}&court=${court}`
