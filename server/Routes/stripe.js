// Routes/stripe.js
const express     = require("express");
const Stripe      = require("stripe");
const verifyToken = require("../middleware/auth");
const { User }    = require("../models");

const router = express.Router();
const configured = require('../environment').services.billing
const stripe = configured ? Stripe(process.env.STRIPE_SECRET_KEY) : null
router.use((req,res,next) => {
  if (stripe || (req.method === 'GET' && req.path === '/status')) return next()
  res.status(503).json({message:'Billing is not configured.'})
})

// ─── POST /api/stripe/checkout ───────────────────────────────
router.post("/create-checkout-session", verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found." });
    if (user.subscriptionStatus === "premium") {
      return res.status(400).json({ message: "Already on Premium." });
    }

    let customerId = user.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        ...(user.isVerified ? {email: user.email} : {}),
        name: user.username,
        metadata: { userId: String(user.id) },
      }, {idempotencyKey:'synith-customer-'+user.id});
      customerId = customer.id;
      await user.update({ stripeCustomerId: customerId });
    }

    const session = await stripe.checkout.sessions.create({
      customer:             customerId,
      payment_method_types: ["card"],
      mode:                 "subscription",
      line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
      success_url: `${process.env.CLIENT_URL}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${process.env.CLIENT_URL}/subscription/cancel`,
      metadata:    { userId: String(user.id) },
    }, {idempotencyKey:'synith-checkout-'+user.id+'-'+Math.floor(Date.now()/60000)});

    res.json({ url: session.url });
  } catch (err) {
    console.error("Stripe checkout error:", err.message);
    res.status(500).json({ message: "Failed to create checkout session.", detail: err.message });
  }
});

function plan(subscription) {
  const item = subscription.items?.data?.find(i => i.price.id === process.env.STRIPE_PRICE_ID)
  const ends = item?.current_period_end || subscription.current_period_end
  const enabled = item && ['active','trialing'].includes(subscription.status)
  return {
    subscriptionStatus: enabled ? 'premium' : 'free',
    stripeSubscriptionId: subscription.status === 'canceled' ? null : subscription.id,
    subscriptionEndsAt: enabled && ends ? new Date(ends * 1000) : null
  }
}

function ownsCheckout(user, session) {
  return user.stripeCustomerId && session.customer === user.stripeCustomerId &&
    session.metadata?.userId === String(user.id) && session.mode === 'subscription'
}

router.post('/verify-session', verifyToken, async (req,res) => {
  const {sessionId} = req.body
  if (!sessionId) return res.status(400).json({message:'Missing session ID.'})
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {expand:['subscription']})
    const user = await User.findByPk(req.user.id)
    if (!user || !ownsCheckout(user, session)) return res.status(403).json({message:"Checkout account mismatch."})
    const sub = session.subscription
    if (session.status !== 'complete' || session.payment_status !== 'paid' || !sub ||
        sub.customer !== session.customer || plan(sub).subscriptionStatus !== 'premium') {
      return res.json({status:'pending'})
    }
    await user.update(plan(sub))
    res.json({status:'premium',endsAt:user.subscriptionEndsAt})
  } catch (error) {
    console.error('Checkout verification failed',error.type)
    res.status(502).json({message:'Could not verify payment.'})
  }
})

// ─── GET /api/stripe/status ──────────────────────────────────
router.get("/status", verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ["id", "subscriptionStatus", "subscriptionEndsAt", "stripeCustomerId"],
    });
    if (!user) return res.status(404).json({ message: "User not found." });
    res.json({ status: user.subscriptionStatus, endsAt: user.subscriptionEndsAt });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── POST /api/stripe/portal ─────────────────────────────────
router.post("/portal", verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user?.stripeCustomerId) {
      return res.status(400).json({ message: "No billing account found." });
    }
    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${process.env.CLIENT_URL}/home`,
    });
    res.json({ url: session.url });
  } catch (err) {
    console.error("Stripe portal error:", err.message);
    res.status(500).json({ message: "Failed to open billing portal.", detail: err.message });
  }
});

// ─── POST /api/stripe/webhook ────────────────────────────────
// Raw body is preserved in app.js before express.json().
router.post("/webhook", async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return res.status(400).send('Invalid webhook signature')
  }
  const live = /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY)
  if (event.livemode !== live) return res.status(400).send('Unexpected webhook mode')

  try {
    const object = event.data.object
    const checkout = event.type === 'checkout.session.completed'
    const invoice = ['invoice.paid','invoice.payment_failed'].includes(event.type)
    const changed = ['customer.subscription.updated','customer.subscription.deleted'].includes(event.type)
    if (checkout || invoice || changed) {
      const id = changed ? object.id : object.subscription || object.parent?.subscription_details?.subscription
      const user = object.customer && await User.findOne({where:{stripeCustomerId:object.customer}})
      if (user && id && (checkout ? ownsCheckout(user,object) : user.stripeSubscriptionId === id)) {
        if (event.type === 'customer.subscription.deleted') {
          await User.update(plan({...object,status:'canceled'}),{where:{id:user.id,stripeSubscriptionId:id}})
        } else {
          // Retrieve current state so a delayed invoice cannot restore an expired plan.
          const sub = await stripe.subscriptions.retrieve(id)
          if (sub.customer !== object.customer) throw new Error('Billing customer mismatch')
          if (!checkout || (object.payment_status === 'paid' && plan(sub).subscriptionStatus === 'premium')) {
            await User.update(plan(sub),{where:checkout ? {id:user.id} : {id:user.id,stripeSubscriptionId:id}})
          }
        }
      }
    }
    res.json({received:true})
  } catch (err) {
    console.error('Webhook processing failed',err.type || err.name)
    res.status(500).json({received:false})
  }
})

module.exports = router
