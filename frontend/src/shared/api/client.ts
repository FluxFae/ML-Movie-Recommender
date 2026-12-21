import {
  CatalogResponseSchema,
  ChatResponseSchema,
  GenresResponseSchema,
  HealthResponseSchema,
  MovieDetailSchema,
  RecommendationsMetricsResponseSchema,
  RecommendationsResponseSchema,
  SentimentAnalyzeResponseSchema,
  UserMovieListItemSchema,
  UserProfileSchema,
  UserReviewSchema,
  UserSettingsSummarySchema,
  type AddUserMovieListItemRequest,
  type CatalogResponse,
  type ChatRequest,
  type ChatResponse,
  type GenresResponse,
  type HealthResponse,
  type MovieDetail,
  type MovieListType,
  type RecommendationsMetricsResponse,
  type RecommendationsResponse,
  type SentimentAnalyzeRequest,
  type SentimentAnalyzeResponse,
  type UpdateUserProfileRequest,
  type UpsertUserReviewRequest,
  type UserMovieListItem,
  type UserProfile,
  type UserReview,
  type UserSettingsSummary,
} from '@ml-movie/contracts';

const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';

async function fetchJson<T>(
  url: string,
  parse: (raw: unknown) => T,
  errorLabel: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const error = new Error(`${errorLabel} failed with status ${response.status}`) as Error & {
      code?: string;
    };
    try {
      const body: unknown = await response.json();
      if (typeof body === 'object' && body !== null && 'code' in body) {
        const code = (body as { code?: unknown }).code;
        if (typeof code === 'string' && code.length > 0) {
          error.code = code;
        }
      }
    } catch {
      // Keep the status-based error when the response body is not JSON.
    }
    throw error;
  }

  const data: unknown = await response.json();
  return parse(data);
}

function parseDeleteResult(raw: unknown): { deleted: boolean } {
  if (typeof raw === 'object' && raw !== null && 'deleted' in raw) {
    return { deleted: Boolean((raw as { deleted: unknown }).deleted) };
  }
  return { deleted: false };
}

export function fetchHealth(): Promise<HealthResponse> {
  return fetchJson('/api/health', (raw) => HealthResponseSchema.parse(raw), 'Health check');
}

export function fetchCatalog(page: number): Promise<CatalogResponse> {
  return fetchJson(
    `/api/catalog?page=${page}`,
    (raw) => CatalogResponseSchema.parse(raw),
    'Catalog request',
  );
}

export function fetchGenres(): Promise<GenresResponse> {
  return fetchJson('/api/genres', (raw) => GenresResponseSchema.parse(raw), 'Genres request');
}

export function fetchMovieDetail(movieId: number): Promise<MovieDetail> {
  return fetchJson(
    `/api/movies/${movieId}`,
    (raw) => MovieDetailSchema.parse(raw),
    'Movie detail request',
  );
}

export function fetchMovieRecommendations(movieId: number): Promise<RecommendationsResponse> {
  return fetchJson(
    `/api/movies/${movieId}/recommendations`,
    (raw) => RecommendationsResponseSchema.parse(raw),
    'Recommendations request',
  );
}

export function fetchRecommendationMetrics(): Promise<RecommendationsMetricsResponse> {
  return fetchJson(
    '/api/recommendations/metrics',
    (raw) => RecommendationsMetricsResponseSchema.parse(raw),
    'Recommendations metrics request',
  );
}

export function sendChatMessage(payload: ChatRequest): Promise<ChatResponse> {
  return fetchJson('/api/chat', (raw) => ChatResponseSchema.parse(raw), 'Chat request', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

export function fetchUserSettings(): Promise<UserSettingsSummary> {
  return fetchJson(
    '/api/user/settings',
    (raw) => UserSettingsSummarySchema.parse(raw),
    'User settings request',
  );
}

export function updateUserProfile(payload: UpdateUserProfileRequest): Promise<UserProfile> {
  return fetchJson('/api/user/profile', (raw) => UserProfileSchema.parse(raw), 'Profile update', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

export function addUserMovieListItem(
  payload: AddUserMovieListItemRequest,
): Promise<UserMovieListItem> {
  return fetchJson(
    '/api/user/lists',
    (raw) => UserMovieListItemSchema.parse(raw),
    'Add list item',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
}

export function removeUserMovieListItem(
  listType: MovieListType,
  movieId: number,
): Promise<{ deleted: boolean }> {
  return fetchJson(
    `/api/user/lists/${listType}/${movieId}`,
    parseDeleteResult,
    'Remove list item',
    {
      method: 'DELETE',
    },
  );
}

export function upsertUserReview(payload: UpsertUserReviewRequest): Promise<UserReview> {
  return fetchJson('/api/user/reviews', (raw) => UserReviewSchema.parse(raw), 'Save review', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

export function deleteUserReview(movieId: number): Promise<{ deleted: boolean }> {
  return fetchJson(`/api/user/reviews/${movieId}`, parseDeleteResult, 'Delete review', {
    method: 'DELETE',
  });
}

export function analyzeReviewSentiment(
  payload: SentimentAnalyzeRequest,
): Promise<SentimentAnalyzeResponse> {
  return fetchJson(
    '/api/sentiment/analyze',
    (raw) => SentimentAnalyzeResponseSchema.parse(raw),
    'Sentiment analysis',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
}

export function getTmdbImageUrl(
  path: string | null,
  size: 'w342' | 'w500' | 'w780' = 'w500',
): string | null {
  if (!path) {
    return null;
  }
  return `${TMDB_IMAGE_BASE_URL}/${size}${path}`;
}
