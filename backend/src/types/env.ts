export interface WorkerBindings {
  TMDB_READ_TOKEN?: string;
  APP_ENV?: string;
  DEV_USER_EMAIL?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  DB?: D1Database;
  ASSETS?: Fetcher;
}

export interface AppVariables {
  userEmail?: string;
}

export interface AppEnv {
  Bindings: WorkerBindings;
  Variables: AppVariables;
}
