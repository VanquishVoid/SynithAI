const hasElite = require('../services/elite')
// Routes/stripe.js
const express = require('express')
const Stripe = require('stripe')
const verifyToken = require('../middleware/auth')
const { User, sequelize } = require('../models')

const router = express.Router()
const configured = require('../environment').services.billing
const stripe = configured
  ? Stripe(process.env.STRIPE_SECRET_KEY, { timeout: 5000, maxNetworkRetries: 0 })
  : null
router.use((req, res, next) => {
  if (stripe || (req.method === 'GET' && req.path === '/status')) return next()
  res.status(503).json({ message: 'Billing is not configured.' })
})

// ─── POST /api/stripe/checkout ───────────────────────────────
router.post('/create-checkout-session', verifyToken, async (req, res) => {
  try {
    // Commit the mapping before Checkout. A lost response must not orphan a paying customer.
    await sequelize.transaction(async (transaction) => {
      const user = await User.findByPk(req.user.id, { transaction, lock: true })
      if (!user || user.stripeCustomerId || user.stripeSubscriptionId || hasElite(user)) return
      const customer = await stripe.customers.create(
        {
          ...(user.isVerified ? { email: user.email } : {}),
          name: user.username,
          metadata: { userId: String(user.id) },
        },
        { idempotencyKey: 'synith-customer-' + user.id },
      )
      await user.update({ stripeCustomerId: customer.id }, { transaction })
    })
    // Serialize this customer's Checkout attempts across tabs and server instances.
    const result = await sequelize.transaction(async (transaction) => {
      const user = await User.findByPk(req.user.id, { transaction, lock: true })
      if (!user) return { status: 404, message: 'User not found.' }
      const manage = {
        status: 409,
        manageBilling: true,
        message: 'Manage your existing subscription before starting another one.',
      }
      if (hasElite(user)) return manage
      const customerId = user.stripeCustomerId
      if (user.stripeSubscriptionId) {
        const existing = await stripe.subscriptions.retrieve(user.stripeSubscriptionId)
        if (existing.customer !== customerId) throw new Error('Billing customer mismatch')
        await user.update(plan(existing), { transaction })
        if (user.stripeSubscriptionId) return manage
      }
      if (!customerId) throw new Error('Missing customer mapping')
      const open = await stripe.checkout.sessions.list({ customer: customerId, status: 'open', limit: 100 })
      const subscriptions = await stripe.subscriptions.list({
        customer: customerId,
        price: process.env.STRIPE_PRICE_ID,
        status: 'all',
        limit: 100,
      })
      const current = subscriptions.data.find((s) => !['incomplete_expired', 'canceled'].includes(s.status))
      if (current) {
        await user.update(plan(current), { transaction })
        return manage
      }
      if (subscriptions.has_more || open.has_more) throw new Error('Billing history needs reconciliation')
      const pending = open.data.find(
        (s) => s.mode === 'subscription' && s.metadata?.userId === String(user.id),
      )
      if (pending && pending.metadata.priceId !== process.env.STRIPE_PRICE_ID) {
        return {
          status: 409,
          message: 'A previous offer is still pending. Wait for it to expire before retrying.',
        }
      }
      if (pending?.url) return { url: pending.url }
      if (pending) throw new Error('Checkout is pending')
      const session = await stripe.checkout.sessions.create(
        {
          customer: customerId,
          payment_method_types: ['card'],
          mode: 'subscription',
          line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
          success_url: `${process.env.CLIENT_URL}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${process.env.CLIENT_URL}/subscription/cancel`,
          metadata: { userId: String(user.id), priceId: process.env.STRIPE_PRICE_ID },
        },
        {
          idempotencyKey:
            'synith-checkout-' +
            customerId +
            '-' +
            process.env.STRIPE_PRICE_ID +
            '-' +
            Math.floor(Date.now() / 60000),
        },
      )
      if (!session.url) throw new Error('Missing checkout URL')
      return { url: session.url }
    })
    const { status = 200, ...payload } = result
    res.status(status).json(payload)
  } catch (err) {
    console.error('Stripe checkout error:', err.message)
    res.status(500).json({ message: 'Failed to create checkout session.' })
  }
})

function plan(subscription) {
  const item = subscription.items?.data?.find((i) => i.price.id === process.env.STRIPE_PRICE_ID)
  const ends = item?.current_period_end || subscription.current_period_end
  const enabled = item && ends * 1000 > Date.now() && ['active', 'trialing'].includes(subscription.status)
  return {
    subscriptionStatus: enabled ? 'premium' : 'free',
    stripeSubscriptionId: ['canceled', 'incomplete_expired'].includes(subscription.status)
      ? null
      : subscription.id,
    subscriptionEndsAt: enabled && ends ? new Date(ends * 1000) : null,
  }
}

function ownsCheckout(user, session) {
  return (
    user.stripeCustomerId &&
    session.customer === user.stripeCustomerId &&
    session.metadata?.userId === String(user.id) &&
    session.mode === 'subscription'
  )
}

router.post('/verify-session', verifyToken, async (req, res) => {
  const { sessionId } = req.body
  if (!sessionId) return res.status(400).json({ message: 'Missing session ID.' })
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['subscription'] })
    const user = await User.findByPk(req.user.id)
    if (!user || !ownsCheckout(user, session))
      return res.status(403).json({ message: 'Checkout account mismatch.' })
    const sub = session.subscription
    if (
      session.status !== 'complete' ||
      session.payment_status !== 'paid' ||
      !sub ||
      sub.customer !== session.customer ||
      plan(sub).subscriptionStatus !== 'premium'
    ) {
      return res.json({ status: 'pending' })
    }
    await user.update(plan(sub))
    res.json({ status: 'premium', endsAt: user.subscriptionEndsAt })
  } catch (error) {
    console.error('Checkout verification failed', error.type)
    res.status(502).json({ message: 'Could not verify payment.' })
  }
})

function billingStatus(user) {
  return {
    status: hasElite(user) ? 'premium' : 'free',
    endsAt: user.subscriptionEndsAt,
    isVerified: user.isVerified,
    manageBilling: Boolean(user.stripeCustomerId && user.stripeSubscriptionId),
  }
}

// Explicit reconciliation after a delayed or missed lifecycle event.
router.post('/refresh', verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id)
    if (!user) return res.status(404).json({ message: 'User not found.' })
    if (user.stripeSubscriptionId) {
      const current = await stripe.subscriptions.retrieve(user.stripeSubscriptionId)
      if (current.customer !== user.stripeCustomerId) throw new Error('Billing customer mismatch')
      await User.update(plan(current), { where: { id: user.id, stripeSubscriptionId: current.id } })
      await user.reload()
    }
    res.json(billingStatus(user))
  } catch {
    res.status(502).json({ message: 'Could not refresh billing. Please try again.' })
  }
})

// ─── GET /api/stripe/status ──────────────────────────────────
router.get('/status', verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: [
        'id',
        'isVerified',
        'subscriptionStatus',
        'subscriptionEndsAt',
        'stripeCustomerId',
        'stripeSubscriptionId',
      ],
    })
    if (!user) return res.status(404).json({ message: 'User not found.' })
    res.json(billingStatus(user))
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// ─── POST /api/stripe/portal ─────────────────────────────────
router.post('/portal', verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id)
    if (!user?.stripeCustomerId) {
      return res.status(400).json({ message: 'No billing account found.' })
    }
    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: process.env.CLIENT_URL + (user.role === 'artist' ? '/artist' : '/home'),
    })
    res.json({ url: session.url })
  } catch (err) {
    console.error('Stripe portal error:', err.message)
    res.status(500).json({ message: 'Failed to open billing portal.' })
  }
})

// ─── POST /api/stripe/webhook ────────────────────────────────
// Raw body is preserved in app.js before express.json().
router.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature']
  let event
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET)
  } catch {
    return res.status(400).send('Invalid webhook signature')
  }
  const live = /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY)
  if (event.livemode !== live) return res.status(400).send('Unexpected webhook mode')

  try {
    const object = event.data.object
    const checkout = event.type === 'checkout.session.completed'
    const invoice = ['invoice.paid', 'invoice.payment_failed'].includes(event.type)
    const changed = ['customer.subscription.updated', 'customer.subscription.deleted'].includes(event.type)
    if (checkout || invoice || changed) {
      const id = changed
        ? object.id
        : object.subscription || object.parent?.subscription_details?.subscription
      const user = object.customer && (await User.findOne({ where: { stripeCustomerId: object.customer } }))
      if (user && id && (checkout ? ownsCheckout(user, object) : user.stripeSubscriptionId === id)) {
        if (event.type === 'customer.subscription.deleted') {
          await User.update(plan({ ...object, status: 'canceled' }), {
            where: { id: user.id, stripeSubscriptionId: id },
          })
        } else {
          // Retrieve current state so a delayed invoice cannot restore an expired plan.
          const sub = await stripe.subscriptions.retrieve(id)
          if (sub.customer !== object.customer) throw new Error('Billing customer mismatch')
          if (!checkout || (object.payment_status === 'paid' && plan(sub).subscriptionStatus === 'premium')) {
            await User.update(plan(sub), {
              where: checkout ? { id: user.id } : { id: user.id, stripeSubscriptionId: id },
            })
          }
        }
      }
    }
    res.json({ received: true })
  } catch (err) {
    console.error('Webhook processing failed', err.type || err.name)
    res.status(500).json({ received: false })
  }
})

module.exports = router
