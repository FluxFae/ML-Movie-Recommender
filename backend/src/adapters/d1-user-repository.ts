import type {
  AddUserMovieListItemRequest,
  MovieListType,
  SentimentLabel,
  UpdateUserProfileRequest,
  UpsertUserReviewRequest,
  UserMovieListItem,
  UserProfile,
  UserReview,
  UserSettingsSummary,
} from '@ml-movie/contracts';
import type { UserRepository } from '../ports/user-repository.js';

interface UserRow {
  email: string;
  display_name: string;
  preferred_language: string;
  bio: string;
  created_at: string;
  updated_at: string;
}

interface UserMovieListRow {
  id: number;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  release_year: string;
  list_type: MovieListType;
  created_at: string;
}

interface UserReviewRow {
  id: number;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  rating: number;
  review_text: string;
  sentiment_label: SentimentLabel | null;
  sentiment_score: number | null;
  sentiment_model: string | null;
  created_at: string;
  updated_at: string;
}

function mapUserRow(row: UserRow): UserProfile {
  return {
    email: row.email,
    displayName: row.display_name,
    preferredLanguage: row.preferred_language,
    bio: row.bio,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapListRow(row: UserMovieListRow): UserMovieListItem {
  return {
    id: row.id,
    movieId: row.movie_id,
    movieTitle: row.movie_title,
    posterPath: row.poster_path,
    releaseYear: row.release_year,
    listType: row.list_type,
    createdAt: row.created_at,
  };
}

function mapReviewRow(row: UserReviewRow): UserReview {
  return {
    id: row.id,
    movieId: row.movie_id,
    movieTitle: row.movie_title,
    posterPath: row.poster_path,
    rating: row.rating,
    reviewText: row.review_text,
    sentimentLabel: row.sentiment_label,
    sentimentScore: row.sentiment_score,
    sentimentModel: row.sentiment_model,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function deriveDefaultDisplayName(email: string): string {
  const localPart = email.split('@')[0]?.trim();
  if (!localPart) {
    return 'Cinephile';
  }
  return localPart.slice(0, 80);
}

export function createD1UserRepository(db: D1Database): UserRepository {
  async function ensureUser(email: string): Promise<string> {
    const normalizedEmail = email.trim().toLowerCase();
    const defaultName = deriveDefaultDisplayName(normalizedEmail);

    await db
      .prepare('INSERT OR IGNORE INTO users (email, display_name) VALUES (?, ?)')
      .bind(normalizedEmail, defaultName)
      .run();

    return normalizedEmail;
  }

  return {
    async getSettingsSummary(email: string): Promise<UserSettingsSummary> {
      const normalizedEmail = await ensureUser(email);

      const [profileRow, listResult, reviewResult] = await Promise.all([
        db
          .prepare(
            `SELECT email, display_name, preferred_language, bio, created_at, updated_at
             FROM users
             WHERE email = ?`,
          )
          .bind(normalizedEmail)
          .first<UserRow>(),
        db
          .prepare(
            `SELECT id, movie_id, movie_title, poster_path, release_year, list_type, created_at
             FROM user_movie_lists
             WHERE user_email = ?
             ORDER BY created_at DESC, id DESC`,
          )
          .bind(normalizedEmail)
          .all<UserMovieListRow>(),
        db
          .prepare(
            `SELECT id, movie_id, movie_title, poster_path, rating, review_text,
                    sentiment_label, sentiment_score, sentiment_model, created_at, updated_at
             FROM user_reviews
             WHERE user_email = ?
             ORDER BY updated_at DESC, id DESC`,
          )
          .bind(normalizedEmail)
          .all<UserReviewRow>(),
      ]);

      if (!profileRow) {
        throw new Error('Failed to load or initialize user profile.');
      }

      const lists = listResult.results.map(mapListRow);
      return {
        profile: mapUserRow(profileRow),
        watchlist: lists.filter((item) => item.listType === 'watchlist'),
        favorites: lists.filter((item) => item.listType === 'favorite'),
        reviews: reviewResult.results.map(mapReviewRow),
      };
    },

    async updateProfile(email: string, input: UpdateUserProfileRequest): Promise<UserProfile> {
      const normalizedEmail = await ensureUser(email);

      const updatedRow = await db
        .prepare(
          `UPDATE users
           SET display_name = ?,
               preferred_language = ?,
               bio = ?,
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE email = ?
           RETURNING email, display_name, preferred_language, bio, created_at, updated_at`,
        )
        .bind(input.displayName, input.preferredLanguage, input.bio, normalizedEmail)
        .first<UserRow>();

      if (!updatedRow) {
        throw new Error('Failed to update user profile.');
      }

      return mapUserRow(updatedRow);
    },

    async addMovieListItem(
      email: string,
      input: AddUserMovieListItemRequest,
    ): Promise<UserMovieListItem> {
      const normalizedEmail = await ensureUser(email);

      const row = await db
        .prepare(
          `INSERT INTO user_movie_lists (user_email, movie_id, movie_title, poster_path, release_year, list_type)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (user_email, movie_id, list_type)
           DO UPDATE SET
             movie_title = excluded.movie_title,
             poster_path = excluded.poster_path,
             release_year = excluded.release_year
           RETURNING id, movie_id, movie_title, poster_path, release_year, list_type, created_at`,
        )
        .bind(
          normalizedEmail,
          input.movieId,
          input.movieTitle,
          input.posterPath,
          input.releaseYear,
          input.listType,
        )
        .first<UserMovieListRow>();

      if (!row) {
        throw new Error('Failed to save movie list item.');
      }

      return mapListRow(row);
    },

    async removeMovieListItem(
      email: string,
      listType: MovieListType,
      movieId: number,
    ): Promise<boolean> {
      const normalizedEmail = email.trim().toLowerCase();

      const result = await db
        .prepare(
          `DELETE FROM user_movie_lists
           WHERE user_email = ? AND list_type = ? AND movie_id = ?`,
        )
        .bind(normalizedEmail, listType, movieId)
        .run();

      return (result.meta.changes ?? 0) > 0;
    },

    async upsertReview(email: string, input: UpsertUserReviewRequest): Promise<UserReview> {
      const normalizedEmail = await ensureUser(email);
      const sentimentLabel = input.sentimentLabel ?? null;
      const sentimentScore = input.sentimentScore ?? null;
      const sentimentModel = input.sentimentModel ?? null;

      const row = await db
        .prepare(
          `INSERT INTO user_reviews (
             user_email, movie_id, movie_title, poster_path, rating, review_text,
             sentiment_label, sentiment_score, sentiment_model
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (user_email, movie_id)
           DO UPDATE SET
             movie_title = excluded.movie_title,
             poster_path = excluded.poster_path,
             rating = excluded.rating,
             review_text = excluded.review_text,
             sentiment_label = excluded.sentiment_label,
             sentiment_score = excluded.sentiment_score,
             sentiment_model = excluded.sentiment_model,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           RETURNING id, movie_id, movie_title, poster_path, rating, review_text,
                     sentiment_label, sentiment_score, sentiment_model, created_at, updated_at`,
        )
        .bind(
          normalizedEmail,
          input.movieId,
          input.movieTitle,
          input.posterPath,
          input.rating,
          input.reviewText,
          sentimentLabel,
          sentimentScore,
          sentimentModel,
        )
        .first<UserReviewRow>();

      if (!row) {
        throw new Error('Failed to save user review.');
      }

      return mapReviewRow(row);
    },

    async deleteReview(email: string, movieId: number): Promise<boolean> {
      const normalizedEmail = email.trim().toLowerCase();

      const result = await db
        .prepare(
          `DELETE FROM user_reviews
           WHERE user_email = ? AND movie_id = ?`,
        )
        .bind(normalizedEmail, movieId)
        .run();

      return (result.meta.changes ?? 0) > 0;
    },
  };
}
