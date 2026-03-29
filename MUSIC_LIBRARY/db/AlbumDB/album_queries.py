# db/AlbumDB/album_queries.py
from db.SQLconnection import connect_to_db

# 1. CREATE (Notice we need the artist_id here)
def addAlbum(title, release_year, artist_id):
    try:
        db = connect_to_db()
        cursor = db.cursor()
        query = "INSERT INTO albums (title, release_year, artist_id) VALUES (%s, %s, %s)"
        cursor.execute(query, (title, release_year, artist_id))
        db.commit()
        print(f"Album '{title}' successfully added!")
    except Exception as e:
        print("Error adding album:", e)
    finally:
        db.close()

# 2. READ (Get albums for a specific artist)
def getAllAlbums():
    db = connect_to_db()
    cursor = db.cursor(dictionary=True)

    query = """
    SELECT 
        albums.album_id,
        albums.title,
        albums.release_year,
        artists.name AS artist_name
    FROM albums
    JOIN artists ON albums.artist_id = artists.artist_id
    """

    cursor.execute(query)
    results = cursor.fetchall()
    db.close()
    return results

# 3. UPDATE
def updateAlbum(album_id, new_title, new_year):
    db = connect_to_db()
    cursor = db.cursor()
    # We update the title and year for a specific album ID
    query = "UPDATE albums SET title = %s, release_year = %s WHERE album_id = %s"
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