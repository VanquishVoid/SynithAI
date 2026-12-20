const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Song = sequelize.define(
    "Song",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      artistId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "artist_id",
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false,
      },
      genre: {
        type: DataTypes.STRING(80),
        allowNull: true,
      },
      lyrics: {type:DataTypes.TEXT,allowNull:true},
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      // Filename stored on server (not the full path)
      filePath: {
        type: DataTypes.STRING(500),
        allowNull: false,
        field: "file_path",
      },
      coverPath: {
        type: DataTypes.STRING(500),
        allowNull: true,
        field: "cover_path",
      },
      // Duration in seconds
      duration: {
        type: DataTypes.INTEGER,
        allowNull: true,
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
      plays: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },
    },
    {
      defaultScope: {attributes:{exclude:['lyrics']}},
      tableName: "songs",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
    }
  );

  return Song;
};