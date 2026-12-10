import { useEffect, useRef, useState } from 'react'
import { api, CASHFREE_MODE, PAYMENTS_ENABLED } from '../api.js'
import { getCashfree } from '../lib/loadCashfree.js'
import HoldTimer from './HoldTimer.jsx'
import { LoadingNote, Skeleton } from './brand.jsx'

function ProductImageCarousel({ images, name }) {
  const [index, setIndex] = useState(0)
  const scrollRef = useRef(null)

  function handleScroll() {
    const el = scrollRef.current
    if (!el || el.clientWidth === 0) return
    setIndex(Math.round(el.scrollLeft / el.clientWidth))
  }

  if (!images || images.length === 0) {
    return (
      <div className="aspect-square rounded-2xl bg-surface-alt overflow-hidden grid place-items-center">
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-muted" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>
      </div>
    )
  }

  if (images.length === 1) {
    return (
      <div className="aspect-square rounded-2xl bg-surface-alt overflow-hidden">
        <img src={images[0]} alt={name} className="w-full h-full object-cover" />
      </div>
    )
  }

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="aspect-square rounded-2xl bg-surface-alt overflow-x-auto flex snap-x snap-mandatory scrollbar-hide"
      >
        {images.map((src, i) => (
          <img key={i} src={src} alt={`${name} ${i + 1}`} className="w-full h-full object-cover shrink-0 snap-center" />
        ))}
      </div>
      <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-black/30 px-1.5 py-1">
        {images.map((_, i) => (
          <span key={i} className={`w-1.5 h-1.5 rounded-full transition ${i === index ? 'bg-white' : 'bg-white/40'}`} />
        ))}
      </div>
    </div>
  )
}

export default function ShopTab() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [selections, setSelections] = useState({})
  const [orderItems, setOrderItems] = useState([])
  const [customer, setCustomer] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('doc_shop_customer') || '{}')
      return { name: saved.name || '', phone: saved.phone || '', email: saved.email || '', address: saved.address || '', city: saved.city || '', pincode: saved.pincode || '' }
    } catch { return { name: '', phone: '', email: '', address: '', city: '', pincode: '' } }
  })
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [holdExpiresAt, setHoldExpiresAt] = useState(null)
  const [success, setSuccess] = useState(null)

  useEffect(() => {
    api.listProducts()
      .then(({ products }) => setProducts(products))
      .catch(e => setLoadError(e.message || 'Could not load products'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { if (PAYMENTS_ENABLED) getCashfree(CASHFREE_MODE) }, [])

  function selectionFor(product) {
    return selections[product.id] || { size: product.sizes?.[0] || null, quantity: 1 }
  }

  function updateSelection(productId, patch) {
    setSelections(s => ({ ...s, [productId]: { ...selectionFor({ id: productId }), ...s[productId], ...patch } }))
  }

  function addToOrder(product) {
    const sel = selectionFor(product)
    if (product.sizes?.length > 0 && !sel.size) { setError('Select a size first'); return }
    setError(null)
    setOrderItems(items => {
      const idx = items.findIndex(i => i.productId === product.id && i.size === sel.size)
      if (idx >= 0) {
        const next = [...items]
        next[idx] = { ...next[idx], quantity: next[idx].quantity + sel.quantity }
        return next
      }
      return [...items, { productId: product.id, name: product.name, price: product.price, size: sel.size, quantity: sel.quantity }]
    })
    updateSelection(product.id, { quantity: 1 })
  }

  function removeItem(idx) {
    setOrderItems(items => items.filter((_, i) => i !== idx))
  }

  function updateItemQty(idx, delta) {
    setOrderItems(items => items.map((item, i) => i === idx ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item))
  }

  function updateCustomer(k, v) {
    setCustomer(c => ({ ...c, [k]: v }))
  }

  const total = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0)

  function validate() {
    if (orderItems.length === 0) return 'Add at least one item to your order'
    if (!customer.name.trim() || customer.name.trim().length < 2) return 'Enter your name'
    if (!/^[0-9]{10}$/.test(customer.phone.trim())) return 'Enter a valid 10-digit phone number'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) return 'Enter a valid email address'
    if (!customer.address.trim() || customer.address.trim().length < 5) return 'Enter your shipping address'
    if (!customer.city.trim()) return 'Enter your city'
    if (!/^[0-9]{6}$/.test(customer.pincode.trim())) return 'Enter a valid 6-digit pincode'
    return null
  }

  function persistCustomer(c) {
    localStorage.setItem('doc_shop_customer', JSON.stringify(c))
  }

  async function handleCheckout() {
    const v = validate()
    if (v) { setError(v); return }
    setError(null); setSubmitting(true)

    const items = orderItems.map(i => ({ productId: i.productId, size: i.size, quantity: i.quantity }))
    const trimmedCustomer = {
      name: customer.name.trim(), phone: customer.phone.trim(), email: customer.email.trim(),
      address: customer.address.trim(), city: customer.city.trim(), pincode: customer.pincode.trim()
    }

    try {
      if (!PAYMENTS_ENABLED) {
        const res = await api.shopPlaceOrder(items, trimmedCustomer)
        persistCustomer(trimmedCustomer)
        setSuccess({ orderId: res.orderId, amount: res.amount, items: orderItems, customer: trimmedCustomer, upiAccounts: res.upiAccounts || [], pending: true })
        setOrderItems([])
        setSubmitting(false)
        return
      }

      const order = await api.shopCreateOrder(items, trimmedCustomer)
      setHoldExpiresAt(order.expiresAt)
      await openCheckout(order, trimmedCustomer)
    } catch (e) {
      setError(e.message || 'Could not start checkout')
      setSubmitting(false)
    }
  }

  async function openCheckout(order, trimmedCustomer) {
    let cashfree
    try { cashfree = await getCashfree(CASHFREE_MODE) } catch {
      setError('Payment gateway failed to load. Check your network.')
      setSubmitting(false)
      setHoldExpiresAt(null)
      return
    }

    const result = await cashfree.checkout({
      paymentSessionId: order.paymentSessionId,
      redirectTarget: '_modal'
    })

    if (result.error) {
      setError('Payment was not completed.')
      setSubmitting(false)
      setHoldExpiresAt(null)
      return
    }

    if (result.redirect) return

    if (result.paymentDetails) {
      try {
        const res = await api.shopConfirmPayment({ holdId: order.holdId, orderId: order.orderId })
        persistCustomer(trimmedCustomer)
        setSuccess({ orderId: res.orderId, amount: order.amount, items: orderItems, customer: trimmedCustomer, pending: false })
        setOrderItems([])
      } catch (e) {
        setError(e.message || 'Payment confirmation failed')
      } finally {
        setSubmitting(false)
        setHoldExpiresAt(null)
      }
      return
    }

    setSubmitting(false)
    setHoldExpiresAt(null)
  }

  if (success) {
    return (
      <div className="card text-center">
        <p className="hand -rotate-2 text-[2.2rem] text-coffee">nice pick!</p>
        <h2 className="heading-md mt-1 text-primary">{success.pending ? 'Order received!' : 'Order confirmed!'}</h2>
        <p className="mt-1 text-primary text-sm">Order #{String(success.orderId).slice(0, 8)} · ₹{success.amount}</p>
        <div className="mt-4 text-left space-y-1.5">
          {success.items.map((item, i) => (
            <div key={i} className="flex items-center justify-between text-sm">
              <span className="text-secondary">{item.name}{item.size ? ` (${item.size})` : ''} × {item.quantity}</span>
              <span className="text-primary font-medium">₹{item.price * item.quantity}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-secondary">Shipping to {success.customer.address}, {success.customer.city} - {success.customer.pincode}</p>

        {success.pending && success.upiAccounts?.length > 0 && (
          <div className="mt-5 pt-4 border-t border-border text-left">
            <p className="text-xs font-semibold text-primary mb-3 text-center">Pay ₹{success.amount} to complete your order</p>
            {success.upiAccounts.map(acc => (
              <div key={acc.id} className="rounded-xl border border-border-muted px-4 py-3 mb-2">
                <p className="text-sm font-semibold text-primary">{acc.label}</p>
                <p className="text-xs text-secondary mt-0.5">{acc.upi_id}</p>
              </div>
            ))}
            <p className="text-2xs text-secondary mt-2 text-center">We'll confirm and ship once payment is received.</p>
          </div>
        )}

        <button className="btn-ghost mt-6" onClick={() => setSuccess(null)}>Continue shopping</button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <section>
        <p className="hand -rotate-2 text-[1.9rem] text-coffee">wear it to the next session</p>
        <h1 className="heading-lg mt-1 text-primary">The merch</h1>
        <p className="mt-2 text-[15px] leading-7 text-muted">Made for the court and the coffee after. Shipped across India.</p>
        {loading && (
          <div className="mt-6">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {[0, 1].map(i => (
                <div key={i} className="card p-3 sm:p-4">
                  <Skeleton className="aspect-square w-full rounded-2xl" />
                  <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
                  <Skeleton className="mt-2 h-5 w-1/3 rounded-full" />
                  <Skeleton className="mt-4 h-[52px] w-full rounded-full" />
                </div>
              ))}
            </div>
            <LoadingNote className="mt-4">folding the tees…</LoadingNote>
          </div>
        )}
        {loadError && <div className="mt-3 card text-center text-error text-sm">{loadError}</div>}
        {!loading && !loadError && products.length === 0 && (
          <div className="mt-3 card text-center text-secondary text-sm">No products available right now. Check back soon.</div>
        )}
        {!loading && products.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4">
            {products.map(product => {
              const sel = selectionFor(product)
              const outOfStock = product.stock !== null && product.stock <= 0
              return (
                <div key={product.id} className="card flex flex-col p-3 sm:p-4 last:odd:col-span-full">
                  <ProductImageCarousel images={product.images} name={product.name} />
                  <p className="mt-3 truncate text-[15px] font-bold text-primary">{product.name}</p>
                  {product.description && <p className="text-muted text-xs mt-0.5 line-clamp-2">{product.description}</p>}
                  {product.mrp ? (
                    <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 mt-1">
                      <span className="text-primary text-lg font-black">₹{product.price}</span>
                      <span className="text-muted text-xs line-through">₹{product.mrp}</span>
                      <span className="badge-success">
                        {product.discountPercent}% off
                      </span>
                    </div>
                  ) : (
                    <p className="text-primary text-lg font-black mt-1">₹{product.price}</p>
                  )}

                  {product.sizes?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {product.sizes.map(size => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => updateSelection(product.id, { size })}
                          aria-pressed={sel.size === size}
                          className={`min-h-[36px] min-w-[40px] rounded-full border-[1.5px] px-3 text-xs font-bold transition ease-spring ${sel.size === size ? 'border-interactive bg-interactive text-inverse' : 'border-border text-primary hover:border-border-strong'}`}
                        >{size}</button>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between pt-3">
                    <div className="flex items-center gap-2">
                      <button type="button" aria-label="One less" onClick={() => updateSelection(product.id, { quantity: Math.max(1, sel.quantity - 1) })} className="w-9 h-9 rounded-full border-[1.5px] border-border text-primary grid place-items-center text-base font-bold hover:border-border-strong">−</button>
                      <span className="text-sm font-bold text-primary w-5 text-center tabular-nums">{sel.quantity}</span>
                      <button type="button" aria-label="One more" onClick={() => updateSelection(product.id, { quantity: sel.quantity + 1 })} className="w-9 h-9 rounded-full border-[1.5px] border-border text-primary grid place-items-center text-base font-bold hover:border-border-strong">+</button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => addToOrder(product)}
                    disabled={outOfStock}
                    className="btn-primary mt-3 min-h-[44px] w-full text-xs"
                  >
                    {outOfStock ? 'Out of stock' : 'Add to order'}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </section>


      {orderItems.length > 0 && (
        <section className="card">
          <h2 className="heading-md text-primary">Your order</h2>
          <div className="mt-3 space-y-2.5">
            {orderItems.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-primary font-medium truncate">{item.name}{item.size ? ` (${item.size})` : ''}</p>
                  <p className="text-xs text-secondary">₹{item.price} each</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" aria-label="One less" onClick={() => updateItemQty(i, -1)} className="w-9 h-9 rounded-full border-[1.5px] border-border text-primary grid place-items-center text-base font-bold hover:border-border-strong">−</button>
                  <span className="text-sm font-bold text-primary w-5 text-center tabular-nums">{item.quantity}</span>
                  <button type="button" aria-label="One more" onClick={() => updateItemQty(i, 1)} className="w-9 h-9 rounded-full border-[1.5px] border-border text-primary grid place-items-center text-base font-bold hover:border-border-strong">+</button>
                  <button type="button" onClick={() => removeItem(i)} className="ml-1 min-h-[36px] px-1 text-xs font-bold text-error underline underline-offset-2">Remove</button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
            <span className="text-base font-extrabold text-primary">Total</span>
            <span className="text-lg font-black text-primary">₹{total}</span>
          </div>
        </section>
      )}

      {orderItems.length > 0 && (
        <section className="card">
          <h2 className="heading-md text-primary">Shipping details</h2>
          <div className="mt-3 space-y-3">
            <div className="md:grid md:grid-cols-2 md:gap-3 space-y-3 md:space-y-0">
              <div>
                <label className="ml-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">Name <span className="text-error">*</span></label>
                <input className="input mt-1" autoComplete="name" value={customer.name} onChange={e => updateCustomer('name', e.target.value)} placeholder="Akhil K" />
              </div>
              <div>
                <label className="ml-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">Phone <span className="text-error">*</span></label>
                <input className="input mt-1" autoComplete="tel" inputMode="numeric" value={customer.phone} onChange={e => updateCustomer('phone', e.target.value.replace(/[^0-9]/g, '').slice(0, 10))} placeholder="98xxxxxxxx" maxLength={10} />
              </div>
            </div>
            <div>
              <label className="ml-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">Email <span className="text-error">*</span></label>
              <input className="input mt-1" autoComplete="email" type="email" value={customer.email} onChange={e => updateCustomer('email', e.target.value)} placeholder="you@example.com" />
            </div>
            <div>
              <label className="ml-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">Address <span className="text-error">*</span></label>
              <input className="input mt-1" autoComplete="street-address" value={customer.address} onChange={e => updateCustomer('address', e.target.value)} placeholder="House no., street, area" />
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 space-y-3 md:space-y-0">
              <div>
                <label className="ml-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">City <span className="text-error">*</span></label>
                <input className="input mt-1" autoComplete="address-level2" value={customer.city} onChange={e => updateCustomer('city', e.target.value)} placeholder="Bengaluru" />
              </div>
              <div>
                <label className="ml-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">Pincode <span className="text-error">*</span></label>
                <input className="input mt-1" inputMode="numeric" value={customer.pincode} onChange={e => updateCustomer('pincode', e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} placeholder="560041" maxLength={6} />
              </div>
            </div>
          </div>

          {error && <div className="mt-3 text-sm text-error">{error}</div>}

          <button className="w-full mt-4 btn-primary" onClick={handleCheckout} disabled={submitting}>
            {submitting ? 'Processing…' : (PAYMENTS_ENABLED ? `Pay ₹${total} & checkout` : `Place order · ₹${total}`)}
          </button>
          {!PAYMENTS_ENABLED && <p className="text-2xs text-secondary mt-2 text-center">We'll share UPI payment details after you place the order.</p>}
          {PAYMENTS_ENABLED && holdExpiresAt && <HoldTimer expiresAt={holdExpiresAt} />}
        </section>
      )}

      {orderItems.length === 0 && error && <div className="text-sm text-error">{error}</div>}
    </div>
  )
}
