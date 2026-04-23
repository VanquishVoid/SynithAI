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
      // "user" | "artist" | "admin"
      role: {
        type: DataTypes.STRING(20),
        defaultValue: "user",
        allowNull: false,
      },
      // Only meaningful when role = "artist"
      // null     → regular user, not an artist
      // pending  → applied, waiting for admin approval
      // approved → verified, can upload songs
      // rejected → application denied
      artistStatus: {
        type: DataTypes.STRING(20),
        allowNull: true,
        defaultValue: null,
        // Map JS camelCase to Postgres snake_case column
        field: "artist_status",
      },
    },
    {
      tableName: "users",
      freezeTableName: true,
      timestamps: true,
      // Map JS camelCase timestamps to Postgres snake_case
      underscored: true,
    }
  );

  return User;
};