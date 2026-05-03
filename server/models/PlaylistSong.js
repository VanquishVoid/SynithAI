const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define("PlaylistSong", {
    id:         { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    playlistId: { type: DataTypes.INTEGER, allowNull: false },
    songId:     { type: DataTypes.INTEGER, allowNull: false },
    position:   { type: DataTypes.INTEGER, defaultValue: 0 },
  }, { tableName: "playlist_songs", timestamps: true });
};