from flask import Flask, render_template, request, redirect, url_for
from db.ArtistDB.artist_queries import addArtist, searchArtist, updateArtist, deleteArtist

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

if __name__ == "__main__":
    app.run(debug=True)

    