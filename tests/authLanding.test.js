import { describe, it, expect } from 'vitest'
import { authLandingPath, authLinkError } from '../frontend/src/lib/authLanding.js'

const at = (pathname, hash = '', search = '') => ({ pathname, hash, search })

describe('auth email landings', () => {
  it('moves a sign-up confirmation that lands on the home page to /admin', () => {
    expect(authLandingPath(at('/', '#access_token=x&refresh_token=y&type=signup'))).toBe('/admin')
    expect(authLandingPath(at('/', '#access_token=x&type=invite'))).toBe('/admin')
  })
  it('sends a password reset to the reset page', () => {
    expect(authLandingPath(at('/', '#access_token=x&type=recovery'))).toBe('/admin/reset')
  })
  it('sends an expired link to /admin and keeps the error', () => {
    const loc = at('/', '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')
    expect(authLandingPath(loc)).toBe('/admin')
    expect(authLinkError(loc)).toBe('otp_expired')
  })
  it('leaves ordinary pages and the right landing alone', () => {
    expect(authLandingPath(at('/'))).toBe(null)
    expect(authLandingPath(at('/events', '', '?code=ABC'))).toBe(null)
    expect(authLandingPath(at('/admin', '#access_token=x&type=signup'))).toBe(null)
    expect(authLandingPath(at('/admin/reset', '#access_token=x&type=recovery'))).toBe(null)
  })
})
