const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const User = sequelize.define(
    "User",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      username: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        validate: { isEmail: true },
      },
      password: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      role: {
        type: DataTypes.STRING(20),
        defaultValue: "user",
        allowNull: false,
      },
      artistStatus: {
        type: DataTypes.STRING(20),
        allowNull: true,
        defaultValue: null,
        field: "artist_status",
      },
      // ── Stripe subscription fields ──────────────────────────
      // "free" | "premium" | "cancelled"
      subscriptionStatus: {
        type: DataTypes.STRING(20),
        defaultValue: "free",
        allowNull: false,
        field: "subscription_status",
      },
      // Stripe customer ID — stored once, reused for portal/billing
      stripeCustomerId: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: null,
        field: "stripe_customer_id",
      },
      // Stripe subscription ID — used to cancel/manage
      stripeSubscriptionId: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: null,
        field: "stripe_subscription_id",
      },
      // When the current billing period ends
      subscriptionEndsAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
        field: "subscription_ends_at",
      },
    },
    {
      tableName: "users",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
    }
  );

  return User;
};