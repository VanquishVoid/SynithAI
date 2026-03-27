# db/AlbumDB/album_queries.py
from db.SQLconnection import connect_to_db

# 1. CREATE (Notice we need the artist_id here)
def addAlbum(title, release_year, artist_id):
    db = connect_to_db()
    cursor = db.cursor()
    query = "INSERT INTO Albums (title, release_year, artist_id) VALUES (%s, %s, %s)"
    cursor.execute(query, (title, release_year, artist_id))
    db.commit()
    db.close()
    print(f"Album '{title}' successfully added!")

# 2. READ (Get albums for a specific artist)
def getAlbumsByArtist(artist_id):
    db = connect_to_db()
    cursor = db.cursor(dictionary=True)
    query = "SELECT * FROM Albums WHERE artist_id = %s"
    cursor.execute(query, (artist_id,))
    results = cursor.fetchall()
    db.close()
    return results

# 3. UPDATE
def updateAlbum(album_id, new_title, new_year):
    db = connect_to_db()
    cursor = db.cursor()
    # We update the title and year for a specific album ID
    query = "UPDATE Albums SET title = %s, release_year = %s WHERE album_id = %s"
    cursor.execute(query, (new_title, new_year, album_id))
    db.commit()
    db.close()
    print(f"Album ID {album_id} updated successfully!")

# 4. DELETE
# db/AlbumDB/album_queries.py

def deleteAlbum(album_id):
    db = connect_to_db()
    cursor = db.cursor()
    
    # Because of CASCADE in Workbench, this ONE line now deletes:
    # 1. The Album
    # 2. ALL Tracks linked to this album_id automatically!
    query = "DELETE FROM albums WHERE album_id = %s"
    
    cursor.execute(query, (album_id,))
    db.commit()
    db.close()
    print(f"Album ID {album_id} and all its tracks have been deleted.")