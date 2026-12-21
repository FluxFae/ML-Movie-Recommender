import { describe, expect, it } from 'vitest';
import {
  buildServedRecommendationFacts,
  type ServedRecommendationFactsInput,
} from '../recommenderEvaluation';
import { RECOMMENDER_OFFLINE_EVIDENCE } from '../recommenderOfflineEvidence';

function buildFacts(overrides: Partial<ServedRecommendationFactsInput> = {}) {
  return buildServedRecommendationFacts({
    provider: 'ml-model',
    modelVersion: 'mmd-rec-v1',
    results: [],
    selectedMovieId: null,
    ...overrides,
  });
}

describe('buildServedRecommendationFacts', () => {
  it('reports provider, model version, result count and score distribution when scores exist', () => {
    const facts = buildFacts({
      results: [
        { id: 329865, score: 0.875 },
        { id: 157336, score: 0.75 },
        { id: 76341, score: 0.25 },
        { id: 335984, score: 0.5 },
      ],
      selectedMovieId: 335984,
    });

    expect(facts.provider).toBe('ml-model');
    expect(facts.providerLabel).toBe('ML Engine (ml-model)');
    expect(facts.isModelBacked).toBe(true);
    expect(facts.modelVersion).toBe('mmd-rec-v1');
    expect(facts.resultCount).toBe(4);
    expect(facts.scoreStats).toEqual({
      scoredCount: 4,
      totalCount: 4,
      min: 0.25,
      median: 0.625,
      max: 0.875,
    });
    expect(facts.selectedScore).toBe(0.5);
  });

  it('computes statistics over the scored subset only and keeps an unscored selection at null', () => {
    const facts = buildFacts({
      results: [{ id: 1, score: 0.2 }, { id: 2 }, { id: 3, score: 0.5 }, { id: 4, score: 0.8 }],
      selectedMovieId: 2,
    });

    expect(facts.resultCount).toBe(4);
    expect(facts.scoreStats).toEqual({
      scoredCount: 3,
      totalCount: 4,
      min: 0.2,
      median: 0.5,
      max: 0.8,
    });
    expect(facts.selectedScore).toBeNull();
  });

  it('reports the TMDB fallback verbatim with no model version and no score statistics', () => {
    const facts = buildFacts({
      provider: 'tmdb',
      modelVersion: undefined,
      results: [{ id: 329865 }, { id: 157336 }],
      selectedMovieId: 329865,
    });

    expect(facts.provider).toBe('tmdb');
    expect(facts.providerLabel).toBe('TMDB Fallback (tmdb)');
    expect(facts.isModelBacked).toBe(false);
    expect(facts.modelVersion).toBeNull();
    expect(facts.resultCount).toBe(2);
    expect(facts.scoreStats).toBeNull();
    expect(facts.selectedScore).toBeNull();
  });

  it('handles a response that has not reported a provider or any results yet', () => {
    const facts = buildFacts({ provider: undefined, modelVersion: undefined, results: [] });

    expect(facts.provider).toBe('unknown');
    expect(facts.providerLabel).toBe('Not reported');
    expect(facts.isModelBacked).toBe(false);
    expect(facts.modelVersion).toBeNull();
    expect(facts.resultCount).toBe(0);
    expect(facts.scoreStats).toBeNull();
    expect(facts.selectedScore).toBeNull();
  });
});

describe('RECOMMENDER_OFFLINE_EVIDENCE', () => {
  it('pins the dossier source and the recommender artifact provenance', () => {
    expect(RECOMMENDER_OFFLINE_EVIDENCE.providerLabel).toBe('prj-ml-movie-data');
    expect(RECOMMENDER_OFFLINE_EVIDENCE.sourceDocument).toBe(
      'C:/apps/prj-meta-repo-movie/about-prj-ml-movie-data.md',
    );
    expect(RECOMMENDER_OFFLINE_EVIDENCE.artifactRepository).toBe(
      'FluxFae/ml-movie-recommender-2026',
    );
    expect(RECOMMENDER_OFFLINE_EVIDENCE.artifactCommit).toBe(
      '99f841bfc50630b60ff058e71653433516c10187',
    );
    expect(RECOMMENDER_OFFLINE_EVIDENCE.modelVersion).toBe('mmd-rec-v1');
  });

  it('carries the exact holdout figures written in the data dossier', () => {
    const metrics = Object.fromEntries(
      RECOMMENDER_OFFLINE_EVIDENCE.holdoutMetrics.map((metric) => [metric.id, metric]),
    );

    expect(metrics.ndcg).toEqual({
      id: 'ndcg',
      label: 'NDCG@10',
      recommended: '0.127254',
      popularityBaseline: '0.069434',
      reportedDelta: '+83.27%',
    });
    expect(metrics.precision).toEqual({
      id: 'precision',
      label: 'Precision@10',
      recommended: '0.09195',
      popularityBaseline: '0.05113',
      reportedDelta: '+79.84%',
    });
    expect(metrics.recall).toEqual({
      id: 'recall',
      label: 'Recall@10',
      recommended: '0.103885',
      popularityBaseline: '0.056318',
      reportedDelta: '+84.46%',
    });
    expect(metrics.coverage).toEqual({
      id: 'coverage',
      label: 'Catalog Coverage@10',
      recommended: '9.21%',
      popularityBaseline: '1.65%',
      reportedDelta: null,
    });
    expect(RECOMMENDER_OFFLINE_EVIDENCE.holdout.evaluatedUsers).toBe(10000);
    expect(RECOMMENDER_OFFLINE_EVIDENCE.holdout.cutoffK).toBe(10);
  });

  it('carries the exact dataset figures written in the data dossier', () => {
    const { dataset } = RECOMMENDER_OFFLINE_EVIDENCE;

    expect(dataset).toEqual({
      linkedRatings: 33789460,
      trainingUsers: 251232,
      trainingItems: 8971,
      positiveInteractions: 13282638,
      latentFactors: 64,
      itemToItemRows: 179420,
      neighboursPerItem: 20,
      catalogMovies: 85600,
      servedMovies: 8971,
      servedCoveragePercent: 10.5,
    });
  });
});
