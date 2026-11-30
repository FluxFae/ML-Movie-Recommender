import { useMutation, useQuery } from '@tanstack/react-query';
import type { ChatRequest } from '@ml-movie/contracts';
import {
  fetchMovieDetail,
  fetchMovieRecommendations,
  sendChatMessage,
} from '../../../shared/api/client';

export function useMovieDetail(movieId: number | null) {
  return useQuery({
    queryKey: ['movie-detail', movieId],
    queryFn: () => fetchMovieDetail(movieId!),
    enabled: movieId !== null,
    staleTime: 10 * 60_000,
  });
}

export function useMovieRecommendations(movieId: number | null) {
  return useQuery({
    queryKey: ['movie-recommendations', movieId],
    queryFn: () => fetchMovieRecommendations(movieId!),
    enabled: movieId !== null,
    staleTime: 10 * 60_000,
  });
}

export function useMovieChat() {
  return useMutation({
    mutationFn: (payload: ChatRequest) => sendChatMessage(payload),
  });
}
