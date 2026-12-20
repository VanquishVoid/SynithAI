const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define("Playlist", {
    id:          { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId:      { type: DataTypes.INTEGER, allowNull: false },
    name:        { type: DataTypes.STRING(100), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    visibility:  { type: DataTypes.STRING(10), validate: { isIn: [["public","private"]] }, defaultValue: "private" },
    coverPath:   { type: DataTypes.STRING, allowNull: true },
  }, { tableName: "playlists", timestamps: true });
};