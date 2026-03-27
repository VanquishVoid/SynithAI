# Match the names exactly as they appear in your artist_queries.py
from db.ArtistDB.artist_queries import addArtist, searchArtist

print("--- RedBeats: Multi-Artist Connection Test ---")

try:
    # 1. Try to add a NEW artist (Dionela)
    # This ensures your AUTO_INCREMENT is working for the artist_id
    new_artist = "Dionela"
    print(f"Attempting to add '{new_artist}'...")
    addArtist(new_artist, "OPM / R&B", "Philippines")
    print(f"✅ addArtist function executed for {new_artist}.")

    # 2. Fetch the entire list to see both Arthur and the new artist
    print("\nFetching updated list from database...")
    artists = searchArtist("") 

    print("\n--- Current Artists in RedBeats Library ---")
    if artists:
        # This will print every artist currently in your MySQL table
        for a in artists:
            print(f"ID: {a['artist_id']} | Name: {a['name']} | Genre: {a['genre']}")
    else:
        print("No artists found.")
    print("------------------------------------------")

except Exception as e:
    print(f"❌ Test Failed!")
    print(f"Details: {e}")