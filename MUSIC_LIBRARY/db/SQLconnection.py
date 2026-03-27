import mysql.connector

def connect_to_db():
    try:
        connection = mysql.connector.connect(
            host="localhost",
            user="root",          
            password="Jundrei09", 
            database="music_library_db"
        )
        
        if connection.is_connected():
            print("Successfully connected to the Music Library database!")
            return connection

    except mysql.connector.Error as err:
        print(f"Error: {err}")
        return None

