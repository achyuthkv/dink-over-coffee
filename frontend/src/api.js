const API_BASE = '/api'

async function call(endpoint, payload = {}, token) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error((data && data.error) || `API ${endpoint} failed: ${res.status}`)
  if (!data || !data.ok) throw new Error((data && data.error) || `API ${endpoint} returned not ok`)
  return data
}

export const api = {
  listSessions: () => call('sessions'),
  listPlayers: (sessionId) => call('players', { sessionId }),
  registerFree: (sessionId, player) => call('register', { sessionId, player }),
  joinWaitlist: (sessionId, player) => call('waitlist', { sessionId, player }),
  createOrder: (sessionId, player) => call('create-order', { sessionId, player }),
  confirmPayment: (payload) => call('confirm-payment', payload),
  checkWaiver: (phone) => call('waiver', { action: 'check', phone }),
  signWaiver: (phone, name, signature) => call('waiver', { action: 'sign', phone, name, signature }),
  listProducts: () => call('shop', { action: 'products' }),
  shopCreateOrder: (items, customer) => call('shop', { action: 'create-order', items, customer }),
  shopConfirmPayment: (payload) => call('shop', { action: 'confirm-payment', ...payload }),
  shopPlaceOrder: (items, customer) => call('shop', { action: 'order', items, customer }),
  tournamentBulkImport: (categoryId, rows, token) => call('tournament', { action: 'bulk-import', categoryId, rows }, token),
  tournamentRegister: (categoryId, team) => call('tournament', { action: 'register', categoryId, team }),
  tournamentCreateOrder: (categoryId, team) => call('tournament', { action: 'create-order', categoryId, team }),
  tournamentConfirmPayment: (payload) => call('tournament', { action: 'confirm-payment', ...payload }),
  createReferee: (referee, token) => call('tournament', { action: 'create-referee', ...referee }, token),
  deleteReferee: (refereeId, token) => call('tournament', { action: 'delete-referee', refereeId }, token)
}

// Cashfree's web SDK needs no public key client-side (unlike Razorpay's
// key_id) -- payment_session_id is the only client-safe token, and it's
// short-lived and order-scoped. VITE_CASHFREE_MODE ("sandbox"|"production")
// doubles as both the SDK's required `mode` value and the "is a payment
// gateway configured" signal for the free-registration fallback.
export const CASHFREE_MODE = import.meta.env.VITE_CASHFREE_MODE || ''
export const PAYMENTS_ENABLED = !!CASHFREE_MODE
// Official Dink Over Coffee WhatsApp/phone. VITE_SUPPORT_PHONE can override
// it per environment, but the site always has a number to send people to.
export const OFFICIAL_PHONE = '+91 7026262728'
export const SUPPORT_PHONE = import.meta.env.VITE_SUPPORT_PHONE || OFFICIAL_PHONE
