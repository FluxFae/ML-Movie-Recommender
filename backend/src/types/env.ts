export interface WorkerBindings {
  TMDB_READ_TOKEN?: string;
  APP_ENV?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  ASSETS?: Fetcher;
}

export interface AppEnv {
  Bindings: WorkerBindings;
}
