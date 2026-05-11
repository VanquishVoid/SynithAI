const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Follower = sequelize.define(
    "Follower",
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
      artistId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "artist_id",
      },
      notifications: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: "notifications",
      },
    },
    {
      tableName: "followers",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
      indexes: [
        {
          unique: true,
          fields: ["user_id", "artist_id"],
        },
      ],
    }
  );

  return Follower;
};
