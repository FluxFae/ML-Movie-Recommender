/**
 * Offline recommender evaluation evidence, copied verbatim from the data dossier.
 *
 * Source: `C:/apps/prj-meta-repo-movie/about-prj-ml-movie-data.md`
 *   §5.2 "Recommender (PureSVD)" and §1 "TL;DR"
 *   (dossier snapshot 2026-12-11, `main` at `be27537`).
 * Artifact provenance: Hugging Face dataset `FluxFae/ml-movie-recommender-2026`
 *   at commit `99f841bfc50630b60ff058e71653433516c10187`, model_version `mmd-rec-v1`
 *   (as pinned in `about-prj-ml-movie-mlops.md`).
 *
 * Every figure below appears in the dossier exactly as written. These are OFFLINE
 * holdout metrics produced by the training pipeline, not live served traffic. The raw
 * `recommender_metrics.json` file is never published and the MLOps service exposes no
 * recommender evaluation endpoint yet. Do not derive, interpolate or extend these numbers.
 */
export const RECOMMENDER_OFFLINE_EVIDENCE = {
  providerLabel: 'prj-ml-movie-data',
  sourceDocument: 'C:/apps/prj-meta-repo-movie/about-prj-ml-movie-data.md',
  sourceSection: '§5.2 Recommender (PureSVD)',
  sourceSnapshot: '2026-12-11, main at be27537',
  artifactRepository: 'FluxFae/ml-movie-recommender-2026',
  artifactCommit: '99f841bfc50630b60ff058e71653433516c10187',
  modelVersion: 'mmd-rec-v1',
  holdout: {
    split: "Temporal per-user holdout (the most recent 20% of each user's ratings)",
    positives: 'ratings >= 4.0',
    itemFloor: 'items need >= 50 positive training interactions',
    userFloor: 'users need >= 10 ratings',
    evaluatedUsers: 10000,
    cutoffK: 10,
  },
  dataset: {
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
  },
  holdoutMetrics: [
    {
      id: 'ndcg',
      label: 'NDCG@10',
      recommended: '0.127254',
      popularityBaseline: '0.069434',
      reportedDelta: '+83.27%',
    },
    {
      id: 'precision',
      label: 'Precision@10',
      recommended: '0.09195',
      popularityBaseline: '0.05113',
      reportedDelta: '+79.84%',
    },
    {
      id: 'recall',
      label: 'Recall@10',
      recommended: '0.103885',
      popularityBaseline: '0.056318',
      reportedDelta: '+84.46%',
    },
    {
      id: 'coverage',
      label: 'Catalog Coverage@10',
      recommended: '9.21%',
      popularityBaseline: '1.65%',
      reportedDelta: null,
    },
  ],
  provenanceNote:
    'Offline holdout measured by the prj-ml-movie-data training pipeline. recommender_metrics.json is never published; no served recommender evaluation metrics are exposed yet.',
} as const;

export type OfflineHoldoutMetric = (typeof RECOMMENDER_OFFLINE_EVIDENCE.holdoutMetrics)[number];
