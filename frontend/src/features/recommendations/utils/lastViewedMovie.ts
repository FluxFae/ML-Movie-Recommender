const STORAGE_KEY = 'ml_movie_last_viewed_id';

export function getLastViewedMovieId(): number | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = Number.parseInt(raw, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function setLastViewedMovieId(movieId: number): void {
  if (!Number.isInteger(movieId) || movieId <= 0) {
    return;
  }
  try {
    window.sessionStorage.setItem(STORAGE_KEY, String(movieId));
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}
