import { describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  UserMovieListItemSchema,
  UserProfileSchema,
  UserReviewSchema,
  UserSettingsSummarySchema,
  type AddUserMovieListItemRequest,
  type MovieListType,
  type UpdateUserProfileRequest,
  type UpsertUserReviewRequest,
  type UserMovieListItem,
  type UserProfile,
  type UserReview,
} from '@ml-movie/contracts';
import { createD1UserRepository } from '../adapters/d1-user-repository.js';
import { createApp } from '../app.js';
import type { UserRepository } from '../ports/user-repository.js';

function createInMemoryUserRepository(): UserRepository {
  const profiles = new Map<string, UserProfile>();
  const lists = new Map<string, UserMovieListItem[]>();
  const reviews = new Map<string, UserReview[]>();
  let nextId = 1;

  function ensureProfile(email: string): UserProfile {
    const existing = profiles.get(email);
    if (existing) {
      return existing;
    }
    const now = '2026-11-30T16:00:00.000Z';
    const created: UserProfile = {
      email,
      displayName: email.split('@')[0] || 'Cinephile',
      preferredLanguage: 'en-US',
      bio: '',
      createdAt: now,
      updatedAt: now,
    };
    profiles.set(email, created);
    return created;
  }

  return {
    async getSettingsSummary(email) {
      const profile = ensureProfile(email);
      const userLists = lists.get(email) ?? [];
      return {
        profile,
        watchlist: userLists.filter((item) => item.listType === 'watchlist'),
        favorites: userLists.filter((item) => item.listType === 'favorite'),
        reviews: reviews.get(email) ?? [],
      };
    },
    async updateProfile(email, input: UpdateUserProfileRequest) {
      const current = ensureProfile(email);
      const updated: UserProfile = {
        ...current,
        displayName: input.displayName,
        preferredLanguage: input.preferredLanguage,
        bio: input.bio,
        updatedAt: '2026-11-30T16:10:00.000Z',
      };
      profiles.set(email, updated);
      return updated;
    },
    async addMovieListItem(email, input: AddUserMovieListItemRequest) {
      ensureProfile(email);
      const userLists = lists.get(email) ?? [];
      const existingIdx = userLists.findIndex(
        (item) => item.movieId === input.movieId && item.listType === input.listType,
      );
      const item: UserMovieListItem = {
        id: existingIdx >= 0 ? userLists[existingIdx]!.id : nextId++,
        movieId: input.movieId,
        movieTitle: input.movieTitle,
        posterPath: input.posterPath ?? null,
        releaseYear: input.releaseYear ?? '',
        listType: input.listType,
        createdAt: '2026-11-30T16:05:00.000Z',
      };
      if (existingIdx >= 0) {
        userLists[existingIdx] = item;
      } else {
        userLists.unshift(item);
      }
      lists.set(email, userLists);
      return item;
    },
    async removeMovieListItem(email, listType: MovieListType, movieId: number) {
      const userLists = lists.get(email) ?? [];
      const next = userLists.filter(
        (item) => !(item.listType === listType && item.movieId === movieId),
      );
      lists.set(email, next);
      return next.length !== userLists.length;
    },
    async upsertReview(email, input: UpsertUserReviewRequest) {
      ensureProfile(email);
      const userReviews = reviews.get(email) ?? [];
      const existingIdx = userReviews.findIndex((item) => item.movieId === input.movieId);
      const review: UserReview = {
        id: existingIdx >= 0 ? userReviews[existingIdx]!.id : nextId++,
        movieId: input.movieId,
        movieTitle: input.movieTitle,
        posterPath: input.posterPath ?? null,
        rating: input.rating,
        reviewText: input.reviewText,
        sentimentLabel: input.sentimentLabel ?? null,
        sentimentScore: input.sentimentScore ?? null,
        sentimentModel: input.sentimentModel ?? null,
        createdAt:
          existingIdx >= 0 ? userReviews[existingIdx]!.createdAt : '2026-11-30T16:05:00.000Z',
        updatedAt: '2026-11-30T16:06:00.000Z',
      };
      if (existingIdx >= 0) {
        userReviews[existingIdx] = review;
      } else {
        userReviews.unshift(review);
      }
      reviews.set(email, userReviews);
      return review;
    },
    async deleteReview(email, movieId: number) {
      const userReviews = reviews.get(email) ?? [];
      const next = userReviews.filter((item) => item.movieId !== movieId);
      reviews.set(email, next);
      return next.length !== userReviews.length;
    },
  };
}

describe('backend user settings & D1 repository', () => {
  it('supports profile updates, watchlist/favorites CRUD, and reviews CRUD', async () => {
    const repo = createInMemoryUserRepository();
    const app = createApp({ userRepository: repo });
    const env = { APP_ENV: 'test', DEV_USER_EMAIL: 'alex@ml-movie.dev' };

    const initialRes = await app.request('http://localhost/api/user/settings', undefined, env);
    expect(initialRes.status).toBe(200);
    const initial = UserSettingsSummarySchema.parse(await initialRes.json());
    expect(initial.profile.email).toBe('alex@ml-movie.dev');

    const profileRes = await app.request(
      'http://localhost/api/user/profile',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'Alex Rivers',
          preferredLanguage: 'en-US',
          bio: 'Neo-noir and sci-fi curator.',
        }),
      },
      env,
    );
    expect(profileRes.status).toBe(200);
    expect(UserProfileSchema.parse(await profileRes.json()).displayName).toBe('Alex Rivers');

    const listRes = await app.request(
      'http://localhost/api/user/lists',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieId: 693134,
          movieTitle: 'Dune: Part Two',
          posterPath: '/dune.jpg',
          releaseYear: '2024',
          listType: 'watchlist',
        }),
      },
      env,
    );
    expect(listRes.status).toBe(201);
    expect(UserMovieListItemSchema.parse(await listRes.json()).movieId).toBe(693134);

    const reviewRes = await app.request(
      'http://localhost/api/user/reviews',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieId: 693134,
          movieTitle: 'Dune: Part Two',
          posterPath: '/dune.jpg',
          rating: 9.0,
          reviewText: 'Stunning cinematography and sound design.',
          sentimentLabel: 'positive',
          sentimentScore: 0.94,
          sentimentModel: 'acl-imdb-preview-stub',
        }),
      },
      env,
    );
    expect(reviewRes.status).toBe(200);
    const savedReview = UserReviewSchema.parse(await reviewRes.json());
    expect(savedReview.rating).toBe(9.0);
    expect(savedReview.sentimentLabel).toBe('positive');
    expect(savedReview.sentimentScore).toBe(0.94);

    const summaryRes = await app.request('http://localhost/api/user/settings', undefined, env);
    const summary = UserSettingsSummarySchema.parse(await summaryRes.json());
    expect(summary.watchlist).toHaveLength(1);
    expect(summary.reviews).toHaveLength(1);

    const delListRes = await app.request(
      'http://localhost/api/user/lists/watchlist/693134',
      { method: 'DELETE' },
      env,
    );
    expect(delListRes.status).toBe(200);
    expect(await delListRes.json()).toEqual({ deleted: true });

    const delReviewRes = await app.request(
      'http://localhost/api/user/reviews/693134',
      { method: 'DELETE' },
      env,
    );
    expect(delReviewRes.status).toBe(200);
    expect(await delReviewRes.json()).toEqual({ deleted: true });
  });

  it('rejects invalid payloads, missing auth in production, and missing D1 binding', async () => {
    const appWithRepo = createApp({ userRepository: createInMemoryUserRepository() });

    const unauthRes = await appWithRepo.request('http://localhost/api/user/settings', undefined, {
      APP_ENV: 'production',
    });
    expect(unauthRes.status).toBe(401);

    const spoofedHeaderRes = await appWithRepo.request(
      'http://localhost/api/user/settings',
      {
        headers: {
          'Cf-Access-Authenticated-User-Email': 'spoofed@example.com',
        },
      },
      { APP_ENV: 'production' },
    );
    expect(spoofedHeaderRes.status).toBe(401);

    const badReviewRes = await appWithRepo.request(
      'http://localhost/api/user/reviews',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieId: 693134,
          movieTitle: 'Dune: Part Two',
          rating: 12,
          reviewText: '',
        }),
      },
      { APP_ENV: 'test' },
    );
    expect(badReviewRes.status).toBe(400);
    expect(ApiErrorSchema.parse(await badReviewRes.json()).code).toBe('VALIDATION_ERROR');

    const badListTypeRes = await appWithRepo.request(
      'http://localhost/api/user/lists/invalid/693134',
      { method: 'DELETE' },
      { APP_ENV: 'test' },
    );
    expect(badListTypeRes.status).toBe(400);

    const appWithoutDb = createApp();
    const missingDbRes = await appWithoutDb.request(
      'http://localhost/api/user/settings',
      undefined,
      { APP_ENV: 'test' },
    );
    expect(missingDbRes.status).toBe(503);
    expect(ApiErrorSchema.parse(await missingDbRes.json()).code).toBe('HTTP_503');
  });

  it('executes parameterized queries and maps D1 rows in createD1UserRepository', async () => {
    const bindCalls: unknown[][] = [];

    const mockDb = {
      prepare(sql: string) {
        return {
          bind(...args: unknown[]) {
            bindCalls.push(args);
            return {
              async run() {
                return { success: true, meta: { changes: 1 } };
              },
              async first() {
                if (sql.includes('FROM users')) {
                  return {
                    email: 'alex@example.com',
                    display_name: 'alex',
                    preferred_language: 'en-US',
                    bio: '',
                    created_at: '2026-11-30T16:00:00.000Z',
                    updated_at: '2026-11-30T16:00:00.000Z',
                  };
                }
                return null;
              },
              async all() {
                if (sql.includes('FROM user_movie_lists')) {
                  return {
                    success: true,
                    meta: {},
                    results: [
                      {
                        id: 10,
                        movie_id: 693134,
                        movie_title: 'Dune: Part Two',
                        poster_path: '/dune.jpg',
                        release_year: '2024',
                        list_type: 'favorite',
                        created_at: '2026-11-30T16:00:00.000Z',
                      },
                    ],
                  };
                }
                return {
                  success: true,
                  meta: {},
                  results: [],
                };
              },
            };
          },
        };
      },
    } as unknown as D1Database;

    const repo = createD1UserRepository(mockDb);
    const summary = await repo.getSettingsSummary('Alex@Example.com');

    expect(summary.profile.email).toBe('alex@example.com');
    expect(summary.favorites).toHaveLength(1);
    expect(summary.favorites[0]?.movieTitle).toBe('Dune: Part Two');
    expect(bindCalls[0]).toEqual(['alex@example.com', 'alex']);
  });
});
