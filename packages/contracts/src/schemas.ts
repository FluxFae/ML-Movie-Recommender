import { z } from 'zod';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
  environment: z.string(),
  tmdbConfigured: z.boolean(),
  timestamp: z.string(),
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

export const RecommendationsResponseSchema = z.object({
  movieId: z.number().int().positive(),
  provider: z.enum(['tmdb', 'ml-model']),
  results: z.array(MovieSummarySchema),
});

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(2000),
});

export const ChatRequestSchema = z.object({
  movieId: z.number().int().positive().optional(),
  messages: z.array(ChatMessageSchema).min(1).max(20),
});

export const ChatResponseSchema = z.object({
  reply: z.string().min(1),
  provider: z.enum(['stub', 'slm', 'llm']),
  recommendedMovieIds: z.array(z.number().int().positive()).default([]),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type Genre = z.infer<typeof GenreSchema>;
export type GenresResponse = z.infer<typeof GenresResponseSchema>;
export type MovieSummary = z.infer<typeof MovieSummarySchema>;
export type MovieDetail = z.infer<typeof MovieDetailSchema>;
export type CatalogResponse = z.infer<typeof CatalogResponseSchema>;
export type RecommendationsResponse = z.infer<typeof RecommendationsResponseSchema>;
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type ChatResponse = z.infer<typeof ChatResponseSchema>;
