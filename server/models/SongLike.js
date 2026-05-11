const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define("SongLike", {
    id:     { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    songId: { type: DataTypes.INTEGER, allowNull: false },
  }, { tableName: "song_likes", timestamps: true });
};
