from flask import Flask, render_template, request, redirect, url_for
from db.ArtistDB.artist_queries import addArtist, searchArtist, updateArtist, deleteArtist, getAllArtists
from db.AlbumDB.album_queries import addAlbum, getAllAlbums, updateAlbum, deleteAlbum

app = Flask(__name__)

@app.route("/")
def dashboard():
    return render_template("index.html")

# --- List & Search Artists ---
@app.route("/artists", methods=["GET"])
def list_artists():
    search_term = request.args.get("search", "")
    artists = searchArtist(search_term) if search_term else searchArtist("")
    return render_template("ArtistsHTML/Artists.html", artists=artists, search_term=search_term)

# --- Add Artist ---
@app.route("/artists/add", methods=["POST"])
def add_artist():
    name = request.form.get("name")
    genre = request.form.get("genre")
    country = request.form.get("country")
    if name:
        addArtist(name, genre, country)
    return redirect(url_for("list_artists"))

# --- Update Artist ---
@app.route("/artists/update/<int:artist_id>", methods=["POST"])
def update_artist_route(artist_id):
    new_name = request.form.get("new_name")
    new_genre = request.form.get("new_genre")
    if new_name:
        updateArtist(artist_id, new_name, new_genre)
    return redirect(url_for("list_artists"))

# --- Delete Artist ---
@app.route("/artists/delete/<int:artist_id>", methods=["POST"])
def delete_artist_route(artist_id):
    deleteArtist(artist_id)
    return redirect(url_for("list_artists"))

# --- ALBUM ROUTES ---

from db.AlbumDB.album_queries import addAlbum, getAllAlbums, updateAlbum, deleteAlbum

# 1. READ (Display Albums)
@app.route("/albums", methods=["GET"])
def list_albums():
    albums = getAllAlbums()
    artists = getAllArtists()  # 🔥 ADD THIS
    return render_template("AlbumsHTML/albums.html", albums=albums, artists=artists)


# 2. CREATE (Add Album)
@app.route("/albums/add", methods=["POST"])
def add_album():
    title = request.form.get("title")
    year = request.form.get("release_year")
    artist_id = request.form.get("artist_id")

    if title and year and artist_id:
        addAlbum(title, year, artist_id)

    return redirect(url_for("list_albums"))


# 3. UPDATE
@app.route("/albums/update/<int:album_id>", methods=["POST"])
def update_album_route(album_id):
    new_title = request.form.get("new_title")
    new_year = request.form.get("new_year")

    if new_title and new_year:
        updateAlbum(album_id, new_title, new_year)

    return redirect(url_for("list_albums"))


# 4. DELETE (THIS WAS MISSING ❗)
@app.route("/albums/delete/<int:album_id>", methods=["POST"])
def delete_album_route(album_id):
    deleteAlbum(album_id)
    return redirect(url_for("list_albums"))

if __name__ == "__main__":
    app.run(debug=True)
