import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AddUserMovieListItemRequest,
  MovieListType,
  UpdateUserProfileRequest,
  UpsertUserReviewRequest,
} from '@ml-movie/contracts';
import {
  addUserMovieListItem,
  deleteUserReview,
  fetchUserSettings,
  removeUserMovieListItem,
  updateUserProfile,
  upsertUserReview,
} from '../../../shared/api/client';

const USER_SETTINGS_QUERY_KEY = ['user-settings'] as const;

export function useUserSettings() {
  return useQuery({
    queryKey: USER_SETTINGS_QUERY_KEY,
    queryFn: fetchUserSettings,
    staleTime: 60_000,
  });
}

export function useUpdateUserProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateUserProfileRequest) => updateUserProfile(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_SETTINGS_QUERY_KEY });
    },
  });
}

export function useAddMovieListItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddUserMovieListItemRequest) => addUserMovieListItem(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_SETTINGS_QUERY_KEY });
    },
  });
}

export function useRemoveMovieListItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listType, movieId }: { listType: MovieListType; movieId: number }) =>
      removeUserMovieListItem(listType, movieId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_SETTINGS_QUERY_KEY });
    },
  });
}

export function useUpsertUserReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpsertUserReviewRequest) => upsertUserReview(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_SETTINGS_QUERY_KEY });
    },
  });
}

export function useDeleteUserReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (movieId: number) => deleteUserReview(movieId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_SETTINGS_QUERY_KEY });
    },
  });
}
