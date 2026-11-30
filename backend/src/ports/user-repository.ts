import type {
  AddUserMovieListItemRequest,
  MovieListType,
  UpdateUserProfileRequest,
  UpsertUserReviewRequest,
  UserMovieListItem,
  UserProfile,
  UserReview,
  UserSettingsSummary,
} from '@ml-movie/contracts';

/**
 * Hexagonal port for user profile, watchlist, favorites, and review persistence.
 */
export interface UserRepository {
  getSettingsSummary(email: string): Promise<UserSettingsSummary>;
  updateProfile(email: string, input: UpdateUserProfileRequest): Promise<UserProfile>;
  addMovieListItem(email: string, input: AddUserMovieListItemRequest): Promise<UserMovieListItem>;
  removeMovieListItem(email: string, listType: MovieListType, movieId: number): Promise<boolean>;
  upsertReview(email: string, input: UpsertUserReviewRequest): Promise<UserReview>;
  deleteReview(email: string, movieId: number): Promise<boolean>;
}
