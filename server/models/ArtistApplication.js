const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const ArtistApplication = sequelize.define(
    "ArtistApplication",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "user_id",
      },
      realName: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: "real_name",
      },
      artistName: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: "artist_name",
      },
      bio: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      genre: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      country: {
        type: DataTypes.STRING(80),
        allowNull: true,
      },
      facebookUrl: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "facebook_url",
      },
      youtubeUrl: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "youtube_url",
      },
      soundcloudUrl: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "soundcloud_url",
      },
      reason: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      // "pending" | "approved" | "rejected"
      status: {
        type: DataTypes.STRING(20),
        defaultValue: "pending",
        allowNull: false,
      },
      adminNote: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "admin_note",
      },
    },
    {
      tableName: "artist_applications",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
    }
  );

  return ArtistApplication;
};