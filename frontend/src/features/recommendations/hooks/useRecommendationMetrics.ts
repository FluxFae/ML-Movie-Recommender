import { useQuery } from '@tanstack/react-query';
import { fetchRecommendationMetrics } from '../../../shared/api/client';

export function useRecommendationMetrics() {
  return useQuery({
    queryKey: ['recommendation-metrics'],
    queryFn: async () => {
      try {
        return await fetchRecommendationMetrics();
      } catch {
        return null;
      }
    },
    staleTime: 5 * 60_000,
  });
}
