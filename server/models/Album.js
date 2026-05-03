const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Album = sequelize.define("Album", {
    id:          { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    artistId:    { type: DataTypes.INTEGER, allowNull: false, field: "artist_id" },
    title:       { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    coverPath:   { type: DataTypes.STRING(500), allowNull: true, field: "cover_path" },
    genre:       { type: DataTypes.STRING(80),  allowNull: true },
    // "draft" = only visible to artist | "published" = visible to all listeners
    status:      { type: DataTypes.STRING(20),  defaultValue: "draft", allowNull: false },
  }, {
    tableName: "albums",
    freezeTableName: true,
    timestamps: true,
    underscored: true,
  });
  return Album;
};