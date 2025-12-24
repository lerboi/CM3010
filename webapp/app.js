const express = require('express');
const mysql = require('mysql2');
const path = require('path');

const app = express();
const PORT = 3000;

// DB Connection
const db = mysql.createConnection({
    host: 'localhost',
    user: 'spotify_app',
    password: 'SpotifyApp2024!',
    database: 'spotify_tracks_db'
});

db.connect((err) => {
    if (err) {
        console.error('Database connection failed:', err);
        process.exit(1);
    }
    console.log('Connected to MySQL database');
});

// Middleware
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));


// Home Page
app.get('/', (req, res) => {
    const statsQuery = `
        SELECT 
            (SELECT COUNT(*) FROM Track) AS total_tracks,
            (SELECT COUNT(*) FROM Artist) AS total_artists,
            (SELECT COUNT(*) FROM Album) AS total_albums,
            (SELECT COUNT(*) FROM Genre) AS total_genres,
            (SELECT ROUND(AVG(popularity), 1) FROM Track) AS avg_popularity,
            (SELECT ROUND(AVG(danceability), 3) FROM Track) AS avg_danceability,
            (SELECT ROUND(AVG(energy), 3) FROM Track) AS avg_energy
    `;
    
    db.query(statsQuery, (err, stats) => {
        if (err) {
            console.error('Error fetching stats:', err);
            return res.status(500).send('Database error');
        }
        res.render('index', { stats: stats[0] });
    });
});

// Q1: Genre Popularity Analysis
app.get('/genres', (req, res) => {
    const query = `
        SELECT 
            g.genre_id,
            g.genre_name,
            COUNT(t.track_id) AS track_count,
            ROUND(AVG(t.popularity), 2) AS avg_popularity,
            ROUND(AVG(t.danceability), 3) AS avg_danceability,
            ROUND(AVG(t.energy), 3) AS avg_energy,
            ROUND(AVG(t.valence), 3) AS avg_valence,
            ROUND(AVG(t.acousticness), 3) AS avg_acousticness,
            ROUND(AVG(t.tempo), 1) AS avg_tempo
        FROM Track t
        JOIN Genre g ON t.genre_id = g.genre_id
        GROUP BY g.genre_id, g.genre_name
        ORDER BY avg_popularity DESC
    `;
    
    db.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching genres:', err);
            return res.status(500).send('Database error');
        }
        res.render('genres', { genres: results });
    });
});

// Q2 Popularity vs Audio Features Correlation
app.get('/popularity-analysis', (req, res) => {
    const query = `
        SELECT 
            CASE 
                WHEN popularity >= 80 THEN '80-100 (Very High)'
                WHEN popularity >= 60 THEN '60-79 (High)'
                WHEN popularity >= 40 THEN '40-59 (Medium)'
                WHEN popularity >= 20 THEN '20-39 (Low)'
                ELSE '0-19 (Very Low)'
            END AS popularity_bracket,
            COUNT(*) AS track_count,
            ROUND(AVG(danceability), 3) AS avg_danceability,
            ROUND(AVG(energy), 3) AS avg_energy,
            ROUND(AVG(valence), 3) AS avg_valence,
            ROUND(AVG(acousticness), 3) AS avg_acousticness,
            ROUND(AVG(loudness), 2) AS avg_loudness
        FROM Track
        GROUP BY 
            CASE 
                WHEN popularity >= 80 THEN '80-100 (Very High)'
                WHEN popularity >= 60 THEN '60-79 (High)'
                WHEN popularity >= 40 THEN '40-59 (Medium)'
                WHEN popularity >= 20 THEN '20-39 (Low)'
                ELSE '0-19 (Very Low)'
            END
        ORDER BY MIN(popularity) DESC
    `;
    
    db.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching popularity analysis:', err);
            return res.status(500).send('Database error');
        }
        res.render('popularity', { brackets: results });
    });
});

// Q3 Top Artists
app.get('/artists', (req, res) => {
    const query = `
        SELECT 
            a.artist_id,
            a.artist_name,
            COUNT(DISTINCT ta.track_id) AS track_count,
            ROUND(AVG(t.popularity), 2) AS avg_popularity,
            ROUND(AVG(t.danceability), 3) AS avg_danceability,
            ROUND(AVG(t.energy), 3) AS avg_energy
        FROM Artist a
        JOIN Track_Artist ta ON a.artist_id = ta.artist_id
        JOIN Track t ON ta.track_id = t.track_id
        GROUP BY a.artist_id, a.artist_name
        ORDER BY track_count DESC, avg_popularity DESC
        LIMIT 50
    `;
    
    db.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching artists:', err);
            return res.status(500).send('Database error');
        }
        res.render('artists', { artists: results });
    });
});

// Q4 Explicit Content Analysis
app.get('/explicit-analysis', (req, res) => {
    const overallQuery = `
        SELECT 
            CASE WHEN explicit = 1 THEN 'Explicit' ELSE 'Non-Explicit' END AS content_type,
            COUNT(*) AS track_count,
            ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM Track), 1) AS percentage,
            ROUND(AVG(popularity), 2) AS avg_popularity,
            ROUND(AVG(danceability), 3) AS avg_danceability,
            ROUND(AVG(energy), 3) AS avg_energy,
            ROUND(AVG(speechiness), 3) AS avg_speechiness
        FROM Track
        GROUP BY explicit
        ORDER BY explicit DESC
    `;
    
    const genreQuery = `
        SELECT 
            g.genre_name,
            COUNT(*) AS total_tracks,
            SUM(CASE WHEN t.explicit = 1 THEN 1 ELSE 0 END) AS explicit_count,
            ROUND(SUM(CASE WHEN t.explicit = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 1) AS explicit_pct
        FROM Track t
        JOIN Genre g ON t.genre_id = g.genre_id
        GROUP BY g.genre_id, g.genre_name
        HAVING COUNT(*) >= 10
        ORDER BY explicit_pct DESC
        LIMIT 20
    `;
    
    db.query(overallQuery, (err, overallResults) => {
        if (err) {
            console.error('Error fetching explicit analysis:', err);
            return res.status(500).send('Database error');
        }
        
        db.query(genreQuery, (err, genreResults) => {
            if (err) {
                console.error('Error fetching genre explicit data:', err);
                return res.status(500).send('Database error');
            }
            
            res.render('explicit', { 
                overall: overallResults, 
                byGenre: genreResults 
            });
        });
    });
});

// Q5 Energy vs Acoustic
app.get('/energy-acoustic', (req, res) => {
    const energeticQuery = `
        SELECT 
            g.genre_name,
            COUNT(*) AS track_count,
            ROUND(AVG(t.energy), 3) AS avg_energy,
            ROUND(AVG(t.loudness), 2) AS avg_loudness,
            ROUND(AVG(t.danceability), 3) AS avg_danceability,
            ROUND(AVG(t.acousticness), 3) AS avg_acousticness,
            ROUND(AVG(t.tempo), 1) AS avg_tempo
        FROM Track t
        JOIN Genre g ON t.genre_id = g.genre_id
        GROUP BY g.genre_id, g.genre_name
        ORDER BY avg_energy DESC
        LIMIT 10
    `;
    
    const acousticQuery = `
        SELECT 
            g.genre_name,
            COUNT(*) AS track_count,
            ROUND(AVG(t.acousticness), 3) AS avg_acousticness,
            ROUND(AVG(t.energy), 3) AS avg_energy,
            ROUND(AVG(t.instrumentalness), 3) AS avg_instrumentalness,
            ROUND(AVG(t.loudness), 2) AS avg_loudness,
            ROUND(AVG(t.tempo), 1) AS avg_tempo
        FROM Track t
        JOIN Genre g ON t.genre_id = g.genre_id
        GROUP BY g.genre_id, g.genre_name
        ORDER BY avg_acousticness DESC
        LIMIT 10
    `;
    
    db.query(energeticQuery, (err, energeticResults) => {
        if (err) {
            console.error('Error fetching energetic data:', err);
            return res.status(500).send('Database error');
        }
        
        db.query(acousticQuery, (err, acousticResults) => {
            if (err) {
                console.error('Error fetching acoustic data:', err);
                return res.status(500).send('Database error');
            }
            
            res.render('energy-acoustic', { 
                energetic: energeticResults, 
                acoustic: acousticResults 
            });
        });
    });
});

//Track Search
app.get('/search', (req, res) => {
    const searchTerm = req.query.q || '';
    const genreFilter = req.query.genre || '';
    
    const genreQuery = 'SELECT genre_id, genre_name FROM Genre ORDER BY genre_name';
    
    db.query(genreQuery, (err, genres) => {
        if (err) {
            console.error('Error fetching genres:', err);
            return res.status(500).send('Database error');
        }
        
        if (!searchTerm && !genreFilter) {
            return res.render('search', { 
                tracks: [], 
                genres: genres, 
                searchTerm: '', 
                genreFilter: '' 
            });
        }
        
        let trackQuery = `
            SELECT 
                t.track_id,
                t.track_name,
                al.album_name,
                g.genre_name,
                t.popularity,
                t.danceability,
                t.energy,
                t.explicit,
                GROUP_CONCAT(ar.artist_name SEPARATOR ', ') AS artists
            FROM Track t
            JOIN Album al ON t.album_id = al.album_id
            JOIN Genre g ON t.genre_id = g.genre_id
            JOIN Track_Artist ta ON t.track_id = ta.track_id
            JOIN Artist ar ON ta.artist_id = ar.artist_id
            WHERE 1=1
        `;
        
        const params = [];
        
        if (searchTerm) {
            trackQuery += ' AND (t.track_name LIKE ? OR ar.artist_name LIKE ?)';
            params.push(`%${searchTerm}%`, `%${searchTerm}%`);
        }
        
        if (genreFilter) {
            trackQuery += ' AND g.genre_id = ?';
            params.push(genreFilter);
        }
        
        trackQuery += `
            GROUP BY t.track_id, t.track_name, al.album_name, g.genre_name, 
                     t.popularity, t.danceability, t.energy, t.explicit
            ORDER BY t.popularity DESC
            LIMIT 50
        `;
        
        db.query(trackQuery, params, (err, tracks) => {
            if (err) {
                console.error('Error searching tracks:', err);
                return res.status(500).send('Database error');
            }
            
            res.render('search', { 
                tracks: tracks, 
                genres: genres, 
                searchTerm: searchTerm, 
                genreFilter: genreFilter 
            });
        });
    });
});

// Track Details
app.get('/track/:id', (req, res) => {
    const trackId = req.params.id;
    
    const query = `
        SELECT 
            t.*,
            al.album_name,
            g.genre_name,
            GROUP_CONCAT(ar.artist_name SEPARATOR ', ') AS artists
        FROM Track t
        JOIN Album al ON t.album_id = al.album_id
        JOIN Genre g ON t.genre_id = g.genre_id
        JOIN Track_Artist ta ON t.track_id = ta.track_id
        JOIN Artist ar ON ta.artist_id = ar.artist_id
        WHERE t.track_id = ?
        GROUP BY t.track_id
    `;
    
    db.query(query, [trackId], (err, results) => {
        if (err) {
            console.error('Error fetching track:', err);
            return res.status(500).send('Database error');
        }
        
        if (results.length === 0) {
            return res.status(404).send('Track not found');
        }
        
        res.render('track-detail', { track: results[0] });
    });
});


app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});