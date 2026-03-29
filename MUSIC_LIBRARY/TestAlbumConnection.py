from db.AlbumDB.album_queries import addAlbum, getAllAlbums

addAlbum("Test Album", 2025, 1)

albums = getAllAlbums()
print(albums)