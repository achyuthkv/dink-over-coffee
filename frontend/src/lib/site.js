// Two sites, one app. Dink Over Coffee (the club) lives at
// www.dinkovercoffee.com. Playladder, the tool other groups use to run
// their ladders, lives on its own domain, set with VITE_PLAYLADDER_ORIGIN
// (https://playladder.in). Until that is set, Playladder stays where it
// was, under dinkovercoffee.com/ladders, and nothing here changes a link.

// The company behind both: Dink Over Coffee and Playladder.
export const COMPANY = 'Daari Tech & Lifestyle LLP'

export const DOC_ORIGIN = 'https://www.dinkovercoffee.com'
// Written out in full: Vite only fills in import.meta.env.VITE_… when it
// sees exactly that, so import.meta.env?.… stays empty in a build.
export const PLAYLADDER_ORIGIN = String(import.meta.env.VITE_PLAYLADDER_ORIGIN || '').replace(/\/+$/, '')

const here = () => (typeof window !== 'undefined' ? window.location : null)
const hostOf = (origin) => { try { return new URL(origin).hostname } catch { return '' } }

// playladder.localhost serves the Playladder side on a dev machine.
export function isPlayladderHost(hostname = here()?.hostname || '') {
  return /^(www\.)?playladder\.in$/.test(hostname) || hostname === 'playladder.localhost' ||
    (!!PLAYLADDER_ORIGIN && hostname === hostOf(PLAYLADDER_ORIGIN))
}

export function isDocHost(hostname = here()?.hostname || '') {
  return /(^|\.)dinkovercoffee\.com$/.test(hostname)
}

// Where links to Playladder pages (sign-up, scoring, club pages) point.
export const playladderOrigin = () => (isPlayladderHost() ? here().origin : PLAYLADDER_ORIGIN || here()?.origin || '')

// The Playladder home: '/' on its own domain, /ladders before it has one.
export const playladderHome = () => (isPlayladderHost() ? '/' : PLAYLADDER_ORIGIN ? `${PLAYLADDER_ORIGIN}/` : '/ladders')

// A Playladder page from anywhere: a path on Playladder, absolute from DOC.
export const playladderLink = (path) => (isPlayladderHost() || !PLAYLADDER_ORIGIN ? path : PLAYLADDER_ORIGIN + path)

// A Dink Over Coffee page from anywhere: absolute from Playladder.
export const docLink = (path) => (isPlayladderHost() ? DOC_ORIGIN + path : path)

export const isExternal = (to) => /^https?:\/\//.test(to)

// Pages that belong to Playladder. On dinkovercoffee.com they move to
// Playladder once it has its domain; /ladders becomes its home page.
const PLAYLADDER_PATHS = /^\/(ladders|host|clubs|c|join|score)(\/|$)/
// Pages that belong to Dink Over Coffee (the club's guidelines and privacy
// policy included, which cover Playladder too). On Playladder they move back.
const DOC_PATHS = /^\/(events|shop|live|fame|tournament|admin|terms|privacy)(\/|$)/

export function siteRedirect({ hostname, pathname, search, hash }) {
  if (PLAYLADDER_ORIGIN && isDocHost(hostname) && PLAYLADDER_PATHS.test(pathname)) {
    const path = pathname.replace(/^\/ladders\/?/, '/') || '/'
    return PLAYLADDER_ORIGIN + path + search + hash
  }
  if (isPlayladderHost(hostname) && DOC_PATHS.test(pathname) && !pathname.startsWith('/admin/reset')) {
    return DOC_ORIGIN + pathname + search + hash
  }
  return null
}
