const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const AlbumSong = sequelize.define("AlbumSong", {
    id:       { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    albumId:  { type: DataTypes.INTEGER, allowNull: false, field: "album_id" },
    songId:   { type: DataTypes.INTEGER, allowNull: false, field: "song_id" },
    trackNo:  { type: DataTypes.INTEGER, defaultValue: 1, field: "track_no" },
  }, {
    tableName: "album_songs",
    freezeTableName: true,
    timestamps: true,
    underscored: true,
    updatedAt: false,
  });
  return AlbumSong;
};