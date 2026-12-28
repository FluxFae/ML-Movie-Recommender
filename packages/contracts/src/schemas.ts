import { z } from 'zod';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
  environment: z.string(),
  tmdbConfigured: z.boolean(),
  timestamp: z.string(),
  mlops: z
    .object({
      configured: z.boolean(),
      ready: z.boolean().optional(),
      pending: z.array(z.string()).optional(),
    })
    .optional(),
});

export const ApiErrorSchema = z.object({
  error: z.string(),
  code: z.string(),
  details: z.unknown().optional(),
});

export const GenreSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
});

export const GenresResponseSchema = z.object({
  genres: z.array(GenreSchema),
  source: z.enum(['tmdb', 'cache']),
});

export const MovieSummarySchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1),
  overview: z.string(),
  posterPath: z.string().nullable(),
  backdropPath: z.string().nullable(),
  releaseDate: z.string(),
  voteAverage: z.number().min(0).max(10),
  genreIds: z.array(z.number().int()),
});

export const MovieDetailSchema = MovieSummarySchema.extend({
  tagline: z.string().optional(),
  runtime: z.number().int().nonnegative().nullable(),
  genres: z.array(GenreSchema),
  originalLanguage: z.string(),
  voteCount: z.number().int().nonnegative(),
});

export const CatalogResponseSchema = z.object({
  page: z.number().int().positive(),
  totalPages: z.number().int().positive(),
  totalResults: z.number().int().nonnegative(),
  results: z.array(MovieSummarySchema),
  source: z.enum(['tmdb', 'cache']),
});

export const RecommendedMovieSchema = MovieSummarySchema.extend({
  score: z.number().min(0).max(1).optional(),
});

export const RecommendationsResponseSchema = z.object({
  movieId: z.number().int().positive(),
  provider: z.enum(['tmdb', 'ml-model']),
  modelVersion: z.string().min(1).optional(),
  results: z.array(RecommendedMovieSchema),
});

export const RecommenderMetricsSliceSchema = z.object({
  evaluatedUsers: z.number().int().nonnegative(),
  precisionAtK: z.number().min(0).max(1),
  recallAtK: z.number().min(0).max(1),
  ndcgAtK: z.number().min(0).max(1),
  catalogCoverage: z.number().min(0).max(1),
});

export const RecommendationsMetricsResponseSchema = z.object({
  generatedAt: z.string().min(1),
  model: z.object({
    name: z.string().min(1),
    similarity: z.string().min(1),
    nFactors: z.number().int().positive(),
    randomState: z.number().int(),
  }),
  dataSummary: z.object({
    linkedRatingsTotal: z.number().int().nonnegative(),
    trainUsers: z.number().int().nonnegative(),
    trainItems: z.number().int().nonnegative(),
    trainPositiveInteractions: z.number().int().nonnegative(),
    evalEligibleUsers: z.number().int().nonnegative(),
    minPositiveRating: z.number(),
    minUserRatings: z.number().int().nonnegative(),
    minItemInteractions: z.number().int().nonnegative(),
    minTrainPositives: z.number().int().nonnegative(),
    testRatio: z.number().min(0).max(1),
  }),
  models: z.object({
    popularityBaseline: RecommenderMetricsSliceSchema,
    collaborativeFilteringSvd: RecommenderMetricsSliceSchema,
  }),
  relativeLiftPct: z.object({
    precisionAtK: z.number(),
    recallAtK: z.number(),
    ndcgAtK: z.number(),
  }),
  gates: z.object({
    temporalLeakage: z.object({
      passed: z.boolean(),
      eligibleUsers: z.number().int().nonnegative(),
      trainRatings: z.number().int().nonnegative(),
      testRatings: z.number().int().nonnegative(),
      perUserMaxTrainLeMinTest: z.boolean(),
      userItemOverlapCount: z.number().int().nonnegative(),
      seenItemLeakageCount: z.number().int().nonnegative(),
    }),
    baselineBeat: z.object({
      passed: z.boolean(),
      referenceK: z.number().int().positive(),
      cfNdcgAt10: z.number().min(0).max(1),
      baselineNdcgAt10: z.number().min(0).max(1),
      cfPrecisionAt10: z.number().min(0).max(1),
      baselinePrecisionAt10: z.number().min(0).max(1),
      cfRecallAt10: z.number().min(0).max(1),
      baselineRecallAt10: z.number().min(0).max(1),
    }),
  }),
});

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(2000),
});

export const ChatRequestSchema = z.object({
  movieId: z.number().int().positive().optional(),
  topK: z.number().int().min(1).max(10).default(3),
  messages: z.array(ChatMessageSchema).min(1).max(20),
});

export const RetrievedPlotChunkSchema = z.object({
  chunkId: z.string().min(1),
  tmdbId: z.number().int().positive(),
  movieTitle: z.string().min(1),
  sectionLabel: z.string().min(1),
  excerpt: z.string().min(1),
  similarityScore: z.number().min(0).max(1),
  tokenCount: z.number().int().positive(),
  sourceCorpus: z.string().min(1),
});

export const RagRetrievalMetadataSchema = z.object({
  vectorStore: z.string().min(1),
  topK: z.number().int().positive(),
  latencyMs: z.number().nonnegative(),
  joinKey: z.string().min(1),
});

export const ChatResponseSchema = z.object({
  reply: z.string().min(1),
  provider: z.enum(['stub', 'slm', 'llm']),
  recommendedMovieIds: z.array(z.number().int().positive()).default([]),
  retrievedChunks: z.array(RetrievedPlotChunkSchema).default([]),
  retrieval: RagRetrievalMetadataSchema.optional(),
});

export const MovieListTypeSchema = z.enum(['watchlist', 'favorite']);

export const SentimentLabelSchema = z.enum(['positive', 'neutral', 'negative', 'mixed']);

export const SentimentBinaryLabelSchema = z.enum(['positive', 'negative']);

export const SentimentAnalyzeRequestSchema = z.object({
  movieId: z.number().int().positive().optional(),
  reviewText: z.string().trim().min(1).max(2000),
});

export const SentimentConfusionMatrixSchema = z.object({
  tp: z.number().int().nonnegative(),
  fp: z.number().int().nonnegative(),
  fn: z.number().int().nonnegative(),
  tn: z.number().int().nonnegative(),
});

export const SentimentModelMetricsSchema = z.object({
  dataset: z.string().min(1),
  splitSize: z.number().int().positive(),
  precision: z.number().min(0).max(1),
  recall: z.number().min(0).max(1),
  f1: z.number().min(0).max(1),
  accuracy: z.number().min(0).max(1),
  confusionMatrix: SentimentConfusionMatrixSchema,
});

export const SentimentAnalyzeResponseSchema = z.object({
  label: SentimentBinaryLabelSchema,
  confidence: z.number().min(0.5).max(1),
  polarityScore: z.number().min(-1).max(1),
  provider: z.enum(['stub', 'slm']),
  modelName: z.string().min(1),
  latencyMs: z.number().nonnegative(),
  metrics: SentimentModelMetricsSchema,
});

export const UserProfileSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(1).max(80),
  preferredLanguage: z.string().min(2).max(20),
  bio: z.string().max(300),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const UpdateUserProfileRequestSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  preferredLanguage: z.string().trim().min(2).max(20),
  bio: z.string().trim().max(300),
});

export const UserMovieListItemSchema = z.object({
  id: z.number().int().positive(),
  movieId: z.number().int().positive(),
  movieTitle: z.string().min(1),
  posterPath: z.string().nullable(),
  releaseYear: z.string(),
  listType: MovieListTypeSchema,
  createdAt: z.string(),
});

export const AddUserMovieListItemRequestSchema = z.object({
  movieId: z.number().int().positive(),
  movieTitle: z.string().trim().min(1).max(200),
  posterPath: z.string().nullable().default(null),
  releaseYear: z.string().trim().max(10).default(''),
  listType: MovieListTypeSchema,
});

export const UserReviewSchema = z.object({
  id: z.number().int().positive(),
  movieId: z.number().int().positive(),
  movieTitle: z.string().min(1),
  posterPath: z.string().nullable(),
  rating: z.number().min(0.5).max(10),
  reviewText: z.string().min(1).max(2000),
  sentimentLabel: SentimentLabelSchema.nullable(),
  sentimentScore: z.number().min(-1).max(1).nullable(),
  sentimentModel: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const UpsertUserReviewRequestSchema = z.object({
  movieId: z.number().int().positive(),
  movieTitle: z.string().trim().min(1).max(200),
  posterPath: z.string().nullable().default(null),
  rating: z.number().min(0.5).max(10),
  reviewText: z.string().trim().min(1).max(2000),
  sentimentLabel: SentimentLabelSchema.nullable().optional(),
  sentimentScore: z.number().min(-1).max(1).nullable().optional(),
  sentimentModel: z.string().trim().max(120).nullable().optional(),
});

export const UserSettingsSummarySchema = z.object({
  profile: UserProfileSchema,
  watchlist: z.array(UserMovieListItemSchema),
  favorites: z.array(UserMovieListItemSchema),
  reviews: z.array(UserReviewSchema),
});

export const MlopsStatusReportSchema = z
  .object({
    service: z.string(),
    version: z.string(),
    capabilities: z.record(
      z.string(),
      z.object({ configured: z.boolean(), proven: z.boolean() }).passthrough(),
    ),
    pending: z.array(z.string()),
    pins: z.record(z.string(), z.unknown()).optional(),
    freshness: z.record(z.string(), z.unknown()).optional(),
    live: z.record(z.string(), z.unknown()).optional(),
    sources: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

export const StatusResponseSchema = z.object({
  generatedAt: z.string(),
  app: z.object({
    service: z.literal('ml-movie-bff'),
    version: z.string(),
    environment: z.string(),
    tmdbConfigured: z.boolean(),
  }),
  mlops: z.object({
    configured: z.boolean(),
    reachable: z.boolean(),
    status: MlopsStatusReportSchema.nullable(),
    error: z.object({ code: z.string(), message: z.string() }).nullable(),
  }),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type MlopsStatusReport = z.infer<typeof MlopsStatusReportSchema>;
export type StatusResponse = z.infer<typeof StatusResponseSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type Genre = z.infer<typeof GenreSchema>;
export type GenresResponse = z.infer<typeof GenresResponseSchema>;
export type MovieSummary = z.infer<typeof MovieSummarySchema>;
export type RecommendedMovie = z.infer<typeof RecommendedMovieSchema>;
export type MovieDetail = z.infer<typeof MovieDetailSchema>;
export type CatalogResponse = z.infer<typeof CatalogResponseSchema>;
export type RecommendationsResponse = z.infer<typeof RecommendationsResponseSchema>;
export type RecommenderMetricsSlice = z.infer<typeof RecommenderMetricsSliceSchema>;
export type RecommendationsMetricsResponse = z.infer<typeof RecommendationsMetricsResponseSchema>;
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type RetrievedPlotChunk = z.infer<typeof RetrievedPlotChunkSchema>;
export type RagRetrievalMetadata = z.infer<typeof RagRetrievalMetadataSchema>;
export type ChatResponse = z.infer<typeof ChatResponseSchema>;
export type MovieListType = z.infer<typeof MovieListTypeSchema>;
export type SentimentLabel = z.infer<typeof SentimentLabelSchema>;
export type SentimentBinaryLabel = z.infer<typeof SentimentBinaryLabelSchema>;
export type SentimentAnalyzeRequest = z.infer<typeof SentimentAnalyzeRequestSchema>;
export type SentimentConfusionMatrix = z.infer<typeof SentimentConfusionMatrixSchema>;
export type SentimentModelMetrics = z.infer<typeof SentimentModelMetricsSchema>;
export type SentimentAnalyzeResponse = z.infer<typeof SentimentAnalyzeResponseSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
export type UpdateUserProfileRequest = z.infer<typeof UpdateUserProfileRequestSchema>;
export type UserMovieListItem = z.infer<typeof UserMovieListItemSchema>;
export type AddUserMovieListItemRequest = z.infer<typeof AddUserMovieListItemRequestSchema>;
export type UserReview = z.infer<typeof UserReviewSchema>;
export type UpsertUserReviewRequest = z.infer<typeof UpsertUserReviewRequestSchema>;
export type UserSettingsSummary = z.infer<typeof UserSettingsSummarySchema>;
