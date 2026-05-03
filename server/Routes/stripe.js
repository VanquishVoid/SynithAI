// ─────────────────────────────────────────────────────────────
// Routes/stripe.js
// ─────────────────────────────────────────────────────────────

const express     = require("express");
const Stripe      = require("stripe");
const verifyToken = require("../middleware/auth");
const { User }    = require("../models");

const router = express.Router();
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

// ─── POST /api/stripe/create-checkout-session ────────────────
router.post("/create-checkout-session", verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found." });

    if (user.subscriptionStatus === "premium") {
      return res.status(400).json({ message: "You are already on Premium." });
    }

    // Create or reuse Stripe customer
    let customerId = user.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email:    user.email,
        name:     user.username,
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
      // Include {CHECKOUT_SESSION_ID} so SubscriptionSuccess.jsx can verify it
      success_url: `${process.env.CLIENT_URL}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${process.env.CLIENT_URL}/dashboard`,
      metadata:    { userId: String(user.id) },
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Stripe checkout error:", err.message);
    res.status(500).json({ error: err.message, message: "Failed to create checkout session." });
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
      customer:   user.stripeCustomerId,
      return_url: `${process.env.CLIENT_URL}/dashboard`,
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Stripe portal error:", err.message);
    res.status(500).json({ message: "Failed to open billing portal.", detail: err.message });
  }
});

// ─── GET /api/stripe/status ──────────────────────────────────
// FIX: If a session_id is passed (from SubscriptionSuccess polling),
// verify the Stripe session directly and write to DB immediately,
// instead of relying solely on the webhook having already fired.
router.get("/status", verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ["id", "subscriptionStatus", "subscriptionEndsAt", "stripeCustomerId"],
    });
    if (!user) return res.status(404).json({ message: "User not found." });

    const sessionId = req.query.session_id;

    // ── Fast-path: DB already shows premium, just return it ──
    if (user.subscriptionStatus === "premium") {
      return res.json({
        status:    "premium",
        endsAt:    user.subscriptionEndsAt,
        hasStripe: !!user.stripeCustomerId,
      });
    }

    // ── Fallback: DB still says free but we have a session_id to verify ──
    // This bridges the gap between checkout.session.completed and the webhook
    if (sessionId) {
      try {
        const session = await stripe.checkout.sessions.retrieve(sessionId);

        // Confirm: payment_status paid, belongs to this user's customer
        if (
          session.payment_status === "paid" &&
          session.customer === user.stripeCustomerId
        ) {
          // Fetch the subscription for the renewal date
          const sub = session.subscription
            ? await stripe.subscriptions.retrieve(session.subscription)
            : null;

          const endsAt = sub
            ? new Date(sub.current_period_end * 1000)
            : null;

          // Write to DB immediately — webhook may still be on its way but
          // this ensures the user sees Premium right now
          await user.update({
            subscriptionStatus:   "premium",
            stripeSubscriptionId: session.subscription || user.stripeSubscriptionId,
            subscriptionEndsAt:   endsAt,
          });

          console.log("✅ Status endpoint activated Premium for user:", user.id, "(session verify)");

          return res.json({
            status:    "premium",
            endsAt,
            hasStripe: true,
          });
        }
      } catch (stripeErr) {
        // Stripe lookup failed (invalid session_id, network, etc.) — fall through
        console.warn("Session verify failed:", stripeErr.message);
      }
    }

    // ── Default: return whatever the DB says ──
    res.json({
      status:    user.subscriptionStatus,
      endsAt:    user.subscriptionEndsAt,
      hasStripe: !!user.stripeCustomerId,
    });
  } catch (err) {
    console.error("Status route error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── POST /api/stripe/webhook ────────────────────────────────
// IMPORTANT: raw body must be parsed BEFORE express.json() — handled in server.js
router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const sig = req.headers["stripe-signature"];
    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error("Webhook signature failed:", err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      switch (event.type) {

        case "checkout.session.completed": {
          const session    = event.data.object;
          const customerId = session.customer;
          const subId      = session.subscription;

          const sub = await stripe.subscriptions.retrieve(subId);

          await User.update(
            {
              subscriptionStatus:   "premium",
              stripeSubscriptionId: subId,
              subscriptionEndsAt:   new Date(sub.current_period_end * 1000),
            },
            { where: { stripeCustomerId: customerId } }
          );
          console.log("✅ Premium activated via webhook for customer:", customerId);
          break;
        }

        case "invoice.paid": {
          const invoice    = event.data.object;
          const customerId = invoice.customer;
          const subId      = invoice.subscription;

          if (subId) {
            const sub = await stripe.subscriptions.retrieve(subId);
            await User.update(
              {
                subscriptionStatus: "premium",
                subscriptionEndsAt: new Date(sub.current_period_end * 1000),
              },
              { where: { stripeCustomerId: customerId } }
            );
          }
          break;
        }

        case "invoice.payment_failed": {
          const invoice    = event.data.object;
          const customerId = invoice.customer;
          await User.update(
            { subscriptionStatus: "free" },
            { where: { stripeCustomerId: customerId } }
          );
          console.log("⚠️  Payment failed for customer:", customerId);
          break;
        }

        case "customer.subscription.deleted": {
          const sub        = event.data.object;
          const customerId = sub.customer;
          await User.update(
            {
              subscriptionStatus:   "free",
              stripeSubscriptionId: null,
              subscriptionEndsAt:   null,
            },
            { where: { stripeCustomerId: customerId } }
          );
          console.log("❌ Subscription cancelled for customer:", customerId);
          break;
        }

        default:
          break;
      }
    } catch (err) {
      console.error("Webhook handler error:", err.message);
    }

    res.json({ received: true });
  }
);

module.exports = router;