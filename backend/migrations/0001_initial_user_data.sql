-- Initial Cloudflare D1 (SQLite) schema for user profile, movie lists, and reviews.
-- Reviews include nullable SLM sentiment fields populated asynchronously by future NLP pipelines.

CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  preferred_language TEXT NOT NULL DEFAULT 'en-US',
  bio TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS user_movie_lists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email TEXT NOT NULL,
  movie_id INTEGER NOT NULL,
  movie_title TEXT NOT NULL,
  poster_path TEXT,
  release_year TEXT NOT NULL DEFAULT '',
  list_type TEXT NOT NULL CHECK (list_type IN ('watchlist', 'favorite')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_email) REFERENCES users (email) ON DELETE CASCADE,
  UNIQUE (user_email, movie_id, list_type)
);

CREATE INDEX IF NOT EXISTS idx_user_movie_lists_user_type
  ON user_movie_lists (user_email, list_type, created_at DESC);

CREATE TABLE IF NOT EXISTS user_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email TEXT NOT NULL,
  movie_id INTEGER NOT NULL,
  movie_title TEXT NOT NULL,
  poster_path TEXT,
  rating REAL NOT NULL CHECK (rating >= 0.5 AND rating <= 10.0),
  review_text TEXT NOT NULL,
  sentiment_label TEXT CHECK (sentiment_label IN ('positive', 'neutral', 'negative', 'mixed')),
  sentiment_score REAL CHECK (sentiment_score >= -1.0 AND sentiment_score <= 1.0),
  sentiment_model TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_email) REFERENCES users (email) ON DELETE CASCADE,
  UNIQUE (user_email, movie_id)
);

CREATE INDEX IF NOT EXISTS idx_user_reviews_user_created
  ON user_reviews (user_email, updated_at DESC);
