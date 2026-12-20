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
      catalogOnly: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'catalog_only' },
      artistStatus: {
        type: DataTypes.STRING(20),
        allowNull: true,
        defaultValue: null,
        field: "artist_status",
      },
      // ── Profile fields ──────────────────────────────────────
      bio: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      avatarPath: {
        type: DataTypes.STRING(255),
        allowNull: true,
        defaultValue: null,
        field: "avatar_path",
      },
      // ── Stripe subscription fields ──────────────────────────
      subscriptionStatus: {
        type: DataTypes.STRING(20),
        defaultValue: "free",
        allowNull: false,
        field: "subscription_status",
      },
      stripeCustomerId: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: null,
        field: "stripe_customer_id",
      },
      stripeSubscriptionId: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: null,
        field: "stripe_subscription_id",
      },
      subscriptionEndsAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
        field: "subscription_ends_at",
      },
      // ── Usage tracking (subscription enforcement) ───────────
      dailyPlays: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
        field: "daily_plays",
      },
      skipsUsed: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
        field: "skips_used",
      },
      skipWindow: { type: DataTypes.DATE, field: 'skip_window' },
      lastResetDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        defaultValue: null,
        field: "last_reset_date",
      },
      // ── Password Reset ──────────────────────────────────────
      resetToken: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null,
        field: "reset_token",
      },
      resetTokenExpiry: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
        field: "reset_token_expiry",
      },
      // ── Email Verification ────────────────────────────────────
      isVerified: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        allowNull: false,
        field: "is_verified",
      },
      verificationToken: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null,
        field: "verification_token",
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