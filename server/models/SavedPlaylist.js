const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define("SavedPlaylist", {
    id:         { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId:     { type: DataTypes.INTEGER, allowNull: false },
    playlistId: { type: DataTypes.INTEGER, allowNull: false },
  }, { tableName: "saved_playlists", timestamps: true });
};
