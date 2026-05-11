const { Sequelize } = require("sequelize");
require("dotenv").config();

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: "postgres",
  dialectOptions: { ssl: { require: true, rejectUnauthorized: false } },
  logging: false,
});

// ── Models ────────────────────────────────────────────────────
const User              = require("./User")(sequelize);
const ArtistApplication = require("./ArtistApplication")(sequelize);
const Song              = require("./Song")(sequelize);
const Album             = require("./Album")(sequelize);
const AlbumSong         = require("./AlbumSong")(sequelize);
const Playlist          = require("./Playlist")(sequelize);
const PlaylistSong      = require("./PlaylistSong")(sequelize);
const SongLike          = require("./SongLike")(sequelize);
const SavedAlbum        = require("./SavedAlbum")(sequelize);
const SavedPlaylist     = require("./SavedPlaylist")(sequelize);
const Follower          = require("./Follower")(sequelize);
const Notification      = require("./Notification")(sequelize);


// ── Associations ──────────────────────────────────────────────
User.hasMany(Song,              { foreignKey: "artistId", as: "songs" });
Song.belongsTo(User,            { foreignKey: "artistId", as: "artist" });

User.hasMany(ArtistApplication, { foreignKey: "userId",   as: "applications" });
ArtistApplication.belongsTo(User, { foreignKey: "userId", as: "user" });

User.hasMany(Album,   { foreignKey: "artistId", as: "albums" });
Album.belongsTo(User, { foreignKey: "artistId", as: "artist" });

Album.belongsToMany(Song, { through: AlbumSong, foreignKey: "albumId", otherKey: "songId", as: "songs" });
Song.belongsToMany(Album, { through: AlbumSong, foreignKey: "songId",  otherKey: "albumId", as: "albums" });
Album.hasMany(AlbumSong,  { foreignKey: "albumId", as: "tracks" });
AlbumSong.belongsTo(Song, { foreignKey: "songId",  as: "song" });

// Playlists
User.hasMany(Playlist,     { foreignKey: "userId",     as: "playlists" });
Playlist.belongsTo(User,   { foreignKey: "userId",     as: "owner" });
Playlist.belongsToMany(Song, { through: PlaylistSong, foreignKey: "playlistId", otherKey: "songId", as: "songs" });
Song.belongsToMany(Playlist, { through: PlaylistSong, foreignKey: "songId", otherKey: "playlistId", as: "playlists" });
Playlist.hasMany(PlaylistSong, { foreignKey: "playlistId", as: "tracks" });
PlaylistSong.belongsTo(Song,   { foreignKey: "songId",     as: "song" });

// Likes & Saves
User.hasMany(SongLike, { foreignKey: "userId", as: "likedSongs" });
SongLike.belongsTo(Song, { foreignKey: "songId", as: "song" });

User.hasMany(SavedAlbum, { foreignKey: "userId", as: "savedAlbums" });
SavedAlbum.belongsTo(Album, { foreignKey: "albumId", as: "album" });

User.hasMany(SavedPlaylist, { foreignKey: "userId", as: "savedPlaylists" });
SavedPlaylist.belongsTo(Playlist, { foreignKey: "playlistId", as: "playlist" });

// Followers
User.hasMany(Follower, { foreignKey: "userId", as: "following" });
User.hasMany(Follower, { foreignKey: "artistId", as: "followers" });
Follower.belongsTo(User, { foreignKey: "userId", as: "user" });
Follower.belongsTo(User, { foreignKey: "artistId", as: "artist" });

// Notifications
User.hasMany(Notification, { foreignKey: "userId", as: "notifications" });
Notification.belongsTo(User, { foreignKey: "userId", as: "user" });


module.exports = { sequelize, User, ArtistApplication, Song, Album, AlbumSong, Playlist, PlaylistSong, SongLike, SavedAlbum, SavedPlaylist, Follower, Notification };