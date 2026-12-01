import { useMutation } from '@tanstack/react-query';
import type { SentimentAnalyzeRequest } from '@ml-movie/contracts';
import { analyzeReviewSentiment } from '../../../shared/api/client';

export function useAnalyzeSentiment() {
  return useMutation({
    mutationFn: (payload: SentimentAnalyzeRequest) => analyzeReviewSentiment(payload),
  });
}
