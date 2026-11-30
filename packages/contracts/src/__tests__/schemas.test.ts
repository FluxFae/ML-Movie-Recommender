import { describe, expect, it } from 'vitest';
import {
  CatalogResponseSchema,
  ChatRequestSchema,
  GenresResponseSchema,
  HealthResponseSchema,
  UpdateUserProfileRequestSchema,
  UpsertUserReviewRequestSchema,
  UserSettingsSummarySchema,
} from '../schemas.js';

describe('@ml-movie/contracts schemas', () => {
  it('validates a valid HealthResponse payload', () => {
    const parsed = HealthResponseSchema.parse({
      status: 'ok',
      service: 'ml-movie-bff',
      version: '0.1.0',
      environment: 'test',
      tmdbConfigured: true,
      timestamp: new Date().toISOString(),
    });

    expect(parsed.status).toBe('ok');
    expect(parsed.tmdbConfigured).toBe(true);
  });

  it('rejects an invalid HealthResponse status', () => {
    const result = HealthResponseSchema.safeParse({
      status: 'down',
      service: 'ml-movie-bff',
      version: '0.1.0',
      environment: 'test',
      tmdbConfigured: false,
      timestamp: new Date().toISOString(),
    });

    expect(result.success).toBe(false);
  });

  it('validates a CatalogResponse payload', () => {
    const parsed = CatalogResponseSchema.parse({
      page: 1,
      totalPages: 5,
      totalResults: 100,
      source: 'tmdb',
      results: [
        {
          id: 693134,
          title: 'Dune: Part Two',
          overview: 'Follow the mythic journey of Paul Atreides.',
          posterPath: '/poster.jpg',
          backdropPath: '/backdrop.jpg',
          releaseDate: '2024-02-27',
          voteAverage: 8.3,
          genreIds: [878, 12],
        },
      ],
    });

    expect(parsed.results).toHaveLength(1);
    expect(parsed.results[0]?.title).toBe('Dune: Part Two');
  });

  it('rejects an empty ChatRequest message list or blank content', () => {
    expect(
      ChatRequestSchema.safeParse({
        movieId: 693134,
        messages: [],
      }).success,
    ).toBe(false);

    expect(
      ChatRequestSchema.safeParse({
        messages: [{ role: 'user', content: '' }],
      }).success,
    ).toBe(false);
  });

  it('validates a GenresResponse payload and rejects invalid source', () => {
    const parsed = GenresResponseSchema.parse({
      genres: [
        { id: 28, name: 'Action' },
        { id: 878, name: 'Science Fiction' },
      ],
      source: 'tmdb',
    });

    expect(parsed.genres).toHaveLength(2);
    expect(parsed.source).toBe('tmdb');

    expect(
      GenresResponseSchema.safeParse({
        genres: [{ id: -1, name: '' }],
        source: 'unknown',
      }).success,
    ).toBe(false);
  });

  it('validates user settings summary, profile updates, and review rating bounds', () => {
    const summary = UserSettingsSummarySchema.parse({
      profile: {
        email: 'cinephile@example.com',
        displayName: 'Alex Rivers',
        preferredLanguage: 'en-US',
        bio: 'Sci-fi & neo-noir enthusiast.',
        createdAt: '2026-11-30T15:00:00.000Z',
        updatedAt: '2026-11-30T15:00:00.000Z',
      },
      watchlist: [
        {
          id: 1,
          movieId: 693134,
          movieTitle: 'Dune: Part Two',
          posterPath: '/dune.jpg',
          releaseYear: '2024',
          listType: 'watchlist',
          createdAt: '2026-11-30T15:00:00.000Z',
        },
      ],
      favorites: [],
      reviews: [
        {
          id: 2,
          movieId: 693134,
          movieTitle: 'Dune: Part Two',
          posterPath: '/dune.jpg',
          rating: 9.5,
          reviewText: 'Monumental sound design and visual scale.',
          sentimentLabel: null,
          sentimentScore: null,
          sentimentModel: null,
          createdAt: '2026-11-30T15:00:00.000Z',
          updatedAt: '2026-11-30T15:00:00.000Z',
        },
      ],
    });

    expect(summary.watchlist).toHaveLength(1);
    expect(summary.reviews[0]?.sentimentLabel).toBeNull();

    expect(
      UpdateUserProfileRequestSchema.safeParse({
        displayName: '   ',
        preferredLanguage: 'en-US',
        bio: '',
      }).success,
    ).toBe(false);

    expect(
      UpsertUserReviewRequestSchema.safeParse({
        movieId: 693134,
        movieTitle: 'Dune: Part Two',
        rating: 11,
        reviewText: 'Too high',
      }).success,
    ).toBe(false);
  });
});
