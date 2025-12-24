import csv
import os

INPUT_FILE = 'dataset.csv'
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_DIR = os.path.join(SCRIPT_DIR, 'data')

if not os.path.exists(OUTPUT_DIR):
    os.makedirs(OUTPUT_DIR)

# Data structure
genres = {}          # genre_name -> genre_id
albums = {}          # album_name -> album_id
artists = {}         # artist_name -> artist_id
tracks = []          # list of track dictionaries
track_artists = []   # list of (track_id, artist_id) tuples

genre_counter = 0
album_counter = 0
artist_counter = 0

# Helper Functions
def get_or_create_genre(genre_name):
    global genre_counter
    genre_name = genre_name.strip()
    if genre_name not in genres:
        genre_counter += 1
        genres[genre_name] = genre_counter
    return genres[genre_name]

def get_or_create_album(album_name):
    global album_counter
    album_name = album_name.strip()
    if album_name not in albums:
        album_counter += 1
        albums[album_name] = album_counter
    return albums[album_name]

def get_or_create_artist(artist_name):
    global artist_counter
    artist_name = artist_name.strip()
    if artist_name not in artists:
        artist_counter += 1
        artists[artist_name] = artist_counter
    return artists[artist_name]

def parse_artists(artists_string):
    # Remove brackets and quotes if present
    artists_string = artists_string.strip()
    if artists_string.startswith('[') and artists_string.endswith(']'):
        artists_string = artists_string[1:-1]
    
    # Try splitting by semicolon first
    if ';' in artists_string:
        artist_list = artists_string.split(';')
    # Then try comma 
    elif "', '" in artists_string:
        artist_list = artists_string.split("', '")
    elif '", "' in artists_string:
        artist_list = artists_string.split('", "')
    else:
        artist_list = [artists_string]
    
    # Clean up each artist name
    cleaned = []
    for a in artist_list:
        a = a.strip().strip("'\"")
        if a:
            cleaned.append(a)
    
    return cleaned if cleaned else ['Unknown Artist']

# Convert to float
def safe_float(value, default=0.0):
    try:
        return float(value)
    except (ValueError, TypeError):
        return default

# Convert to Int
def safe_int(value, default=0):
    try:
        return int(float(value))
    except (ValueError, TypeError):
        return default

# Convert to bool
def safe_bool(value):
    if isinstance(value, bool):
        return 1 if value else 0
    if isinstance(value, str):
        return 1 if value.lower() in ('true', '1', 'yes') else 0
    return 1 if value else 0

# ============================================================================

def process_dataset():
    print("=" * 60)
    print("Spotify Tracks Database - Real Data Transformer")
    print("=" * 60)
    
    # Check if input file exists
    input_path = os.path.join(SCRIPT_DIR, INPUT_FILE)
    if not os.path.exists(input_path):
        print(f"\nERROR: Cannot find '{INPUT_FILE}'")
        print(f"\nPlease download the dataset from:")
        print("https://www.kaggle.com/datasets/maharshipandya/-spotify-tracks-dataset/data")
        print(f"\nAnd save it as '{INPUT_FILE}' in the same folder as this script:")
        print(f"{SCRIPT_DIR}")
        return False
    
    print(f"\nReading: {input_path}")
    
    seen_track_ids = set()
    skipped_duplicates = 0
    skipped_errors = 0
    
    # Read and process the CSV
    with open(input_path, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        
        # Print column names
        print(f"Columns found: {reader.fieldnames}")
        
        row_count = 0
        for row in reader:
            row_count += 1
            
            try:
                # Get track_id - handle different possible column names
                track_id = row.get('track_id', row.get('id', '')).strip()
                
                # Skip if no track_id or duplicate
                if not track_id:
                    skipped_errors += 1
                    continue
                    
                if track_id in seen_track_ids:
                    skipped_duplicates += 1
                    continue
                seen_track_ids.add(track_id)
                
                # Get genre and create if needed
                genre_name = row.get('track_genre', row.get('genre', 'unknown')).strip()
                genre_id = get_or_create_genre(genre_name)
                
                # Get album and create if needed
                album_name = row.get('album_name', row.get('album', 'Unknown Album')).strip()
                album_id = get_or_create_album(album_name)
                
                # Parse artists and create if needed
                artists_string = row.get('artists', row.get('artist', 'Unknown Artist'))
                artist_names = parse_artists(artists_string)
                
                # Create track record
                track = {
                    'track_id': track_id,
                    'track_name': row.get('track_name', row.get('name', 'Unknown')).strip(),
                    'album_id': album_id,
                    'genre_id': genre_id,
                    'popularity': safe_int(row.get('popularity', 0)),
                    'duration_ms': safe_int(row.get('duration_ms', 0)),
                    'explicit': safe_bool(row.get('explicit', False)),
                    'danceability': safe_float(row.get('danceability', 0)),
                    'energy': safe_float(row.get('energy', 0)),
                    'music_key': safe_int(row.get('key', 0)),
                    'loudness': safe_float(row.get('loudness', 0)),
                    'mode': safe_int(row.get('mode', 0)),
                    'speechiness': safe_float(row.get('speechiness', 0)),
                    'acousticness': safe_float(row.get('acousticness', 0)),
                    'instrumentalness': safe_float(row.get('instrumentalness', 0)),
                    'liveness': safe_float(row.get('liveness', 0)),
                    'valence': safe_float(row.get('valence', 0)),
                    'tempo': safe_float(row.get('tempo', 0)),
                    'time_signature': safe_int(row.get('time_signature', 4))
                }
                tracks.append(track)
                
                # Create track-artist relationships
                for artist_name in artist_names:
                    artist_id = get_or_create_artist(artist_name)
                    track_artists.append((track_id, artist_id))
                
                if row_count % 10000 == 0:
                    print(f"  Processed {row_count:,} rows...")
                    
            except Exception as e:
                skipped_errors += 1
                if skipped_errors <= 5:
                    print(f"  Warning: Error on row {row_count}: {e}")
    
    print(f"\nProcessing complete!")
    print(f"  Total rows read: {row_count:,}")
    print(f"  Duplicates skipped: {skipped_duplicates:,}")
    print(f"  Errors skipped: {skipped_errors:,}")
    print(f"\nData extracted:")
    print(f"  Genres: {len(genres):,}")
    print(f"  Albums: {len(albums):,}")
    print(f"  Artists: {len(artists):,}")
    print(f"  Tracks: {len(tracks):,}")
    print(f"  Track-Artist links: {len(track_artists):,}")
    
    return True

def write_csv_files():
    print(f"\nWriting CSV files to: {OUTPUT_DIR}")
    
    # Genre.csv
    filepath = os.path.join(OUTPUT_DIR, 'Genre.csv')
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['genre_id', 'genre_name'])
        for genre_name, genre_id in sorted(genres.items(), key=lambda x: x[1]):
            writer.writerow([genre_id, genre_name])
    print(f"  Genre.csv: {len(genres):,} records")
    
    # Album.csv
    filepath = os.path.join(OUTPUT_DIR, 'Album.csv')
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['album_id', 'album_name'])
        for album_name, album_id in sorted(albums.items(), key=lambda x: x[1]):
            writer.writerow([album_id, album_name])
    print(f"  Album.csv: {len(albums):,} records")
    
    # Artist.csv
    filepath = os.path.join(OUTPUT_DIR, 'Artist.csv')
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['artist_id', 'artist_name'])
        for artist_name, artist_id in sorted(artists.items(), key=lambda x: x[1]):
            writer.writerow([artist_id, artist_name])
    print(f"  Artist.csv: {len(artists):,} records")
    
    # Track.csv
    filepath = os.path.join(OUTPUT_DIR, 'Track.csv')
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow([
            'track_id', 'track_name', 'album_id', 'genre_id', 'popularity',
            'duration_ms', 'explicit', 'danceability', 'energy', 'music_key',
            'loudness', 'mode', 'speechiness', 'acousticness', 'instrumentalness',
            'liveness', 'valence', 'tempo', 'time_signature'
        ])
        for track in tracks:
            writer.writerow([
                track['track_id'],
                track['track_name'],
                track['album_id'],
                track['genre_id'],
                track['popularity'],
                track['duration_ms'],
                track['explicit'],
                track['danceability'],
                track['energy'],
                track['music_key'],
                track['loudness'],
                track['mode'],
                track['speechiness'],
                track['acousticness'],
                track['instrumentalness'],
                track['liveness'],
                track['valence'],
                track['tempo'],
                track['time_signature']
            ])
    print(f"  Track.csv: {len(tracks):,} records")
    
    # Track_Artist.csv
    filepath = os.path.join(OUTPUT_DIR, 'Track_Artist.csv')
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['track_id', 'artist_id'])
        for track_id, artist_id in track_artists:
            writer.writerow([track_id, artist_id])
    print(f"  Track_Artist.csv: {len(track_artists):,} records")

# MAIN
if __name__ == '__main__':
    if process_dataset():
        write_csv_files()
        
        print("\n" + "=" * 60)
        print("SUCCESS! CSV files created.")
        print("=" * 60)
        print(f"\nNext steps:")
        print(f"1. Open MySQL and connect to your database")
        print(f"2. Clear existing data (if any):")
        print(f"   DELETE FROM Track_Artist;")
        print(f"   DELETE FROM Track;")
        print(f"   DELETE FROM Artist;")
        print(f"   DELETE FROM Album;")
        print(f"   DELETE FROM Genre;")
        print(f"3. Load the new CSV files using LOAD DATA LOCAL INFILE")
        print(f"\nSee the LOAD_REAL_DATA.sql file for the complete SQL commands.")
    else:
        print("\nData transformation failed. Please check the error above.")
