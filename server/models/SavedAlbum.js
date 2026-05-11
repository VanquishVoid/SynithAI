const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define("SavedAlbum", {
    id:      { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId:  { type: DataTypes.INTEGER, allowNull: false },
    albumId: { type: DataTypes.INTEGER, allowNull: false },
  }, { tableName: "saved_albums", timestamps: true });
};
