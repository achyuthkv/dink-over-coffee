import { describe, it, expect, vi, beforeEach } from 'vitest'

// A tiny stand-in for the service-role Supabase client.
const db = { community: null, notified: null, user: { id: 'u1', email: 'host@example.com' } }
vi.mock('../api/_lib/supabase.js', () => {
  const chain = (table) => {
    const q = { _update: null, _filters: {} }
    q.select = () => q
    q.eq = (k, v) => { q._filters[k] = v; return q }
    q.is = (k, v) => { q._filters[k] = v; return q }
    q.gte = () => q
    q.order = () => q
    q.limit = () => q
    q.update = (patch) => { q._update = patch; return q }
    q.maybeSingle = async () => ({ data: db.community && db.notified === null ? db.community : null })
    q.then = (resolve) => {
      if (q._update) {
        const guarded = q._filters.request_notified_at === null
        if (guarded && db.notified !== null) return resolve({ data: [] })
        db.notified = q._update.request_notified_at
        return resolve({ data: [{ id: db.community.id }] })
      }
      return resolve({ data: null })
    }
    return q
  }
  return { default: { from: chain, auth: { getUser: async (t) => (t === 'good' ? { data: { user: db.user } } : { data: { user: null }, error: { message: 'bad' } }) } } }
})

process.env.RESEND_API_KEY = 're_test'
const { default: handler } = await import('../api/host-request.js')

const call = async (token) => {
  const res = { code: 0, body: null, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  await handler({ method: 'POST', headers: { authorization: token ? `Bearer ${token}` : '', 'x-forwarded-for': String(Math.random()) }, socket: {} }, res)
  return res
}

describe('host request notice', () => {
  beforeEach(() => {
    db.community = { id: 'c1', name: 'Smash <Club>', slug: 'smash-club', city: 'Bengaluru', about: null }
    db.notified = null
    globalThis.fetch = vi.fn(async () => ({ ok: true }))
  })

  it('needs a signed-in requester', async () => {
    expect((await call(null)).code).toBe(401)
    expect((await call('bad')).code).toBe(401)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('emails the team once, with the club details escaped', async () => {
    const first = await call('good')
    expect(first.body).toEqual({ ok: true, sent: true })
    const sent = JSON.parse(fetch.mock.calls[0][1].body)
    expect(sent.to).toEqual(['dinkovercoffee@gmail.com'])
    expect(sent.reply_to).toBe('host@example.com')
    expect(sent.subject).toBe('New club request: Smash <Club>')
    expect(sent.html).toContain('Smash &lt;Club&gt;')
    expect(sent.html).not.toContain('Smash <Club>')
    const second = await call('good')
    expect(second.body).toEqual({ ok: true, sent: false })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('frees the notice for a retry when Resend fails', async () => {
    globalThis.fetch = vi.fn(async () => ({ ok: false, status: 500, text: async () => '' }))
    expect((await call('good')).code).toBe(502)
    expect(db.notified).toBe(null)
  })
})
