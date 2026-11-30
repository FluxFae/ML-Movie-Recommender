import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchCatalog, fetchGenres } from '../../../shared/api/client';

export function useCatalog(page: number) {
  return useQuery({
    queryKey: ['catalog', page],
    queryFn: () => fetchCatalog(page),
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
