import {
  CatalogResponseSchema,
  ChatResponseSchema,
  GenresResponseSchema,
  HealthResponseSchema,
  MovieDetailSchema,
  RecommendationsResponseSchema,
  type CatalogResponse,
  type ChatRequest,
  type ChatResponse,
  type GenresResponse,
  type HealthResponse,
  type MovieDetail,
  type RecommendationsResponse,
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
    throw new Error(`${errorLabel} failed with status ${response.status}`);
  }

  const data: unknown = await response.json();
  return parse(data);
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

export function sendChatMessage(payload: ChatRequest): Promise<ChatResponse> {
  return fetchJson('/api/chat', (raw) => ChatResponseSchema.parse(raw), 'Chat request', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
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
