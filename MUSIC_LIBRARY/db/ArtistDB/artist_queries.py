from db.SQLconnection import connect_to_db

# 1. CREATE
def addArtist(name, genre, country):
    db = connect_to_db()
    cursor = db.cursor()
    cursor.execute("INSERT INTO Artists (name, genre, country) VALUES (%s, %s, %s)", (name, genre, country))
    db.commit()
    db.close()

# 2. READ / SEARCH
def searchArtist(search_term):
    db = connect_to_db()
    cursor = db.cursor(dictionary=True)
    # Using % with LIKE allows partial matches (e.g., "Art" finds "Arthur Nery")
    query = "SELECT * FROM Artists WHERE name LIKE %s"
    cursor.execute(query, (f"%{search_term}%",))
    results = cursor.fetchall()
    db.close()
    return results

# 3. UPDATE
def updateArtist(artist_id, new_name, new_genre):
    db = connect_to_db()
    cursor = db.cursor()
    cursor.execute("UPDATE Artists SET name = %s, genre = %s WHERE artist_id = %s", (new_name, new_genre, artist_id))
    db.commit()
    db.close()

# 4. DELETE
def deleteArtist(artist_id):
    db = connect_to_db()
    cursor = db.cursor()
    cursor.execute("DELETE FROM Artists WHERE artist_id = %s", (artist_id,))
    db.commit()
    db.close()

def getAllArtists():
    db = connect_to_db()
    cursor = db.cursor(dictionary=True)

    query = "SELECT * FROM artists"
    cursor.execute(query)

    results = cursor.fetchall()
    db.close()
    return results