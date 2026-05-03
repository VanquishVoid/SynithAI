// Routes/stripe.js
const express     = require("express");
const Stripe      = require("stripe");
const verifyToken = require("../middleware/auth");
const { User }    = require("../models");

const router = express.Router();
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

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
        email: user.email, name: user.username,
        metadata: { userId: String(user.id) },
      });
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
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Stripe checkout error:", err.message);
    res.status(500).json({ message: "Failed to create checkout session.", detail: err.message });
  }
});

// ─── POST /api/stripe/verify-session ─────────────────────────
// Called by SubscriptionSuccess.jsx after redirect.
// This is the RELIABLE fallback — directly checks the Stripe session
// and updates the DB if webhook hasn't fired yet.
router.post("/verify-session", verifyToken, async (req, res) => {
  const { sessionId } = req.body;
  if (!sessionId) return res.status(400).json({ message: "Missing session_id." });

  try {
    // Fetch the session directly from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    });

    // Must belong to this user's customer
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found." });

    if (session.payment_status !== "paid") {
      return res.json({ status: "pending" });
    }

    // Session is paid — update DB regardless of whether webhook fired
    const sub = session.subscription;
    await user.update({
      subscriptionStatus:   "premium",
      stripeSubscriptionId: typeof sub === "string" ? sub : sub?.id,
      stripeCustomerId:     session.customer,
      subscriptionEndsAt:   sub?.current_period_end
        ? new Date(sub.current_period_end * 1000)
        : null,
    });

    res.json({
      status: "premium",
      endsAt: user.subscriptionEndsAt,
    });
  } catch (err) {
    console.error("verify-session error:", err.message);
    res.status(500).json({ message: "Could not verify session.", detail: err.message });
  }
});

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
// Raw body already applied in server.js before express.json()
router.post("/webhook", async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("Webhook sig failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session    = event.data.object;
        const customerId = session.customer;
        const subId      = session.subscription;
        const sub = await stripe.subscriptions.retrieve(subId);
        await User.update({
          subscriptionStatus:   "premium",
          stripeSubscriptionId: subId,
          subscriptionEndsAt:   new Date(sub.current_period_end * 1000),
        }, { where: { stripeCustomerId: customerId } });
        break;
      }
      case "invoice.paid": {
        const invoice    = event.data.object;
        const customerId = invoice.customer;
        if (invoice.subscription) {
          const sub = await stripe.subscriptions.retrieve(invoice.subscription);
          await User.update({
            subscriptionStatus: "premium",
            subscriptionEndsAt: new Date(sub.current_period_end * 1000),
          }, { where: { stripeCustomerId: customerId } });
        }
        break;
      }
      case "invoice.payment_failed": {
        await User.update(
          { subscriptionStatus: "free" },
          { where: { stripeCustomerId: event.data.object.customer } }
        );
        break;
      }
      case "customer.subscription.deleted": {
        await User.update(
          { subscriptionStatus: "free", stripeSubscriptionId: null, subscriptionEndsAt: null },
          { where: { stripeCustomerId: event.data.object.customer } }
        );
        break;
      }
    }
  } catch (err) {
    console.error("Webhook handler error:", err.message);
  }

  res.json({ received: true });
});

module.exports = router;