import { describe, it, expect } from 'vitest'
import { sha256Hex, makeNonce } from '../frontend/src/lib/googleSignIn.js'

describe('Google sign-in nonce', () => {
  it('hashes with SHA-256 as lowercase hex', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('gives Google the hash of the value Supabase gets', async () => {
    const n = await makeNonce()
    expect(n.raw).toMatch(/^[A-Za-z0-9]{40,}$/)
    expect(n.hashed).toBe(await sha256Hex(n.raw))
    expect((await makeNonce()).raw).not.toBe(n.raw)
  })
})
