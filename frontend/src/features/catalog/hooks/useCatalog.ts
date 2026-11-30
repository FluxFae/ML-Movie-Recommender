import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchCatalog, fetchGenres } from '../../../shared/api/client';

export function useCatalog(page: number, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['catalog', page],
    queryFn: () => fetchCatalog(page),
    enabled: options?.enabled ?? true,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useGenres() {
  return useQuery({
    queryKey: ['genres'],
    queryFn: fetchGenres,
    staleTime: 60 * 60_000,
  });
}
