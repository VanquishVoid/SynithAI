const { Sequelize } = require("sequelize");
require("dotenv").config();

// ── Connect to Supabase (PostgreSQL) via connection pooler ───
const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: "postgres",
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false,
    },
  },
  logging: false,
});

// ── Import Models using factory pattern ──────────────────────
// Each model file exports a function that receives the sequelize
// instance and returns the initialized model.
const User              = require("./User")(sequelize);
const ArtistApplication = require("./ArtistApplication")(sequelize);
const Song              = require("./Song")(sequelize);

// ── Associations ─────────────────────────────────────────────
// Artist (User) → Songs
User.hasMany(Song, { foreignKey: "artistId", as: "songs" });
Song.belongsTo(User, { foreignKey: "artistId", as: "artist" });

// User → Artist Applications
User.hasMany(ArtistApplication, { foreignKey: "userId", as: "applications" });
ArtistApplication.belongsTo(User, { foreignKey: "userId", as: "user" });

module.exports = { sequelize, User, ArtistApplication, Song };