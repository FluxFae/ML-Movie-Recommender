import { describe, expect, it } from 'vitest';
import {
  CatalogResponseSchema,
  ChatRequestSchema,
  ChatResponseSchema,
  GenresResponseSchema,
  HealthResponseSchema,
  RecommendationsMetricsResponseSchema,
  RecommendationsResponseSchema,
  SentimentAnalyzeRequestSchema,
  SentimentAnalyzeResponseSchema,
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

  it('accepts the optional additive mlops readiness field on HealthResponse', () => {
    const base = {
      status: 'ok' as const,
      service: 'ml-movie-bff',
      version: '0.1.0',
      environment: 'test',
      tmdbConfigured: true,
      timestamp: new Date().toISOString(),
    };

    const unconfigured = HealthResponseSchema.parse({
      ...base,
      mlops: { configured: false },
    });
    expect(unconfigured.mlops).toEqual({ configured: false });

    const ready = HealthResponseSchema.parse({
      ...base,
      mlops: { configured: true, ready: true, pending: [] },
    });
    expect(ready.mlops).toEqual({ configured: true, ready: true, pending: [] });

    const notReady = HealthResponseSchema.parse({
      ...base,
      mlops: { configured: true, ready: false, pending: ['generator'] },
    });
    expect(notReady.mlops).toEqual({
      configured: true,
      ready: false,
      pending: ['generator'],
    });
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

  it('validates RecommendationsResponse additive fields and keeps the previous shape valid', () => {
    const movie = {
      id: 693134,
      title: 'Dune: Part Two',
      overview: 'Follow the mythic journey of Paul Atreides.',
      posterPath: '/poster.jpg',
      backdropPath: '/backdrop.jpg',
      releaseDate: '2024-02-27',
      voteAverage: 8.3,
      genreIds: [878, 12],
    };

    const withoutAdditive = RecommendationsResponseSchema.parse({
      movieId: 161,
      provider: 'tmdb',
      results: [movie],
    });
    expect(withoutAdditive.modelVersion).toBeUndefined();
    expect(withoutAdditive.results[0]?.score).toBeUndefined();

    const withAdditive = RecommendationsResponseSchema.parse({
      movieId: 161,
      provider: 'ml-model',
      modelVersion: 'mmd-rec-v1',
      results: [{ ...movie, score: 0.91 }],
    });
    expect(withAdditive.modelVersion).toBe('mmd-rec-v1');
    expect(withAdditive.results[0]?.score).toBe(0.91);

    expect(
      RecommendationsResponseSchema.safeParse({
        movieId: 161,
        provider: 'ml-model',
        results: [{ ...movie, score: 1.4 }],
      }).success,
    ).toBe(false);
  });

  it('validates the projected recommender metrics response and rejects out-of-range or incomplete documents', () => {
    const sample = {
      generatedAt: '2026-12-04T11:07:01.845617+00:00',
      model: {
        name: 'PureSVD',
        similarity: 'Collaborative Latent Vector',
        nFactors: 64,
        randomState: 42,
      },
      dataSummary: {
        linkedRatingsTotal: 33789460,
        trainUsers: 251232,
        trainItems: 8971,
        trainPositiveInteractions: 13282638,
        evalEligibleUsers: 242727,
        minPositiveRating: 4,
        minUserRatings: 10,
        minItemInteractions: 50,
        minTrainPositives: 5,
        testRatio: 0.2,
      },
      models: {
        popularityBaseline: {
          evaluatedUsers: 10000,
          precisionAtK: 0.05113,
          recallAtK: 0.056318,
          ndcgAtK: 0.069434,
          catalogCoverage: 0.016498,
        },
        collaborativeFilteringSvd: {
          evaluatedUsers: 10000,
          precisionAtK: 0.09195,
          recallAtK: 0.103885,
          ndcgAtK: 0.127254,
          catalogCoverage: 0.092074,
        },
      },
      relativeLiftPct: { precisionAtK: 79.84, recallAtK: 84.46, ndcgAtK: 83.27 },
      gates: {
        temporalLeakage: {
          passed: true,
          eligibleUsers: 279577,
          trainRatings: 26847741,
          testRatings: 6707887,
          perUserMaxTrainLeMinTest: true,
          userItemOverlapCount: 0,
          seenItemLeakageCount: 0,
        },
        baselineBeat: {
          passed: true,
          referenceK: 10,
          cfNdcgAt10: 0.127254,
          baselineNdcgAt10: 0.069434,
          cfPrecisionAt10: 0.09195,
          baselinePrecisionAt10: 0.05113,
          cfRecallAt10: 0.103885,
          baselineRecallAt10: 0.056318,
        },
      },
    };

    const parsed = RecommendationsMetricsResponseSchema.parse(sample);
    expect(parsed.model.name).toBe('PureSVD');
    expect(parsed.models.collaborativeFilteringSvd.ndcgAtK).toBe(0.127254);
    expect(parsed.relativeLiftPct.ndcgAtK).toBe(83.27);
    expect(parsed.gates.baselineBeat.passed).toBe(true);

    expect(
      RecommendationsMetricsResponseSchema.safeParse({
        ...sample,
        dataSummary: { ...sample.dataSummary, testRatio: 1.5 },
      }).success,
    ).toBe(false);

    expect(
      RecommendationsMetricsResponseSchema.safeParse({
        ...sample,
        gates: { temporalLeakage: sample.gates.temporalLeakage },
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

  it('validates sentiment analysis request, response, and review sentiment attachment', () => {
    const req = SentimentAnalyzeRequestSchema.parse({
      movieId: 693134,
      reviewText: 'Extraordinary cinematography and unforgettable score.',
    });
    expect(req.movieId).toBe(693134);

    const res = SentimentAnalyzeResponseSchema.parse({
      label: 'positive',
      confidence: 0.94,
      polarityScore: 0.94,
      provider: 'stub',
      modelName: 'acl-imdb-preview-stub',
      latencyMs: 12,
      metrics: {
        dataset: 'ACL-IMDB (25k test split)',
        splitSize: 25000,
        precision: 0.9141,
        recall: 0.902,
        f1: 0.908,
        accuracy: 0.9086,
        confusionMatrix: {
          tp: 11275,
          fp: 1060,
          fn: 1225,
          tn: 11440,
        },
      },
    });
    expect(res.label).toBe('positive');

    const reviewWithSentiment = UpsertUserReviewRequestSchema.parse({
      movieId: 693134,
      movieTitle: 'Dune: Part Two',
      rating: 9.5,
      reviewText: 'Extraordinary cinematography and unforgettable score.',
      sentimentLabel: 'positive',
      sentimentScore: 0.94,
      sentimentModel: 'acl-imdb-preview-stub',
    });
    expect(reviewWithSentiment.sentimentLabel).toBe('positive');

    const ragChatRes = ChatResponseSchema.parse({
      reply: 'In Inception, Cobb leaves the spinning top without waiting to see it fall.',
      provider: 'stub',
      recommendedMovieIds: [27205],
      retrievedChunks: [
        {
          chunkId: 'cmu-27205-act3',
          tmdbId: 27205,
          movieTitle: 'Inception',
          sectionLabel: 'Act III • Ending & Totem Ambiguity',
          excerpt:
            'Cobb clears U.S. immigration, reunites with his children, and walks away from the spinning top.',
          similarityScore: 0.92,
          tokenCount: 184,
          sourceCorpus: 'CMU Movie Summary Corpus',
        },
      ],
      retrieval: {
        vectorStore: 'pgvector (cosine • preview)',
        topK: 3,
        latencyMs: 34,
        joinKey: 'tmdb_id',
      },
    });
    expect(ragChatRes.retrievedChunks).toHaveLength(1);
    expect(ragChatRes.retrieval?.joinKey).toBe('tmdb_id');
  });
});
