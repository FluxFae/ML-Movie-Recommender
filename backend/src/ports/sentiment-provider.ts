import type { SentimentAnalyzeRequest, SentimentAnalyzeResponse } from '@ml-movie/contracts';

/**
 * Hexagonal port for review sentiment classification.
 * Initially implemented with a deterministic ACL-IMDB preview stub; future MLOps phases
 * swap in a trained SLM / classifier adapter without modifying routes or UI.
 */
export interface SentimentProvider {
  analyze(input: SentimentAnalyzeRequest): Promise<SentimentAnalyzeResponse>;
}
