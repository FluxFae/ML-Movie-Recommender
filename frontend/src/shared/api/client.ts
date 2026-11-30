import {
  CatalogResponseSchema,
  GenresResponseSchema,
  HealthResponseSchema,
  type CatalogResponse,
  type GenresResponse,
  type HealthResponse,
} from '@ml-movie/contracts';

const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';

async function fetchJson<T>(
  url: string,
  parse: (raw: unknown) => T,
  errorLabel: string,
): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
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

export function getTmdbImageUrl(
  path: string | null,
  size: 'w342' | 'w500' | 'w780' = 'w500',
): string | null {
  if (!path) {
    return null;
  }
  return `${TMDB_IMAGE_BASE_URL}/${size}${path}`;
}
